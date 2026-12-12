<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Support;

use DateTimeInterface;
use Padosoft\LaravelFlow\Contracts\PayloadRedactor;
use Padosoft\LaravelFlowStudio\Contracts\RunNodePresenter;
use Padosoft\LaravelFlowStudio\Schema\NodeTypeSchema;

/**
 * Builds the contract's RunView for `GET runs/{runId}`:
 * `{id, status, definitionName, version, startedAt, finishedAt, nodes, path}`
 * plus the additive fields the Studio needs: `graph` (the run's own graph
 * snapshot), `pathConnections`, `durationMs`, `can`.
 */
final class RunPayloadFactory
{
    /** Core node status => contract RunNodeView status. */
    private const array STATUS_MAP = [
        'pending' => 'pending',
        'running' => 'running',
        'succeeded' => 'succeeded',
        'failed' => 'failed',
        'skipped' => 'skipped',
        'timed_out' => 'timed_out',
        'paused' => 'waiting',
        'blocked' => 'waiting',
        'invalid_input' => 'failed',
        'dead_letter' => 'failed',
    ];

    public function __construct(
        private readonly PayloadRedactor $redactor,
        private readonly RunNodePresenter $presenter,
        private readonly int $previewBytes,
    ) {}

    /**
     * @param  array<string, mixed>  $run  {id, status, definitionName, version, startedAt, finishedAt, durationMs}
     * @param  array<string, mixed>  $graph  run graph, already redacted of writeOnly config
     * @param  array<string, array<string, mixed>>  $records  node id => {type, status, activePorts, startedAt, finishedAt, durationMs, attempts, error, input, output}
     * @param  array<string, NodeTypeSchema>  $catalogByType
     * @return array<string, mixed>
     */
    public function make(array $run, array $graph, array $records, array $catalogByType, bool $canRetry): array
    {
        $nodes = [];
        $pathInput = [];

        foreach (is_array($graph['nodes'] ?? null) ? $graph['nodes'] : [] as $node) {
            if (! is_array($node) || ! is_string($node['id'] ?? null) || ! is_string($node['type'] ?? null)) {
                continue;
            }

            $record = $records[$node['id']] ?? [];
            $raw = is_string($record['status'] ?? null) ? $record['status'] : 'pending';
            $schema = $catalogByType[$node['type']] ?? null;
            $activePorts = $record['activePorts'] ?? null;

            $pathInput[$node['id']] = [
                'status' => $raw,
                'activePorts' => is_array($activePorts) ? array_values(array_filter($activePorts, 'is_string')) : null,
                'startedAt' => self::date($record['startedAt'] ?? null),
            ];

            $view = [
                'id' => $node['id'],
                'type' => $node['type'],
                'category' => $schema?->category->value,
                'label' => $schema->label ?? $node['type'],
                'status' => self::STATUS_MAP[$raw] ?? 'failed',
                'rawStatus' => $raw,
                'startedAt' => self::date($record['startedAt'] ?? null),
                'finishedAt' => self::date($record['finishedAt'] ?? null),
                'durationMs' => is_int($record['durationMs'] ?? null) ? $record['durationMs'] : null,
                'attempts' => is_int($record['attempts'] ?? null) ? $record['attempts'] : 0,
                'error' => is_string($record['error'] ?? null) ? $record['error'] : null,
                'input' => $this->preview($record['input'] ?? null),
                'output' => $this->preview($record['output'] ?? null),
            ];

            $nodes[] = $this->presenter->present($node['type'], $view);
        }

        $path = RunPathResolver::resolve($graph, $pathInput);

        return [
            'id' => $run['id'],
            'status' => $run['status'],
            'definitionName' => $run['definitionName'],
            'version' => $run['version'],
            'startedAt' => self::date($run['startedAt'] ?? null),
            'finishedAt' => self::date($run['finishedAt'] ?? null),
            'durationMs' => $run['durationMs'] ?? null,
            'nodes' => $nodes,
            'path' => $path['nodeIds'],
            'pathConnections' => $path['connections'],
            'graph' => GraphJson::forClient($graph),
            'can' => ['retry' => $canRetry],
        ];
    }

    /**
     * Redacts with the core PayloadRedactor, then keeps top-level keys while the
     * JSON stays within the preview budget; a cut adds `_truncated: true`.
     *
     * @return array<string, mixed>|null
     */
    private function preview(mixed $payload): ?array
    {
        if (! is_array($payload)) {
            return null;
        }

        /** @var array<string, mixed> $payload */
        $redacted = $this->redactor->redact($payload);

        if (strlen((string) json_encode($redacted)) <= $this->previewBytes) {
            return $redacted;
        }

        $kept = [];

        foreach ($redacted as $key => $value) {
            $candidate = $kept + [$key => $value];

            if (strlen((string) json_encode($candidate + ['_truncated' => true])) > $this->previewBytes) {
                break;
            }

            $kept = $candidate;
        }

        return $kept + ['_truncated' => true];
    }

    private static function date(mixed $value): ?string
    {
        if ($value instanceof DateTimeInterface) {
            return $value->format(DATE_ATOM);
        }

        return is_string($value) && $value !== '' ? $value : null;
    }
}
