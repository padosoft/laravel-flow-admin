<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Support;

use stdClass;

/**
 * The core stores `{}` and decodes it as `[]`; JSON clients need objects for
 * the graph metadata and every node config (a `[]` config fails a
 * `type: object` schema in the browser).
 *
 * @internal
 */
final class GraphJson
{
    /**
     * @param  array<string, mixed>  $graph
     * @return array<string, mixed>
     */
    public static function forClient(array $graph): array
    {
        if (($graph['metadata'] ?? null) === []) {
            $graph['metadata'] = new stdClass;
        }

        foreach (is_array($graph['nodes'] ?? null) ? $graph['nodes'] : [] as $i => $node) {
            if (is_array($node) && (! array_key_exists('config', $node) || $node['config'] === [] || $node['config'] === null)) {
                $graph['nodes'][$i]['config'] = new stdClass;
            }
        }

        return $graph;
    }
}
