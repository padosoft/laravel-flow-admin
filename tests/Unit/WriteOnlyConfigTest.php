<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Tests\Unit;

use Padosoft\LaravelFlowStudio\Schema\NodeTypeSchema;
use Padosoft\LaravelFlowStudio\Support\WriteOnlyConfig;
use Padosoft\LaravelFlowStudio\Tests\Support\Schemas;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

final class WriteOnlyConfigTest extends TestCase
{
    /**
     * @return array<string, NodeTypeSchema>
     */
    private function catalog(): array
    {
        return ['hook' => Schemas::make(type: 'hook', configSchema: [
            'type' => 'object',
            'properties' => [
                'token' => ['type' => 'string', 'writeOnly' => true],
                'name' => ['type' => 'string'],
                'auth' => ['type' => 'object', 'properties' => [
                    'password' => ['type' => 'string', 'writeOnly' => true],
                    'user' => ['type' => 'string'],
                ]],
            ],
        ])];
    }

    /**
     * @param  array<string, mixed>  $config
     * @return array<string, mixed>
     */
    private function graph(array $config, string $type = 'hook'): array
    {
        return ['schema_version' => 1, 'kind' => 'laravel-flow', 'metadata' => [], 'connections' => [],
            'nodes' => [['id' => 'n1', 'type' => $type, 'config' => $config, 'position' => null]]];
    }

    #[Test]
    public function redact_removes_top_level_and_nested_write_only_keys(): void
    {
        $out = WriteOnlyConfig::redact($this->graph(['token' => 't', 'name' => 'x', 'auth' => ['password' => 'p', 'user' => 'u']]), $this->catalog());

        $this->assertSame(['name' => 'x', 'auth' => ['user' => 'u']], $out['nodes'][0]['config']);
    }

    #[Test]
    public function redact_leaves_nodes_of_unknown_types_untouched(): void
    {
        $graph = $this->graph(['token' => 't'], 'other');
        $this->assertSame($graph, WriteOnlyConfig::redact($graph, $this->catalog()));
    }

    #[Test]
    public function merge_restores_absent_or_null_write_only_values_from_the_stored_graph(): void
    {
        $stored = $this->graph(['token' => 'secret', 'name' => 'old', 'auth' => ['password' => 'pw', 'user' => 'u']]);
        $incoming = $this->graph(['token' => null, 'name' => 'new', 'auth' => ['user' => 'u2']]);

        $out = WriteOnlyConfig::merge($incoming, $stored, $this->catalog());

        $this->assertSame(['token' => 'secret', 'name' => 'new', 'auth' => ['user' => 'u2', 'password' => 'pw']], $out['nodes'][0]['config']);
    }

    #[Test]
    public function merge_keeps_a_newly_typed_write_only_value(): void
    {
        $out = WriteOnlyConfig::merge($this->graph(['token' => 'fresh']), $this->graph(['token' => 'secret']), $this->catalog());

        $this->assertSame('fresh', $out['nodes'][0]['config']['token']);
    }

    #[Test]
    public function merge_does_not_copy_secrets_into_a_node_of_a_different_type(): void
    {
        $stored = $this->graph(['token' => 'secret'], 'other');
        $out = WriteOnlyConfig::merge($this->graph([]), $stored, $this->catalog());

        $this->assertSame([], $out['nodes'][0]['config']);
    }
}
