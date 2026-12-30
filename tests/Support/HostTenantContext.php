<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Tests\Support;

use Padosoft\LaravelFlow\Contracts\TenantStamp;
use Padosoft\LaravelFlow\Embedded\ArrayTenantStamp;

/**
 * Process-local tenant the host activates before a Studio request.
 * Embedded mode reads this through the core TenantStamp singleton.
 */
final class HostTenantContext
{
    public static ?string $tenantId = null;

    public static function set(?string $tenantId): void
    {
        self::$tenantId = $tenantId !== null && $tenantId !== '' ? $tenantId : null;

        if (! app()->bound(TenantStamp::class)) {
            return;
        }

        $stamp = app(TenantStamp::class);

        if ($stamp instanceof ArrayTenantStamp) {
            $stamp->setTenantId(self::$tenantId);
        }
    }
}
