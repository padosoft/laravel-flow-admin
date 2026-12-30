<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Tests\Support;

use DateTimeInterface;
use Illuminate\Database\Eloquent\Collection;
use Padosoft\LaravelFlow\Contracts\RunNodeRepository;
use Padosoft\LaravelFlow\Models\FlowRunNodeRecord;
use RuntimeException;

/**
 * @internal
 */
final class HostMappedRunNodeRepository implements RunNodeRepository
{
    public function __construct(private readonly HostMappedFlowStore $store) {}

    public function createOrUpdate(string $runId, string $nodeId, array $attributes): FlowRunNodeRecord
    {
        throw new RuntimeException('HostMappedFlowStore is read-only in these tests.');
    }

    public function forRun(string $runId): Collection
    {
        $records = [];

        foreach ($this->store->visibleNodes($runId) as $row) {
            $records[] = $this->store->nodeRecord($row);
        }

        return new Collection($records);
    }

    public function states(string $runId): array
    {
        return [];
    }

    public function claim(string $runId, string $nodeId, DateTimeInterface $startedAt): bool
    {
        return false;
    }

    public function releaseClaim(string $runId, string $nodeId): bool
    {
        return false;
    }

    public function terminate(string $runId, string $nodeId, string $expectedStatus, string $newStatus, DateTimeInterface $finishedAt, ?int $durationMs, ?string $errorClass = null, ?string $errorMessage = null): bool
    {
        return false;
    }
}
