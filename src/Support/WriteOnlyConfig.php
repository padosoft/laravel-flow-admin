<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Support;

use Padosoft\LaravelFlowStudio\Schema\NodeTypeSchema;

/**
 * Keeps secrets (`"writeOnly": true` in a node type's configSchema) away from
 * the browser: {@see self::redact()} strips them on every read, and
 * {@see self::merge()} puts the stored values back when the client sends the
 * key absent, null or empty on save.
 *
 * The walk follows `properties`, `items` (each element) and
 * `additionalProperties`. Nodes whose type is not in the request's catalog
 * (filtered per user, or removed) cannot be described, so their whole config
 * is withheld on read and kept as stored on save.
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
            if (! is_array($node) || ! array_key_exists('config', $node)) {
                continue;
            }

            $schema = self::schemaFor($node, $catalogByType);
            $graph['nodes'][$i]['config'] = $schema === null || ! is_array($node['config'])
                ? []
                : self::strip($node['config'], $schema);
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
            if (! is_array($node) || ! is_string($node['id'] ?? null) || ! is_string($node['type'] ?? null)) {
                continue;
            }

            $previous = $storedById[$node['id']] ?? null;

            // Only a node of the same type may inherit stored values.
            if (! is_array($previous) || ($previous['type'] ?? null) !== $node['type'] || ! is_array($previous['config'] ?? null)) {
                continue;
            }

            $schema = self::schemaFor($node, $catalogByType);

            if ($schema === null) {
                $incoming['nodes'][$i]['config'] = $previous['config'];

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
     * @param  array<mixed>  $value
     * @param  array<mixed>  $schema
     * @return array<mixed>
     */
    private static function strip(array $value, array $schema): array
    {
        foreach ($value as $key => $child) {
            $childSchema = self::childSchema($schema, $key, array_is_list($value));

            if ($childSchema === null) {
                continue;
            }

            if (($childSchema['writeOnly'] ?? false) === true) {
                unset($value[$key]);
            } elseif (is_array($child)) {
                $value[$key] = self::strip($child, $childSchema);
            }
        }

        return $value;
    }

    /**
     * @param  array<mixed>  $value
     * @param  array<mixed>  $stored
     * @param  array<mixed>  $schema
     * @return array<mixed>
     */
    private static function restore(array $value, array $stored, array $schema): array
    {
        $isList = array_is_list($value) && isset($schema['items']);
        $keys = $isList ? array_keys($value) : array_unique([...array_keys($value), ...array_keys($stored)]);

        foreach ($keys as $key) {
            $childSchema = self::childSchema($schema, $key, $isList);

            if ($childSchema === null) {
                continue;
            }

            if (($childSchema['writeOnly'] ?? false) === true) {
                $sent = $value[$key] ?? null;

                if (($sent === null || $sent === '') && array_key_exists($key, $stored)) {
                    $value[$key] = $stored[$key];
                }
            } elseif (is_array($value[$key] ?? null) && is_array($stored[$key] ?? null)) {
                $value[$key] = self::restore($value[$key], $stored[$key], $childSchema);
            }
        }

        return $value;
    }

    /**
     * Schema that applies to `$key` inside a value described by `$schema`.
     *
     * @param  array<mixed>  $schema
     * @return array<mixed>|null
     */
    private static function childSchema(array $schema, int|string $key, bool $isList): ?array
    {
        if ($isList && is_array($schema['items'] ?? null)) {
            return $schema['items'];
        }

        $properties = $schema['properties'] ?? null;

        if (is_array($properties) && array_key_exists($key, $properties)) {
            return is_array($properties[$key]) ? $properties[$key] : null;
        }

        $additional = $schema['additionalProperties'] ?? null;

        return is_array($additional) ? $additional : null;
    }
}
