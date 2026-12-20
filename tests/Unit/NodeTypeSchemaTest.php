<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Tests\Unit;

use InvalidArgumentException;
use Padosoft\LaravelFlowStudio\Schema\NodeCategory;
use Padosoft\LaravelFlowStudio\Schema\NodeTypeSchema;
use Padosoft\LaravelFlowStudio\Schema\Port;
use Padosoft\LaravelFlowStudio\Tests\Support\Schemas;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

final class NodeTypeSchemaTest extends TestCase
{
    #[Test]
    public function it_serialises_exactly_the_contract_keys(): void
    {
        $s = new NodeTypeSchema('ai.decide', NodeCategory::Ai, 'AI decides', 'd', 'sparkles',
            [new Port('in', 'Input')],
            [new Port('si', 'Yes'), new Port('no', 'No'), new Port('non_deciso', 'Undecided')],
            ['type' => 'object']);

        $a = $s->toArray();
        $this->assertSame(['type', 'category', 'label', 'description', 'icon', 'inputs', 'outputs', 'configSchema'], array_keys($a));
        $this->assertSame(['id' => 'non_deciso', 'label' => 'Undecided'], $a['outputs'][2]);
        $this->assertSame([['id' => 'in', 'label' => 'Input']], $a['inputs']);
        $this->assertSame('ai', $a['category']);
    }

    #[Test]
    public function it_includes_optional_keys_only_when_set_in_contract_order(): void
    {
        $a = Schemas::make(color: '#123456', uiSchema: ['who' => ['renderer' => 'customer']], disabledReason: 'Module off')->toArray();
        $this->assertSame(['type', 'category', 'label', 'description', 'icon', 'color', 'inputs', 'outputs', 'configSchema', 'uiSchema', 'disabledReason'], array_keys($a));
        $this->assertSame('Module off', $a['disabledReason']);
        $this->assertArrayNotHasKey('color', Schemas::make()->toArray());
    }

    #[Test]
    public function it_serialises_the_palette_group_and_badge_last_only_when_set(): void
    {
        $a = Schemas::make(disabledReason: 'Module off', group: 'response', badge: 'new')->toArray();
        $this->assertSame(['type', 'category', 'label', 'description', 'icon', 'inputs', 'outputs', 'configSchema', 'disabledReason', 'group', 'badge'], array_keys($a));
        $this->assertSame('response', $a['group']);
        $this->assertSame('new', $a['badge']);
        $this->assertArrayNotHasKey('group', Schemas::make()->toArray());
        $this->assertArrayNotHasKey('badge', Schemas::make()->toArray());
    }

    #[Test]
    public function it_serialises_an_empty_config_schema_as_a_json_object(): void
    {
        $json = json_encode(Schemas::make(configSchema: [])->toArray(), JSON_THROW_ON_ERROR);
        $this->assertStringContainsString('"configSchema":{}', $json);
    }

    #[Test]
    public function it_rejects_an_empty_type(): void
    {
        $this->expectException(InvalidArgumentException::class);
        Schemas::make(type: '');
    }

    #[Test]
    public function it_rejects_duplicate_output_ids(): void
    {
        $this->expectException(InvalidArgumentException::class);
        Schemas::make(outputs: [new Port('a', 'A'), new Port('a', 'B')]);
    }

    #[Test]
    public function it_rejects_duplicate_input_ids(): void
    {
        $this->expectException(InvalidArgumentException::class);
        Schemas::make(inputs: [new Port('in', 'A'), new Port('in', 'B')]);
    }

    #[Test]
    public function it_rejects_empty_port_ids(): void
    {
        $this->expectException(InvalidArgumentException::class);
        new Port('', 'A');
    }

    #[Test]
    public function categories_are_the_contract_values_in_palette_order(): void
    {
        $this->assertSame(['trigger', 'condition', 'ai', 'action', 'flow'], array_map(fn (NodeCategory $c) => $c->value, NodeCategory::cases()));
    }
}
