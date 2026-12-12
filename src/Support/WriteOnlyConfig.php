<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Support;

use Padosoft\LaravelFlowStudio\Schema\NodeTypeSchema;

/**
 * Keeps secrets (`"writeOnly": true` in a node type's configSchema) away from
 * the browser: {@see self::redact()} strips them on every read, and
 * {@see self::merge()} puts the stored values back when the client sends the
 * key absent or null on save.
 */
final class WriteOnlyConfig
{
    /**
     * @param  array<string, mixed>  $graph  core graph envelope
     * @param  array<string, NodeTypeSchema>  $catalogByType
     * @return array<string, mixed>
     */
    public static function redact(array $graph, array $catalogByType): array
    {
        if (! is_array($graph['nodes'] ?? null)) {
            return $graph;
        }

        foreach ($graph['nodes'] as $i => $node) {
            $schema = self::schemaFor($node, $catalogByType);

            if ($schema === null || ! is_array($node['config'] ?? null)) {
                continue;
            }

            $graph['nodes'][$i]['config'] = self::strip($node['config'], $schema);
        }

        return $graph;
    }

    /**
     * @param  array<string, mixed>  $incoming  graph sent by the client
     * @param  array<string, mixed>  $stored  latest stored graph
     * @param  array<string, NodeTypeSchema>  $catalogByType
     * @return array<string, mixed>
     */
    public static function merge(array $incoming, array $stored, array $catalogByType): array
    {
        if (! is_array($incoming['nodes'] ?? null) || ! is_array($stored['nodes'] ?? null)) {
            return $incoming;
        }

        $storedById = [];

        foreach ($stored['nodes'] as $node) {
            if (is_array($node) && is_string($node['id'] ?? null)) {
                $storedById[$node['id']] = $node;
            }
        }

        foreach ($incoming['nodes'] as $i => $node) {
            $schema = self::schemaFor($node, $catalogByType);

            if ($schema === null || ! is_array($node) || ! is_string($node['id'] ?? null)) {
                continue;
            }

            $previous = $storedById[$node['id']] ?? null;

            // Only a node of the same type may inherit a stored secret.
            if (! is_array($previous) || ($previous['type'] ?? null) !== $node['type'] || ! is_array($previous['config'] ?? null)) {
                continue;
            }

            $config = is_array($node['config'] ?? null) ? $node['config'] : [];
            $incoming['nodes'][$i]['config'] = self::restore($config, $previous['config'], $schema);
        }

        return $incoming;
    }

    /**
     * @param  array<string, NodeTypeSchema>  $catalogByType
     * @return array<string, mixed>|null
     */
    private static function schemaFor(mixed $node, array $catalogByType): ?array
    {
        if (! is_array($node) || ! is_string($node['type'] ?? null)) {
            return null;
        }

        return ($catalogByType[$node['type']] ?? null)?->configSchema;
    }

    /**
     * @param  array<mixed>  $config
     * @param  array<string, mixed>  $schema
     * @return array<mixed>
     */
    private static function strip(array $config, array $schema): array
    {
        foreach (self::properties($schema) as $key => $property) {
            if (! array_key_exists($key, $config)) {
                continue;
            }

            if (($property['writeOnly'] ?? false) === true) {
                unset($config[$key]);
            } elseif (is_array($config[$key]) && self::properties($property) !== []) {
                $config[$key] = self::strip($config[$key], $property);
            }
        }

        return $config;
    }

    /**
     * @param  array<mixed>  $config
     * @param  array<mixed>  $stored
     * @param  array<string, mixed>  $schema
     * @return array<mixed>
     */
    private static function restore(array $config, array $stored, array $schema): array
    {
        foreach (self::properties($schema) as $key => $property) {
            if (($property['writeOnly'] ?? false) === true) {
                if (($config[$key] ?? null) === null && array_key_exists($key, $stored)) {
                    $config[$key] = $stored[$key];
                }
            } elseif (is_array($config[$key] ?? null) && is_array($stored[$key] ?? null) && self::properties($property) !== []) {
                $config[$key] = self::restore($config[$key], $stored[$key], $property);
            }
        }

        return $config;
    }

    /**
     * @param  array<mixed>  $schema
     * @return array<string, array<string, mixed>>
     */
    private static function properties(array $schema): array
    {
        $properties = $schema['properties'] ?? [];

        if (! is_array($properties)) {
            return [];
        }

        $out = [];

        foreach ($properties as $key => $property) {
            if (is_string($key) && is_array($property)) {
                $out[$key] = $property;
            }
        }

        return $out;
    }
}
