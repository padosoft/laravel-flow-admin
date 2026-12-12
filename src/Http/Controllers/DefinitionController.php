<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Padosoft\LaravelFlow\Contracts\DefinitionRepository;
use Padosoft\LaravelFlowStudio\Contracts\StudioAuthorizer;
use Padosoft\LaravelFlowStudio\Support\CatalogIndex;
use Padosoft\LaravelFlowStudio\Support\DefinitionPayloadFactory;

final class DefinitionController
{
    public function __construct(
        private readonly StudioAuthorizer $authorizer,
        private readonly DefinitionRepository $definitions,
        private readonly CatalogIndex $catalog,
    ) {}

    public function show(Request $request, string $id): JsonResponse
    {
        abort_unless($this->authorizer->viewDefinition($request, $id), 403);

        return new JsonResponse(DefinitionPayloadFactory::make($id, $this->definitions->versions($id), $this->catalog->byType($request)));
    }
}
