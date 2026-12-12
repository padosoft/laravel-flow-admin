<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Defaults;

use Padosoft\LaravelFlowStudio\Contracts\RunNodePresenter;

/**
 * Default presenter: leaves the (already redacted and truncated) node as is.
 */
final class NullRunNodePresenter implements RunNodePresenter
{
    public function present(string $nodeType, array $node): array
    {
        return $node;
    }
}
