<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Tests;

use Orchestra\Testbench\TestCase as Orchestra;
use Padosoft\LaravelFlow\Contracts\DefinitionRepository;
use Padosoft\LaravelFlow\Contracts\RunNodeRepository;
use Padosoft\LaravelFlow\Contracts\RunRepository;
use Padosoft\LaravelFlow\Graph\GraphSerializer;
use Padosoft\LaravelFlow\Graph\StoredDefinition;
use Padosoft\LaravelFlow\LaravelFlowServiceProvider;
use Padosoft\LaravelFlow\Node\NodeRegistry;
use Padosoft\LaravelFlowStudio\Contracts\NodeCatalog;
use Padosoft\LaravelFlowStudio\Contracts\StudioAuthorizer;
use Padosoft\LaravelFlowStudio\FlowStudioServiceProvider;
use Padosoft\LaravelFlowStudio\Schema\NodeTypeSchema;
use Padosoft\LaravelFlowStudio\Support\FlowEngineGateway;
use Padosoft\LaravelFlowStudio\Tests\Stubs\DemoActionNode;
use Padosoft\LaravelFlowStudio\Tests\Stubs\DemoTriggerNode;
use Padosoft\LaravelFlowStudio\Tests\Support\FakeEngineGateway;
use Padosoft\LaravelFlowStudio\Tests\Support\RecordingAuthorizer;
use Padosoft\LaravelFlowStudio\Tests\Support\RecordingCatalog;

abstract class TestCase extends Orchestra
{
    /**
     * @return list<class-string>
     */
    protected function getPackageProviders($app): array
    {
        return [LaravelFlowServiceProvider::class, FlowStudioServiceProvider::class];
    }

    protected function defineDatabaseMigrations(): void
    {
        $this->loadMigrationsFrom(dirname((string) (new \ReflectionClass(LaravelFlowServiceProvider::class))->getFileName(), 2) . '/database/migrations');
    }

    protected function setUp(): void
    {
        parent::setUp();

        $registry = $this->app->make(NodeRegistry::class);
        foreach ([DemoTriggerNode::class, DemoActionNode::class] as $class) {
            $registry->register($class);
        }
    }

    /**
     * @param  list<string>  $deny
     * @param  array<string, mixed>  $actor
     */
    protected function allowAll(array $deny = [], array $actor = ['type' => 'user', 'id' => '1']): RecordingAuthorizer
    {
        $authorizer = new RecordingAuthorizer($deny, $actor);
        $this->app->instance(StudioAuthorizer::class, $authorizer);

        return $authorizer;
    }

    /**
     * @param  list<NodeTypeSchema>  $nodes
     */
    protected function bindCatalog(array $nodes): RecordingCatalog
    {
        $catalog = new RecordingCatalog($nodes);
        $this->app->instance(NodeCatalog::class, $catalog);

        return $catalog;
    }

    protected function fakeEngine(): FakeEngineGateway
    {
        $fake = new FakeEngineGateway;
        $this->app->instance(FlowEngineGateway::class, $fake);

        return $fake;
    }

    protected function definitions(): DefinitionRepository
    {
        return $this->app->make(DefinitionRepository::class);
    }

    /**
     * A valid two-node graph envelope: trigger t → action a.
     *
     * @param  array<string, mixed>  $actionConfig
     * @return array<string, mixed>
     */
    protected function validGraph(array $actionConfig = [], string $label = 'v'): array
    {
        return [
            'schema_version' => 1,
            'kind' => 'laravel-flow',
            'metadata' => ['label' => $label],
            'nodes' => [
                ['id' => 't', 'type' => 'test.trigger', 'config' => [], 'position' => ['x' => 0, 'y' => 0]],
                ['id' => 'a', 'type' => 'test.action', 'config' => $actionConfig, 'position' => ['x' => 300, 'y' => 0]],
            ],
            'connections' => [
                ['sourceNodeId' => 't', 'sourcePortKey' => 'out', 'targetNodeId' => 'a', 'targetPortKey' => 'in'],
            ],
        ];
    }

    /**
     * Seeds versions 1..max(published, draft) of $name; `published` is published, the rest drafts.
     *
     * @param  array<string, mixed>|null  $graph
     */
    protected function seedDefinition(string $name, ?int $published = null, ?int $draft = null, ?array $graph = null): void
    {
        $serializer = new GraphSerializer;
        $last = max($published ?? 0, $draft ?? 0, 1);

        for ($v = 1; $v <= $last; $v++) {
            $this->definitions()->createDraft($name, $serializer->fromArray($graph ?? $this->validGraph(label: "v{$v}")));
        }

        if ($published !== null) {
            $this->definitions()->publish($name, $published);
        }
    }

    protected function latestStored(string $name): StoredDefinition
    {
        $latest = $this->definitions()->latest($name);
        $this->assertNotNull($latest);

        return $latest;
    }

    /**
     * @param  array<string, mixed>|null  $graph  null = no snapshot on flow_runs.graph
     * @param  array<string, array<string, mixed>>  $nodes  node id => flow_run_nodes attributes
     */
    protected function seedRun(string $id, ?array $graph, array $nodes = [], string $definition = 'rimborsi', ?int $version = 1, string $status = 'failed'): void
    {
        $this->app->make(RunRepository::class)->create([
            'id' => $id,
            'definition_name' => $definition,
            'definition_version' => $version,
            'status' => $status,
            'dry_run' => false,
            'input' => ['richiesta_id' => 9],
            'graph' => $graph,
            'engine' => 'graph',
            'duration_ms' => 1900,
            'started_at' => '2026-01-01 10:00:00',
            'finished_at' => '2026-01-01 10:00:02',
        ]);

        foreach ($nodes as $nodeId => $attributes) {
            $this->app->make(RunNodeRepository::class)->createOrUpdate($id, $nodeId, $attributes + ['node_type' => 'test.action', 'attempts' => 1]);
        }
    }
}
