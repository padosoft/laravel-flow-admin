<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Testing\TestResponse;
use Padosoft\LaravelFlow\Contracts\DefinitionRepository;
use Padosoft\LaravelFlow\Graph\GraphSerializer;
use Padosoft\LaravelFlowStudio\Tests\Support\RacingDefinitionRepository;
use Padosoft\LaravelFlowStudio\Tests\Support\Schemas;
use Padosoft\LaravelFlowStudio\Tests\TestCase;
use PHPUnit\Framework\Attributes\Test;
use Symfony\Component\HttpFoundation\Response;

final class SaveDraftEndpointTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        // The palette of the user saving: both test node types.
        $this->bindCatalog([Schemas::make(type: 'test.trigger'), Schemas::make(type: 'test.action')]);
    }

    /**
     * @param  array<string, mixed>  $graph
     * @return TestResponse<Response>
     */
    private function putDraft(string $name, array $graph, ?string $base): TestResponse
    {
        return $this->putJson(route('flow-studio.definitions.draft', $name), ['graph' => $graph, 'baseChecksum' => $base]);
    }

    #[Test]
    public function it_saves_a_new_draft_and_returns_the_checksum(): void
    {
        $this->allowAll();
        $this->seedDefinition('rimborsi', published: 1);

        $response = $this->putDraft('rimborsi', $this->validGraph(label: 'changed'), $this->latestStored('rimborsi')->checksum)
            ->assertOk()
            ->assertJsonPath('changed', true)
            ->assertJsonPath('version', 2);

        $this->assertSame($this->latestStored('rimborsi')->checksum, $response->json('checksum'));
        $this->assertSame('draft', $this->latestStored('rimborsi')->status);
    }

    #[Test]
    public function it_creates_the_first_draft_of_a_new_definition_with_a_null_base(): void
    {
        $this->allowAll();

        $this->putDraft('nuova', $this->validGraph(), null)->assertOk()->assertJsonPath('version', 1);
    }

    #[Test]
    public function draft_with_stale_base_checksum_returns_409(): void
    {
        $this->allowAll();
        $this->seedDefinition('rimborsi', draft: 1);
        $current = $this->latestStored('rimborsi')->checksum;

        $this->putDraft('rimborsi', $this->validGraph(label: 'other tab'), 'stale')
            ->assertStatus(409)
            ->assertJsonPath('code', 'checksum_superato')
            ->assertJsonPath('currentChecksum', $current)
            ->assertJsonStructure(['message']);

        $this->assertSame(1, $this->latestStored('rimborsi')->version);
    }

    #[Test]
    public function a_null_base_on_an_existing_definition_is_a_conflict(): void
    {
        $this->allowAll();
        $this->seedDefinition('rimborsi', draft: 1);

        $this->putDraft('rimborsi', $this->validGraph(label: 'x'), null)->assertStatus(409);
    }

    #[Test]
    public function the_second_of_two_tabs_saving_from_the_same_base_gets_409(): void
    {
        $this->allowAll();
        $this->seedDefinition('rimborsi', draft: 1);
        $base = $this->latestStored('rimborsi')->checksum;

        $this->putDraft('rimborsi', $this->validGraph(label: 'tab A'), $base)->assertOk();
        $this->putDraft('rimborsi', $this->validGraph(label: 'tab B'), $base)->assertStatus(409);

        $this->assertSame('tab A', $this->latestStored('rimborsi')->graph['metadata']['label']);
    }

    #[Test]
    public function two_first_saves_of_a_new_definition_cannot_both_win(): void
    {
        $this->allowAll();
        $inner = $this->app->make(DefinitionRepository::class);
        $this->app->instance(DefinitionRepository::class, new RacingDefinitionRepository($inner, (new GraphSerializer)->fromArray($this->validGraph(label: 'other tab'))));

        $this->putDraft('nuova', $this->validGraph(label: 'mine'), null)
            ->assertStatus(409)
            ->assertJsonPath('code', 'checksum_superato');
    }

    #[Test]
    public function a_new_node_of_a_type_outside_the_users_catalog_is_refused(): void
    {
        $this->allowAll();
        $this->bindCatalog([Schemas::make(type: 'test.trigger')]);

        $this->putDraft('nuova', $this->validGraph(), null)
            ->assertStatus(422)
            ->assertJsonPath('errors.0.nodeId', 'a');
        $this->assertNull($this->definitions()->latest('nuova'));
    }

    #[Test]
    public function a_stored_node_of_a_type_outside_the_users_catalog_is_kept(): void
    {
        $this->allowAll();
        $this->seedDefinition('rimborsi', draft: 1, graph: $this->validGraph(['token' => 'kept']));
        $this->bindCatalog([Schemas::make(type: 'test.trigger')]);
        $graph = $this->getJson(route('flow-studio.definitions.show', 'rimborsi'))->json('definition.graph');
        $graph['metadata'] = ['label' => 'moved'];

        $this->putDraft('rimborsi', $graph, $this->latestStored('rimborsi')->checksum)->assertOk();

        $this->assertSame(['token' => 'kept'], $this->latestStored('rimborsi')->graph['nodes'][1]['config']);
    }

    #[Test]
    public function it_returns_changed_false_for_an_identical_graph(): void
    {
        $this->allowAll();
        $this->seedDefinition('rimborsi', draft: 1, graph: $this->validGraph(label: 'same'));
        $stored = $this->latestStored('rimborsi');

        $this->putDraft('rimborsi', $this->validGraph(label: 'same'), $stored->checksum)
            ->assertOk()
            ->assertJsonPath('changed', false)
            ->assertJsonPath('version', 1)
            ->assertJsonPath('checksum', $stored->checksum);
    }

    #[Test]
    public function it_maps_an_invalid_graph_to_422_with_the_node_id(): void
    {
        $this->allowAll();
        $graph = $this->validGraph();
        $graph['connections'][] = ['sourceNodeId' => 'a', 'sourcePortKey' => 'out', 'targetNodeId' => 'n2', 'targetPortKey' => 'in'];

        $this->putDraft('rimborsi', $graph, null)
            ->assertStatus(422)
            ->assertJsonPath('errors.0.nodeId', 'n2')
            ->assertJsonStructure(['message', 'errors' => [['message']]]);
    }

    #[Test]
    public function it_rejects_a_schema_version_other_than_1(): void
    {
        $this->allowAll();

        $this->putDraft('rimborsi', [...$this->validGraph(), 'schema_version' => 2], null)->assertStatus(422);
    }

    #[Test]
    public function it_rejects_a_missing_graph_with_422_and_a_path(): void
    {
        $this->allowAll();

        $this->putJson(route('flow-studio.definitions.draft', 'rimborsi'), ['baseChecksum' => null])
            ->assertStatus(422)
            ->assertJsonPath('errors.0.path', 'graph');
    }

    #[Test]
    public function write_only_config_is_redacted_on_read_and_preserved_on_save(): void
    {
        $this->allowAll();
        $this->bindCatalog([Schemas::make(type: 'test.action', configSchema: [
            'type' => 'object',
            'properties' => ['token' => ['type' => 'string', 'writeOnly' => true], 'url' => ['type' => 'string']],
        ])]);
        $this->seedDefinition('hook', draft: 1, graph: $this->validGraph(['token' => 's3cr3t', 'url' => 'https://a.test']));

        $read = $this->getJson(route('flow-studio.definitions.show', 'hook'))->assertOk();
        $graph = $read->json('definition.graph');
        $this->assertArrayNotHasKey('token', $graph['nodes'][1]['config']);
        $graph['nodes'][1]['config']['url'] = 'https://b.test';

        $this->putDraft('hook', $graph, $read->json('definition.checksum'))->assertOk()->assertJsonPath('changed', true);

        $this->assertSame('s3cr3t', $this->latestStored('hook')->graph['nodes'][1]['config']['token']);
        $this->assertSame('https://b.test', $this->latestStored('hook')->graph['nodes'][1]['config']['url']);
    }

    #[Test]
    public function it_denies_the_draft_when_save_draft_is_false_and_writes_nothing(): void
    {
        $authorizer = $this->allowAll(deny: ['saveDraft']);

        $this->putDraft('rimborsi', $this->validGraph(), null)->assertForbidden();

        $this->assertNull($this->definitions()->latest('rimborsi'));
        $this->assertSame(['saveDraft:rimborsi'], $authorizer->calls);
    }
}
