<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Tests\Support;

use Padosoft\LaravelFlow\Contracts\RunRepository;
use Padosoft\LaravelFlow\Models\FlowRunRecord;
use RuntimeException;

/**
 * @internal
 */
final class HostMappedRunRepository implements RunRepository
{
    public function __construct(private readonly HostMappedFlowStore $store) {}

    public function create(array $attributes): FlowRunRecord
    {
        throw new RuntimeException('HostMappedFlowStore is read-only in these tests.');
    }

    public function update(string $runId, array $attributes): FlowRunRecord
    {
        throw new RuntimeException('HostMappedFlowStore is read-only in these tests.');
    }

    public function find(string $runId): ?FlowRunRecord
    {
        $row = $this->store->visible($runId);

        return $row === null ? null : $this->store->record($row);
    }

    public function findByIdempotencyKey(string $idempotencyKey): ?FlowRunRecord
    {
        return null;
    }
}
