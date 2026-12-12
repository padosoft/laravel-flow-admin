<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Defaults;

use Illuminate\Http\Request;
use Padosoft\LaravelFlowStudio\Contracts\StudioAuthorizer;

/**
 * Shipped default: every Studio route answers 403 until the host binds its
 * own authorizer in `config('flow-studio.authorizer')`.
 */
final class DenyAllStudioAuthorizer implements StudioAuthorizer
{
    public function viewCatalog(Request $request): bool
    {
        return false;
    }

    public function viewDefinition(Request $request, string $definitionId): bool
    {
        return false;
    }

    public function saveDraft(Request $request, string $definitionId): bool
    {
        return false;
    }

    public function publish(Request $request, string $definitionId): bool
    {
        return false;
    }

    public function dryRun(Request $request, string $definitionId): bool
    {
        return false;
    }

    public function viewRun(Request $request, string $runId): bool
    {
        return false;
    }

    public function retry(Request $request, string $runId): bool
    {
        return false;
    }
}
