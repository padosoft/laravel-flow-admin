<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Tests\Architecture;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Routing\Route;
use Padosoft\LaravelFlowStudio\Tests\Support\Schemas;
use Padosoft\LaravelFlowStudio\Tests\TestCase;
use PHPUnit\Framework\Attributes\Test;

final class ApiSurfaceTest extends TestCase
{
    use RefreshDatabase;

    /**
     * @return list<string> "METHOD uri"
     */
    private function studioRoutes(): array
    {
        $out = [];

        /** @var Route $route */
        foreach (app('router')->getRoutes() as $route) {
            if (str_starts_with((string) $route->getName(), 'flow-studio.')) {
                foreach (array_diff($route->methods(), ['HEAD']) as $method) {
                    $out[] = $method . ' ' . $route->uri();
                }
            }
        }

        return $out;
    }

    #[Test]
    public function it_exposes_exactly_the_8_contract_routes(): void
    {
        $expected = [
            'GET flow-studio/api/catalog', 'GET flow-studio/api/definitions/{id}', 'PUT flow-studio/api/definitions/{id}/draft',
            'POST flow-studio/api/definitions/{id}/publish', 'POST flow-studio/api/definitions/{id}/dry-run', 'GET flow-studio/api/runs/{runId}',
            'POST flow-studio/api/runs/{runId}/retry', 'POST flow-studio/api/runs/{runId}/nodes/{nodeId}/rerun',
        ];
        $actual = $this->studioRoutes();
        sort($expected);
        sort($actual);

        $this->assertSame($expected, $actual);
    }

    #[Test]
    public function route_names_are_the_contract_names(): void
    {
        $names = [];
        foreach (app('router')->getRoutes() as $route) {
            if (str_starts_with((string) $route->getName(), 'flow-studio.')) {
                $names[] = $route->getName();
            }
        }
        sort($names);

        $this->assertSame([
            'flow-studio.catalog', 'flow-studio.definitions.draft', 'flow-studio.definitions.dry-run', 'flow-studio.definitions.publish',
            'flow-studio.definitions.show', 'flow-studio.runs.nodes.rerun', 'flow-studio.runs.retry', 'flow-studio.runs.show',
        ], $names);
    }

    #[Test]
    public function every_route_is_403_json_with_the_default_authorizer(): void
    {
        $this->seedDefinition('rimborsi', draft: 1);
        $this->seedRun('r1', $this->validGraph(), ['t' => ['status' => 'succeeded']]);

        foreach ($this->studioRoutes() as $route) {
            [$method, $uri] = explode(' ', $route, 2);
            $uri = str_replace(['{id}', '{runId}', '{nodeId}'], ['rimborsi', 'r1', 't'], $uri);

            $response = $this->json($method, '/' . $uri, ['graph' => $this->validGraph(), 'baseChecksum' => null, 'input' => [], 'version' => 1, 'checksum' => 'x']);

            $this->assertSame(403, $response->status(), $route);
            $this->assertSame('Forbidden.', $response->json('message'), $route);
        }

        $this->assertSame(1, $this->latestStored('rimborsi')->version);
    }

    #[Test]
    public function it_never_returns_write_only_values_on_any_get(): void
    {
        $this->allowAll();
        $this->bindCatalog([Schemas::make(type: 'test.action', configSchema: [
            'type' => 'object', 'properties' => ['token' => ['type' => 'string', 'writeOnly' => true]],
        ])]);
        $graph = $this->validGraph(['token' => 'TOPSECRET-123']);
        $this->seedDefinition('hook', draft: 1, graph: $graph);
        $this->seedRun('r1', $graph, ['a' => ['status' => 'succeeded']], definition: 'hook');

        foreach (['/flow-studio/api/catalog', '/flow-studio/api/definitions/hook', '/flow-studio/api/runs/r1'] as $uri) {
            $body = (string) $this->getJson($uri)->assertOk()->getContent();
            $this->assertStringNotContainsString('TOPSECRET-123', $body, $uri);
        }
    }
}
