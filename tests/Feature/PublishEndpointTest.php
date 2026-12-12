<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Padosoft\LaravelFlowStudio\Tests\TestCase;
use PHPUnit\Framework\Attributes\Test;

final class PublishEndpointTest extends TestCase
{
    use RefreshDatabase;

    #[Test]
    public function it_publishes_the_given_version(): void
    {
        $this->allowAll();
        $this->seedDefinition('ferie', published: 3, draft: 4);
        $checksum = $this->definitions()->find('ferie', 4)->checksum;

        $this->postJson(route('flow-studio.definitions.publish', 'ferie'), ['version' => 4, 'checksum' => $checksum])
            ->assertOk()
            ->assertExactJson(['version' => 4, 'checksum' => $checksum, 'status' => 'published']);

        $this->assertSame('published', $this->definitions()->find('ferie', 4)->status);
        $this->assertSame('archived', $this->definitions()->find('ferie', 3)->status);
    }

    #[Test]
    public function it_refuses_publish_with_a_wrong_checksum(): void
    {
        $this->allowAll();
        $this->seedDefinition('ferie', draft: 2);

        $this->postJson(route('flow-studio.definitions.publish', 'ferie'), ['version' => 2, 'checksum' => 'x'])
            ->assertStatus(409)
            ->assertJsonPath('code', 'checksum_superato')
            ->assertJsonPath('currentChecksum', $this->definitions()->find('ferie', 2)->checksum);

        $this->assertSame('draft', $this->definitions()->find('ferie', 2)->status);
    }

    #[Test]
    public function it_returns_404_for_an_unknown_version(): void
    {
        $this->allowAll();
        $this->seedDefinition('ferie', draft: 1);

        $this->postJson(route('flow-studio.definitions.publish', 'ferie'), ['version' => 9, 'checksum' => 'x'])->assertNotFound();
    }

    #[Test]
    public function publishing_a_graph_with_unknown_node_types_is_422_with_node_id(): void
    {
        $this->allowAll();
        $graph = $this->validGraph();
        $graph['nodes'][1]['type'] = 'gone.module';
        $this->seedDefinition('ferie', draft: 1, graph: $graph);

        $this->postJson(route('flow-studio.definitions.publish', 'ferie'), ['version' => 1, 'checksum' => $this->latestStored('ferie')->checksum])
            ->assertStatus(422)
            ->assertJsonPath('errors.0.nodeId', 'a');
    }

    #[Test]
    public function republishing_a_published_version_is_409(): void
    {
        $this->allowAll();
        $this->seedDefinition('ferie', published: 1);

        $this->postJson(route('flow-studio.definitions.publish', 'ferie'), ['version' => 1, 'checksum' => $this->latestStored('ferie')->checksum])
            ->assertStatus(409);
    }

    #[Test]
    public function it_denies_publish_when_publish_is_false(): void
    {
        $this->allowAll(deny: ['publish']);
        $this->seedDefinition('ferie', draft: 1);

        $this->postJson(route('flow-studio.definitions.publish', 'ferie'), ['version' => 1, 'checksum' => $this->latestStored('ferie')->checksum])
            ->assertForbidden();

        $this->assertSame('draft', $this->latestStored('ferie')->status);
    }

    #[Test]
    public function it_validates_the_body(): void
    {
        $this->allowAll();

        $this->postJson(route('flow-studio.definitions.publish', 'ferie'), ['version' => 'abc'])->assertStatus(422);
    }
}
