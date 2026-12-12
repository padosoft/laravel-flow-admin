<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Support;

use Padosoft\LaravelFlow\Contracts\DefinitionRepository;
use Padosoft\LaravelFlow\Executor\GraphRunResult;
use Padosoft\LaravelFlow\FlowEngine;
use Padosoft\LaravelFlow\Graph\GraphSerializer;
use Padosoft\LaravelFlow\Graph\StoredDefinition;

/**
 * Delegates to {@see FlowEngine} (padosoft/laravel-flow ^3.0):
 * dryRunDefinition(), retryRun(), rerunNode().
 *
 * The core only runs PUBLISHED versions by definition id; the Studio's
 * "try it" button works on drafts, so a draft version is dry-run as a plain
 * graph through FlowEngine::dryRunGraph() under the definition's name.
 *
 * @internal
 */
final class CoreFlowEngineGateway implements FlowEngineGateway
{
    public function __construct(
        private readonly FlowEngine $engine,
        private readonly DefinitionRepository $definitions,
    ) {}

    public function dryRunDefinition(string $definitionName, ?int $version, array $input): GraphRunResult
    {
        if ($version !== null) {
            $stored = $this->definitions->find($definitionName, $version);

            if ($stored->status !== StoredDefinition::STATUS_PUBLISHED) {
                return $this->engine->dryRunGraph((new GraphSerializer)->fromArray($stored->graph), $input, null, $definitionName);
            }
        }

        return $this->engine->dryRunDefinition($definitionName, $version, $input);
    }

    public function retryRun(string $runId, ?string $fromNodeId, array $actor): string
    {
        return $this->engine->retryRun($runId, $fromNodeId, $actor);
    }

    public function rerunNode(string $runId, string $nodeId, array $actor): string
    {
        return $this->engine->rerunNode($runId, $nodeId, $actor);
    }
}
