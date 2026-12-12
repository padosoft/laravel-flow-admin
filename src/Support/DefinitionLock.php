<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Support;

use Closure;
use Illuminate\Support\Facades\DB;

/**
 * Runs a check-then-write on a definition inside one transaction holding a
 * row lock on every version of that name, so two concurrent saves from the
 * same base checksum cannot both pass the comparison.
 *
 * @internal
 */
final class DefinitionLock
{
    /**
     * @template T
     *
     * @param  Closure(): T  $body
     * @return T
     */
    public static function run(string $name, Closure $body): mixed
    {
        /** @var string|null $connection */
        $connection = config('laravel-flow.default_storage');
        $db = DB::connection($connection);

        return $db->transaction(function () use ($db, $name, $body) {
            $db->table('flow_definitions')->where('name', $name)->lockForUpdate()->get(['id']);

            return $body();
        });
    }
}
