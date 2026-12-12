<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Support;

use Padosoft\LaravelFlow\Executor\GraphRunResult;

/**
 * The three core 3.0 engine calls the Studio makes. A seam so the HTTP layer
 * can be tested without executing flows; {@see CoreFlowEngineGateway} is the
 * only production implementation.
 *
 * @internal
 */
interface FlowEngineGateway
{
    /**
     * @param  array<string, mixed>  $input
     */
    public function dryRunDefinition(string $definitionName, ?int $version, array $input): GraphRunResult;

    /**
     * @param  array<string, mixed>  $actor
     */
    public function retryRun(string $runId, ?string $fromNodeId, array $actor): string;

    /**
     * @param  array<string, mixed>  $actor
     */
    public function rerunNode(string $runId, string $nodeId, array $actor): string;
}
