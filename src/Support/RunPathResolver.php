<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Support;

/**
 * Computes the highlighted path of a run on the run's own graph.
 *
 * A node is on the path when its status is neither `pending` nor `skipped`.
 * A connection is on the path when its source succeeded, its source port is
 * one of the source's active ports (null = every port) and its target is on
 * the path.
 */
final class RunPathResolver
{
    private const array OFF_PATH = ['pending', 'skipped'];

    /**
     * @param  array<string, mixed>  $graph  core graph envelope
     * @param  array<string, array{status: string, activePorts: list<string>|null, startedAt?: string|null}>  $nodes
     * @return array{nodeIds: list<string>, connections: list<array{sourceNodeId: string, sourcePortKey: string, targetNodeId: string, targetPortKey: string}>}
     */
    public static function resolve(array $graph, array $nodes): array
    {
        $order = [];

        foreach (is_array($graph['nodes'] ?? null) ? $graph['nodes'] : [] as $index => $node) {
            if (is_array($node) && is_string($node['id'] ?? null)) {
                $order[$node['id']] = (int) $index;
            }
        }

        $onPath = [];

        foreach ($nodes as $id => $node) {
            if (isset($order[$id]) && ! in_array($node['status'], self::OFF_PATH, true)) {
                $onPath[] = $id;
            }
        }

        usort($onPath, static function (string $a, string $b) use ($nodes, $order): int {
            $sa = $nodes[$a]['startedAt'] ?? null;
            $sb = $nodes[$b]['startedAt'] ?? null;

            if ($sa !== null && $sb !== null && $sa !== $sb) {
                return strcmp($sa, $sb);
            }

            if (($sa === null) !== ($sb === null)) {
                return $sa === null ? 1 : -1;
            }

            return $order[$a] <=> $order[$b];
        });

        $onPathSet = array_flip($onPath);
        $connections = [];

        foreach (is_array($graph['connections'] ?? null) ? $graph['connections'] : [] as $wire) {
            if (! is_array($wire)
                || ! is_string($wire['sourceNodeId'] ?? null) || ! is_string($wire['sourcePortKey'] ?? null)
                || ! is_string($wire['targetNodeId'] ?? null) || ! is_string($wire['targetPortKey'] ?? null)) {
                continue;
            }

            $source = $nodes[$wire['sourceNodeId']] ?? null;

            if ($source === null || $source['status'] !== 'succeeded' || ! isset($onPathSet[$wire['targetNodeId']])) {
                continue;
            }

            if ($source['activePorts'] !== null && ! in_array($wire['sourcePortKey'], $source['activePorts'], true)) {
                continue;
            }

            $connections[] = [
                'sourceNodeId' => $wire['sourceNodeId'],
                'sourcePortKey' => $wire['sourcePortKey'],
                'targetNodeId' => $wire['targetNodeId'],
                'targetPortKey' => $wire['targetPortKey'],
            ];
        }

        return ['nodeIds' => $onPath, 'connections' => $connections];
    }
}
