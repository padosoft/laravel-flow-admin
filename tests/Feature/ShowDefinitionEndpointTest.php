<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Padosoft\LaravelFlowStudio\Schema\Port;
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
        $this->seedDefinition('ferie', published: 3, draft: 4);

        $this->getJson(route('flow-studio.definitions.show', 'ferie'))
            ->assertOk()
            ->assertJsonPath('definition.id', 'ferie')
            ->assertJsonPath('definition.version', 4)
            ->assertJsonPath('definition.status', 'draft')
            ->assertJsonPath('definition.publishedVersion', 3)
            ->assertJsonPath('definition.checksum', $this->latestStored('ferie')->checksum)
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
        $this->seedDefinition('ferie', published: 2);

        $this->getJson(route('flow-studio.definitions.show', 'ferie'))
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
    public function it_calls_view_definition_with_the_route_id(): void
    {
        $authorizer = $this->allowAll();
        $this->seedDefinition('ferie', draft: 1);

        $this->getJson(route('flow-studio.definitions.show', 'ferie'))->assertOk();

        $this->assertSame(['viewDefinition:ferie'], $authorizer->calls);
    }

    #[Test]
    public function it_is_403_when_view_definition_is_denied(): void
    {
        $this->allowAll(deny: ['viewDefinition']);
        $this->seedDefinition('ferie', draft: 1);

        $this->getJson(route('flow-studio.definitions.show', 'ferie'))->assertForbidden();
    }

    #[Test]
    public function unknown_catalog_types_are_left_untouched(): void
    {
        $this->allowAll();
        $this->bindCatalog([Schemas::make(type: 'other', inputs: [new Port('in', 'In')])]);
        $this->seedDefinition('ferie', draft: 1, graph: $this->validGraph(['token' => 'kept']));

        $this->getJson(route('flow-studio.definitions.show', 'ferie'))->assertJsonPath('definition.graph.nodes.1.config.token', 'kept');
    }
}
