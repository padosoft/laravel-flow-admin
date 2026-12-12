<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Tests\Architecture;

use Padosoft\LaravelFlowStudio\Http\Middleware\ForceJsonResponse;
use Padosoft\LaravelFlowStudio\Tests\TestCase;
use PHPUnit\Framework\Attributes\Test;

final class CustomPrefixTest extends TestCase
{
    protected function defineEnvironment($app): void
    {
        $app['config']->set('flow-studio.prefix', 'x/api');
        $app['config']->set('flow-studio.middleware', ['api', 'auth:sanctum']);
    }

    #[Test]
    public function it_honours_a_custom_prefix_and_middleware(): void
    {
        $route = app('router')->getRoutes()->getByName('flow-studio.catalog');

        $this->assertNotNull($route);
        $this->assertSame('x/api/catalog', $route->uri());
        $this->assertSame([ForceJsonResponse::class, 'api', 'auth:sanctum'], $route->middleware());
        $this->assertContains('throttle:flow-studio-dry-run', app('router')->getRoutes()->getByName('flow-studio.definitions.dry-run')?->middleware() ?? []);
    }
}
