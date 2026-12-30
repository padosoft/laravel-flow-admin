# Upgrade Guide

## From 3.2 to 3.2.1

Nothing to change on the owned store. Hosts that turn on laravel-flow 3.2 embedded mode must enter the tenant before each Studio request and bind `FlowStore` when runs do not live on the Flow tables. See the README section "Embedded mode (laravel-flow 3.2)".

## From 3.1 to 3.2

Nothing to change: 3.2 only adds props, catalog fields, exports, labels and CSS variables.

- If you type your translations as the full `StudioLabels` (not `Partial<StudioLabels>`), add the new keys `badge.new`
  and `paramSchema.*` (see the Labels table in the README), or TypeScript will report them as missing.
- To use the palette sections, pass `paletteGroups` and set `group` (and optionally `badge`) on your catalog entries;
  without them the palette is the same as in 3.1.
- A config field marked `x-widget: 'param-schema'` now opens the field schema editor instead of the JSON textarea.
- Icon names that used to fall back to the category icon and are now aliases of a new builtin (`clock`, `calendar`,
  `cron`, `timer`, `send`, `reply`, `respond`, `download`, `chart`, `recipe`, `sheet`, `manual`, `launch`) draw that
  builtin. Keep the old look with your own `.fs-icon-{name}` style, or use another icon name.

## From `padosoft/laravel-flow-admin` 2.x to 3.0 (Laravel Flow Studio)

1.0 is a rewrite, not an in-place upgrade. The 2.x Blade/Alpine admin panel is gone: the Laravel package now only exposes a JSON API, and the screens are React components from `@padosoft/flow-studio` that the host mounts in its own pages.

### Steps

1. Upgrade the core to `padosoft/laravel-flow` ^3.0 (see its own UPGRADE guide) and enable persistence if you use run views, retry or re-run.
2. Swap the package:
   ```bash
   composer require padosoft/laravel-flow-admin:^3.0
   php artisan vendor:publish --tag=flow-studio-config
   ```
3. Delete `config/flow-admin.php` and any published `flow-admin` views or assets (`resources/views/vendor/flow-admin`, `public/vendor/flow-admin`).
4. Implement `StudioAuthorizer` (every route is 403 until you do) and `NodeCatalog`, and set them in `config/flow-studio.php` together with your auth middleware.
5. Install `@padosoft/flow-studio` from GitHub Packages, import `@padosoft/flow-studio/style.css` and mount `FlowStudio` / `RunTimeline` in your pages (see README).
6. Replace links to the old `/flow-admin/...` pages with your own routes.

### Old to new

| 2.x | 1.0 |
|---|---|
| `padosoft/laravel-flow-admin` 2.x (Blade + Alpine) | `padosoft/laravel-flow-admin` 3.x (Composer, JSON routes) + `@padosoft/flow-studio` (npm, React) |
| `config/flow-admin.php` (`prefix`, `middleware`, `adapter`, `authorizer`, `polling_interval_ms`, `theme_default`, `step_viz_default`) | `config/flow-studio.php` (`prefix`, `middleware`, `authorizer`, `catalog`, `presenter`, `output_preview_bytes`, `dry_run_throttle`) |
| `Contracts\ActionAuthorizer` | `Contracts\StudioAuthorizer` (one method per action, deny-all default) |
| `Contracts\ReadModel` and its adapters / DTOs | removed: the package reads the core directly through its public API |
| Blade pages (overview, runs, run detail, approvals, outbox, definitions, settings, studio) | removed: host pages with `FlowStudio`, `RunTimeline`, `ConditionBuilder` |
| Served CSS/JS asset controllers, theme controller | removed: `@padosoft/flow-studio/style.css` and `--fs-*` CSS variables |
| `routes/flow-admin.php` (pages + `/flow/api/*`) | 8 routes `flow-studio.*` under `flow-studio/api` |
| Studio graph save / publish endpoints | `PUT definitions/{id}/draft` (with `baseChecksum`), `POST definitions/{id}/publish` |
| Run monitor polling | `GET runs/{runId}` (`RunView`); polling, if any, is up to the host |
| Retry / replay actions | `POST runs/{runId}/retry`, `POST runs/{runId}/nodes/{nodeId}/rerun` |
| Approvals, outbox, KPI, advisor screens | not part of 1.0 (use the core APIs directly) |
