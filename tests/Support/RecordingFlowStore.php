<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Tests\Support;

use Padosoft\LaravelFlow\Contracts\AuditRepository;
use Padosoft\LaravelFlow\Contracts\FlowStore;
use Padosoft\LaravelFlow\Contracts\LockableFlowStore;
use Padosoft\LaravelFlow\Contracts\ManagesNodeTransactions;
use Padosoft\LaravelFlow\Contracts\RunNodeRepository;
use Padosoft\LaravelFlow\Contracts\RunRepository;

/**
 * Host FlowStore that delegates to the bound store and records every read
 * the Studio (or the engine) makes through it.
 */
final class RecordingFlowStore implements FlowStore, LockableFlowStore, ManagesNodeTransactions
{
    /** @var list<string> */
    public array $reads = [];

    public function __construct(private readonly FlowStore $inner) {}

    public function runs(): RunRepository
    {
        $this->reads[] = 'runs';

        return $this->inner->runs();
    }

    public function runNodes(): RunNodeRepository
    {
        $this->reads[] = 'runNodes';

        return $this->inner->runNodes();
    }

    public function audit(): AuditRepository
    {
        return $this->inner->audit();
    }

    public function transaction(callable $callback): mixed
    {
        return $this->inner->transaction($callback);
    }

    public function connectionName(): ?string
    {
        return $this->inner instanceof LockableFlowStore ? $this->inner->connectionName() : null;
    }

    public function lockRunForUpdate(string $runId): ?object
    {
        if (! $this->inner instanceof LockableFlowStore) {
            return null;
        }

        return $this->inner->lockRunForUpdate($runId);
    }

    public function beginNodeTransaction(): void
    {
        if ($this->inner instanceof ManagesNodeTransactions) {
            $this->inner->beginNodeTransaction();
        }
    }

    public function commitNodeTransaction(): void
    {
        if ($this->inner instanceof ManagesNodeTransactions) {
            $this->inner->commitNodeTransaction();
        }
    }

    public function rollBackNodeTransaction(): void
    {
        if ($this->inner instanceof ManagesNodeTransactions) {
            $this->inner->rollBackNodeTransaction();
        }
    }

    public function nodeTransactionLevel(): int
    {
        return $this->inner instanceof ManagesNodeTransactions ? $this->inner->nodeTransactionLevel() : 0;
    }
}
