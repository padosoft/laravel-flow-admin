<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Support;

use Illuminate\Http\Request;
use Padosoft\LaravelFlowStudio\Contracts\ResolvesActor;
use Padosoft\LaravelFlowStudio\Contracts\StudioAuthorizer;

/**
 * The `$actor` handed to the core's retryRun()/rerunNode().
 *
 * @internal
 */
final class ActorResolver
{
    /**
     * @return array<string, mixed>
     */
    public static function for(StudioAuthorizer $authorizer, Request $request): array
    {
        if ($authorizer instanceof ResolvesActor) {
            return $authorizer->actor($request);
        }

        $user = $request->user();

        if ($user === null) {
            return [];
        }

        $id = $user->getAuthIdentifier();

        return is_scalar($id) ? ['type' => 'user', 'id' => (string) $id] : [];
    }
}
