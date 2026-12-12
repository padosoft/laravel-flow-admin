<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Http\Controllers;

use Closure;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\ValidationException;
use Padosoft\LaravelFlow\Contracts\DefinitionRepository;
use Padosoft\LaravelFlow\Contracts\PayloadRedactor;
use Padosoft\LaravelFlow\Contracts\RunNodeRepository;
use Padosoft\LaravelFlow\Contracts\RunRepository;
use Padosoft\LaravelFlow\Exceptions\FlowExecutionException;
use Padosoft\LaravelFlow\Graph\GraphSerializer;
use Padosoft\LaravelFlowStudio\Contracts\RunNodePresenter;
use Padosoft\LaravelFlowStudio\Contracts\StudioAuthorizer;
use Padosoft\LaravelFlowStudio\Support\ActorResolver;
use Padosoft\LaravelFlowStudio\Support\CatalogIndex;
use Padosoft\LaravelFlowStudio\Support\FlowEngineGateway;
use Padosoft\LaravelFlowStudio\Support\RunPayloadFactory;
use Padosoft\LaravelFlowStudio\Support\WriteOnlyConfig;

final class RunController
{
    public function __construct(
        private readonly RunRepository $runs,
        private readonly DefinitionRepository $definitions,
    ) {}

    public function show(StudioAuthorizer $authorizer, Request $request, string $runId, RunNodeRepository $runNodes, CatalogIndex $catalog, PayloadRedactor $redactor, RunNodePresenter $presenter): JsonResponse
    {
        abort_unless($authorizer->viewRun($request, $runId), 403);

        $run = $this->runs->find($runId);
        abort_if($run === null, 404);

        $catalogByType = $catalog->byType($request);
        $graph = WriteOnlyConfig::redact($this->runGraph($run->graph, $run->definition_name, $run->definition_version), $catalogByType);

        $records = [];

        foreach ($runNodes->forRun($runId) as $record) {
            $records[$record->node_id] = [
                'type' => $record->node_type,
                'status' => $record->status,
                'activePorts' => $record->active_ports,
                'startedAt' => $record->started_at,
                'finishedAt' => $record->finished_at,
                'durationMs' => $record->duration_ms,
                'attempts' => $record->attempts,
                'error' => $record->error_message,
                'input' => $record->inputs,
                'output' => $record->outputs,
            ];
        }

        $factory = new RunPayloadFactory($redactor, $presenter, (int) config('flow-studio.output_preview_bytes', 2048));

        return new JsonResponse($factory->make([
            'id' => $run->id,
            'status' => $run->status,
            'definitionName' => $run->definition_name,
            'version' => $run->definition_version,
            'startedAt' => $run->started_at,
            'finishedAt' => $run->finished_at,
            'durationMs' => $run->duration_ms,
        ], $graph, $records, $catalogByType, $authorizer->retry($request, $runId)));
    }

    /**
     * POST retry `{fromNodeId?}` → 202 `{runId}`.
     */
    public function retry(StudioAuthorizer $authorizer, Request $request, string $runId, FlowEngineGateway $engine): JsonResponse
    {
        abort_unless($authorizer->retry($request, $runId), 403);

        /** @var array{fromNodeId?: string|null} $body */
        $body = Validator::make($request->all(), ['fromNodeId' => ['sometimes', 'nullable', 'string']])->validate();
        $from = $body['fromNodeId'] ?? null;

        if ($from !== null) {
            $this->assertNodeInRun($runId, $from, 'fromNodeId');
        } else {
            abort_if($this->runs->find($runId) === null, 404);
        }

        return self::started(fn (): string => $engine->retryRun($runId, $from, ActorResolver::for($authorizer, $request)));
    }

    /**
     * POST nodes/{nodeId}/rerun → 202 `{runId}`.
     */
    public function rerun(StudioAuthorizer $authorizer, Request $request, string $runId, string $nodeId, FlowEngineGateway $engine): JsonResponse
    {
        abort_unless($authorizer->retry($request, $runId), 403);

        $this->assertNodeInRun($runId, $nodeId, 'nodeId');

        return self::started(fn (): string => $engine->rerunNode($runId, $nodeId, ActorResolver::for($authorizer, $request)));
    }

    private function assertNodeInRun(string $runId, string $nodeId, string $field): void
    {
        $run = $this->runs->find($runId);
        abort_if($run === null, 404);

        $graph = $this->runGraph($run->graph, $run->definition_name, $run->definition_version);

        foreach (is_array($graph['nodes'] ?? null) ? $graph['nodes'] : [] as $node) {
            if (is_array($node) && ($node['id'] ?? null) === $nodeId) {
                return;
            }
        }

        throw ValidationException::withMessages([$field => "Node [{$nodeId}] is not part of this run."]);
    }

    /**
     * The graph the run executed: its own snapshot, else the definition version it pinned.
     *
     * @param  array<string, mixed>|null  $snapshot
     * @return array<string, mixed>
     */
    private function runGraph(?array $snapshot, string $definitionName, ?int $version): array
    {
        if ($snapshot !== null && $snapshot !== []) {
            return $snapshot;
        }

        if ($version !== null) {
            return $this->definitions->find($definitionName, $version)->graph;
        }

        return ['schema_version' => GraphSerializer::SCHEMA_VERSION, 'kind' => GraphSerializer::KIND, 'metadata' => [], 'nodes' => [], 'connections' => []];
    }

    /**
     * 202 `{runId}`; a run the core refuses to retry (still running, unpinned,
     * persistence off) is a lifecycle conflict, not a server error.
     *
     * @param  Closure(): string  $start
     */
    private static function started(Closure $start): JsonResponse
    {
        try {
            return new JsonResponse(['runId' => $start()], 202);
        } catch (FlowExecutionException $e) {
            return new JsonResponse(['message' => $e->getMessage()], 409);
        }
    }
}
