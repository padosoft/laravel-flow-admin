<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Tests\Support;

use Illuminate\Http\Request;
use Padosoft\LaravelFlowStudio\Contracts\ResolvesActor;
use Padosoft\LaravelFlowStudio\Contracts\StudioAuthorizer;

/**
 * Test authorizer: allows everything except the methods listed in $deny and
 * records every call as "method:id".
 */
final class RecordingAuthorizer implements ResolvesActor, StudioAuthorizer
{
    /** @var list<string> */
    public array $calls = [];

    /**
     * @param  list<string>  $deny
     * @param  array<string, mixed>  $actor
     */
    public function __construct(public array $deny = [], public array $actor = ['type' => 'user', 'id' => '1']) {}

    public function viewCatalog(Request $request): bool
    {
        return $this->check('viewCatalog', '');
    }

    public function viewDefinition(Request $request, string $definitionId): bool
    {
        return $this->check('viewDefinition', $definitionId);
    }

    public function saveDraft(Request $request, string $definitionId): bool
    {
        return $this->check('saveDraft', $definitionId);
    }

    public function publish(Request $request, string $definitionId): bool
    {
        return $this->check('publish', $definitionId);
    }

    public function dryRun(Request $request, string $definitionId): bool
    {
        return $this->check('dryRun', $definitionId);
    }

    public function viewRun(Request $request, string $runId): bool
    {
        return $this->check('viewRun', $runId);
    }

    public function retry(Request $request, string $runId): bool
    {
        return $this->check('retry', $runId);
    }

    public function actor(Request $request): array
    {
        return $this->actor;
    }

    private function check(string $method, string $id): bool
    {
        $this->calls[] = $id === '' ? $method : "{$method}:{$id}";

        return ! in_array($method, $this->deny, true);
    }
}
