<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Tests\Feature;

use Padosoft\LaravelFlowStudio\Tests\Support\Schemas;
use Padosoft\LaravelFlowStudio\Tests\TestCase;
use PHPUnit\Framework\Attributes\Test;

final class CatalogEndpointTest extends TestCase
{
    #[Test]
    public function it_returns_403_json_when_the_authorizer_denies(): void
    {
        $this->get(route('flow-studio.catalog'))->assertForbidden()->assertJsonStructure(['message']);
    }

    #[Test]
    public function it_returns_the_host_catalog(): void
    {
        $this->allowAll();
        $this->bindCatalog([Schemas::make(type: 'x.y')]);

        $this->getJson(route('flow-studio.catalog'))
            ->assertOk()
            ->assertJsonPath('nodes.0.type', 'x.y')
            ->assertJsonPath('nodes.0.inputs.0.id', 'in');
    }

    #[Test]
    public function it_passes_the_request_to_the_catalog_so_the_host_can_filter(): void
    {
        $this->allowAll();
        $catalog = $this->bindCatalog([]);

        $this->getJson(route('flow-studio.catalog') . '?module=hr')->assertOk()->assertExactJson(['nodes' => []]);

        $this->assertNotNull($catalog->received);
        $this->assertSame('hr', $catalog->received->query('module'));
    }
}
