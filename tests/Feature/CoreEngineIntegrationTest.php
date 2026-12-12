<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Padosoft\LaravelFlow\FlowEngine;
use Padosoft\LaravelFlowStudio\Tests\TestCase;
use PHPUnit\Framework\Attributes\Test;

/**
 * End-to-end through the real core engine (no FlowEngineGateway fake).
 * Needs padosoft/laravel-flow 3.0 (dryRunDefinition, retryRun, rerunNode);
 * marked incomplete while the path repository still points at a 2.x core.
 */
final class CoreEngineIntegrationTest extends TestCase
{
    use RefreshDatabase;

    protected function defineEnvironment($app): void
    {
        $app['config']->set('laravel-flow.persistence.enabled', true);
    }

    private function requireCore3(string $method): void
    {
        if (! method_exists(FlowEngine::class, $method)) {
            $this->markTestIncomplete("Core 3.0 FlowEngine::{$method}() not available yet.");
        }
    }

    #[Test]
    public function dry_run_executes_the_latest_draft_through_the_core(): void
    {
        $this->requireCore3('dryRunDefinition');
        $this->allowAll();
        $this->seedDefinition('ferie', published: 1, draft: 2);

        $this->postJson(route('flow-studio.definitions.dry-run', 'ferie'), ['input' => []])
            ->assertOk()
            ->assertJsonPath('result.nodeStates.t', 'succeeded')
            ->assertJsonPath('result.nodeStates.a', 'succeeded');
    }

    #[Test]
    public function dry_run_of_a_published_version_goes_through_dry_run_definition(): void
    {
        $this->requireCore3('dryRunDefinition');
        $this->allowAll();
        $this->seedDefinition('ferie', published: 1);

        $this->postJson(route('flow-studio.definitions.dry-run', 'ferie'), ['input' => [], 'version' => 1])
            ->assertOk()
            ->assertJsonPath('result.nodeStates.a', 'succeeded');
    }

    #[Test]
    public function retry_and_rerun_create_a_new_run_through_the_core(): void
    {
        $this->requireCore3('retryRun');
        $this->allowAll();
        $this->seedDefinition('ferie', published: 1);
        /** @var FlowEngine $engine */
        $engine = $this->app->make(FlowEngine::class);
        $result = $engine->runDefinition('ferie', 1, []);

        $retry = $this->postJson(route('flow-studio.runs.retry', $result->runId))->assertStatus(202);
        $this->assertNotSame($result->runId, $retry->json('runId'));

        $rerun = $this->postJson(route('flow-studio.runs.nodes.rerun', [$result->runId, 'a']))->assertStatus(202);
        $this->assertNotSame($result->runId, $rerun->json('runId'));

        $this->getJson(route('flow-studio.runs.show', $result->runId))->assertOk()->assertJsonPath('path', ['t', 'a']);
    }
}
