<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Contracts\Debug\ExceptionHandler;
use Illuminate\Foundation\Exceptions\Handler;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Padosoft\LaravelFlowStudio\Contracts\NodeCatalog;
use Padosoft\LaravelFlowStudio\Contracts\RunNodePresenter;
use Padosoft\LaravelFlowStudio\Contracts\StudioAuthorizer;
use Padosoft\LaravelFlowStudio\Defaults\ArrayNodeCatalog;
use Padosoft\LaravelFlowStudio\Defaults\DenyAllStudioAuthorizer;
use Padosoft\LaravelFlowStudio\Defaults\NullRunNodePresenter;
use Padosoft\LaravelFlowStudio\Http\StudioErrorResponder;
use Padosoft\LaravelFlowStudio\Support\CoreFlowEngineGateway;
use Padosoft\LaravelFlowStudio\Support\FlowEngineGateway;

final class FlowStudioServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->mergeConfigFrom(__DIR__ . '/../config/flow-studio.php', 'flow-studio');

        // bind (not singleton): host implementations may depend on the current request.
        $this->app->bind(StudioAuthorizer::class, fn ($app) => $app->make($this->configured('authorizer', DenyAllStudioAuthorizer::class)));
        $this->app->bind(NodeCatalog::class, fn ($app) => $app->make($this->configured('catalog', ArrayNodeCatalog::class)));
        $this->app->bind(FlowEngineGateway::class, CoreFlowEngineGateway::class);
        $this->app->bind(RunNodePresenter::class, fn ($app) => $app->make($this->configured('presenter', NullRunNodePresenter::class)));
    }

    public function boot(): void
    {
        $this->publishes([
            __DIR__ . '/../config/flow-studio.php' => config_path('flow-studio.php'),
        ], 'flow-studio-config');

        foreach (['flow-studio-dry-run' => 'dry_run_throttle', 'flow-studio-retry' => 'retry_throttle'] as $name => $key) {
            RateLimiter::for($name, static function (Request $request) use ($key): Limit {
                [$max, $minutes] = array_map('intval', array_pad(explode(',', (string) config("flow-studio.{$key}")), 2, 1));

                return Limit::perMinutes(max($minutes, 1), max($max, 1))->by((string) ($request->user()?->getAuthIdentifier() ?? $request->ip()));
            });
        }

        if ((bool) config('flow-studio.register_routes', true)) {
            $this->loadRoutesFrom(FlowStudio::routesPath());
        }

        // JSON error shape for the flow-studio.* routes only (null = fall through).
        $this->callAfterResolving(ExceptionHandler::class, function (ExceptionHandler $handler): void {
            if ($handler instanceof Handler) {
                $handler->renderable(StudioErrorResponder::render(...));
            }
        });
    }

    /**
     * @return class-string
     */
    private function configured(string $key, string $default): string
    {
        $class = config("flow-studio.{$key}");

        /** @var class-string */
        return is_string($class) && $class !== '' ? $class : $default;
    }
}
