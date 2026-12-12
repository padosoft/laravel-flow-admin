<?php

declare(strict_types=1);

namespace Workbench\App\DemoNodes;

use Padosoft\LaravelFlow\Node\Attributes\FlowNode;
use Padosoft\LaravelFlow\Node\Attributes\Input;
use Padosoft\LaravelFlow\Node\Attributes\Output;
use Padosoft\LaravelFlow\Node\FlowNodeHandler;
use Padosoft\LaravelFlow\Node\NodeContext;
use Padosoft\LaravelFlow\Node\NodeResult;
use Padosoft\LaravelFlow\Node\PortType;

/** Two-way decision: follows `si` unless the config says `answer: no`. */
#[FlowNode(type: 'demo.decide', category: 'ai')]
final class DemoDecide implements FlowNodeHandler
{
    /** @var array<mixed> */
    #[Input(type: PortType::Json, required: false)]
    public array $in = [];

    #[Input(type: PortType::Text, required: false)]
    public string $answer = 'si';

    /** @var array<mixed> */
    #[Output(type: PortType::Json)]
    public array $si;

    /** @var array<mixed> */
    #[Output(type: PortType::Json)]
    public array $no;

    public function execute(NodeContext $context): NodeResult
    {
        $data = is_array($context->inputs['in'] ?? null) ? $context->inputs['in'] : [];
        $port = ($context->inputs['answer'] ?? 'si') === 'no' ? 'no' : 'si';

        return NodeResult::branch(['si' => $data, 'no' => $data], [$port]);
    }
}
