<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Tests\Support;

use Padosoft\LaravelFlowStudio\Schema\NodeCategory;
use Padosoft\LaravelFlowStudio\Schema\NodeTypeSchema;
use Padosoft\LaravelFlowStudio\Schema\Port;

final class Schemas
{
    /**
     * @param  list<Port>|null  $inputs
     * @param  list<Port>|null  $outputs
     * @param  array<string, mixed>  $configSchema
     * @param  array<string, array{renderer: string, props?: array<string, mixed>}>|null  $uiSchema
     */
    public static function make(
        string $type = 'demo.node',
        NodeCategory $category = NodeCategory::Action,
        ?array $inputs = null,
        ?array $outputs = null,
        array $configSchema = ['type' => 'object'],
        ?string $color = null,
        ?array $uiSchema = null,
        ?string $disabledReason = null,
        ?string $group = null,
        ?string $badge = null,
    ): NodeTypeSchema {
        return new NodeTypeSchema(
            $type, $category, 'Demo', 'A demo node', 'bolt',
            $inputs ?? [new Port('in', 'Input')],
            $outputs ?? [new Port('out', 'Output')],
            $configSchema, $color, $uiSchema, $disabledReason, $group, $badge,
        );
    }
}
