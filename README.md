> [!CAUTION]
> ## ⚠️ This package is DEPRECATED and no longer maintained
>
> **`padosoft/laravel-flow-admin` has been replaced by [Laravel Flow Studio](https://github.com/padosoft/laravel-flow-studio)** (`padosoft/laravel-flow-studio` + the React package `@padosoft/flow-studio`), which is far more powerful:
>
> - **visual drag-and-drop flow editor** (React, no Blade/Alpine) to build and publish automations;
> - **nested AND/OR condition builder** with typed fields and host-provided lookups;
> - **draft / publish with versions** and conflict detection;
> - **dry-run** and a **run timeline** with retry and rerun of a single node;
> - built for **laravel-flow 3.0** (host context, limits, timeouts, approvals, conditions).
>
> 👉 **Migrate now: [github.com/padosoft/laravel-flow-studio](https://github.com/padosoft/laravel-flow-studio)** — see its `UPGRADE.md` for the step-by-step guide from flow-admin 2.x.
>
> This repository URL now redirects to Laravel Flow Studio. The 2.x line receives no further features or fixes.

<div align="center">

# Laravel Flow Admin

**Pixel-perfect, dark-first admin panel for [`padosoft/laravel-flow`](https://github.com/padosoft/laravel-flow) — runs, approvals, outbox & definitions in one Blade + Alpine cockpit.**

[![CI](https://github.com/padosoft/laravel-flow-admin/actions/workflows/ci.yml/badge.svg)](https://github.com/padosoft/laravel-flow-admin/actions/workflows/ci.yml)
[![Latest Version](https://img.shields.io/packagist/v/padosoft/laravel-flow-admin.svg?style=flat-square)](https://packagist.org/packages/padosoft/laravel-flow-admin)
[![Total Downloads](https://img.shields.io/packagist/dt/padosoft/laravel-flow-admin.svg?style=flat-square)](https://packagist.org/packages/padosoft/laravel-flow-admin)
[![PHP Version](https://img.shields.io/packagist/php-v/padosoft/laravel-flow-admin.svg?style=flat-square)](https://packagist.org/packages/padosoft/laravel-flow-admin)
[![Laravel](https://img.shields.io/badge/Laravel-%5E13.0-ff2d20?style=flat-square&logo=laravel)](https://laravel.com)
[![Tests](https://img.shields.io/badge/tests-230%20passing-brightgreen?style=flat-square)](https://github.com/padosoft/laravel-flow-admin/actions)
[![E2E](https://img.shields.io/badge/playwright-chromium%20%7C%20firefox%20%7C%20webkit-45ba4b?style=flat-square&logo=playwright)](https://github.com/padosoft/laravel-flow-admin/actions)
[![PHPStan](https://img.shields.io/badge/PHPStan-level%208-brightgreen?style=flat-square)](https://phpstan.org/)
[![Code Style](https://img.shields.io/badge/code%20style-pint-7e22ce?style=flat-square)](https://laravel.com/docs/pint)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue?style=flat-square)](LICENSE)

[**🚀 Quick Start**](#-quick-start-5-minutes) ·
[**📸 Screenshots**](#-screenshots) ·
[**⚙️ Configuration**](#️-configuration) ·
[**🔒 Authorization**](#-authorization-mutations) ·
[**🤝 Contributing**](#-contributing)

![Laravel Flow Admin — Dashboard overview](resources/screenshoots/laravel-flow-admin-dashboard.png)

</div>

---

## 📚 Table of Contents

- [✨ Why this package](#-why-this-package)
- [🎯 Features](#-features)
- [📸 Screenshots](#-screenshots)
- [📦 Requirements](#-requirements)
- [🚀 Quick Start (5 minutes)](#-quick-start-5-minutes)
- [📖 Step-by-Step Setup](#-step-by-step-setup)
  - [1. Install the underlying engine](#1-install-the-underlying-engine)
  - [2. Install the admin panel](#2-install-the-admin-panel)
  - [3. Publish assets and config](#3-publish-assets-and-config)
  - [4. Configure middleware & routes](#4-configure-middleware--routes)
  - [5. Wire your authorizer](#5-wire-your-authorizer)
  - [6. Visit the panel](#6-visit-the-panel)
- [⚙️ Configuration](#️-configuration)
- [🔒 Authorization (mutations)](#-authorization-mutations)
- [🎨 Customization](#-customization)
- [🧪 Demo Mode (no DB needed)](#-demo-mode-no-db-needed)
- [🗺️ Routes](#️-routes)
- [🏛️ Architecture](#️-architecture)
- [🤖 AI Vibe Coding Pack](#-ai-vibe-coding-pack)
- [⚖️ Comparison](#️-comparison)
- [🛣️ Roadmap](#️-roadmap)
- [✅ Quality Gates](#-quality-gates)
- [🤝 Contributing](#-contributing)
- [🔐 Security](#-security)
- [📜 License](#-license)
- [💜 Credits](#-credits)

---

## ✨ Why this package

[`padosoft/laravel-flow`](https://github.com/padosoft/laravel-flow) is intentionally **headless** — a deterministic, queue-driven workflow engine you can drop into any Laravel app.

**`laravel-flow-admin` is the operator console for it.** A production-style control plane for runs, approvals, outbox webhooks and configuration — without leaking the engine's internal namespaces into your app.

> Think **Horizon** for queues, **Pulse** for metrics — and **Flow Admin** for the lifecycle of long-running, multi-step business workflows.

---

## 🎯 Features

- 📊 **Overview dashboard** — KPI tiles, sparklines, recent runs, queue health, error rate.
- 🏃 **Runs index & detail** — filterable list, full timeline (timeline / Gantt / DAG), payload diff, plus live **Cancel** (active runs → `Flow::cancel()`) and **Replay** (terminal, pinned graph runs → `Flow::replay()` as a new linked run) actions, each behind your `ActionAuthorizer`.
- 🛑 **Why a step stopped, not just that it did** — `failed` covers two unrelated events: a rule the operator configured stopped the step on purpose, and something broke. The timeline now reads the exception class the engine already records and labels each halt — *Delegation revoked*, *Tool not allowed*, *Budget exhausted*, *Blocked by policy* in amber (a rule doing its job is not an outage), anything else in red with its class name — and prints the sanitised error message underneath. Matched on the class **basename**, so subclassing an exception, or the AI package moving it between namespaces, never silently reclassifies a policy stop as a crash.
- ✅ **Approvals inbox** — pending decisions with one-click **Approve / Reject**, decided by the approval's token **hash** (`Flow::resumeByHash()` / `rejectByHash()`) so the dashboard never holds a plaintext token — through your own authorizer.
- 📤 **Webhook outbox** — delivery state, one-click **Redeliver** of a FAILED delivery (`Flow::redeliverWebhook()` requeues it to pending), inspect headers/payloads.
- 📋 **Flow definitions** — registered workflows, version, last activity at a glance.
- 🧩 **Flow Studio canvas** — React + `@xyflow/react` visual graph: read-only view of a flow's published version, plus a full drag-and-drop editor (palette from the node catalog, typed-connection validation, provenance/taint warnings, node inspector, save-as-draft) gated by your `ActionAuthorizer`.
- 🛑 **Provenance warnings on the canvas** — core rejects a graph where untrusted data can reach a port that decides what gets executed, so wiring an LLM into a shell command was already impossible to publish. The canvas now says so *while you draw it*: the offending wire turns **amber** (not red — the ports connect fine, it is the data that is wrong, usually several hops upstream), Save is blocked, and the message names the whole route: `llm.summary -> format.out -> shell.command`. The alternative was a 422 after pressing Save, naming node ids you then had to hunt for on the canvas.
- 🗂️ **Flow versioning** — every stored version listed with its draft/published/archived status, one-click **Publish** behind an immutability confirmation (core re-validates on publish), and a node-level **visual diff** between any two versions (added glows green, removed red-dashed, changed amber) computed server-side so no node `config` ever leaves the server.
- 📡 **Live run monitor** — a per-run page that subscribes to core's private broadcast channel (`node.transitioned` / `run.progress`) via Laravel Echo when broadcasting is enabled, or **falls back to polling** when it isn't. Renders all nine real `NodeState` colors plus a separate ⚡ cache-hit badge on succeeded nodes, with a live progress header. The polled state endpoint carries node states only — never the run's payloads.
- 🧪 **Dry-run planner** — a **Dry run** button on the Studio editor statically plans the current graph via core's `DryRunPlanner` (Kahn-wave execution order + a per-node/total cost estimate) and renders the wave plan + cost, executing **no** handler and writing **zero** rows.
- 🤖 **Build with AI** — a **Build with AI** panel on the Studio editor turns a natural-language prompt into an **already-validated** draft graph via [`padosoft/laravel-flow-ai`](https://github.com/padosoft/laravel-flow-ai)'s `FlowBuilderService` (the model picks only from your real node catalog; the result runs through core's `GraphValidator` server-side before it ever reaches the browser). The graph is loaded onto the canvas for you to review and edit — **nothing is persisted** until you click *Save as draft*. Gated by `ActionAuthorizer::canEditDefinition()`; optional (only shown when the AI package is installed).
- 🧭 **Flow Advisor inbox** — a **deterministic** advisor (no AI model) scans your flows' run history via [`padosoft/laravel-flow-ai`](https://github.com/padosoft/laravel-flow-ai)'s `FlowAdvisor` and surfaces reliability/performance suggestions (failure hotspots, duration outliers, repeated segments, unused tools). Each suggestion is saved as a **draft version** (never published) you review and publish from the flow's Versions page. Scanning is a gated, rate-limited mutation (`ActionAuthorizer::canEditDefinition()`); optional (only shown when the AI package is installed).
- ⚡ **⌘K command palette** — jump anywhere in two keystrokes.
- 🎨 **Pixel-perfect dark + light themes** — persisted in cookie, switchable per user.
- 🛡️ **Deny-by-default authorizer** — every mutation goes through your `ActionAuthorizer`. No accidents.
- 🔁 **Auto-refreshing pages** — configurable polling (`/flow/api/live`).
- 🧱 **Adapter pattern** — `eloquent` for prod, `array` for demos / E2E (deterministic seed-42 fixtures).
- 🧪 **Battle-tested** — 246 PHPUnit tests, 36 Playwright scenarios (99 runs across Chromium / Firefox / WebKit — 93 pass, 6 skipped: 3 visual-gated + 1 WebKit drag-and-drop limitation + 2 cross-browser click/drag limitations on one node-deletion scenario). No test is skipped to hide a failure, and the e2e server no longer runs PHP's **experimental forking** built-in server: a forked worker segfaulting mid-request returned an empty response the browser reported as `net::ERR_EMPTY_RESPONSE`, and no retry can recover a response that was never written. The background `/flow/api/live` heartbeat — which no test needs — is switched off for e2e instead, leaving a single worker enough to serialise what remains. See `scripts/serve-testbench.mjs`.
- 📦 **Zero-coupling** — built on a public `Contracts\*` surface; engine internals stay `@internal`.

---

## 📸 Screenshots

<table>
<tr>
<td width="50%"><b>Overview &amp; KPIs</b><br/><sub>Live counters, run frequency, error rate, latest activity.</sub><br/><br/><img src="resources/screenshoots/laravel-flow-admin-dashboard.png" alt="Overview dashboard"/></td>
<td width="50%"><b>Runs</b><br/><sub>Filter by status, definition, time window. Sortable, paginated.</sub><br/><br/><img src="resources/screenshoots/laravel-flow-admin-runs.png" alt="Runs list"/></td>
</tr>
<tr>
<td width="50%"><b>Run detail</b><br/><sub>Per-step timeline, JSON payloads, retry / cancel mutations.</sub><br/><br/><img src="resources/screenshoots/laravel-flow-admin-run-detail.png" alt="Run detail"/></td>
<td width="50%"><b>Approvals</b><br/><sub>Pending decisions; resume / reject via your authorizer.</sub><br/><br/><img src="resources/screenshoots/laravel-flow-admin-approvals.png" alt="Approvals inbox"/></td>
</tr>
<tr>
<td width="50%"><b>Webhook outbox</b><br/><sub>Delivery state, attempts, last error. Replay with one click.</sub><br/><br/><img src="resources/screenshoots/laravel-flow-admin-webhook-outbox.png" alt="Webhook outbox"/></td>
<td width="50%"><b>Flow definitions</b><br/><sub>Registered flows, versions, last seen.</sub><br/><br/><img src="resources/screenshoots/laravel-flow-admin-webhook-flow-definitions.png" alt="Flow definitions"/></td>
</tr>
<tr>
<td colspan="2"><b>Configuration</b><br/><sub>Effective settings: prefix, middleware, adapter, polling, theme, step viz default.</sub><br/><br/><img src="resources/screenshoots/laravel-flow-admin-configuration.png" alt="Configuration page"/></td>
</tr>
</table>

---

## 📦 Requirements

| Requirement | Version |
| --- | --- |
| PHP | `^8.3` (also tested on 8.4) |
| Laravel | `^13.0` |
| [`padosoft/laravel-flow`](https://github.com/padosoft/laravel-flow) | `^2.0` |
| [`padosoft/laravel-flow-ai`](https://github.com/padosoft/laravel-flow-ai) (optional — unlocks the AI features) | `^1.0` |
| Node.js (only if you want to rebuild assets) | `^20.19.0 || >=22.12.0` |
| Database | any Laravel-supported driver (or `array` adapter for demos) |

> 💡 You **do not** need Node.js to use this package. Pre-built assets ship inside the package and are publishable via `vendor:publish`.

---

## 🚀 Quick Start (5 minutes)

```bash
# 1. Install both packages
composer require padosoft/laravel-flow-admin

# 2. Publish config + assets
php artisan vendor:publish --tag=flow-admin-config
php artisan vendor:publish --tag=flow-admin-assets

# 3. Run flow-engine migrations (from padosoft/laravel-flow)
php artisan migrate

# 4. Visit the admin panel
php artisan serve
# 👉  http://localhost:8000/flow
```

That's it. The panel is **read-only by default** (deny-all authorizer) so you can safely browse production data on day 1, then opt-in to mutations when you've wired your permission rules.

---

## 📖 Step-by-Step Setup

### 1. Install the underlying engine

`laravel-flow-admin` is a UI on top of `padosoft/laravel-flow`. If you don't already have it, install it first:

```bash
composer require padosoft/laravel-flow
php artisan vendor:publish --tag=flow-config
php artisan vendor:publish --tag=flow-migrations
php artisan migrate
```

This creates the `flow_runs`, `flow_run_nodes`, `flow_approvals`, `flow_webhook_outbox`, `flow_definitions` and related tables that this admin panel reads from.

> 📖 Full engine docs: [github.com/padosoft/laravel-flow](https://github.com/padosoft/laravel-flow)

### 2. Install the admin panel

```bash
composer require padosoft/laravel-flow-admin
```

The service provider is auto-discovered. Routes, views, config and migrations are loaded out-of-the-box from the package.

### 3. Publish assets and config

```bash
# Publish the config (config/flow-admin.php) — recommended
php artisan vendor:publish --tag=flow-admin-config

# Publish compiled CSS/JS to public/vendor/flow-admin (required for styling)
php artisan vendor:publish --tag=flow-admin-assets

# Optional: publish Blade views to resources/views/vendor/flow-admin (for customization)
php artisan vendor:publish --tag=flow-admin-views
```

> ⚠️ **Don't skip `flow-admin-assets`** in production. The panel relies on the published CSS/JS bundle.

### 4. Configure middleware & routes

By default the panel mounts at `/flow` and runs through `web,auth` middleware. Override with environment variables:

```env
FLOW_ADMIN_PREFIX=ops/flow
FLOW_ADMIN_MIDDLEWARE="web,auth,verified,can:access-flow-admin"
FLOW_ADMIN_THEME=dark
FLOW_ADMIN_STEP_VIZ=timeline
FLOW_ADMIN_POLLING_MS=4000
```

> 🛡️ If you set `FLOW_ADMIN_MIDDLEWARE=""` we **fall back to `['web']`** instead of leaving the panel unauthenticated. Setting it empty was a known footgun, so we close it explicitly.

### 5. Wire your authorizer

The panel ships with `DenyAllAuthorizer` so every mutation (resume, reject, replay, cancel, retry-webhook) is **blocked by default**. To enable mutations, implement your own:

```php
// app/Flow/AdminAuthorizer.php
namespace App\Flow;

use Padosoft\LaravelFlowAdmin\Contracts\ActionAuthorizer;

final class AdminAuthorizer implements ActionAuthorizer
{
    public function canResume(string $runId): bool
    {
        return auth()->user()?->can('flow.runs.resume') ?? false;
    }

    public function canCancel(string $runId): bool
    {
        return auth()->user()?->can('flow.runs.cancel') ?? false;
    }

    public function canApprove(string $approvalId): bool
    {
        return auth()->user()?->can('flow.approvals.act') ?? false;
    }

    public function canReject(string $approvalId): bool
    {
        return auth()->user()?->can('flow.approvals.act') ?? false;
    }

    public function canReplayWebhook(string $outboxId): bool
    {
        return auth()->user()?->can('flow.outbox.replay') ?? false;
    }
}
```

Bind it in `AppServiceProvider::register()`:

```php
use Padosoft\LaravelFlowAdmin\Contracts\ActionAuthorizer;
use App\Flow\AdminAuthorizer;

$this->app->bind(ActionAuthorizer::class, AdminAuthorizer::class);
```

…or set `'authorizer' => App\Flow\AdminAuthorizer::class` in `config/flow-admin.php`.

### 6. Visit the panel

```bash
php artisan serve
```

Open <http://localhost:8000/flow> and you should see the dashboard. Press **`⌘K`** (or `Ctrl+K`) anywhere to open the command palette.

---

## ⚙️ Configuration

All keys live in `config/flow-admin.php`. They are also overridable via environment variables.

| Key | Env | Default | Description |
| --- | --- | --- | --- |
| `prefix` | `FLOW_ADMIN_PREFIX` | `flow` | URI prefix for all routes (`/flow`, `/flow/runs`, …). |
| `middleware` | `FLOW_ADMIN_MIDDLEWARE` | `web,auth` | Comma-separated middleware stack. Empty/whitespace falls back to `['web']`. |
| `adapter` | `FLOW_ADMIN_ADAPTER` | `eloquent` | `eloquent` (prod) or `array` (deterministic demo fixtures). |
| `authorizer` | — | `DenyAllAuthorizer` | FQCN of your `ActionAuthorizer` implementation. |
| `polling_interval_ms` | `FLOW_ADMIN_POLLING_MS` | `4000` | Auto-refresh interval for live pages. |
| `theme_default` | `FLOW_ADMIN_THEME` | `dark` | `dark` or `light`. Per-user override stored in `flow_admin_theme` cookie. |
| `step_viz_default` | `FLOW_ADMIN_STEP_VIZ` | `timeline` | Default visualization on run detail: `timeline`, `gantt`, or `dag`. |

---

## 🔒 Authorization (mutations)

Every mutation route (resume, reject, replay, cancel, retry-webhook, Studio's edit-graph load, draft save and publish) consults your `ActionAuthorizer` **before** the controller runs. This is non-negotiable: there is no "global admin" bypass and no way to short-circuit the gate from a Blade view.

`ActionAuthorizer::canEditDefinition()` gates the Studio authoring routes: loading a flow's UNREDACTED graph (`GET /studio/{name}/edit-graph`, node `config` included — unlike the read-only canvas's `graph()` endpoint, which redacts it), saving an edited graph as a new draft (`POST /studio/{name}/draft`), publishing a draft version (`POST /studio/{name}/publish`), and generating a draft graph from a natural-language prompt (`POST /studio/{name}/ai-build` — it reveals graph structure and spends a billable model call, so it sits behind the same authoring gate; it never persists, the operator saves the reviewed result through `/draft`). The default `DenyAllAuthorizer` denies them all; ship your own `ActionAuthorizer` (or set `FLOW_ADMIN_AUTHORIZER=allow` for local dev/E2E — see `AllowAllAuthorizer`, dev-only, never production) to enable Studio editing. The version-list and diff read endpoints (`GET /studio/{name}/version-list`, `GET /studio/{name}/diff`) carry no node `config` and so sit at the same visibility level as the read-only `graph()` endpoint.

`GET /studio/catalog` (the editor palette's node-type catalog) is deliberately **not** gated by `canEditDefinition()` — it returns node-type metadata only (names, categories, port shapes), never a flow's `config`, so it's reachable by any request that clears the base `flow-admin.middleware` stack (typically `web,auth`). If your node-type names/descriptions are themselves sensitive, gate this route yourself (e.g. wrap it in additional middleware) before exposing Studio.

**Live monitor broadcasting** — the live run monitor subscribes to core's **private** per-run channel (`{prefix}.run.{runId}`). `padosoft/laravel-flow` emits only and ships **no** channel-authorization callback, so you must authorize the channel in your app's `routes/channels.php` (e.g. `Broadcast::channel('laravel-flow.run.{runId}', fn ($user, $runId) => /* your rule */)`) and enable broadcasting (`LARAVEL_FLOW_BROADCASTING_ENABLED=true`) plus a working Echo client. If the channel isn't authorized (or broadcasting/Echo isn't wired), the monitor **falls back to polling** `GET /runs/{id}/monitor-state` — which returns node lifecycle state and progress only, never the run's payloads.

Public extension surface (semver-stable from `v0.1.0` →):

- `Padosoft\LaravelFlowAdmin\Contracts\ActionAuthorizer`
- `Padosoft\LaravelFlowAdmin\Contracts\ReadModel`
- `config/flow-admin.php` keys
- Publish tags: `flow-admin-config`, `flow-admin-views`, `flow-admin-assets`
- Route names: `flow-admin.*`

Everything under `Adapters\`, `Http\Controllers\`, `Support\`, `ViewModels\` is **internal** and may change between minor versions until v1.0.

---

## 🎨 Customization

### Override Blade views

```bash
php artisan vendor:publish --tag=flow-admin-views
```

Edit anything under `resources/views/vendor/flow-admin/`. Component slots and named layout sections are preserved across upgrades.

### Override CSS tokens

The published bundle exposes CSS custom properties for colors, radii, spacing and font sizing. Wrap the panel in a custom theme by overriding tokens:

```css
:root[data-flow-admin-theme="dark"] {
  --flow-admin-color-accent: #6366f1;
  --flow-admin-color-bg: #0b0d12;
}
```

### Switch theme programmatically

```http
POST /flow/theme
X-CSRF-TOKEN: …
theme=dark|light
```

---

## 🧪 Demo Mode (no DB needed)

For showcases, screenshots, or end-to-end tests you can bypass the database entirely:

```env
FLOW_ADMIN_ADAPTER=array
```

The `ArrayReadModelAdapter` produces deterministic fixtures (`seed=42`) so KPI numbers, run IDs and timelines are reproducible across screenshots and Playwright runs. In this mode, the package also registers 4 real node handler classes (`demo.trigger`/`demo.validate`/`demo.charge`/`demo.notify`) matching the fixture graph's node types, so the Studio editor's save-as-draft flow validates and persists successfully against the demo fixture — a production Eloquent deployment's node catalog stays free of this demo-only noise.

---

## 🗺️ Routes

All routes live under the configured prefix (default `/flow`) and the `flow-admin.*` route-name namespace.

| Method | URI | Name | Purpose |
| --- | --- | --- | --- |
| `GET` | `/` | `flow-admin.overview` | Dashboard |
| `GET` | `/studio` | `flow-admin.studio` | Flow Studio — flow definitions list, links into each one's canvas |
| `GET` | `/studio/{name}` | `flow-admin.studio.show` | Read-only graph canvas (React + `@xyflow/react`) for a flow's latest published version |
| `GET` | `/studio/{name}/graph` | `flow-admin.studio.graph` | JSON API backing the read-only canvas: `{graph, catalog}` (node `config` redacted), or 404 when nothing is published yet |
| `GET` | `/studio/catalog` | `flow-admin.studio.catalog` | JSON API: the full node-type catalog for the editor's palette (not scoped to a single flow) |
| `GET` | `/studio/{name}/edit` | `flow-admin.studio.edit` | Studio editor shell — palette, drag & drop, typed-connection validation, node inspector, save-as-draft |
| `GET` | `/studio/{name}/edit-graph` | `flow-admin.studio.edit-graph` | JSON API backing the editor: `{graph, catalog, version, status}` with node `config` INCLUDED (unredacted) — gated by `ActionAuthorizer::canEditDefinition()`, deny-by-default |
| `POST` | `/studio/{name}/draft` | `flow-admin.studio.draft` | Saves the edited graph as a new draft version; server re-validates structurally and semantically (`GraphValidator`) before persisting — gated by `ActionAuthorizer::canEditDefinition()` |
| `POST` | `/studio/{name}/ai-build` | `flow-admin.studio.ai-build` | Generates an already-validated draft graph from a natural-language prompt via `padosoft/laravel-flow-ai` (never persists — returns the envelope for review) — gated by `ActionAuthorizer::canEditDefinition()`; 404 when the AI package is absent |
| `GET` | `/runs` | `flow-admin.runs.index` | Runs list |
| `GET` | `/runs/{id}` | `flow-admin.runs.show` | Run detail + timeline |
| `POST` | `/runs/{id}/cancel` | `flow-admin.runs.cancel` | Cancels an active run via `Flow::cancel()` (aborts the run, terminates its non-terminal nodes) — gated by `ActionAuthorizer::canCancelRun()`, deny-by-default |
| `POST` | `/runs/{id}/replay` | `flow-admin.runs.replay` | Replays a terminal, pinned graph run via `Flow::replay()` as a new linked run — gated by `ActionAuthorizer::canReplayRun()`, deny-by-default |
| `GET` | `/approvals` | `flow-admin.approvals.index` | Approvals inbox |
| `POST` | `/approvals/{tokenHash}/approve` | `flow-admin.approvals.approve` | Grants a pending approval by its token HASH via `Flow::resumeByHash()` (resumes the paused run) — gated by `ActionAuthorizer::canApproveByToken()`, deny-by-default |
| `POST` | `/approvals/{tokenHash}/reject` | `flow-admin.approvals.reject` | Rejects a pending approval by its token HASH via `Flow::rejectByHash()` (fails the paused run) — gated by `ActionAuthorizer::canRejectByToken()`, deny-by-default |
| `GET` | `/advisor` | `flow-admin.advisor.index` | Flow Advisor inbox (scan affordance) |
| `POST` | `/advisor/scan` | `flow-admin.advisor.scan` | Runs the deterministic `FlowAdvisor` across flows; persists a draft version per suggestion (never publishes), returns the findings — gated by `ActionAuthorizer::canEditDefinition()` + rate-limited; 404 when the AI package is absent |
| `GET` | `/outbox` | `flow-admin.outbox.index` | Webhook outbox |
| `POST` | `/outbox/{id}/redeliver` | `flow-admin.outbox.redeliver` | Requeues a FAILED webhook outbox row via `Flow::redeliverWebhook()` (resets it to pending); a wrong-state row yields 409 — gated by `ActionAuthorizer::canRetryWebhook()`, deny-by-default |
| `GET` | `/definitions` | `flow-admin.definitions.index` | Registered flows |
| `GET` | `/settings` | `flow-admin.settings.index` | Effective configuration |
| `GET` | `/api/search` | `flow-admin.api.search` | ⌘K palette backend |
| `GET` | `/api/live` | `flow-admin.api.live` | Live polling JSON |
| `POST` | `/theme` | `flow-admin.theme.toggle` | Persist theme cookie |

---

## 🏛️ Architecture

```
HTTP request
   │
   ├─► routes/flow-admin.php  (prefix + middleware + name)
   │
   ├─► Http/Controllers/*Controller   ◄── thin: request → DTO → factory → view
   │       │
   │       ├─► Http/Requests/*Request   (validation, sorting, filtering DTOs)
   │       ├─► ViewModels/*Factory      (read-side view assembly)
   │       └─► Contracts/ActionAuthorizer (gate for any mutation)
   │
   ├─► Adapters/Eloquent | Array       (ReadModel implementations)
   │       └─► reads flow_* tables (via core's Dashboard\FlowDashboardReadModel) OR seed-42 fixtures
   │
   └─► resources/views/* + Alpine stores + Vite bundle (Blade/Alpine pages) or a React island (Studio)
```

The Blade/Alpine pages (Overview, Runs, Approvals, Outbox, Definitions, Settings) are server-rendered with a small inline-script layer. Flow Studio (`/studio`) is a React island instead: `resources/js/studio.jsx` builds via Vite (`@vitejs/plugin-react` + `@xyflow/react`) into a hashed bundle, mounted at `#flow-studio-root`. The built JS/CSS are served through package-internal routes (`_flow-admin/assets/studio.js` / `.css`) that resolve the current filename via `.vite/manifest.json`, rather than a `<script>` tag pointing at `public_path()` directly — Testbench's dev server can't expose this package's own `public/vendor/flow-admin/` build output through ITS public dir, so a manifest-resolving controller (mirroring the existing CSS asset route) is the only path that works identically in local dev, Playwright E2E, and a real consumer app.

Design source-of-truth for the existing runs/approvals/outbox panel lives under `.design-source/project/` (pixel reference) and is enforced through Playwright visual regression on chromium / firefox / webkit. The Flow Studio UI (graph canvas, editor, live run monitor — Macro E, in progress) is being built against a separate template under `design/claude-design-template/`.

> ℹ️ **Search & list scope**: the `eloquent` adapter reads through core's `Dashboard\FlowDashboardReadModel`, which only exposes single-field, exact-match filters (no free-text search, no distinct-name listing, no flow-name prefix match). Plain listing and single-status filtering use real server-side pagination and are **not** bounded — they reflect full history at any install size. Only a **free-text search** (or, on the runs list specifically, the compound `failed` status filter or a flow-name prefix filter) falls back to scanning the **200 most recent runs** rather than full history, since those queries can't be expressed as a single exact-match filter — the same bound `Dashboard\Pagination::MAX_PER_PAGE` already imposes on a single page. The definitions list shares this same 200-most-recent-runs bound (it derives flow names from recent run history). Installs with more than 200 runs since the oldest search match won't surface it; use direct DB access or a future `flow:*` Artisan command for full-history search. **KPIs and throughput buckets are not subject to this bound at all** — they page through every run in their rolling window (24h / 48h; logged, never silently truncated).

---

## 🤖 AI Vibe Coding Pack

This repository ships a contributor pack under `.claude/`:

- **Rules** — Laravel 13 defaults, admin-panel UX, query optimization, naming conventions, exception handling, logging security.
- **Skills** — orchestrators for `create-admin-interface`, `playwright-enterprise-tester`, `copilot-pr-review-loop`, `pre-push-self-review`, `test-count-readme-sync`.
- **Runbooks** — macro/subtask branch workflow used during initial implementation.

If you build with Claude Code or another agent, copy `.claude/` into your downstream project for a head start.

---

## ⚖️ Comparison

| Tool | Workflow runs lifecycle | Approvals UI | Webhook outbox | Visual flow editor | Drop-in for Laravel Flow |
| --- | :---: | :---: | :---: | :---: | :---: |
| **Laravel Flow Admin** | ✅ | ✅ | ✅ | ✅ drag & drop, typed-connection validation, save-as-draft, dry-run planner, **natural-language "Build with AI"**, **deterministic history advisor** | ✅ |
| Laravel Horizon | ⚠️ queue/job only | ❌ | ❌ | ❌ | ❌ |
| Laravel Pulse | ⚠️ app metrics | ❌ | ❌ | ❌ | ❌ |
| Custom dashboard | depends | depends | depends | depends | ⏳ slow to bootstrap |
| Temporal UI | ✅ (for Temporal) | ✅ | ⚠️ | ❌ workflows are defined in code, not visually composed | ❌ |

---

## 🛣️ Roadmap

- [x] **v0.1** — core pages, eloquent + array adapters, theme cookie, ⌘K palette, Playwright matrix.
- [x] **v0.1.1** — public release hardening, README polish, GitHub release artifacts.
- [ ] **v2.0 (in progress)** — Flow Studio UI: read-only + editable graph canvas, versioning UI, live run monitor, working mutations, dry-run visualization, Advisor + AI Flow Builder UI. Tracked as Macro E of the Laravel Flow 2.0 program; ships once core (`padosoft/laravel-flow`) tags v2.0.0.
- [ ] **v0.2** — bulk actions on runs, saved filter presets, CSV/JSON export.
- [ ] **v0.3** — Pulse-style sparkline cards, alerting hooks.
- [ ] **v1.0** — frozen public surface, SemVer guarantees, downstream-stable Adapters.

---

## ✅ Quality Gates

Every push runs through this gate (matrix `php: 8.3, 8.4` × `laravel: 13`):

```bash
composer validate --strict --no-check-publish
composer format:test          # Laravel Pint
composer analyse              # PHPStan / Larastan level 8
composer test                 # PHPUnit — 230 tests, 1045 assertions
npm run lint                  # ESLint flat config
npm run build                 # Vite build verification
npm run test:e2e              # Playwright on chromium + firefox + webkit
```

Latest local run: **230 tests / 1045 assertions / 93 E2E runs passed** (33 Playwright scenarios × 3 browsers, 6 skipped: 3 visual-gated + 1 WebKit drag-and-drop limitation + 2 cross-browser limitations on one node-deletion scenario).

---

## 🤝 Contributing

PRs welcome! Please:

1. Open an issue first for non-trivial changes.
2. Branch from `main` as `task/<short-name>` or `subtask/<short-name>`.
3. Run the full local gate (above) before pushing.
4. Add tests — unit, feature, or Playwright depending on the change.
5. Update `docs/PROGRESS.md` if your PR closes a roadmap item, and `docs/LESSON.md` if you discover a reusable insight.

See [CONTRIBUTING.md](CONTRIBUTING.md) for the full workflow and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).

---

## 🔐 Security

If you discover a security vulnerability, **please do not open a public issue.** Email **hello@padosoft.com** directly. See [SECURITY.md](SECURITY.md) for our disclosure policy.

---

## 📜 License

Apache-2.0 © [Padosoft](https://github.com/padosoft). See [LICENSE](LICENSE) for the full text.

---

## 💜 Credits

- **[Padosoft](https://github.com/padosoft)** — package author and maintainer.
- **[`padosoft/laravel-flow`](https://github.com/padosoft/laravel-flow)** — the headless workflow engine this panel operates.
- **[Laravel](https://laravel.com)**, **[Alpine.js](https://alpinejs.dev)**, **[Vite](https://vitejs.dev)**, **[Playwright](https://playwright.dev)** — the giants whose shoulders this is built on.

<div align="center">

**Made with ❤️ by [Padosoft](https://github.com/padosoft) — workflows are hard, the UI shouldn't be.**

[⬆ back to top](#laravel-flow-admin)

</div>
