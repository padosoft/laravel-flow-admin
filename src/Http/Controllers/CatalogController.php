<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Padosoft\LaravelFlowStudio\Contracts\NodeCatalog;
use Padosoft\LaravelFlowStudio\Contracts\StudioAuthorizer;
use Padosoft\LaravelFlowStudio\Schema\NodeTypeSchema;

final class CatalogController
{
    public function __invoke(Request $request, StudioAuthorizer $authorizer, NodeCatalog $catalog): JsonResponse
    {
        abort_unless($authorizer->viewCatalog($request), 403);

        return new JsonResponse([
            'nodes' => array_map(static fn (NodeTypeSchema $s): array => $s->toArray(), $catalog->nodes($request)),
        ]);
    }
}
