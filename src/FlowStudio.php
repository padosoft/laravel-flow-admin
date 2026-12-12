<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio;

/**
 * Entry point for hosts that mount the Studio routes themselves.
 *
 * With `flow-studio.register_routes` set to false, call FlowStudio::routes() inside
 * your own route group: the group's prefix, middleware (auth, tenancy, throttling)
 * and name prefix wrap the 8 JSON routes. `flow-studio.prefix` and
 * `flow-studio.middleware` still apply inside the group (set them to '' and [] if
 * the outer group already provides them).
 *
 * @api
 */
final class FlowStudio
{
    public static function routes(): void
    {
        require self::routesPath();
    }

    public static function routesPath(): string
    {
        return dirname(__DIR__) . '/routes/flow-studio.php';
    }
}
