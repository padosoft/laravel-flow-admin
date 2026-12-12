<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Support;

use LogicException;
use Padosoft\LaravelFlow\Executor\GraphRunResult;
use Padosoft\LaravelFlow\FlowEngine;

/**
 * Delegates to {@see FlowEngine} (padosoft/laravel-flow ^3.0):
 * dryRunDefinition(), retryRun(), rerunNode().
 *
 * @internal
 */
final class CoreFlowEngineGateway implements FlowEngineGateway
{
    public function __construct(private readonly FlowEngine $engine) {}

    public function dryRunDefinition(string $definitionName, ?int $version, array $input): GraphRunResult
    {
        if (! method_exists($this->engine, 'dryRunDefinition')) {
            throw self::missing('dryRunDefinition');
        }

        $result = $this->engine->dryRunDefinition($definitionName, $version, $input);

        if (! $result instanceof GraphRunResult) {
            throw new LogicException('FlowEngine::dryRunDefinition() must return a GraphRunResult.');
        }

        return $result;
    }

    public function retryRun(string $runId, ?string $fromNodeId, array $actor): string
    {
        if (! method_exists($this->engine, 'retryRun')) {
            throw self::missing('retryRun');
        }

        return (string) $this->engine->retryRun($runId, $fromNodeId, $actor);
    }

    public function rerunNode(string $runId, string $nodeId, array $actor): string
    {
        if (! method_exists($this->engine, 'rerunNode')) {
            throw self::missing('rerunNode');
        }

        return (string) $this->engine->rerunNode($runId, $nodeId, $actor);
    }

    private static function missing(string $method): LogicException
    {
        return new LogicException("FlowEngine::{$method}() is not available: padosoft/laravel-flow ^3.0 is required.");
    }
}
