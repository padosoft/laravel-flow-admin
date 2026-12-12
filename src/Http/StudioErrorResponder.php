<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Http;

use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Padosoft\LaravelFlow\Graph\Exceptions\DefinitionLifecycleException;
use Padosoft\LaravelFlow\Graph\Exceptions\DefinitionNotFoundException;
use Padosoft\LaravelFlow\Graph\Exceptions\InvalidGraphException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Throwable;

/**
 * Maps exceptions raised under the `flow-studio.*` routes to the contract's
 * error shape: `{message, errors?: list<{nodeId?, path?, message}>}`.
 */
final class StudioErrorResponder
{
    public static function render(Throwable $e, Request $request): ?JsonResponse
    {
        if (! self::isStudioRequest($request)) {
            return null;
        }

        return match (true) {
            $e instanceof InvalidGraphException => self::invalidGraph($e),
            $e instanceof ValidationException => self::validation($e),
            $e instanceof DefinitionNotFoundException, $e instanceof ModelNotFoundException => new JsonResponse(['message' => 'Not found.'], 404),
            $e instanceof DefinitionLifecycleException => new JsonResponse(['message' => $e->getMessage()], 409),
            $e instanceof AuthorizationException => new JsonResponse(['message' => 'Forbidden.'], 403),
            $e instanceof HttpExceptionInterface => new JsonResponse(
                ['message' => $e->getMessage() !== '' ? $e->getMessage() : self::defaultMessage($e->getStatusCode())],
                $e->getStatusCode(),
                $e->getHeaders(),
            ),
            default => null,
        };
    }

    public static function isStudioRequest(Request $request): bool
    {
        $name = $request->route()?->getName();

        return is_string($name) && (str_starts_with($name, 'flow-studio.') || str_contains($name, '.flow-studio.'));
    }

    /**
     * Pulls the node id out of a core violation message ("... on node [n1].",
     * "... references unknown node [n2].", "... port [p] on [n3]."), taking the last match.
     */
    public static function nodeIdOf(string $violation): ?string
    {
        if (preg_match_all('/(?:node|on) \[([^\]]+)\]/', $violation, $m) > 0) {
            return $m[1][count($m[1]) - 1];
        }

        return null;
    }

    private static function invalidGraph(InvalidGraphException $e): JsonResponse
    {
        $errors = array_map(static function (string $violation): array {
            $nodeId = self::nodeIdOf($violation);

            return $nodeId === null ? ['message' => $violation] : ['nodeId' => $nodeId, 'message' => $violation];
        }, $e->violations());

        return new JsonResponse(['message' => 'The graph is invalid.', 'errors' => $errors], 422);
    }

    private static function validation(ValidationException $e): JsonResponse
    {
        $errors = [];

        foreach ($e->errors() as $path => $messages) {
            foreach ($messages as $message) {
                $errors[] = ['path' => (string) $path, 'message' => $message];
            }
        }

        return new JsonResponse(['message' => $e->getMessage(), 'errors' => $errors], 422);
    }

    private static function defaultMessage(int $status): string
    {
        return match ($status) {
            403 => 'Forbidden.',
            404 => 'Not found.',
            429 => 'Too many requests.',
            default => 'Error.',
        };
    }
}
