<?php

declare(strict_types=1);

use Illuminate\Support\Facades\Route;
use Padosoft\LaravelFlowStudio\Http\Controllers\CatalogController;
use Padosoft\LaravelFlowStudio\Http\Controllers\DefinitionController;
use Padosoft\LaravelFlowStudio\Http\Middleware\ForceJsonResponse;

Route::prefix((string) config('flow-studio.prefix'))
    ->middleware([ForceJsonResponse::class, ...(array) config('flow-studio.middleware')])
    ->name('flow-studio.')
    ->group(function (): void {
        Route::get('catalog', CatalogController::class)->name('catalog');
        Route::get('definitions/{id}', [DefinitionController::class, 'show'])->name('definitions.show');
    });
