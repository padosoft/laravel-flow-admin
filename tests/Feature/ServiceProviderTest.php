<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Tests\Feature;

use Padosoft\LaravelFlowStudio\Contracts\StudioAuthorizer;
use Padosoft\LaravelFlowStudio\Defaults\DenyAllStudioAuthorizer;
use Padosoft\LaravelFlowStudio\Tests\TestCase;
use PHPUnit\Framework\Attributes\Test;

final class ServiceProviderTest extends TestCase
{
    #[Test]
    public function it_merges_the_flow_studio_config(): void
    {
        $this->assertSame('flow-studio/api', config('flow-studio.prefix'));
        $this->assertSame(['api'], config('flow-studio.middleware'));
        $this->assertSame(2048, config('flow-studio.output_preview_bytes'));
        $this->assertSame('30,1', config('flow-studio.dry_run_throttle'));
    }

    #[Test]
    public function it_registers_no_view_namespace(): void
    {
        $this->assertArrayNotHasKey('flow-studio', app('view')->getFinder()->getHints());
    }

    #[Test]
    public function it_binds_the_deny_all_authorizer_by_default(): void
    {
        $this->assertInstanceOf(DenyAllStudioAuthorizer::class, app(StudioAuthorizer::class));
    }

    #[Test]
    public function it_ships_no_blade_files(): void
    {
        $root = dirname(__DIR__, 2);
        $found = [];
        foreach (['src', 'resources', 'config', 'routes'] as $dir) {
            if (! is_dir("$root/$dir")) {
                continue;
            }
            $it = new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator("$root/$dir", \FilesystemIterator::SKIP_DOTS));
            foreach ($it as $file) {
                if (str_ends_with((string) $file, '.blade.php')) {
                    $found[] = (string) $file;
                }
            }
        }
        $this->assertSame([], $found);
    }
}
