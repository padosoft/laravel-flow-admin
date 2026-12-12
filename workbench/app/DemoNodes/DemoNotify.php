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
use RuntimeException;

/** Pretends to notify someone; fails on purpose when `fail: true` (outside dry runs). */
#[FlowNode(type: 'demo.notify', category: 'action')]
final class DemoNotify implements FlowNodeHandler
{
    /** @var array<mixed> */
    #[Input(type: PortType::Json, required: false)]
    public array $in = [];

    #[Input(type: PortType::Bool, required: false)]
    public bool $fail = false;

    /** @var array<mixed> */
    #[Output(type: PortType::Json)]
    public array $out;

    public function execute(NodeContext $context): NodeResult
    {
        if (($context->inputs['fail'] ?? false) === true && ! $context->dryRun) {
            return NodeResult::failed(new RuntimeException('Notification channel down'));
        }

        return NodeResult::success(['out' => ['sent' => ! $context->dryRun]]);
    }
}
