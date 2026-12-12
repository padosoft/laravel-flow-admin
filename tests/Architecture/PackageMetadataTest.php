<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Tests\Architecture;

use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

final class PackageMetadataTest extends TestCase
{
    /**
     * @return array<string, mixed>
     */
    private function composer(): array
    {
        /** @var array<string, mixed> $json */
        $json = json_decode((string) file_get_contents(dirname(__DIR__, 2) . '/composer.json'), true, flags: JSON_THROW_ON_ERROR);

        return $json;
    }

    #[Test]
    public function composer_metadata_is_release_ready(): void
    {
        $c = $this->composer();

        $this->assertSame('padosoft/laravel-flow-studio', $c['name']);
        $this->assertSame('Apache-2.0', $c['license']);
        $this->assertSame('stable', $c['minimum-stability']);
        $this->assertSame('^8.5', $c['require']['php']);
        $this->assertSame('^3.0', $c['require']['padosoft/laravel-flow']);
        $this->assertArrayNotHasKey('padosoft/laravel-flow-admin', $c['require']);
        $this->assertSame(['Padosoft\\LaravelFlowStudio\\FlowStudioServiceProvider'], $c['extra']['laravel']['providers']);
    }

    #[Test]
    public function no_path_repository_ships_in_the_release(): void
    {
        if (array_key_exists('repositories', $this->composer())) {
            // The path repository to ../laravel-flow stays until core 3.0.0 is tagged
            // (orchestrator step); then it is removed and this test must pass.
            $this->markTestIncomplete('composer.json still points at the core path repository: remove it once padosoft/laravel-flow 3.0.0 is tagged.');
        }

        $this->assertArrayNotHasKey('repositories', $this->composer());
    }

    #[Test]
    public function the_package_ships_docs_for_1_0(): void
    {
        $root = dirname(__DIR__, 2);

        $this->assertStringContainsString('## 1.0.0', (string) file_get_contents($root . '/CHANGELOG.md'));
        $this->assertStringContainsString('laravel-flow-admin', (string) file_get_contents($root . '/UPGRADE.md'));
        $readme = (string) file_get_contents($root . '/README.md');
        foreach (['StudioAuthorizer', 'NodeCatalog', '@padosoft/flow-studio', 'npm.pkg.github.com', '--fs-brand', 'docs/screenshots/studio.png'] as $needle) {
            $this->assertStringContainsString($needle, $readme, $needle);
        }
    }

    #[Test]
    public function the_composer_dist_ships_only_the_php_package(): void
    {
        $attributes = (string) file_get_contents(dirname(__DIR__, 2) . '/.gitattributes');

        foreach (['/js', '/workbench', '/testbench.yaml', '/package.json', '/package-lock.json', '/.superpowers'] as $path) {
            $this->assertMatchesRegularExpression('#^' . preg_quote($path, '#') . '\s+export-ignore$#m', $attributes, $path);
        }
    }

    #[Test]
    public function the_release_workflow_runs_every_check_before_publishing(): void
    {
        $workflow = (string) file_get_contents(dirname(__DIR__, 2) . '/.github/workflows/release.yml');
        $publish = strpos($workflow, 'npm publish -w js');

        $this->assertNotFalse($publish);
        foreach (['composer quality', 'npm run quality -w js', 'npm run test:ct -w js', 'npm run test:e2e -w js'] as $check) {
            $at = strpos($workflow, $check);
            $this->assertNotFalse($at, $check);
            $this->assertLessThan($publish, $at, "{$check} must run before npm publish");
        }
    }
}
