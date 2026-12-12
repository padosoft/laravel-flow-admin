<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Padosoft\LaravelFlowStudio\Contracts\RunNodePresenter;
use Padosoft\LaravelFlowStudio\Schema\NodeCategory;
use Padosoft\LaravelFlowStudio\Tests\Support\Schemas;
use Padosoft\LaravelFlowStudio\Tests\TestCase;
use PHPUnit\Framework\Attributes\Test;

final class ShowRunEndpointTest extends TestCase
{
    use RefreshDatabase;

    /**
     * @return array<string, mixed>
     */
    private function graphWithX(): array
    {
        $g = $this->validGraph();
        $g['nodes'][] = ['id' => 'x', 'type' => 'test.action', 'config' => [], 'position' => null];
        $g['connections'][] = ['sourceNodeId' => 'a', 'sourcePortKey' => 'out', 'targetNodeId' => 'x', 'targetPortKey' => 'in'];

        return $g;
    }

    /**
     * @return array<string, array<string, mixed>>
     */
    private function nodes(): array
    {
        return [
            't' => ['node_type' => 'test.trigger', 'status' => 'succeeded', 'started_at' => '2026-01-01 10:00:00', 'finished_at' => '2026-01-01 10:00:00', 'duration_ms' => 12, 'outputs' => ['out' => []]],
            'a' => ['status' => 'succeeded', 'started_at' => '2026-01-01 10:00:01', 'duration_ms' => 1900, 'outputs' => ['out' => ['ok' => true]]],
            'x' => ['status' => 'failed', 'started_at' => '2026-01-01 10:00:02', 'duration_ms' => 40, 'attempts' => 3, 'error_message' => 'SMTP down'],
        ];
    }

    #[Test]
    public function it_returns_the_run_view(): void
    {
        $this->allowAll();
        $this->bindCatalog([Schemas::make(type: 'test.action', category: NodeCategory::Action)]);
        $this->seedRun('r1', $this->graphWithX(), $this->nodes());

        $this->getJson(route('flow-studio.runs.show', 'r1'))
            ->assertOk()
            ->assertJsonPath('id', 'r1')
            ->assertJsonPath('status', 'failed')
            ->assertJsonPath('definitionName', 'rimborsi')
            ->assertJsonPath('version', 1)
            ->assertJsonPath('path', ['t', 'a', 'x'])
            ->assertJsonPath('nodes.2.id', 'x')
            ->assertJsonPath('nodes.2.status', 'failed')
            ->assertJsonPath('nodes.2.error', 'SMTP down')
            ->assertJsonPath('nodes.2.attempts', 3)
            ->assertJsonPath('nodes.2.category', 'action')
            ->assertJsonPath('nodes.2.label', 'Demo')
            ->assertJsonPath('nodes.0.category', null)
            ->assertJsonPath('nodes.0.label', 'test.trigger')
            ->assertJsonPath('nodes.1.durationMs', 1900)
            ->assertJsonPath('can.retry', true)
            ->assertJsonCount(2, 'pathConnections')
            ->assertJsonStructure(['id', 'status', 'definitionName', 'version', 'startedAt', 'finishedAt', 'nodes' => [['id', 'type', 'category', 'status', 'startedAt', 'durationMs']], 'path', 'graph', 'can']);
    }

    #[Test]
    public function run_path_uses_run_graph_snapshot_not_latest_draft(): void
    {
        $this->allowAll();
        $this->seedRun('r1', $this->graphWithX(), $this->nodes());
        $this->seedDefinition('rimborsi', published: 1, draft: 2);

        $this->getJson(route('flow-studio.runs.show', 'r1'))
            ->assertJsonPath('graph.nodes.2.id', 'x')
            ->assertJsonCount(3, 'nodes');
    }

    #[Test]
    public function it_falls_back_to_the_repository_version_when_the_run_has_no_graph_snapshot(): void
    {
        $this->allowAll();
        $this->seedDefinition('rimborsi', draft: 2, graph: $this->graphWithX());
        $this->seedRun('r1', null, $this->nodes(), version: 2);

        $this->getJson(route('flow-studio.runs.show', 'r1'))->assertOk()->assertJsonPath('graph.nodes.2.id', 'x');
    }

    #[Test]
    public function nodes_never_reached_are_listed_as_pending(): void
    {
        $this->allowAll();
        $nodes = $this->nodes();
        unset($nodes['x']);
        $this->seedRun('r1', $this->graphWithX(), $nodes);

        $this->getJson(route('flow-studio.runs.show', 'r1'))
            ->assertJsonPath('nodes.2.id', 'x')
            ->assertJsonPath('nodes.2.status', 'pending')
            ->assertJsonPath('path', ['t', 'a']);
    }

    #[Test]
    public function core_statuses_outside_the_contract_vocabulary_are_mapped(): void
    {
        $this->allowAll();
        $nodes = $this->nodes();
        $nodes['x']['status'] = 'dead_letter';
        $nodes['a']['status'] = 'paused';
        $this->seedRun('r1', $this->graphWithX(), $nodes);

        $this->getJson(route('flow-studio.runs.show', 'r1'))
            ->assertJsonPath('nodes.1.status', 'waiting')
            ->assertJsonPath('nodes.1.rawStatus', 'paused')
            ->assertJsonPath('nodes.2.status', 'failed')
            ->assertJsonPath('nodes.2.rawStatus', 'dead_letter');
    }

    #[Test]
    public function it_truncates_and_redacts_node_output(): void
    {
        $this->allowAll();
        config()->set('flow-studio.output_preview_bytes', 64);
        $nodes = $this->nodes();
        $nodes['a']['outputs'] = ['password' => 'hunter2', 'a' => str_repeat('x', 30), 'b' => str_repeat('y', 30), 'c' => str_repeat('z', 30)];
        $this->seedRun('r1', $this->graphWithX(), $nodes);

        $response = $this->getJson(route('flow-studio.runs.show', 'r1'));

        $this->assertTrue($response->json('nodes.1.output._truncated'));
        $this->assertArrayNotHasKey('c', $response->json('nodes.1.output'));
        $this->assertStringNotContainsString('hunter2', (string) $response->getContent());
    }

    #[Test]
    public function the_presenter_sanitises_each_node(): void
    {
        $this->allowAll();
        $this->app->instance(RunNodePresenter::class, new class implements RunNodePresenter
        {
            public function present(string $nodeType, array $node): array
            {
                if ($nodeType === 'test.action') {
                    unset($node['output']);
                    $node['summary'] = 'Yes: team covered';
                    $node['operationId'] = 'op-1';
                }

                return $node;
            }
        });
        $this->seedRun('r1', $this->graphWithX(), $this->nodes());

        $response = $this->getJson(route('flow-studio.runs.show', 'r1'))
            ->assertJsonPath('nodes.1.summary', 'Yes: team covered')
            ->assertJsonPath('nodes.1.operationId', 'op-1');

        $this->assertArrayNotHasKey('output', $response->json('nodes.1'));
    }

    #[Test]
    public function the_run_graph_is_redacted_of_write_only_config(): void
    {
        $this->allowAll();
        $this->bindCatalog([Schemas::make(type: 'test.action', configSchema: ['type' => 'object', 'properties' => ['token' => ['type' => 'string', 'writeOnly' => true]]])]);
        $g = $this->graphWithX();
        $g['nodes'][1]['config'] = ['token' => 's3cr3t'];
        $this->seedRun('r1', $g, $this->nodes());

        $this->assertStringNotContainsString('s3cr3t', (string) $this->getJson(route('flow-studio.runs.show', 'r1'))->getContent());
    }

    #[Test]
    public function can_retry_reflects_the_authorizer(): void
    {
        $this->allowAll(deny: ['retry']);
        $this->seedRun('r1', $this->graphWithX(), $this->nodes());

        $this->getJson(route('flow-studio.runs.show', 'r1'))->assertOk()->assertJsonPath('can.retry', false);
    }

    #[Test]
    public function it_is_404_for_an_unknown_run_and_403_when_view_run_is_false(): void
    {
        $this->allowAll();
        $this->getJson(route('flow-studio.runs.show', 'nope'))->assertNotFound()->assertJsonStructure(['message']);

        $this->allowAll(deny: ['viewRun']);
        $this->seedRun('r1', $this->graphWithX(), $this->nodes());
        $this->getJson(route('flow-studio.runs.show', 'r1'))->assertForbidden();
    }
}
