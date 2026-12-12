<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Contracts;

/**
 * Optional last pass over every node of the run detail before it reaches
 * the browser. `$node` is the RunNodeView payload (input/output already
 * redacted by the core PayloadRedactor and truncated); return it sanitised —
 * e.g. drop personal data, add `summary`, `label` or `operationId`.
 *
 * @api
 */
interface RunNodePresenter
{
    /**
     * @param  array<string, mixed>  $node
     * @return array<string, mixed>
     */
    public function present(string $nodeType, array $node): array;
}
