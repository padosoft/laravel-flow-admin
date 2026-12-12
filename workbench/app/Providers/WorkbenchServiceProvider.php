<?php

declare(strict_types=1);

namespace Workbench\App\Providers;

use Illuminate\Support\ServiceProvider;
use Padosoft\LaravelFlow\Node\NodeRegistry;
use Workbench\App\AllowAllStudioAuthorizer;
use Workbench\App\DemoCatalog;
use Workbench\App\DemoNodes\DemoDecide;
use Workbench\App\DemoNodes\DemoNotify;
use Workbench\App\DemoNodes\DemoTrigger;

/** Demo wiring for `composer serve` and the e2e scenario. Not part of the package. */
final class WorkbenchServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        config([
            'flow-studio.authorizer' => AllowAllStudioAuthorizer::class,
            'flow-studio.catalog' => DemoCatalog::class,
            'laravel-flow.persistence.enabled' => true,
        ]);
    }

    public function boot(): void
    {
        $registry = $this->app->make(NodeRegistry::class);
        foreach ([DemoTrigger::class, DemoDecide::class, DemoNotify::class] as $node) {
            $registry->register($node);
        }
    }
}
