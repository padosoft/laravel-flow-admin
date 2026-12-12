<?php

declare(strict_types=1);

use Illuminate\Support\Facades\Route;

Route::prefix((string) config('flow-studio.prefix'))
    ->middleware((array) config('flow-studio.middleware'))
    ->name('flow-studio.')
    ->group(function (): void {
        // Routes are added by the endpoint tasks.
    });
