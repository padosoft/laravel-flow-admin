<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Tests\Unit;

use Illuminate\Http\Request;
use Padosoft\LaravelFlowStudio\Defaults\ArrayNodeCatalog;
use Padosoft\LaravelFlowStudio\Defaults\DenyAllStudioAuthorizer;
use Padosoft\LaravelFlowStudio\Defaults\NullRunNodePresenter;
use Padosoft\LaravelFlowStudio\Tests\Support\Schemas;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

final class DefaultsTest extends TestCase
{
    #[Test]
    public function deny_all_denies_everything(): void
    {
        $a = new DenyAllStudioAuthorizer;
        $r = Request::create('/');
        $this->assertFalse($a->viewCatalog($r));
        $this->assertFalse($a->viewDefinition($r, 'x'));
        $this->assertFalse($a->saveDraft($r, 'x'));
        $this->assertFalse($a->publish($r, 'x'));
        $this->assertFalse($a->dryRun($r, 'x'));
        $this->assertFalse($a->viewRun($r, 'r'));
        $this->assertFalse($a->retry($r, 'r'));
    }

    #[Test]
    public function array_catalog_returns_its_nodes(): void
    {
        $s = Schemas::make(type: 'a.b');
        $this->assertSame([$s], (new ArrayNodeCatalog([$s]))->nodes(Request::create('/')));
        $this->assertSame([], (new ArrayNodeCatalog)->nodes(Request::create('/')));
    }

    #[Test]
    public function null_presenter_returns_the_node_unchanged(): void
    {
        $node = ['id' => 'n1', 'output' => ['a' => 1]];
        $this->assertSame($node, (new NullRunNodePresenter)->present('demo.node', $node));
    }
}
