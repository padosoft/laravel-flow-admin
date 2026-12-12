<?php

declare(strict_types=1);

namespace Workbench\App;

use Illuminate\Http\Request;
use Padosoft\LaravelFlowStudio\Contracts\NodeCatalog;
use Padosoft\LaravelFlowStudio\Schema\NodeCategory;
use Padosoft\LaravelFlowStudio\Schema\NodeTypeSchema;
use Padosoft\LaravelFlowStudio\Schema\Port;

/** Palette of the demo: the three workbench nodes. */
final class DemoCatalog implements NodeCatalog
{
    public function nodes(Request $request): array
    {
        $in = [new Port('in', 'In')];

        return [
            new NodeTypeSchema('demo.trigger', NodeCategory::Trigger, 'Request created', 'When a request arrives', 'inbox', [], [new Port('out', 'Next')], ['type' => 'object']),
            new NodeTypeSchema('demo.decide', NodeCategory::Ai, 'Decide', 'Yes / No', 'ai', $in, [new Port('si', 'Yes'), new Port('no', 'No')], [
                'type' => 'object',
                'properties' => ['answer' => ['type' => 'string', 'title' => 'Answer', 'enum' => ['si', 'no']]],
            ]),
            new NodeTypeSchema('demo.notify', NodeCategory::Action, 'Notify', 'Send a notification', 'bell', $in, [], [
                'type' => 'object',
                'properties' => ['fail' => ['type' => 'boolean', 'title' => 'Fail on purpose']],
            ]),
        ];
    }
}
