<?php

declare(strict_types=1);

use Padosoft\LaravelFlowStudio\Defaults\ArrayNodeCatalog;
use Padosoft\LaravelFlowStudio\Defaults\DenyAllStudioAuthorizer;
use Padosoft\LaravelFlowStudio\Defaults\NullRunNodePresenter;

return [
    // Register the 8 JSON routes automatically. Set to false to mount them inside
    // your own route group (auth, tenancy, throttling) with FlowStudio::routes().
    'register_routes' => true,

    // URI prefix of the 8 JSON routes.
    'prefix' => 'flow-studio/api',

    // Middleware applied to the whole route group (add your auth guard here).
    'middleware' => ['api'],

    // Host bindings. The authorizer defaults to deny-all: every route answers 403
    // until the host binds its own implementation.
    'authorizer' => DenyAllStudioAuthorizer::class,
    'catalog' => ArrayNodeCatalog::class,
    'presenter' => NullRunNodePresenter::class,

    // Node outputs larger than this (JSON bytes) are truncated in the run detail.
    'output_preview_bytes' => 2048,

    // "max attempts,decay minutes" per user (else per IP), as the named rate
    // limiters `flow-studio-dry-run` and `flow-studio-retry` (retry + rerun together).
    'dry_run_throttle' => '30,1',
    'retry_throttle' => '10,1',
];
