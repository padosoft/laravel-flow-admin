<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Tests\Support;

use Padosoft\LaravelFlow\Contracts\AuditRepository;
use Padosoft\LaravelFlow\Contracts\FlowStore;
use Padosoft\LaravelFlow\Contracts\LockableFlowStore;
use Padosoft\LaravelFlow\Contracts\RunNodeRepository;
use Padosoft\LaravelFlow\Contracts\RunRepository;
use Padosoft\LaravelFlow\Contracts\SystemRunLookup;
use Padosoft\LaravelFlow\Models\FlowRunNodeRecord;
use Padosoft\LaravelFlow\Models\FlowRunRecord;

/**
 * Host store whose runs live in process memory, keyed by tenant.
 * The Studio must read these rows through FlowStore, never from flow_runs.
 */
final class HostMappedFlowStore implements FlowStore, LockableFlowStore, SystemRunLookup
{
    /** @var array<string, array<string, mixed>> */
    private array $runs = [];

    /** @var array<string, list<array<string, mixed>>> */
    private array $nodes = [];

    /**
     * @param  array<string, mixed>  $run
     * @param  list<array<string, mixed>>  $nodes
     */
    public function put(string $tenantId, array $run, array $nodes = []): void
    {
        $id = (string) $run['id'];
        $this->runs[$id] = $run + ['org_id' => $tenantId];
        $this->nodes[$id] = $nodes;
    }

    public function runs(): RunRepository
    {
        return new HostMappedRunRepository($this);
    }

    public function runNodes(): RunNodeRepository
    {
        return new HostMappedRunNodeRepository($this);
    }

    public function audit(): AuditRepository
    {
        return new HostMappedAuditRepository;
    }

    public function transaction(callable $callback): mixed
    {
        return $callback();
    }

    public function connectionName(): ?string
    {
        return null;
    }

    public function lockRunForUpdate(string $runId): ?object
    {
        $row = $this->visible($runId);

        return $row === null ? null : (object) $row;
    }

    public function findForSystem(string $runId): ?FlowRunRecord
    {
        return isset($this->runs[$runId]) ? $this->record($this->runs[$runId]) : null;
    }

    /**
     * @return array<string, mixed>|null
     */
    public function visible(string $runId): ?array
    {
        $row = $this->runs[$runId] ?? null;

        if ($row === null || HostTenantContext::$tenantId === null) {
            return null;
        }

        return ($row['org_id'] ?? null) === HostTenantContext::$tenantId ? $row : null;
    }

    /**
     * @return list<array<string, mixed>>
     */
    public function visibleNodes(string $runId): array
    {
        return $this->visible($runId) === null ? [] : ($this->nodes[$runId] ?? []);
    }

    /**
     * @param  array<string, mixed>  $attributes
     */
    public function record(array $attributes): FlowRunRecord
    {
        $record = new FlowRunRecord;
        $record->forceFill($attributes);
        $record->exists = true;

        return $record;
    }

    /**
     * @param  array<string, mixed>  $attributes
     */
    public function nodeRecord(array $attributes): FlowRunNodeRecord
    {
        $record = new FlowRunNodeRecord;
        $record->forceFill($attributes);
        $record->exists = true;

        return $record;
    }
}
