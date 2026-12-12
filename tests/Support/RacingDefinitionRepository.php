<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Tests\Support;

use Padosoft\LaravelFlow\Contracts\DefinitionRepository;
use Padosoft\LaravelFlow\Graph\GraphDefinition;
use Padosoft\LaravelFlow\Graph\StoredDefinition;

/**
 * Simulates another tab saving the same definition between the Studio's
 * checksum check and its write (the window a row lock cannot close when the
 * definition has no rows yet).
 */
final class RacingDefinitionRepository implements DefinitionRepository
{
    public function __construct(private readonly DefinitionRepository $inner, private readonly GraphDefinition $competitor) {}

    public function createDraft(string $name, GraphDefinition $graph): StoredDefinition
    {
        return $this->inner->createDraft($name, $graph);
    }

    public function createDraftIfChanged(string $name, GraphDefinition $graph): ?StoredDefinition
    {
        $this->inner->createDraft($name, $this->competitor);

        return $this->inner->createDraftIfChanged($name, $graph);
    }

    public function find(string $name, int $version): StoredDefinition
    {
        return $this->inner->find($name, $version);
    }

    public function findById(int $id): StoredDefinition
    {
        return $this->inner->findById($id);
    }

    public function latest(string $name, ?string $status = null): ?StoredDefinition
    {
        return $this->inner->latest($name, $status);
    }

    public function publish(string $name, int $version): StoredDefinition
    {
        return $this->inner->publish($name, $version);
    }

    public function archive(string $name, int $version): StoredDefinition
    {
        return $this->inner->archive($name, $version);
    }

    public function versions(string $name): array
    {
        return $this->inner->versions($name);
    }
}
