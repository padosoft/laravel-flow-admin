<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Padosoft\LaravelFlow\Contracts\FlowStore;
use Padosoft\LaravelFlow\Contracts\RunNodeRepository;
use Padosoft\LaravelFlow\Contracts\RunRepository;
use Padosoft\LaravelFlow\Contracts\TenantStamp;
use Padosoft\LaravelFlow\Exceptions\FlowExecutionException;
use Padosoft\LaravelFlow\FlowEngine;
use Padosoft\LaravelFlowStudio\Tests\Support\HostMappedFlowStore;
use Padosoft\LaravelFlowStudio\Tests\Support\HostTenantContext;
use Padosoft\LaravelFlowStudio\Tests\Support\HostTenantMiddleware;
use Padosoft\LaravelFlowStudio\Tests\Support\RecordingFlowStore;
use Padosoft\LaravelFlowStudio\Tests\TestCase;
use PHPUnit\Framework\Attributes\Test;

/**
 * Studio 3.x against laravel-flow 3.2 embedded mode.
 * Skipped on 3.0 / 3.1, which have no persistence.mode.
 */
final class EmbeddedModeCompatibilityTest extends TestCase
{
    use RefreshDatabase;

    protected function defineEnvironment($app): void
    {
        $app['config']->set('laravel-flow.persistence.enabled', true);
        $app['config']->set('laravel-flow.persistence.mode', 'embedded');
        $app['config']->set('laravel-flow.persistence.tenant_key', 'org_id');
        $app['config']->set('flow-studio.middleware', ['api', HostTenantMiddleware::class]);
    }

    protected function setUp(): void
    {
        if (! interface_exists(TenantStamp::class)) {
            $this->markTestSkipped('Embedded mode requires padosoft/laravel-flow 3.2.');
        }

        parent::setUp();

        HostTenantContext::set(null);
        $this->allowAll();
    }

    protected function tearDown(): void
    {
        HostTenantContext::set(null);

        parent::tearDown();
    }

    #[Test]
    public function owned_mode_stays_the_default_and_reads_are_not_tenant_scoped(): void
    {
        config()->set('laravel-flow.persistence.mode', 'owned');
        $this->app->forgetInstance(FlowStore::class);
        $this->app->forgetInstance(TenantStamp::class);

        $this->seedRun('shared', $this->validGraph(), ['t' => ['status' => 'succeeded'], 'a' => ['status' => 'failed']]);

        $this->getJson(route('flow-studio.runs.show', 'shared'))
            ->assertOk()
            ->assertJsonPath('id', 'shared');
    }

    #[Test]
    public function run_reads_go_through_the_host_flow_store(): void
    {
        $inner = $this->app->make(FlowStore::class);
        $store = new RecordingFlowStore($inner);
        $this->app->instance(FlowStore::class, $store);
        $this->app->forgetInstance(RunRepository::class);
        $this->app->forgetInstance(RunNodeRepository::class);

        $this->asTenant('acme', function (): void {
            $this->seedRun('r-acme', $this->validGraph(), ['t' => ['status' => 'succeeded'], 'a' => ['status' => 'failed']]);
        });

        $this->withHeader('X-Tenant', 'acme')
            ->getJson(route('flow-studio.runs.show', 'r-acme'))
            ->assertOk()
            ->assertJsonPath('id', 'r-acme')
            ->assertJsonPath('nodes.1.status', 'failed');

        $this->assertContains('runs', $store->reads);
        $this->assertContains('runNodes', $store->reads);
    }

    #[Test]
    public function a_host_mapped_store_is_the_source_of_the_run_view(): void
    {
        $store = new HostMappedFlowStore;
        $store->put('acme', [
            'id' => 'host-1',
            'definition_name' => 'rimborsi',
            'definition_version' => 1,
            'status' => 'failed',
            'graph' => $this->validGraph(),
            'started_at' => '2026-01-01 10:00:00',
            'finished_at' => '2026-01-01 10:00:02',
            'duration_ms' => 1900,
        ], [
            ['run_id' => 'host-1', 'node_id' => 't', 'node_type' => 'test.trigger', 'status' => 'succeeded', 'attempts' => 1, 'sequence' => 1],
            ['run_id' => 'host-1', 'node_id' => 'a', 'node_type' => 'test.action', 'status' => 'failed', 'attempts' => 2, 'sequence' => 2, 'error_message' => 'host failure'],
        ]);
        $this->bindHostStore($store);

        $this->assertSame(0, DB::table('flow_runs')->count());

        $this->withHeader('X-Tenant', 'acme')
            ->getJson(route('flow-studio.runs.show', 'host-1'))
            ->assertOk()
            ->assertJsonPath('id', 'host-1')
            ->assertJsonPath('nodes.1.error', 'host failure');

        $this->withHeader('X-Tenant', 'globex')
            ->getJson(route('flow-studio.runs.show', 'host-1'))
            ->assertNotFound();
    }

    #[Test]
    public function the_current_tenant_cannot_read_another_tenants_run(): void
    {
        $this->asTenant('acme', function (): void {
            $this->seedRun('r-acme', $this->validGraph(), [
                't' => ['status' => 'succeeded'],
                'a' => ['status' => 'failed', 'error_message' => 'acme-secret'],
            ]);
        });
        $this->asTenant('globex', function (): void {
            $this->seedRun('r-globex', $this->validGraph(), [
                't' => ['status' => 'succeeded'],
                'a' => ['status' => 'failed', 'error_message' => 'globex-secret'],
            ]);
        });

        $this->withHeader('X-Tenant', 'acme')
            ->getJson(route('flow-studio.runs.show', 'r-acme'))
            ->assertOk()
            ->assertJsonPath('id', 'r-acme');

        $cross = $this->withHeader('X-Tenant', 'acme')
            ->getJson(route('flow-studio.runs.show', 'r-globex'))
            ->assertNotFound();

        $this->assertStringNotContainsString('globex-secret', (string) $cross->getContent());

        $this->withHeader('X-Tenant', 'globex')
            ->getJson(route('flow-studio.runs.show', 'r-globex'))
            ->assertOk()
            ->assertJsonPath('nodes.1.error', 'globex-secret');
    }

    #[Test]
    public function a_request_without_a_tenant_sees_no_embedded_run(): void
    {
        $this->asTenant('acme', function (): void {
            $this->seedRun('r-acme', $this->validGraph(), ['t' => ['status' => 'succeeded']]);
        });

        $this->getJson(route('flow-studio.runs.show', 'r-acme'))->assertNotFound();
    }

    #[Test]
    public function retry_and_rerun_stay_inside_the_current_tenant(): void
    {
        $this->seedDefinition('rimborsi', published: 1);

        $acmeRun = $this->asTenant('acme', function (): string {
            return $this->app->make(FlowEngine::class)->runDefinition('rimborsi', 1, [])->runId;
        });
        $globexRun = $this->asTenant('globex', function (): string {
            return $this->app->make(FlowEngine::class)->runDefinition('rimborsi', 1, [])->runId;
        });

        $this->withHeader('X-Tenant', 'acme')
            ->postJson(route('flow-studio.runs.retry', $globexRun))
            ->assertNotFound();
        $this->withHeader('X-Tenant', 'acme')
            ->postJson(route('flow-studio.runs.nodes.rerun', [$globexRun, 'a']))
            ->assertNotFound();

        $retry = $this->withHeader('X-Tenant', 'acme')
            ->postJson(route('flow-studio.runs.retry', $acmeRun))
            ->assertStatus(202);

        $newId = (string) $retry->json('runId');
        $this->assertNotSame($acmeRun, $newId);

        $this->withHeader('X-Tenant', 'acme')
            ->getJson(route('flow-studio.runs.show', $newId))
            ->assertOk();
        $this->withHeader('X-Tenant', 'globex')
            ->getJson(route('flow-studio.runs.show', $newId))
            ->assertNotFound();

        $this->assertSame('acme', DB::table('flow_runs')->where('id', $newId)->value('org_id'));
        $this->assertSame('globex', DB::table('flow_runs')->where('id', $globexRun)->value('org_id'));
    }

    #[Test]
    public function cancel_and_host_gate_resume_do_not_cross_tenants(): void
    {
        $this->seedDefinition('rimborsi', published: 1);

        $globexRun = $this->asTenant('globex', function (): string {
            return $this->app->make(FlowEngine::class)->runDefinition('rimborsi', 1, [])->runId;
        });

        HostTenantContext::set('acme');
        $engine = $this->app->make(FlowEngine::class);

        try {
            $engine->cancelRun($globexRun);
            $this->fail('cancelRun must not see another tenant\'s run.');
        } catch (FlowExecutionException $e) {
            $this->assertStringContainsString('was not found', $e->getMessage());
        }

        try {
            $engine->resumeFromHostGate($globexRun, 'a', [], true);
            $this->fail('resumeFromHostGate must not see another tenant\'s run.');
        } catch (FlowExecutionException $e) {
            $this->assertStringContainsString('was not found', $e->getMessage());
        }

        $this->assertSame('succeeded', DB::table('flow_runs')->where('id', $globexRun)->value('status'));
    }

    #[Test]
    public function the_studio_does_not_expose_cancel_resume_or_approval_routes(): void
    {
        $names = [];

        foreach (app('router')->getRoutes() as $route) {
            $name = (string) $route->getName();
            if (str_starts_with($name, 'flow-studio.')) {
                $names[] = $name;
            }
        }

        foreach ($names as $name) {
            $this->assertDoesNotMatchRegularExpression('/cancel|resume|approv|reject/', $name);
        }
    }

    /**
     * @template T
     *
     * @param  callable(): T  $callback
     * @return T
     */
    private function asTenant(string $tenantId, callable $callback): mixed
    {
        HostTenantContext::set($tenantId);

        try {
            return $callback();
        } finally {
            HostTenantContext::set(null);
        }
    }

    private function bindHostStore(FlowStore $store): void
    {
        $this->app->instance(FlowStore::class, $store);
        $this->app->forgetInstance(RunRepository::class);
        $this->app->forgetInstance(RunNodeRepository::class);
    }
}
