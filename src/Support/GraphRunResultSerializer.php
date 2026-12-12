<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Support;

use Padosoft\LaravelFlow\Contracts\PayloadRedactor;
use Padosoft\LaravelFlow\Executor\GraphRunResult;
use Padosoft\LaravelFlow\Executor\State\NodeState;
use stdClass;

/**
 * `{runId, state, nodeStates, nodeOutputs, errors}`; outputs go through the
 * core PayloadRedactor, empty maps serialise as JSON objects.
 */
final class GraphRunResultSerializer
{
    /**
     * @return array<string, mixed>
     */
    public static function toArray(GraphRunResult $result, PayloadRedactor $redactor): array
    {
        $outputs = [];

        foreach ($result->nodeOutputs as $nodeId => $output) {
            $outputs[$nodeId] = $redactor->redact($output);
        }

        return [
            'runId' => $result->runId,
            'state' => $result->state->value,
            'nodeStates' => self::object(array_map(static fn (NodeState $s): string => $s->value, $result->nodeStates)),
            'nodeOutputs' => self::object($outputs),
            'errors' => self::object($result->errors),
        ];
    }

    /**
     * @param  array<string, mixed>  $map
     * @return array<string, mixed>|stdClass
     */
    private static function object(array $map): array|stdClass
    {
        return $map === [] ? new stdClass : $map;
    }
}
