<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Tests\Support;

use Padosoft\LaravelFlow\Executor\GraphRunResult;
use Padosoft\LaravelFlow\Executor\State\NodeState;
use Padosoft\LaravelFlow\Executor\State\RunState;
use Padosoft\LaravelFlowStudio\Support\FlowEngineGateway;

final class FakeEngineGateway implements FlowEngineGateway
{
    /** @var list<array<int, mixed>> */
    public array $calls = [];

    public ?GraphRunResult $dryRunResult = null;

    public ?\Throwable $retryThrows = null;

    public function dryRunDefinition(string $definitionName, ?int $version, array $input): GraphRunResult
    {
        $this->calls[] = ['dryRunDefinition', $definitionName, $version, $input];

        return $this->dryRunResult ?? new GraphRunResult('dry-1', RunState::Succeeded, ['t' => NodeState::Succeeded], ['t' => []], []);
    }

    public function retryRun(string $runId, ?string $fromNodeId, array $actor): string
    {
        $this->calls[] = ['retryRun', $runId, $fromNodeId, $actor];

        if ($this->retryThrows !== null) {
            throw $this->retryThrows;
        }

        return 'r2';
    }

    public function rerunNode(string $runId, string $nodeId, array $actor): string
    {
        $this->calls[] = ['rerunNode', $runId, $nodeId, $actor];

        if ($this->retryThrows !== null) {
            throw $this->retryThrows;
        }

        return 'r3';
    }
}
