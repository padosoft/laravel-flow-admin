<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Http\Controllers;

use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Padosoft\LaravelFlow\Contracts\DefinitionRepository;
use Padosoft\LaravelFlow\Contracts\PayloadRedactor;
use Padosoft\LaravelFlow\Graph\Exceptions\DefinitionNotFoundException;
use Padosoft\LaravelFlow\Graph\GraphSerializer;
use Padosoft\LaravelFlow\Graph\StoredDefinition;
use Padosoft\LaravelFlowStudio\Contracts\StudioAuthorizer;
use Padosoft\LaravelFlowStudio\Schema\NodeTypeSchema;
use Padosoft\LaravelFlowStudio\Support\CatalogIndex;
use Padosoft\LaravelFlowStudio\Support\ConcurrentSaveException;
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

        try {
            return DefinitionLock::run($id, function () use ($id, $body, $catalogByType, $base): JsonResponse {
                $current = $this->currentVersion($id);

                if ($current?->checksum !== $base) {
                    return self::conflict($current?->checksum);
                }

                $refused = self::nodesOutsideCatalog($body['graph'], $current === null ? [] : $current->graph, $catalogByType);

                if ($refused !== []) {
                    return new JsonResponse(['message' => 'The graph is invalid.', 'errors' => $refused], 422);
                }

                $graph = $current === null ? $body['graph'] : WriteOnlyConfig::merge($body['graph'], $current->graph, $catalogByType);
                // The row lock cannot cover a name with no rows yet: if another save
                // slipped in, the core numbers ours past it, and we roll back.
                $expected = ($this->definitions->latest($id)->version ?? 0) + 1;
                $created = $this->definitions->createDraftIfChanged($id, (new GraphSerializer)->fromArray($graph));

                if ($created !== null && $created->version !== $expected) {
                    throw new ConcurrentSaveException;
                }

                $saved = $created ?? $this->definitions->latest($id);

                if ($saved === null) {
                    throw new DefinitionNotFoundException($id, 0);
                }

                return new JsonResponse(['checksum' => $saved->checksum, 'version' => $saved->version, 'changed' => $created !== null]);
            });
        } catch (ConcurrentSaveException) {
            return self::conflict($this->currentVersion($id)?->checksum);
        } catch (QueryException $e) {
            // Two first saves can also meet as a deadlock / serialization failure.
            if (in_array((string) $e->getCode(), ['40001', '40P01'], true)) {
                return self::conflict($this->currentVersion($id)?->checksum);
            }

            throw $e;
        }
    }

    /**
     * Nodes the user could not have placed: a type missing from their catalog,
     * unless the same node (id and type) is already stored.
     *
     * @param  array<string, mixed>  $incoming
     * @param  array<string, mixed>  $stored
     * @param  array<string, NodeTypeSchema>  $catalogByType
     * @return list<array{nodeId: string, message: string}>
     */
    private static function nodesOutsideCatalog(array $incoming, array $stored, array $catalogByType): array
    {
        $storedTypes = [];

        foreach (is_array($stored['nodes'] ?? null) ? $stored['nodes'] : [] as $node) {
            if (is_array($node) && is_string($node['id'] ?? null)) {
                $storedTypes[$node['id']] = $node['type'] ?? null;
            }
        }

        $refused = [];

        foreach (is_array($incoming['nodes'] ?? null) ? $incoming['nodes'] : [] as $node) {
            if (! is_array($node) || ! is_string($node['id'] ?? null) || ! is_string($node['type'] ?? null)) {
                continue;
            }

            if (! isset($catalogByType[$node['type']]) && ($storedTypes[$node['id']] ?? null) !== $node['type']) {
                $refused[] = ['nodeId' => $node['id'], 'message' => "Node type [{$node['type']}] is not available."];
            }
        }

        return $refused;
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
     * POST dry-run `{input, version?}` (default: the current version, as GET shows it).
     */
    public function dryRun(StudioAuthorizer $authorizer, Request $request, string $id, FlowEngineGateway $engine, PayloadRedactor $redactor): JsonResponse
    {
        abort_unless($authorizer->dryRun($request, $id), 403);

        /** @var array{input?: array<string, mixed>, version?: int|null} $body */
        $body = Validator::make($request->all(), [
            'input' => ['present', 'array'],
            'version' => ['sometimes', 'nullable', 'integer', 'min:1'],
        ])->validate();

        // Default: the version the editor shows (GET), never an older draft left behind by a publish.
        $version = isset($body['version'])
            ? $this->definitions->find($id, (int) $body['version'])->version
            : $this->currentVersion($id)?->version;

        if ($version === null) {
            throw new DefinitionNotFoundException($id, 0);
        }

        $result = $engine->dryRunDefinition($id, $version, $body['input'] ?? []);

        return new JsonResponse(['result' => GraphRunResultSerializer::toArray($result, $redactor)]);
    }

    /**
     * Highest version that is not archived (same rule as the GET payload), read
     * with two indexed queries instead of loading every version's graph.
     */
    private function currentVersion(string $id): ?StoredDefinition
    {
        $draft = $this->definitions->latest($id, StoredDefinition::STATUS_DRAFT);
        $published = $this->definitions->latest($id, StoredDefinition::STATUS_PUBLISHED);

        if ($draft === null || $published === null) {
            return $draft ?? $published;
        }

        return $draft->version > $published->version ? $draft : $published;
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
