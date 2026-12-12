<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Tests;

use Orchestra\Testbench\TestCase as Orchestra;
use Padosoft\LaravelFlow\LaravelFlowServiceProvider;
use Padosoft\LaravelFlowStudio\FlowStudioServiceProvider;

abstract class TestCase extends Orchestra
{
    /**
     * @return list<class-string>
     */
    protected function getPackageProviders($app): array
    {
        return [LaravelFlowServiceProvider::class, FlowStudioServiceProvider::class];
    }
}
