<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Padosoft\LaravelFlow\Executor\GraphRunResult;
use Padosoft\LaravelFlow\Executor\State\NodeState;
use Padosoft\LaravelFlow\Executor\State\RunState;
use Padosoft\LaravelFlowStudio\Tests\TestCase;
use PHPUnit\Framework\Attributes\Test;

final class DryRunEndpointTest extends TestCase
{
    use RefreshDatabase;

    #[Test]
    public function it_dry_runs_the_latest_draft_and_serialises_the_result(): void
    {
        $this->allowAll();
        $engine = $this->fakeEngine();
        $engine->dryRunResult = new GraphRunResult('dry-9', RunState::Failed,
            ['n1' => NodeState::Succeeded, 'n2' => NodeState::Failed], ['n1' => ['ok' => true]], ['n2' => 'boom']);
        $this->seedDefinition('rimborsi', published: 1, draft: 2);

        $this->postJson(route('flow-studio.definitions.dry-run', 'rimborsi'), ['input' => ['richiesta_id' => 9]])
            ->assertOk()
            ->assertExactJson(['result' => [
                'runId' => 'dry-9',
                'state' => 'failed',
                'nodeStates' => ['n1' => 'succeeded', 'n2' => 'failed'],
                'nodeOutputs' => ['n1' => ['ok' => true]],
                'errors' => ['n2' => 'boom'],
            ]]);

        $this->assertSame([['dryRunDefinition', 'rimborsi', 2, ['richiesta_id' => 9]]], $engine->calls);
    }

    #[Test]
    public function without_a_version_it_runs_the_current_version_even_after_a_publish(): void
    {
        $this->allowAll();
        $engine = $this->fakeEngine();
        // drafts v1..v3, v3 published: v1 and v2 stay `draft` in the core.
        $this->seedDefinition('rimborsi', published: 3);

        $this->postJson(route('flow-studio.definitions.dry-run', 'rimborsi'), ['input' => []])->assertOk();

        $this->assertSame(3, $engine->calls[0][2]);
    }

    #[Test]
    public function it_dry_runs_an_explicit_version(): void
    {
        $this->allowAll();
        $engine = $this->fakeEngine();
        $this->seedDefinition('rimborsi', published: 1, draft: 2);

        $this->postJson(route('flow-studio.definitions.dry-run', 'rimborsi'), ['input' => [], 'version' => 1])->assertOk();

        $this->assertSame(1, $engine->calls[0][2]);
    }

    #[Test]
    public function it_redacts_dry_run_outputs_with_the_core_payload_redactor(): void
    {
        $this->allowAll();
        $engine = $this->fakeEngine();
        $engine->dryRunResult = new GraphRunResult('dry-1', RunState::Succeeded, ['n1' => NodeState::Succeeded], ['n1' => ['password' => 'hunter2', 'name' => 'x']], []);
        $this->seedDefinition('rimborsi', draft: 1);

        $response = $this->postJson(route('flow-studio.definitions.dry-run', 'rimborsi'), ['input' => []])->assertOk();

        $this->assertNotSame('hunter2', $response->json('result.nodeOutputs.n1.password'));
        $this->assertSame('x', $response->json('result.nodeOutputs.n1.name'));
    }

    #[Test]
    public function it_returns_empty_maps_as_json_objects(): void
    {
        $this->allowAll();
        $engine = $this->fakeEngine();
        $engine->dryRunResult = new GraphRunResult('dry-1', RunState::Succeeded, [], [], []);
        $this->seedDefinition('rimborsi', draft: 1);

        $body = (string) $this->postJson(route('flow-studio.definitions.dry-run', 'rimborsi'), ['input' => []])->getContent();

        $this->assertStringContainsString('"errors":{}', $body);
        $this->assertStringContainsString('"nodeStates":{}', $body);
    }

    #[Test]
    public function it_is_404_for_an_unknown_definition(): void
    {
        $this->allowAll();
        $this->fakeEngine();

        $this->postJson(route('flow-studio.definitions.dry-run', 'nope'), ['input' => []])->assertNotFound();
    }

    #[Test]
    public function it_denies_dry_run_when_dry_run_is_false(): void
    {
        $this->allowAll(deny: ['dryRun']);
        $engine = $this->fakeEngine();
        $this->seedDefinition('rimborsi', draft: 1);

        $this->postJson(route('flow-studio.definitions.dry-run', 'rimborsi'), ['input' => []])->assertForbidden();

        $this->assertSame([], $engine->calls);
    }

    #[Test]
    public function it_throttles_dry_run(): void
    {
        $this->allowAll();
        $this->fakeEngine();
        $this->seedDefinition('rimborsi', draft: 1);

        for ($i = 0; $i < 30; $i++) {
            $this->postJson(route('flow-studio.definitions.dry-run', 'rimborsi'), ['input' => []])->assertOk();
        }

        $this->postJson(route('flow-studio.definitions.dry-run', 'rimborsi'), ['input' => []])->assertStatus(429);
        $this->assertContains('throttle:flow-studio-dry-run', app('router')->getRoutes()->getByName('flow-studio.definitions.dry-run')->gatherMiddleware());
    }
}
