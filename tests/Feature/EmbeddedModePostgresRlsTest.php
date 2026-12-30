<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Padosoft\LaravelFlow\Contracts\TenantStamp;
use Padosoft\LaravelFlow\FlowEngine;
use Padosoft\LaravelFlowStudio\Support\CoreRunReader;
use Padosoft\LaravelFlowStudio\Tests\Support\HostTenantContext;
use Padosoft\LaravelFlowStudio\Tests\Support\HostTenantMiddleware;
use Padosoft\LaravelFlowStudio\Tests\TestCase;
use PHPUnit\Framework\Attributes\Test;

/**
 * Embedded Studio reads and retries under PostgreSQL row security.
 * Runs only when LARAVEL_FLOW_ADMIN_PGSQL=1 and the app role cannot bypass RLS.
 */
final class EmbeddedModePostgresRlsTest extends TestCase
{
    use RefreshDatabase;

    protected function defineEnvironment($app): void
    {
        if (! $this->pgsqlEnabled()) {
            return;
        }

        $app['config']->set('database.default', 'pgsql');
        $app['config']->set('database.connections.pgsql', [
            'driver' => 'pgsql',
            'host' => env('DB_HOST', '127.0.0.1'),
            'port' => env('DB_PORT', '5432'),
            'database' => env('DB_DATABASE', 'flow_admin'),
            'username' => env('DB_USERNAME', 'flow_app'),
            'password' => env('DB_PASSWORD', 'flow_app'),
            'charset' => 'utf8',
            'prefix' => '',
            'search_path' => 'public',
            'sslmode' => 'prefer',
        ]);
        $app['config']->set('laravel-flow.persistence.enabled', true);
        $app['config']->set('laravel-flow.persistence.mode', 'embedded');
        $app['config']->set('laravel-flow.persistence.tenant_key', 'org_id');
        $app['config']->set('laravel-flow.default_storage', 'pgsql');
        $app['config']->set('flow-studio.middleware', ['api', HostTenantMiddleware::class]);
    }

    protected function setUp(): void
    {
        if (! $this->pgsqlEnabled()) {
            $this->markTestSkipped('PostgreSQL RLS tests need LARAVEL_FLOW_ADMIN_PGSQL=1.');
        }

        if (! interface_exists(TenantStamp::class)) {
            $this->markTestSkipped('Embedded mode requires padosoft/laravel-flow 3.2.');
        }

        parent::setUp();

        $this->enableRowSecurity();
        HostTenantContext::set(null);
        $this->allowAll();
    }

    protected function tearDown(): void
    {
        if ($this->pgsqlEnabled() && interface_exists(TenantStamp::class) && $this->app !== null) {
            HostTenantContext::set(null);
            $this->dropRowSecurity();
        }

        parent::tearDown();
    }

    #[Test]
    public function the_app_role_cannot_bypass_row_security(): void
    {
        $row = DB::selectOne('select rolbypassrls, rolsuper from pg_roles where rolname = current_user');

        $this->assertFalse((bool) ($row->rolbypassrls ?? true));
        $this->assertFalse((bool) ($row->rolsuper ?? true));
    }

    #[Test]
    public function rls_hides_another_tenants_run_from_the_studio(): void
    {
        $this->seedDefinition('rimborsi', published: 1);

        HostTenantContext::set('acme');
        DB::statement("select set_config('app.current_tenant', 'acme', false)");
        $acme = $this->app->make(FlowEngine::class)->runDefinition('rimborsi', 1, [])->runId;

        HostTenantContext::set('globex');
        DB::statement("select set_config('app.current_tenant', 'globex', false)");
        $globex = $this->app->make(FlowEngine::class)->runDefinition('rimborsi', 1, [])->runId;

        HostTenantContext::set(null);
        DB::statement("select set_config('app.current_tenant', '', false)");

        $this->withHeader('X-Tenant', 'acme')
            ->getJson(route('flow-studio.runs.show', $acme))
            ->assertOk()
            ->assertJsonPath('id', $acme);

        $this->withHeader('X-Tenant', 'acme')
            ->getJson(route('flow-studio.runs.show', $globex))
            ->assertNotFound();

        $this->withHeader('X-Tenant', 'acme')
            ->postJson(route('flow-studio.runs.retry', $globex))
            ->assertNotFound();

        $this->withHeader('X-Tenant', 'globex')
            ->getJson(route('flow-studio.runs.show', $globex))
            ->assertOk();
    }

    #[Test]
    public function without_the_tenant_guc_force_rls_hides_every_run(): void
    {
        $this->seedDefinition('rimborsi', published: 1);

        HostTenantContext::set('acme');
        DB::statement("select set_config('app.current_tenant', 'acme', false)");
        $runId = $this->app->make(FlowEngine::class)->runDefinition('rimborsi', 1, [])->runId;
        HostTenantContext::set(null);
        DB::statement("select set_config('app.current_tenant', '', false)");

        // Stamp alone is not enough: FORCE RLS still hides the row when the GUC is empty.
        HostTenantContext::set('acme');
        DB::statement("select set_config('app.current_tenant', '', false)");
        $this->assertNull($this->app->make(CoreRunReader::class)->run($runId));
    }

    private function pgsqlEnabled(): bool
    {
        return getenv('LARAVEL_FLOW_ADMIN_PGSQL') === '1';
    }

    private function enableRowSecurity(): void
    {
        foreach (['flow_runs', 'flow_run_nodes'] as $table) {
            DB::statement("alter table {$table} enable row level security");
            DB::statement("alter table {$table} force row level security");
            DB::statement("drop policy if exists {$table}_tenant on {$table}");
            DB::statement(
                "create policy {$table}_tenant on {$table} using (org_id = nullif(current_setting('app.current_tenant', true), '')) with check (org_id = nullif(current_setting('app.current_tenant', true), ''))",
            );
        }
    }

    private function dropRowSecurity(): void
    {
        foreach (['flow_runs', 'flow_run_nodes'] as $table) {
            DB::statement("drop policy if exists {$table}_tenant on {$table}");
            DB::statement("alter table {$table} no force row level security");
            DB::statement("alter table {$table} disable row level security");
        }
    }
}
