<?php

declare(strict_types=1);

namespace Padosoft\LaravelFlowStudio\Tests\Support;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\Response;

/**
 * Host middleware a multi-tenant app would run before the Studio routes:
 * enter the tenant, and on PostgreSQL set the RLS GUC the policies read.
 */
final class HostTenantMiddleware
{
    public function handle(Request $request, Closure $next): Response
    {
        $header = $request->headers->get('X-Tenant');
        HostTenantContext::set(is_string($header) && $header !== '' ? $header : null);

        if (DB::connection()->getDriverName() === 'pgsql' && HostTenantContext::$tenantId !== null) {
            DB::statement("select set_config('app.current_tenant', ?, false)", [HostTenantContext::$tenantId]);
        }

        try {
            return $next($request);
        } finally {
            if (DB::connection()->getDriverName() === 'pgsql') {
                DB::statement("select set_config('app.current_tenant', '', false)");
            }

            HostTenantContext::set(null);
        }
    }
}
