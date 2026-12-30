# Changelog

All notable changes to `padosoft/laravel-flow-admin` and `@padosoft/flow-studio` are documented in this file.
Entries up to 2.4.0 are the Blade + Alpine admin panel; 3.0 is the Laravel Flow Studio rewrite.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Compatibility with `padosoft/laravel-flow` 3.2 embedded mode: run reads go through the bound `FlowStore` repositories and the current tenant; retry and re-run stay inside that tenant. Owned-mode hosts keep `^3.0`. SQLite tests, a CI matrix against Flow 3.1 and 3.2, and a PostgreSQL job with row security.

## 3.2.0 — 2026-12-20

Palette sections and a field schema editor for flows launched by hand or on a schedule, additive and compatible with 3.1.

### Added

- **Palette sections (`paletteGroups`)**: the palette follows the host's sections in their order (e.g. When / If / AI / Actions / Response); a catalog entry goes in the section named by its new optional `group`, every other entry stays in its category section. A section can borrow a category's dot colour.
- **Badges**: optional `badge` on catalog entries, shown next to the entry and on its blocks; `'new'` is the translatable `badge.new` label, any other text is shown as it is.
- **Entry and terminal blocks**: blocks without inputs get `fs-node--entry`, blocks without outputs (e.g. a response step) get `fs-node--terminal` and draw no output port; `--fs-node-terminal-edge` can thicken their right edge.
- **New builtin icons**: `request`, `schedule`, `response`, `analyze`, `table`, `export`, with aliases (`clock`, `calendar`, `send`, `reply`, `download`, `chart`, `recipe`, …).
- **`ParamSchemaEditor`**: accessible editor of a list of typed fields `{key, type, label, required, default, note, options}` with host-provided types and labels, technical name generated from the label (`^[a-z][a-z0-9_]*$`, max 40, unique), configurable maximum (default 12), reorder with focus kept and announced, options as chips, inline validation; `parameters` and `output` variants; themed with the `--fs-*` variables.
- **`param-schema` inspector control** (`ParamSchemaField`): chosen by `x-widget: 'param-schema'` on a config field or by the uiSchema renderer name; an object field stores the JSON Schema, an array field the field list.
- **Helpers**: `toJsonSchema` (with or without annotations, the latter for consumers of a closed JSON Schema subset such as a model's structured output), `fromJsonSchema`, `validateParamFields`, `paramKeyFrom`, `sanitizeParamKey`, `defaultParamTypes`, `PARAM_KEY_PATTERN`, `PARAM_KEY_MAX_LENGTH`, `DEFAULT_MAX_PARAM_FIELDS`.
- Laravel package: `NodeTypeSchema` takes optional `group` and `badge` (serialised only when set).
- New exported types `PaletteGroup`, `ParamField`, `ParamFieldOption`, `ParamTypeOption`, `ParamSchemaEditorProps`, `ParamFieldError`, `ParamFieldErrorCode`, `ParamSchemaOptions`, `ToJsonSchemaOptions`; new label keys `badge.new` and `paramSchema.*`; new CSS variables `--fs-entry-badge-*`, `--fs-node-terminal-edge`, `--fs-params-*`.
- Storybook "Params/ParamSchemaEditor" and "Studio/Procedures palette (3.2)"; Playwright component tests (keyboard-only editing, AI output schema, procedures palette with the editor in the inspector).

## 3.1.1 — 2026-12-13

### Fixed

- **Wires out of the side after an orientation change**: switching `orientation` (`LR` ↔ `TB`) on a mounted Studio moved the ports (Left/Right ↔ Top/Bottom) but xyflow kept the old handle bounds, because the blocks did not change size; wires kept leaving from the sides of the blocks (visible on phones after "arrange the blocks" top to bottom). The Studio now re-measures every block when the orientation changes. Playwright component test with touch emulation (LR → TB → LR, wire ends on their ports).

## 3.1.0 — 2026-12-12

Touch and canvas-only mode for hosts that embed the Studio in a mobile app (e.g. an Expo DOM component), additive and compatible with 3.0.

### Added

- **`touchMode`**: ports with a 44 px touch target on screen at any zoom, two-tap connect (tap an output, then the target block or one of its inputs; xyflow `connectOnClick`), compatible blocks highlighted while connecting, an already used output refused at the first tap, a "tap the block…" bar with Cancel, pinch/pan, no box selection, bigger zoom controls, no minimap, nothing that needs hover.
- **`layout="canvas"`**: hides the built-in toolbar, palette and inspector; the Studio keeps its own working copy, so the host does not have to echo every graph back, and late echoes of superseded graphs are ignored.
- **Top-level callbacks with serializable arguments**: `onGraphChange(graph)`, `onRequestAddNode(position, afterNodeId)` (double tap on the background), `onCommandResult(result)`; `onSelectNode(id)` is now also fired for selections made from code.
- **Host-driven editing**: `selectedNodeId`, `commands` (`addNode` with `position` / `after` / `select`, `updateNodeConfig`, `removeNodes`, `selectNode`, `fitView`, `undo`, `redo`, `autoLayout`, `cancelConnect`, each run once per `id`) and the same operations on a `ref` handle (`FlowStudioHandle`, with `getGraph()`).
- **`historyKey`** to restart the undo history explicitly.
- **Responsive layout**: below 760 px of container width the canvas takes the full width (palette above, inspector below, no minimap).
- **Translatable field validation**: inspector errors use `validation.<keyword>` labels with the violation params as placeholders, falling back to `field.invalid`.
- New exported types `FlowStudioProps`, `FlowStudioHandle`, `StudioCommand`, `StudioCommandResult`, `StudioLayout`, `AddNodeOptions`, `FlowPosition`; new label keys `canvas.hintTouch`, `canvas.emptyTouch`, `canvas.connectPending`, `canvas.connectCancel`, `canvas.connected`, `validation.*`.
- Storybook "Studio/Touch + canvas only" (phone 390×844, tablet 1194×834) and Playwright component tests with touch emulation (two-tap connect, pinch, kept history).

### Fixed

- **Undo history no longer resets when the host passes an updated view of the same graph**: a structural copy of the current graph (e.g. after a JSON bridge) changes nothing, a host edit of the same graph (settings changed in a host inspector) becomes one undo step, coalesced per node like the built-in inspector. Only another graph (no node in common) or a new `historyKey` restarts it.
- Field validation messages were always the English JSON Schema wording («must have required property…») whatever the `labels`.
- `onChange` is optional (a canvas-only host may listen to `onGraphChange` alone).

## 3.0.1 — 2026-12-12

### Fixed

- **Strict CSP**: node config validation no longer uses `ajv` (code generation through `new Function`), which failed with «Error compiling schema» under a Content-Security-Policy without `unsafe-eval` and left the "settings to fix" marker off. It now runs on the interpreted `@cfworker/json-schema` and reports the same keywords, params and messages as before (`validateConfig`, `validateConfigDetailed`); `format` stays an annotation and a schema with a dangling `$ref` still validates nothing. A test runs validation with `Function` and `eval` disabled.
- **uiSchema for nested objects**: fields of nested objects are now resolved from dotted path keys (`'params.field'`, `'approver.id'`) and from a nested map (an entry without `renderer`), for host renderers, builtin controls and their props (e.g. `options`); the uiSchema is passed down to nested objects. New exported types `UiField` and `UiSchema`.
- **Icons**: the `fs-icon-*` classes had no styles (empty squares in the palette). Palette, node, inspector and toolbar icons are now inline SVG for the standard categories (`trigger`, `condition`, `action`, `flow`, `ai`, `approval`, `notification`) plus `lock`, `undo`, `redo`, `grid` and a fallback; an unknown icon name falls back to the node category. Themable with `--fs-icon-color`, `--fs-icon-size`, `--fs-icon-size-node`, `--fs-icon-size-inspector`, `--fs-icon-stroke`, `--fs-icon-svg-display`.

## 3.0.0 — 2026-12-12

**Laravel Flow Studio.** Major rewrite of `padosoft/laravel-flow-admin`: the Blade + Alpine admin panel is replaced by a React visual flow editor and run inspector (`@padosoft/flow-studio` on npm) on top of `padosoft/laravel-flow` 3.0. The 2.x line stays available for existing installs (`^2.4`): see [UPGRADE.md](UPGRADE.md) to move to 3.0.

- `flow-studio.register_routes` (default `true`): set it to `false` and call `FlowStudio::routes()` inside your own route group to mount the 8 JSON routes behind your auth, tenancy and throttling. The JSON error shape also applies when the host adds a name prefix.

First release of the rewrite. `padosoft/laravel-flow-admin` 2.x is replaced: see [UPGRADE.md](UPGRADE.md).

### Added

- **Laravel package `padosoft/laravel-flow-admin` 3.x** (requires `padosoft/laravel-flow` ^3.0, PHP 8.5, Laravel 13): 8 JSON routes under `flow-studio/api` (catalog, definition show / draft / publish / dry run, run show / retry / re-run node), named `flow-studio.*`.
  - `Contracts\StudioAuthorizer` (deny-all by default, every action checked first), `Contracts\NodeCatalog`, optional `Contracts\RunNodePresenter` and `Contracts\ResolvesActor`.
  - Drafts saved with optimistic concurrency (`baseChecksum`, 409 `checksum_superato`); graphs validated by the core before saving.
  - `writeOnly` config fields never returned and preserved when omitted on save.
  - Run views with executed path, redacted and truncated node input/output previews, retry permissions.
  - Dry run throttled (`dry_run_throttle`).
  - Nodes whose type is outside the user's catalog: config withheld on read, kept on save, refused when new.
- **npm package `@padosoft/flow-studio`** (React 19, TypeScript, GitHub Packages):
  - `FlowStudio`: palette with search and drag-and-drop, canvas (`@xyflow/react`) with typed port wiring and refusal messages, JSON-schema inspector with builtin and host renderers, minimap, undo/redo, keyboard shortcuts, read-only mode, run overlay, LR/TB orientation.
  - `ConditionBuilder`: nested AND/OR groups (max depth 3), generic field types (`string`, `number`, `boolean`, `date`, `datetime`, `time`, `enum`, `ref`, `list`) with the operators the core supports for each, `ref` fields searched through the host's `resolveRefOptions(refType, query)`, keyboard field search.
  - `RunTimeline`: steps in execution order, errors, outputs, retry from a node and re-run of an action.
  - `autoLayout` (elkjs, deterministic), `defaultLabels`, exported types.
  - Theme through `--fs-*` CSS variables (light and dark), every visible string replaceable through `labels`.
- Storybook stories, Playwright component tests and an end-to-end scenario against a Testbench workbench.

### Removed

- Blade/Alpine admin panel, served assets, read-model adapters, the `flow-admin` config and every 2.x route.

## [2.4.0] - 2026-08-26

### Added

- **Provenance / taint warnings in the Studio canvas.** Core's `GraphValidator` (laravel-flow 2.4) already refuses to publish a graph in which untrusted data reaches a port declaring `requires_trusted` — so wiring a model into a shell command was already impossible to *publish*. What was missing was telling the author *before* they pressed Save: previously the canvas stayed green and the rejection came back as a 422 naming node ids they then had to correlate to the canvas.
  - `resources/js/taint.js` — a faithful client-side mirror of core's `TaintAnalyzer` (Kahn order, untrusted-in/untrusted-out, `trusted` as the only thing that stops propagation), reading the SAME catalog fields core serialises so there is no second vocabulary to drift. Advisory only: if it and the server ever disagree, the server wins.
  - The offending wire renders **amber and dashed**, deliberately not the red used for type/fan-in errors. They are both "the server will reject this", but the fix is in a different place — red means these two ports cannot connect, amber means they connect fine and the data arriving is the problem, usually several hops upstream. Painting them the same would send the author to the wrong end of the graph.
  - The warning names the full path (`llm.summary -> format.out -> shell.command`), not just the sink, and Save is blocked.
  - Demo mode gains `demo.summarise` (a taint source) and `demo.run_command` (a sink whose `command` refuses untrusted data while its `note` does not), so the behaviour is demonstrable and testable.

### Changed

- **`onConnect` now runs a full graph recompute instead of validating its own edge.** Type and fan-in validity are local to the new wire; taint is not. Connecting a model upstream of a chain can turn a wire drawn ten minutes ago into a violation, and a per-edge check would leave that one green and let Save through to a 422.
- `Contracts\ReadModel::graph()`'s documented port shape and `EloquentReadModel`'s catalog projection now include `provenance` and `requires_trusted`. The values were already flowing through (the projection passes ports through wholesale); the shape annotations were simply stale.
- The `array` adapter's fixture catalog carries the same two keys on every port, so the demo fixture mirrors the real projection rather than describing a shape that no longer exists.
- **Requires `padosoft/laravel-flow` `^2.4`** (was `^2.2.1`).


## [2.0.2] - 2026-07-18

### Fixed
- **E2E CI reliability (definitive fix)** — completes the `v2.0.1` concurrency change. Root-caused the residual single-browser-shard flake from a CI shard log: the server served fast (~0.04ms) until it went **silent mid-run**, then every request got `NS_ERROR_CONNECTION_REFUSED` with **no PHP error logged** — a **silent segfault** of PHP's *experimental* `PHP_CLI_SERVER_WORKERS` forking built-in server (stressed by the constant `/flow/api/live` poll + the run-monitor 2.5s poll + the browser aborting in-flight requests as it navigates). Because Laravel's `ServeCommand` never restarts a *crashed* server (its loop only restarts on a `.env` change), the port stayed dead and the whole shard cascaded into timeouts. `scripts/serve-testbench.mjs` now **supervises the serve process and respawns it on any unexpected exit**, turning a fatal 30s-then-cascade crash into a sub-second port-rebind blip that Playwright's per-test retries absorb. Dev/CI harness only — no change to the shipped package or its runtime.

## [2.0.1] - 2026-07-18

### Fixed
- **E2E CI reliability**: the Testbench serve app now pre-forks `PHP_CLI_SERVER_WORKERS` workers (default 4, overridable) **with `--no-reload`** (required — Laravel's `ServeCommand` otherwise silently falls back to a single worker) so a slow mutation round-trip no longer blocks the single-threaded `php -S` and cascades a whole browser shard into timeouts (the recurring "a different single browser flakes each run" symptom). POSIX-only; ignored on Windows.
- **Deterministic KPI window test**: `EloquentReadModel` now derives its KPI window edges from an injectable clock, so a run seeded exactly at a window boundary is classified against the same instant the query uses — removing the microsecond race that made `test_kpi_window_boundary_does_not_double_count_a_run` flaky.

## [2.0.0] - 2026-07-18

The **Flow Studio** release — a full operator console for the Flow 2.0 engine. Requires [`padosoft/laravel-flow`](https://github.com/padosoft/laravel-flow) `^2.0`; the AI features are unlocked by the optional [`padosoft/laravel-flow-ai`](https://github.com/padosoft/laravel-flow-ai) `^1.0`.

### Added

- **Flow Studio canvas** (React + `@xyflow/react`): a read-only view of a flow's published graph and a full drag-and-drop **editor** (palette from the node catalog, typed-connection validation, node inspector, save-as-draft), gated by `ActionAuthorizer::canEditDefinition()`. Node `config` is redacted on the read-only endpoint and only exposed (unredacted) behind the edit gate.
- **Flow versioning UI**: version list (draft/published/archived), one-click **Publish** behind an immutability confirmation, and a server-side node-level **visual diff** between any two versions.
- **Live run monitor**: subscribes to core's private broadcast channel via Laravel Echo when broadcasting is enabled, or **falls back to polling**; renders all nine `NodeState` colors + a cache-hit badge.
- **Working mutations**: **Approve / Reject** an approval by its token hash (`Flow::resumeByHash`/`rejectByHash`), **Cancel** / **Replay** a run (`Flow::cancel`/`replay`), and **Redeliver** a failed webhook (`Flow::redeliverWebhook`) — every mutation deny-by-default through your `ActionAuthorizer` and mapped to a uniform `{success,message,data}` JSON contract (`PersistenceUnavailableException`→503, state conflicts→409).
- **Dry-run planner** (Kahn-wave plan + cost estimate, zero rows written), **Build with AI** (natural-language → validated draft graph via `padosoft/laravel-flow-ai`), and the **Flow Advisor inbox** (deterministic run-history suggestions). All three `edit_definition`-gated and rate-limited.
- Overview dashboard (KPIs, sparklines, queue health), runs index + detail, approvals inbox, webhook outbox, definitions, settings; ⌘K command palette; pixel-perfect dark + light themes; deny-by-default `ActionAuthorizer` (`DenyAllAuthorizer`) with `AllowAllAuthorizer`/`FakeLlmClient` hard-refused in production.

### Changed

- Requires core `^2.0` (was the v1 engine); consumes core's `@api` read model + the new dashboard mutation seams.

## [1.0.0] - 2026-05-06

Stable promotion of `0.1.1` (same commit) — the first SemVer-covered release of the read-only admin panel.

## [0.1.1] - 2026-05-06

### Added
- Wow-level community README (screenshots, badges, step-by-step setup).

### Changed
- CI/build dependency bumps (esbuild/vite, `actions/*`).

## [0.1.0] - 2026-05-06

### Added
- Laravel 13 package skeleton, service provider, config and routes.
- Design-system shell (sidebar, topbar, breadcrumb, dark/light theme).
- Read model contract with `eloquent` and `array` adapters.
- Overview, runs list, run detail, approvals, outbox, definitions, settings pages.
- Macro 8 runtime: command palette (`Ctrl/Cmd+K`), live polling endpoint, toast notifications.
- PHPUnit, PHPStan, Pint, Playwright and CI-ready scripts.

### Changed
- Overview page moved from placeholder heading to data-driven dashboard.
- E2E smoke now validates `Overview` title (not legacy `Flow Admin` stub).

### Security
- Default mutation authorizer remains deny-by-default.
- Theme endpoint validates input and same-host redirect safety.
