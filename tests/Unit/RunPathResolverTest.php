<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Tests\Unit;

use Padosoft\LaravelFlowStudio\Support\RunPathResolver;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

final class RunPathResolverTest extends TestCase
{
    /**
     * t → ai ; ai.si → approva ; ai.no → rifiuta ; approva → conferma
     *
     * @return array<string, mixed>
     */
    private function aiGraph(): array
    {
        $w = fn (string $s, string $sp, string $t) => ['sourceNodeId' => $s, 'sourcePortKey' => $sp, 'targetNodeId' => $t, 'targetPortKey' => 'in'];

        return ['schema_version' => 1, 'kind' => 'laravel-flow', 'metadata' => [],
            'nodes' => array_map(fn ($id) => ['id' => $id, 'type' => 'x', 'config' => [], 'position' => null], ['t', 'ai', 'approva', 'rifiuta', 'conferma']),
            'connections' => [$w('t', 'out', 'ai'), $w('ai', 'si', 'approva'), $w('ai', 'no', 'rifiuta'), $w('approva', 'out', 'conferma')]];
    }

    /**
     * @param  list<string>|null  $ports
     * @return array{status: string, activePorts: list<string>|null, startedAt: string|null}
     */
    private function node(string $status, ?array $ports = null, ?string $startedAt = null): array
    {
        return ['status' => $status, 'activePorts' => $ports, 'startedAt' => $startedAt];
    }

    #[Test]
    public function it_follows_only_active_ports_of_a_branching_node(): void
    {
        $r = RunPathResolver::resolve($this->aiGraph(), [
            't' => $this->node('succeeded', null, '2026-01-01T10:00:00+00:00'),
            'ai' => $this->node('succeeded', ['si'], '2026-01-01T10:00:01+00:00'),
            'approva' => $this->node('succeeded', null, '2026-01-01T10:00:02+00:00'),
            'conferma' => $this->node('pending'),
        ]);

        $this->assertSame(['t', 'ai', 'approva'], $r['nodeIds']);
        $this->assertCount(2, $r['connections']);
        $this->assertSame('approva', $r['connections'][1]['targetNodeId']);
    }

    #[Test]
    public function it_treats_null_active_ports_as_all_ports(): void
    {
        $r = RunPathResolver::resolve($this->aiGraph(), [
            't' => $this->node('succeeded'), 'ai' => $this->node('succeeded'),
            'approva' => $this->node('succeeded'), 'rifiuta' => $this->node('succeeded'),
        ]);

        $this->assertCount(3, $r['connections']);
    }

    #[Test]
    public function it_stops_at_the_failed_node(): void
    {
        $r = RunPathResolver::resolve($this->aiGraph(), [
            't' => $this->node('succeeded', null, '2026-01-01T10:00:00+00:00'),
            'ai' => $this->node('failed', null, '2026-01-01T10:00:01+00:00'),
        ]);

        $this->assertSame(['t', 'ai'], $r['nodeIds']);
        $this->assertCount(1, $r['connections']);
    }

    #[Test]
    public function skipped_nodes_are_not_on_the_path(): void
    {
        $r = RunPathResolver::resolve($this->aiGraph(), [
            't' => $this->node('succeeded'), 'ai' => $this->node('succeeded', ['no']),
            'approva' => $this->node('skipped'), 'rifiuta' => $this->node('succeeded'),
        ]);

        $this->assertSame(['t', 'ai', 'rifiuta'], $r['nodeIds']);
        $this->assertSame('rifiuta', $r['connections'][1]['targetNodeId']);
    }

    #[Test]
    public function nodes_without_start_time_follow_in_graph_order(): void
    {
        $r = RunPathResolver::resolve($this->aiGraph(), [
            'ai' => $this->node('running'),
            't' => $this->node('succeeded', null, '2026-01-01T10:00:00+00:00'),
        ]);

        $this->assertSame(['t', 'ai'], $r['nodeIds']);
    }
}
