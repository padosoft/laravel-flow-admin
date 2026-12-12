<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Defaults;

use Illuminate\Http\Request;
use Padosoft\LaravelFlowStudio\Contracts\NodeCatalog;
use Padosoft\LaravelFlowStudio\Schema\NodeTypeSchema;

/**
 * A fixed list of node types: for tests, demos and hosts with a static catalog.
 */
final class ArrayNodeCatalog implements NodeCatalog
{
    /**
     * @param  list<NodeTypeSchema>  $nodes
     */
    public function __construct(private readonly array $nodes = []) {}

    public function nodes(Request $request): array
    {
        return $this->nodes;
    }
}
