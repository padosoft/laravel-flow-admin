<?php

declare(strict_types=1);

namespace Workbench\App;

use Illuminate\Http\Request;
use Padosoft\LaravelFlowStudio\Contracts\ResolvesActor;
use Padosoft\LaravelFlowStudio\Contracts\StudioAuthorizer;

/** Demo only: lets everyone do everything. Never ship this in a host. */
final class AllowAllStudioAuthorizer implements ResolvesActor, StudioAuthorizer
{
    public function viewCatalog(Request $request): bool
    {
        return true;
    }

    public function viewDefinition(Request $request, string $definitionId): bool
    {
        return true;
    }

    public function saveDraft(Request $request, string $definitionId): bool
    {
        return true;
    }

    public function publish(Request $request, string $definitionId): bool
    {
        return true;
    }

    public function dryRun(Request $request, string $definitionId): bool
    {
        return true;
    }

    public function viewRun(Request $request, string $runId): bool
    {
        return true;
    }

    public function retry(Request $request, string $runId): bool
    {
        return true;
    }

    public function actor(Request $request): array
    {
        return ['type' => 'demo', 'id' => 'workbench'];
    }
}
