<?php

declare(strict_types=1);

use Illuminate\Support\Facades\Route;
use Padosoft\LaravelFlowStudio\Http\Controllers\CatalogController;
use Padosoft\LaravelFlowStudio\Http\Controllers\DefinitionController;
use Padosoft\LaravelFlowStudio\Http\Controllers\RunController;
use Padosoft\LaravelFlowStudio\Http\Middleware\ForceJsonResponse;

Route::prefix((string) config('flow-studio.prefix'))
    ->middleware([ForceJsonResponse::class, ...(array) config('flow-studio.middleware')])
    ->name('flow-studio.')
    ->group(function (): void {
        Route::get('catalog', CatalogController::class)->name('catalog');
        Route::get('definitions/{id}', [DefinitionController::class, 'show'])->name('definitions.show');
        Route::put('definitions/{id}/draft', [DefinitionController::class, 'saveDraft'])->name('definitions.draft');
        Route::post('definitions/{id}/publish', [DefinitionController::class, 'publish'])->name('definitions.publish');
        Route::post('definitions/{id}/dry-run', [DefinitionController::class, 'dryRun'])
            ->middleware('throttle:flow-studio-dry-run')
            ->name('definitions.dry-run');
        Route::get('runs/{runId}', [RunController::class, 'show'])->name('runs.show');
        Route::post('runs/{runId}/retry', [RunController::class, 'retry'])->middleware('throttle:flow-studio-retry')->name('runs.retry');
        Route::post('runs/{runId}/nodes/{nodeId}/rerun', [RunController::class, 'rerun'])->middleware('throttle:flow-studio-retry')->name('runs.nodes.rerun');
    });
