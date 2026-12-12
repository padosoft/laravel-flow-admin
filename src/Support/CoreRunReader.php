<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Support;

use Padosoft\LaravelFlow\Contracts\RunNodeRepository;
use Padosoft\LaravelFlow\Contracts\RunRepository;

/**
 * The only place that reads core run records. The core's @api RunRepository
 * and RunNodeRepository return FlowRunRecord / FlowRunNodeRecord, which the
 * core marks @internal: this adapter turns them into plain arrays so a future
 * public read model of the core replaces one class.
 *
 * @internal
 */
final class CoreRunReader
{
    public function __construct(
        private readonly RunRepository $runs,
        private readonly RunNodeRepository $runNodes,
    ) {}

    /**
     * @return array{id: string, status: string, definitionName: string, version: int|null, graph: array<string, mixed>|null, startedAt: \DateTimeInterface|null, finishedAt: \DateTimeInterface|null, durationMs: int|null}|null
     */
    public function run(string $runId): ?array
    {
        $run = $this->runs->find($runId);

        if ($run === null) {
            return null;
        }

        return [
            'id' => $run->id,
            'status' => $run->status,
            'definitionName' => $run->definition_name,
            'version' => $run->definition_version,
            'graph' => $run->graph,
            'startedAt' => $run->started_at,
            'finishedAt' => $run->finished_at,
            'durationMs' => $run->duration_ms,
        ];
    }

    /**
     * @return array<string, array<string, mixed>> node id => {type, status, activePorts, startedAt, finishedAt, durationMs, attempts, error, input, output}
     */
    public function nodes(string $runId): array
    {
        $records = [];

        foreach ($this->runNodes->forRun($runId) as $record) {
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

        return $records;
    }
}
