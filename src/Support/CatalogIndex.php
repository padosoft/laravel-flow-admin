<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Support;

use Illuminate\Http\Request;
use Padosoft\LaravelFlowStudio\Contracts\NodeCatalog;
use Padosoft\LaravelFlowStudio\Schema\NodeTypeSchema;

/**
 * The host catalog for the current request, indexed by node type.
 */
final class CatalogIndex
{
    public function __construct(private readonly NodeCatalog $catalog) {}

    /**
     * @return array<string, NodeTypeSchema>
     */
    public function byType(Request $request): array
    {
        $out = [];

        foreach ($this->catalog->nodes($request) as $schema) {
            $out[$schema->type] = $schema;
        }

        return $out;
    }
}
