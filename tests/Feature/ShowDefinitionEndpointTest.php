<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Padosoft\LaravelFlowStudio\Tests\Support\Schemas;
use Padosoft\LaravelFlowStudio\Tests\TestCase;
use PHPUnit\Framework\Attributes\Test;

final class ShowDefinitionEndpointTest extends TestCase
{
    use RefreshDatabase;

    #[Test]
    public function it_shows_the_latest_draft_with_the_versions_list(): void
    {
        $this->allowAll();
        $this->seedDefinition('rimborsi', published: 3, draft: 4);

        $this->getJson(route('flow-studio.definitions.show', 'rimborsi'))
            ->assertOk()
            ->assertJsonPath('definition.id', 'rimborsi')
            ->assertJsonPath('definition.version', 4)
            ->assertJsonPath('definition.status', 'draft')
            ->assertJsonPath('definition.publishedVersion', 3)
            ->assertJsonPath('definition.checksum', $this->latestStored('rimborsi')->checksum)
            ->assertJsonPath('definition.graph.kind', 'laravel-flow')
            ->assertJsonPath('definition.graph.connections.0.targetPortKey', 'in')
            ->assertJsonCount(4, 'versions')
            ->assertJsonPath('versions.2.status', 'published')
            ->assertJsonStructure(['versions' => [['version', 'status', 'checksum', 'publishedAt']]]);
    }

    #[Test]
    public function it_falls_back_to_the_latest_published_when_no_draft_follows_it(): void
    {
        $this->allowAll();
        $this->seedDefinition('rimborsi', published: 2);

        $this->getJson(route('flow-studio.definitions.show', 'rimborsi'))
            ->assertJsonPath('definition.version', 2)
            ->assertJsonPath('definition.status', 'published');
    }

    #[Test]
    public function it_returns_404_json_for_an_unknown_definition(): void
    {
        $this->allowAll();

        $this->get(route('flow-studio.definitions.show', 'nope'))->assertNotFound()->assertJsonStructure(['message']);
    }

    #[Test]
    public function it_redacts_write_only_config_keys(): void
    {
        $this->allowAll();
        $this->bindCatalog([Schemas::make(type: 'test.action', configSchema: [
            'type' => 'object',
            'properties' => ['token' => ['type' => 'string', 'writeOnly' => true], 'url' => ['type' => 'string']],
        ])]);
        $this->seedDefinition('hook', draft: 1, graph: $this->validGraph(['token' => 's3cr3t', 'url' => 'https://example.test']));

        $response = $this->getJson(route('flow-studio.definitions.show', 'hook'))->assertOk();

        $config = $response->json('definition.graph.nodes.1.config');
        $this->assertArrayNotHasKey('token', $config);
        $this->assertSame('https://example.test', $config['url']);
        $this->assertStringNotContainsString('s3cr3t', (string) $response->getContent());
    }

    #[Test]
    public function empty_config_and_metadata_are_json_objects(): void
    {
        $this->allowAll();
        $this->bindCatalog([Schemas::make(type: 'test.trigger'), Schemas::make(type: 'test.action')]);
        $graph = $this->validGraph();
        $graph['metadata'] = [];
        $this->seedDefinition('vuoto', draft: 1, graph: $graph);

        $content = (string) $this->getJson(route('flow-studio.definitions.show', 'vuoto'))->assertOk()->getContent();

        $this->assertStringContainsString('"metadata":{}', $content);
        $this->assertStringNotContainsString('"config":[]', $content);
        $this->assertSame(2, substr_count($content, '"config":{}'));
    }

    #[Test]
    public function nodes_whose_type_the_user_cannot_see_have_no_config_at_all(): void
    {
        $this->allowAll();
        $this->bindCatalog([Schemas::make(type: 'test.trigger')]);
        $this->seedDefinition('nascosto', draft: 1, graph: $this->validGraph(['token' => 's3cr3t']));

        $response = $this->getJson(route('flow-studio.definitions.show', 'nascosto'))->assertOk();

        $this->assertStringNotContainsString('s3cr3t', (string) $response->getContent());
        $this->assertSame('test.action', $response->json('definition.graph.nodes.1.type'));
    }

    #[Test]
    public function it_calls_view_definition_with_the_route_id(): void
    {
        $authorizer = $this->allowAll();
        $this->seedDefinition('rimborsi', draft: 1);

        $this->getJson(route('flow-studio.definitions.show', 'rimborsi'))->assertOk();

        $this->assertSame(['viewDefinition:rimborsi'], $authorizer->calls);
    }

    #[Test]
    public function it_is_403_when_view_definition_is_denied(): void
    {
        $this->allowAll(deny: ['viewDefinition']);
        $this->seedDefinition('rimborsi', draft: 1);

        $this->getJson(route('flow-studio.definitions.show', 'rimborsi'))->assertForbidden();
    }
}
