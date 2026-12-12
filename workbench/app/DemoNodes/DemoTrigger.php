<?php

declare(strict_types=1);

namespace Workbench\App\DemoNodes;

use Padosoft\LaravelFlow\Node\Attributes\FlowNode;
use Padosoft\LaravelFlow\Node\Attributes\Output;
use Padosoft\LaravelFlow\Node\FlowNodeHandler;
use Padosoft\LaravelFlow\Node\NodeContext;
use Padosoft\LaravelFlow\Node\NodeResult;
use Padosoft\LaravelFlow\Node\PortType;

/** Starts the demo flow: hands the run input on. */
#[FlowNode(type: 'demo.trigger', category: 'trigger')]
final class DemoTrigger implements FlowNodeHandler
{
    /** @var array<mixed> */
    #[Output(type: PortType::Json)]
    public array $out;

    public function execute(NodeContext $context): NodeResult
    {
        return NodeResult::success(['out' => $context->runInput]);
    }
}
