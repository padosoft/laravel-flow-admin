<?php

declare(strict_types=1);

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Route;

// Demo page for `composer serve` and the e2e scenario: workbench only, never in the package.
$dist = dirname(__DIR__, 2) . '/js/demo/dist';

Route::get('/demo', fn () => response()->file($dist . '/index.html', ['Content-Type' => 'text/html']));

Route::get('/demo/assets/{file}', function (string $file) use ($dist) {
    $path = realpath($dist . '/assets/' . $file);
    abort_unless($path !== false && str_starts_with($path, realpath($dist . '/assets') . DIRECTORY_SEPARATOR), 404);
    $type = str_ends_with($path, '.css') ? 'text/css' : (str_ends_with($path, '.js') ? 'text/javascript' : null);

    return response()->file($path, $type ? ['Content-Type' => $type] : []);
})->where('file', '[A-Za-z0-9._-]+');

Route::get('/demo/seeded', fn () => response()->json(['failedRunId' => Cache::get('studio-demo.failed-run')]));
