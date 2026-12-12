<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Padosoft\LaravelFlow\Contracts\DefinitionRepository;
use Padosoft\LaravelFlow\Contracts\PayloadRedactor;
use Padosoft\LaravelFlow\Graph\Exceptions\DefinitionNotFoundException;
use Padosoft\LaravelFlow\Graph\GraphSerializer;
use Padosoft\LaravelFlow\Graph\StoredDefinition;
use Padosoft\LaravelFlowStudio\Contracts\StudioAuthorizer;
use Padosoft\LaravelFlowStudio\Support\CatalogIndex;
use Padosoft\LaravelFlowStudio\Support\DefinitionLock;
use Padosoft\LaravelFlowStudio\Support\DefinitionPayloadFactory;
use Padosoft\LaravelFlowStudio\Support\FlowEngineGateway;
use Padosoft\LaravelFlowStudio\Support\GraphRunResultSerializer;
use Padosoft\LaravelFlowStudio\Support\WriteOnlyConfig;

final class DefinitionController
{
    public function __construct(
        private readonly DefinitionRepository $definitions,
    ) {}

    public function show(StudioAuthorizer $authorizer, CatalogIndex $catalog, Request $request, string $id): JsonResponse
    {
        abort_unless($authorizer->viewDefinition($request, $id), 403);

        return new JsonResponse(DefinitionPayloadFactory::make($id, $this->definitions->versions($id), $catalog->byType($request)));
    }

    /**
     * PUT draft `{graph, baseChecksum}`: optimistic concurrency on the checksum of
     * the latest draft-or-published version.
     */
    public function saveDraft(StudioAuthorizer $authorizer, CatalogIndex $catalog, Request $request, string $id): JsonResponse
    {
        abort_unless($authorizer->saveDraft($request, $id), 403);

        /** @var array{graph: array<string, mixed>, baseChecksum?: string|null} $body */
        $body = Validator::make($request->all(), [
            'graph' => ['required', 'array'],
            'baseChecksum' => ['present', 'nullable', 'string'],
        ])->validate();

        $catalogByType = $catalog->byType($request);
        $base = $body['baseChecksum'] ?? null;

        return DefinitionLock::run($id, function () use ($id, $body, $catalogByType, $base): JsonResponse {
            $current = $this->currentVersion($id);

            if ($current?->checksum !== $base) {
                return self::conflict($current?->checksum);
            }

            $graph = $current === null ? $body['graph'] : WriteOnlyConfig::merge($body['graph'], $current->graph, $catalogByType);
            $created = $this->definitions->createDraftIfChanged($id, (new GraphSerializer)->fromArray($graph));
            $saved = $created ?? $this->definitions->latest($id);

            if ($saved === null) {
                throw new DefinitionNotFoundException($id, 0);
            }

            return new JsonResponse(['checksum' => $saved->checksum, 'version' => $saved->version, 'changed' => $created !== null]);
        });
    }

    /**
     * POST publish `{version, checksum}`.
     */
    public function publish(StudioAuthorizer $authorizer, Request $request, string $id): JsonResponse
    {
        abort_unless($authorizer->publish($request, $id), 403);

        /** @var array{version: int, checksum: string} $body */
        $body = Validator::make($request->all(), [
            'version' => ['required', 'integer', 'min:1'],
            'checksum' => ['required', 'string'],
        ])->validate();

        return DefinitionLock::run($id, function () use ($id, $body): JsonResponse {
            $stored = $this->definitions->find($id, (int) $body['version']);

            if ($stored->checksum !== $body['checksum']) {
                return self::conflict($stored->checksum);
            }

            $published = $this->definitions->publish($id, $stored->version);

            return new JsonResponse(['version' => $published->version, 'checksum' => $published->checksum, 'status' => $published->status]);
        });
    }

    /**
     * POST dry-run `{input, version?}` (default: the latest draft, else the latest version).
     */
    public function dryRun(StudioAuthorizer $authorizer, Request $request, string $id, FlowEngineGateway $engine, PayloadRedactor $redactor): JsonResponse
    {
        abort_unless($authorizer->dryRun($request, $id), 403);

        /** @var array{input?: array<string, mixed>, version?: int|null} $body */
        $body = Validator::make($request->all(), [
            'input' => ['present', 'array'],
            'version' => ['sometimes', 'nullable', 'integer', 'min:1'],
        ])->validate();

        $version = isset($body['version'])
            ? $this->definitions->find($id, (int) $body['version'])->version
            : ($this->definitions->latest($id, StoredDefinition::STATUS_DRAFT) ?? $this->definitions->latest($id))?->version;

        if ($version === null) {
            throw new DefinitionNotFoundException($id, 0);
        }

        $result = $engine->dryRunDefinition($id, $version, $body['input'] ?? []);

        return new JsonResponse(['result' => GraphRunResultSerializer::toArray($result, $redactor)]);
    }

    private function currentVersion(string $id): ?StoredDefinition
    {
        $current = null;

        foreach ($this->definitions->versions($id) as $stored) {
            if ($stored->status !== StoredDefinition::STATUS_ARCHIVED) {
                $current = $stored;
            }
        }

        return $current;
    }

    private static function conflict(?string $currentChecksum): JsonResponse
    {
        return new JsonResponse([
            'message' => 'The definition was changed by someone else. Reload it before saving.',
            'code' => 'checksum_superato',
            'currentChecksum' => $currentChecksum,
        ], 409);
    }
}
