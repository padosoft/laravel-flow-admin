<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Tests\Stubs;

use Padosoft\LaravelFlow\Node\Attributes\FlowNode;
use Padosoft\LaravelFlow\Node\Attributes\Input;
use Padosoft\LaravelFlow\Node\Attributes\Output;
use Padosoft\LaravelFlow\Node\FlowNodeHandler;
use Padosoft\LaravelFlow\Node\NodeContext;
use Padosoft\LaravelFlow\Node\NodeResult;
use Padosoft\LaravelFlow\Node\PortType;

#[FlowNode(type: 'test.action', category: 'testing')]
final class DemoActionNode implements FlowNodeHandler
{
    /** @var array<string, mixed> */
    #[Input(type: PortType::Json, key: 'in')]
    public array $in = [];

    /** @var array<string, mixed> */
    #[Output(type: PortType::Json)]
    public array $out;

    public function execute(NodeContext $context): NodeResult
    {
        return NodeResult::success(['out' => []]);
    }
}
