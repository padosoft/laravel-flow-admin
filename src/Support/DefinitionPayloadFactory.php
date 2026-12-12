<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Support;

use Padosoft\LaravelFlow\Graph\Exceptions\DefinitionNotFoundException;
use Padosoft\LaravelFlow\Graph\StoredDefinition;
use Padosoft\LaravelFlowStudio\Schema\NodeTypeSchema;

/**
 * Builds the `GET definitions/{id}` payload: the latest version that is
 * either a draft or published (archived versions are history), plus the
 * whole version list.
 */
final class DefinitionPayloadFactory
{
    /**
     * @param  list<StoredDefinition>  $versions  ascending, as the core returns them
     * @param  array<string, NodeTypeSchema>  $catalogByType
     * @return array{definition: array<string, mixed>, versions: list<array<string, mixed>>}
     */
    public static function make(string $name, array $versions, array $catalogByType): array
    {
        $current = null;
        $published = null;

        foreach ($versions as $stored) {
            if ($stored->status === StoredDefinition::STATUS_PUBLISHED) {
                $published = $stored;
            }

            if ($stored->status !== StoredDefinition::STATUS_ARCHIVED) {
                $current = $stored;
            }
        }

        if ($current === null) {
            throw new DefinitionNotFoundException($name, 0);
        }

        return [
            'definition' => [
                'id' => $name,
                'version' => $current->version,
                'status' => $current->status,
                'checksum' => $current->checksum,
                'graph' => GraphJson::forClient(WriteOnlyConfig::redact($current->graph, $catalogByType)),
                'publishedVersion' => $published?->version,
            ],
            'versions' => array_map(static fn (StoredDefinition $s): array => [
                'version' => $s->version,
                'status' => $s->status,
                'checksum' => $s->checksum,
                'publishedAt' => $s->publishedAt?->format(DATE_ATOM),
            ], $versions),
        ];
    }
}
