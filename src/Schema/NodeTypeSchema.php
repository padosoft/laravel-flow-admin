<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Schema;

use InvalidArgumentException;
use stdClass;

/**
 * One palette entry, serialised 1:1 to the contract's NodeTypeSchema.
 *
 * @api
 */
final readonly class NodeTypeSchema
{
    /**
     * @param  list<Port>  $inputs
     * @param  list<Port>  $outputs
     * @param  array<string, mixed>  $configSchema  JSON Schema of the node config
     * @param  array<string, array<string, mixed>>|null  $uiSchema  field → `{renderer, props?}`; nested object fields by dotted path (`'approver.id'`) or by a nested map (an entry without `renderer`)
     * @param  string|null  $group  3.2: palette section id (one of the Studio's `paletteGroups`); default the category's section
     * @param  string|null  $badge  3.2: small badge in the palette and on the block (`'new'` is translated by the Studio)
     */
    public function __construct(
        public string $type,
        public NodeCategory $category,
        public string $label,
        public string $description,
        public string $icon,
        public array $inputs,
        public array $outputs,
        public array $configSchema,
        public ?string $color = null,
        public ?array $uiSchema = null,
        public ?string $disabledReason = null,
        public ?string $group = null,
        public ?string $badge = null,
    ) {
        if (trim($type) === '') {
            throw new InvalidArgumentException('Node type must not be empty.');
        }

        self::assertUniquePorts($inputs, 'input');
        self::assertUniquePorts($outputs, 'output');
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(): array
    {
        $out = [
            'type' => $this->type,
            'category' => $this->category->value,
            'label' => $this->label,
            'description' => $this->description,
            'icon' => $this->icon,
        ];

        if ($this->color !== null) {
            $out['color'] = $this->color;
        }

        $out['inputs'] = array_map(static fn (Port $p): array => $p->toArray(), $this->inputs);
        $out['outputs'] = array_map(static fn (Port $p): array => $p->toArray(), $this->outputs);
        // An empty PHP array would serialise as a JSON list; a schema is an object.
        $out['configSchema'] = $this->configSchema === [] ? new stdClass : $this->configSchema;

        if ($this->uiSchema !== null) {
            $out['uiSchema'] = $this->uiSchema;
        }

        if ($this->disabledReason !== null) {
            $out['disabledReason'] = $this->disabledReason;
        }

        if ($this->group !== null) {
            $out['group'] = $this->group;
        }

        if ($this->badge !== null) {
            $out['badge'] = $this->badge;
        }

        return $out;
    }

    /**
     * @param  list<Port>  $ports
     */
    private static function assertUniquePorts(array $ports, string $kind): void
    {
        $seen = [];

        foreach ($ports as $port) {
            if (isset($seen[$port->id])) {
                throw new InvalidArgumentException("Duplicate {$kind} port id [{$port->id}].");
            }

            $seen[$port->id] = true;
        }
    }
}
