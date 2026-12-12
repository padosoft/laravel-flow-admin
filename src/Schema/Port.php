<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Schema;

use InvalidArgumentException;

/**
 * An input or output port of a node type: `id` is the core port key used in
 * connections, `label` the text shown on the handle.
 *
 * @api
 */
final readonly class Port
{
    public function __construct(public string $id, public string $label)
    {
        if (trim($id) === '') {
            throw new InvalidArgumentException('Port id must not be empty.');
        }
    }

    /**
     * @return array{id: string, label: string}
     */
    public function toArray(): array
    {
        return ['id' => $this->id, 'label' => $this->label];
    }
}
