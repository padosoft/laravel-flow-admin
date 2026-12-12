<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Contracts;

use Illuminate\Http\Request;

/**
 * Host-side authorization for every Studio route. Each route calls exactly one
 * method before touching the core; `false` answers 403.
 *
 * @api
 */
interface StudioAuthorizer
{
    /** GET catalog */
    public function viewCatalog(Request $request): bool;

    /** GET definitions/{id} — `$definitionId` is the core definition name. */
    public function viewDefinition(Request $request, string $definitionId): bool;

    /** PUT definitions/{id}/draft */
    public function saveDraft(Request $request, string $definitionId): bool;

    /** POST definitions/{id}/publish */
    public function publish(Request $request, string $definitionId): bool;

    /** POST definitions/{id}/dry-run */
    public function dryRun(Request $request, string $definitionId): bool;

    /** GET runs/{runId} */
    public function viewRun(Request $request, string $runId): bool;

    /** POST runs/{runId}/retry and POST runs/{runId}/nodes/{nodeId}/rerun */
    public function retry(Request $request, string $runId): bool;
}
