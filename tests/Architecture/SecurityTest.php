<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Tests\Architecture;

use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;
use ReflectionClass;

final class SecurityTest extends TestCase
{
    /**
     * @return array<string, string> path => contents
     */
    private function sources(): array
    {
        $out = [];
        $it = new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator(dirname(__DIR__, 2) . '/src', \FilesystemIterator::SKIP_DOTS));
        foreach ($it as $file) {
            if (str_ends_with((string) $file, '.php')) {
                $out[(string) $file] = (string) file_get_contents((string) $file);
            }
        }

        return $out;
    }

    #[Test]
    public function the_package_uses_no_views(): void
    {
        foreach ($this->sources() as $path => $code) {
            $this->assertDoesNotMatchRegularExpression('/\bview\(|Illuminate\\\\View\\\\|loadViewsFrom|Illuminate\\\\Support\\\\Facades\\\\View/', $code, $path);
        }
    }

    #[Test]
    public function controllers_are_final(): void
    {
        foreach (glob(dirname(__DIR__, 2) . '/src/Http/Controllers/*.php') ?: [] as $file) {
            $class = 'Padosoft\\LaravelFlowStudio\\Http\\Controllers\\' . basename($file, '.php');
            $this->assertTrue((new ReflectionClass($class))->isFinal(), $class);
        }
    }

    #[Test]
    public function every_controller_action_consults_the_authorizer_first(): void
    {
        foreach (glob(dirname(__DIR__, 2) . '/src/Http/Controllers/*.php') ?: [] as $file) {
            $code = (string) file_get_contents($file);
            preg_match_all('/public function (?!__construct)\w+\([^)]*\)[^{]*\{\s*([^\n]+)/', $code, $m);
            $this->assertNotEmpty($m[1], $file);
            foreach ($m[1] as $firstLine) {
                $this->assertStringStartsWith('abort_unless($authorizer->', trim($firstLine), $file);
            }
        }
    }

    #[Test]
    public function the_package_never_touches_core_internals(): void
    {
        foreach ($this->sources() as $path => $code) {
            $this->assertDoesNotMatchRegularExpression('/use Padosoft\\\\LaravelFlow\\\\(Persistence|Queue|Jobs|Console)\\\\/', $code, $path);
        }
    }

    #[Test]
    public function core_run_records_are_read_in_one_adapter_only(): void
    {
        // FlowRunRecord / FlowRunNodeRecord are @internal in the core although the
        // @api repositories return them: one adapter maps them to plain arrays.
        foreach ($this->sources() as $path => $code) {
            if (str_ends_with($path, 'Support/CoreRunReader.php')) {
                continue;
            }

            foreach (['Contracts\RunRepository;', 'Contracts\RunNodeRepository;', 'Models\FlowRunRecord', 'Models\FlowRunNodeRecord'] as $needle) {
                $this->assertStringNotContainsString($needle, $code, $path);
            }
        }
    }

    #[Test]
    public function run_reads_never_bypass_the_bound_repositories(): void
    {
        foreach ($this->sources() as $path => $code) {
            foreach (['FlowDashboardReadModel', 'findForSystem', 'system_connection', 'SystemRunLookup'] as $needle) {
                $this->assertStringNotContainsString($needle, $code, $path);
            }
        }
    }
}
