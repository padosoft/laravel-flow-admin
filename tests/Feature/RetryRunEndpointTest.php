<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Tests\Feature;

use Illuminate\Foundation\Auth\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Padosoft\LaravelFlow\Exceptions\FlowExecutionException;
use Padosoft\LaravelFlowStudio\Contracts\StudioAuthorizer;
use Padosoft\LaravelFlowStudio\Tests\TestCase;
use PHPUnit\Framework\Attributes\Test;

final class RetryRunEndpointTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seedRun('r1', $this->validGraph(), ['t' => ['status' => 'succeeded'], 'a' => ['status' => 'failed']]);
    }

    #[Test]
    public function it_retries_from_a_node_passing_the_actor(): void
    {
        $engine = $this->fakeEngine();
        $this->allowAll(actor: ['type' => 'user', 'id' => '7']);

        $this->postJson(route('flow-studio.runs.retry', 'r1'), ['fromNodeId' => 'a'])
            ->assertStatus(202)
            ->assertExactJson(['runId' => 'r2']);

        $this->assertSame([['retryRun', 'r1', 'a', ['type' => 'user', 'id' => '7']]], $engine->calls);
    }

    #[Test]
    public function a_run_the_core_cannot_retry_yet_is_a_409_with_the_core_message(): void
    {
        $engine = $this->fakeEngine();
        $engine->retryThrows = new FlowExecutionException('Only a finished run can be retried.');
        $this->allowAll();

        $this->postJson(route('flow-studio.runs.retry', 'r1'), [])
            ->assertStatus(409)
            ->assertExactJson(['message' => 'Only a finished run can be retried.']);
        $this->postJson(route('flow-studio.runs.nodes.rerun', ['r1', 'a']), [])->assertStatus(409);
    }

    #[Test]
    public function retry_and_rerun_share_a_named_throttle(): void
    {
        $this->fakeEngine();
        $this->allowAll();

        for ($i = 0; $i < 5; $i++) {
            $this->postJson(route('flow-studio.runs.retry', 'r1'), [])->assertStatus(202);
            $this->postJson(route('flow-studio.runs.nodes.rerun', ['r1', 'a']), [])->assertStatus(202);
        }

        $this->postJson(route('flow-studio.runs.retry', 'r1'), [])->assertStatus(429);
        $this->postJson(route('flow-studio.runs.nodes.rerun', ['r1', 'a']), [])->assertStatus(429);
        $this->assertContains('throttle:flow-studio-retry', app('router')->getRoutes()->getByName('flow-studio.runs.retry')->gatherMiddleware());
    }

    #[Test]
    public function it_retries_the_whole_run_without_from_node(): void
    {
        $engine = $this->fakeEngine();
        $this->allowAll();

        $this->postJson(route('flow-studio.runs.retry', 'r1'))->assertStatus(202);

        $this->assertNull($engine->calls[0][2]);
    }

    #[Test]
    public function it_reruns_a_single_node(): void
    {
        $engine = $this->fakeEngine();
        $this->allowAll(actor: ['type' => 'user', 'id' => '7']);

        $this->postJson(route('flow-studio.runs.nodes.rerun', ['r1', 'a']))
            ->assertStatus(202)
            ->assertExactJson(['runId' => 'r3']);

        $this->assertSame([['rerunNode', 'r1', 'a', ['type' => 'user', 'id' => '7']]], $engine->calls);
    }

    #[Test]
    public function it_rejects_a_from_node_id_not_in_the_run_graph_with_422(): void
    {
        $engine = $this->fakeEngine();
        $this->allowAll();

        $this->postJson(route('flow-studio.runs.retry', 'r1'), ['fromNodeId' => 'ghost'])->assertStatus(422)->assertJsonPath('errors.0.path', 'fromNodeId');
        $this->postJson(route('flow-studio.runs.nodes.rerun', ['r1', 'ghost']))->assertStatus(422);

        $this->assertSame([], $engine->calls);
    }

    #[Test]
    public function it_denies_retry_and_rerun_when_retry_is_false(): void
    {
        $engine = $this->fakeEngine();
        $this->allowAll(deny: ['retry']);

        $this->postJson(route('flow-studio.runs.retry', 'r1'))->assertForbidden();
        $this->postJson(route('flow-studio.runs.nodes.rerun', ['r1', 'a']))->assertForbidden();

        $this->assertSame([], $engine->calls);
    }

    #[Test]
    public function it_is_404_for_an_unknown_run(): void
    {
        $this->fakeEngine();
        $this->allowAll();

        $this->postJson(route('flow-studio.runs.retry', 'nope'))->assertNotFound();
    }

    #[Test]
    public function without_resolves_actor_the_actor_is_the_authenticated_user(): void
    {
        $engine = $this->fakeEngine();
        $this->app->instance(StudioAuthorizer::class, new class implements StudioAuthorizer
        {
            public function viewCatalog(Request $r): bool
            {
                return true;
            }

            public function viewDefinition(Request $r, string $d): bool
            {
                return true;
            }

            public function saveDraft(Request $r, string $d): bool
            {
                return true;
            }

            public function publish(Request $r, string $d): bool
            {
                return true;
            }

            public function dryRun(Request $r, string $d): bool
            {
                return true;
            }

            public function viewRun(Request $r, string $d): bool
            {
                return true;
            }

            public function retry(Request $r, string $d): bool
            {
                return true;
            }
        });
        $user = new User;
        $user->forceFill(['id' => 42]);

        $this->actingAs($user)->postJson(route('flow-studio.runs.retry', 'r1'))->assertStatus(202);

        $this->assertSame(['type' => 'user', 'id' => '42'], $engine->calls[0][3]);
    }
}
