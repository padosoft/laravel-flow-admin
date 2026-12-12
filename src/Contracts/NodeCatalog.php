<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Contracts;

use Illuminate\Http\Request;
use Padosoft\LaravelFlowStudio\Schema\NodeTypeSchema;

/**
 * The node types the Studio palette offers, already filtered by the host
 * (enabled modules, the current user's permissions).
 *
 * @api
 */
interface NodeCatalog
{
    /**
     * @return list<NodeTypeSchema>
     */
    public function nodes(Request $request): array;
}
