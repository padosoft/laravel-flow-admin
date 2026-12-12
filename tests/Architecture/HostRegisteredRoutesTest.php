<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Tests\Architecture;

use Illuminate\Support\Facades\Route;
use Padosoft\LaravelFlowStudio\FlowStudio;
use Padosoft\LaravelFlowStudio\Tests\TestCase;
use PHPUnit\Framework\Attributes\Test;

final class HostRegisteredRoutesTest extends TestCase
{
    protected function defineEnvironment($app): void
    {
        $app['config']->set('flow-studio.register_routes', false);
        $app['config']->set('flow-studio.prefix', '');
        $app['config']->set('flow-studio.middleware', []);
    }

    #[Test]
    public function routes_are_not_registered_when_disabled(): void
    {
        $this->assertNull(app('router')->getRoutes()->getByName('flow-studio.catalog'));
        $this->getJson('/flow-studio/api/catalog')->assertNotFound();
    }

    #[Test]
    public function the_host_mounts_them_inside_its_own_group(): void
    {
        Route::prefix('acme/api/v1/studio')->middleware(['api'])->name('api.v1.')->group(static function (): void {
            FlowStudio::routes();
        });
        app('router')->getRoutes()->refreshNameLookups();

        $route = app('router')->getRoutes()->getByName('api.v1.flow-studio.catalog');
        $this->assertNotNull($route);
        $this->assertSame('acme/api/v1/studio/catalog', $route->uri());
        $this->assertContains('api', $route->middleware());

        // deny-all authorizer: the contract's JSON error shape still applies under the host's name prefix
        $this->getJson('/acme/api/v1/studio/catalog')->assertForbidden()->assertJsonStructure(['message']);
    }
}
