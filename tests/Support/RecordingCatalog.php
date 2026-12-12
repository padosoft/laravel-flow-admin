<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Tests\Support;

use Illuminate\Http\Request;
use Padosoft\LaravelFlowStudio\Contracts\NodeCatalog;
use Padosoft\LaravelFlowStudio\Schema\NodeTypeSchema;

final class RecordingCatalog implements NodeCatalog
{
    public ?Request $received = null;

    /**
     * @param  list<NodeTypeSchema>  $nodes
     */
    public function __construct(private readonly array $nodes = []) {}

    public function nodes(Request $request): array
    {
        $this->received = $request;

        return $this->nodes;
    }
}
