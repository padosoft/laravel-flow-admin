<?php

declare(strict_types=1);

namespace Workbench\Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Cache;
use Padosoft\LaravelFlow\Contracts\DefinitionRepository;
use Padosoft\LaravelFlow\FlowEngine;
use Padosoft\LaravelFlow\Graph\GraphSerializer;

/**
 * Demo data: `rimborsi` (trigger → decide, published v1), `conflitto` (same
 * graph, for the stale-draft scenario) and `avvisi` (… → notify that fails),
 * run once so the demo has a real failed run to open and retry.
 */
final class StudioDemoSeeder extends Seeder
{
    public function run(DefinitionRepository $definitions, FlowEngine $engine, GraphSerializer $serializer): void
    {
        $base = [
            ['id' => 't', 'type' => 'demo.trigger', 'config' => [], 'position' => ['x' => 0, 'y' => 0]],
            ['id' => 'decide', 'type' => 'demo.decide', 'config' => ['answer' => 'si'], 'position' => ['x' => 320, 'y' => 0]],
        ];
        $wire = ['sourceNodeId' => 't', 'sourcePortKey' => 'out', 'targetNodeId' => 'decide', 'targetPortKey' => 'in'];

        foreach (['rimborsi', 'conflitto'] as $name) {
            $draft = $definitions->createDraft($name, $serializer->fromArray($this->envelope($base, [$wire])));
            $definitions->publish($name, $draft->version);
        }

        $notify = ['id' => 'notify', 'type' => 'demo.notify', 'config' => ['fail' => true], 'position' => ['x' => 640, 'y' => 0]];
        $draft = $definitions->createDraft('avvisi', $serializer->fromArray($this->envelope(
            [...$base, $notify],
            [$wire, ['sourceNodeId' => 'decide', 'sourcePortKey' => 'si', 'targetNodeId' => 'notify', 'targetPortKey' => 'in']],
        )));
        $definitions->publish('avvisi', $draft->version);

        $result = $engine->runDefinition('avvisi', $draft->version, ['richiesta' => 'R-1']);
        Cache::forever('studio-demo.failed-run', $result->runId);
    }

    /**
     * @param  list<array<string, mixed>>  $nodes
     * @param  list<array<string, string>>  $connections
     * @return array<string, mixed>
     */
    private function envelope(array $nodes, array $connections): array
    {
        return ['schema_version' => 1, 'kind' => 'laravel-flow', 'metadata' => [], 'nodes' => $nodes, 'connections' => $connections];
    }
}
