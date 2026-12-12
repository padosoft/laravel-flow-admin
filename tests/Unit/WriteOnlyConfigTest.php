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
    public function redact_hides_the_whole_config_of_nodes_whose_type_is_not_in_the_catalog(): void
    {
        // The catalog is filtered per user: an unknown type may still carry secrets.
        $out = WriteOnlyConfig::redact($this->graph(['token' => 't', 'name' => 'x'], 'other'), $this->catalog());

        $this->assertSame([], $out['nodes'][0]['config']);
        $this->assertSame('other', $out['nodes'][0]['type']);
    }

    #[Test]
    public function merge_keeps_the_stored_config_of_nodes_whose_type_is_not_in_the_catalog(): void
    {
        $stored = $this->graph(['token' => 'secret', 'name' => 'x'], 'other');
        $out = WriteOnlyConfig::merge($this->graph([], 'other'), $stored, $this->catalog());

        $this->assertSame(['token' => 'secret', 'name' => 'x'], $out['nodes'][0]['config']);
    }

    #[Test]
    public function merge_treats_an_empty_string_secret_as_not_sent(): void
    {
        $out = WriteOnlyConfig::merge($this->graph(['token' => '']), $this->graph(['token' => 'secret']), $this->catalog());

        $this->assertSame('secret', $out['nodes'][0]['config']['token']);
    }

    /**
     * @return array<string, NodeTypeSchema>
     */
    private function nestedCatalog(): array
    {
        return ['multi' => Schemas::make(type: 'multi', configSchema: [
            'type' => 'object',
            'properties' => [
                'targets' => ['type' => 'array', 'items' => ['type' => 'object', 'properties' => [
                    'url' => ['type' => 'string'],
                    'key' => ['type' => 'string', 'writeOnly' => true],
                ]]],
                'headers' => ['type' => 'object', 'additionalProperties' => ['type' => 'object', 'properties' => [
                    'value' => ['type' => 'string', 'writeOnly' => true],
                ]]],
            ],
        ])];
    }

    #[Test]
    public function redact_follows_array_items_and_additional_properties(): void
    {
        $graph = $this->graph([
            'targets' => [['url' => 'a', 'key' => 'k1'], ['url' => 'b', 'key' => 'k2']],
            'headers' => ['Authorization' => ['value' => 'Bearer x']],
        ], 'multi');

        $out = WriteOnlyConfig::redact($graph, $this->nestedCatalog());

        $this->assertSame([
            'targets' => [['url' => 'a'], ['url' => 'b']],
            'headers' => ['Authorization' => []],
        ], $out['nodes'][0]['config']);
    }

    #[Test]
    public function merge_restores_secrets_inside_array_items_and_additional_properties(): void
    {
        $stored = $this->graph([
            'targets' => [['url' => 'a', 'key' => 'k1'], ['url' => 'b', 'key' => 'k2']],
            'headers' => ['Authorization' => ['value' => 'Bearer x']],
        ], 'multi');
        $incoming = $this->graph([
            'targets' => [['url' => 'a2'], ['url' => 'b', 'key' => 'new']],
            'headers' => ['Authorization' => []],
        ], 'multi');

        $out = WriteOnlyConfig::merge($incoming, $stored, $this->nestedCatalog());

        $this->assertSame([
            'targets' => [['url' => 'a2', 'key' => 'k1'], ['url' => 'b', 'key' => 'new']],
            'headers' => ['Authorization' => ['value' => 'Bearer x']],
        ], $out['nodes'][0]['config']);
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
