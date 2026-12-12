<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Contracts;

use Illuminate\Http\Request;

/**
 * Optional: implement it on your StudioAuthorizer to choose the `$actor`
 * passed to the core's retryRun()/rerunNode(). Without it the actor is
 * `['type' => 'user', 'id' => <auth identifier>]`, or `[]` for guests.
 *
 * @api
 */
interface ResolvesActor
{
    /**
     * @return array<string, mixed>
     */
    public function actor(Request $request): array;
}
