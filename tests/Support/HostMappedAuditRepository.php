<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Tests\Support;

use DateTimeInterface;
use Illuminate\Database\Eloquent\Collection;
use Padosoft\LaravelFlow\Contracts\AuditRepository;
use Padosoft\LaravelFlow\Models\FlowAuditRecord;
use RuntimeException;

/**
 * @internal
 */
final class HostMappedAuditRepository implements AuditRepository
{
    public function append(string $runId, string $event, array $payload = [], ?string $stepName = null, ?array $businessImpact = null, ?DateTimeInterface $occurredAt = null): FlowAuditRecord
    {
        throw new RuntimeException('HostMappedFlowStore is read-only in these tests.');
    }

    public function forRun(string $runId): Collection
    {
        return new Collection;
    }
}
