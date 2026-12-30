# Laravel Flow Studio — `padosoft/laravel-flow-admin` 3.x

Visual editor and run inspector for [`padosoft/laravel-flow`](https://github.com/padosoft/laravel-flow) 3.x graphs, in two parts:

- **`padosoft/laravel-flow-admin`** 3.x (Composer) — a Laravel package that exposes **8 JSON routes**: node catalog, definition read / save draft / publish / dry run, run read / retry / re-run one node. No views, no Blade, no served assets.
- **`@padosoft/flow-studio`** (npm, GitHub Packages) — React 19 components: `FlowStudio` (palette, canvas, inspector, minimap, undo/redo, read-only and run views), `ConditionBuilder` (nested AND/OR), `RunTimeline`, and `autoLayout`.

The host application owns authentication, authorization, the node catalog and the page around the editor. Both parts are themable (`--fs-*` CSS variables) and every visible string is replaceable (`labels`).

![Studio](docs/screenshots/studio.png)

![Run detail](docs/screenshots/run.png)

## Requirements

- PHP 8.5, Laravel 13, `padosoft/laravel-flow` ^3.0 with persistence enabled (`LARAVEL_FLOW_PERSISTENCE_ENABLED=true`) for runs, retry and re-run.
- React 19 and `react-dom` 19 (peer dependencies of the npm package).
- laravel-flow 3.2 embedded mode is supported: see [Embedded mode](#embedded-mode-laravel-flow-32).

## Install the Laravel package

```bash
composer require padosoft/laravel-flow-admin:^3.0
php artisan vendor:publish --tag=flow-studio-config   # optional: config/flow-studio.php
```

The service provider is auto-discovered. `config/flow-studio.php`:

| Key | Default | Meaning |
|---|---|---|
| `prefix` | `flow-studio/api` | URL prefix of the 8 routes |
| `middleware` | `['api']` | middleware of the route group (add your auth here) |
| `authorizer` | `DenyAllStudioAuthorizer` | your `Contracts\StudioAuthorizer` implementation |
| `catalog` | `ArrayNodeCatalog` (empty) | your `Contracts\NodeCatalog` implementation |
| `presenter` | `NullRunNodePresenter` | optional `Contracts\RunNodePresenter` (per-node summary in run views) |
| `output_preview_bytes` | `2048` | node input/output previews in run views are truncated past this size |
| `dry_run_throttle` | `30,1` | max attempts, minutes of the named rate limiter `flow-studio-dry-run` (per user, else per IP) |
| `retry_throttle` | `10,1` | same for `flow-studio-retry`, shared by retry and re-run |

### Authorize: `StudioAuthorizer`

Out of the box **every route answers 403**. Bind your own authorizer; every controller asks it first.

```php
use Illuminate\Http\Request;
use Padosoft\LaravelFlowStudio\Contracts\ResolvesActor;
use Padosoft\LaravelFlowStudio\Contracts\StudioAuthorizer;

final class AutomationsAuthorizer implements StudioAuthorizer, ResolvesActor
{
    public function viewCatalog(Request $request): bool { return $request->user()?->can('automations.view') ?? false; }
    public function viewDefinition(Request $request, string $definitionId): bool { return $this->viewCatalog($request); }
    public function saveDraft(Request $request, string $definitionId): bool { return $request->user()?->can('automations.edit') ?? false; }
    public function publish(Request $request, string $definitionId): bool { return $request->user()?->can('automations.publish') ?? false; }
    public function dryRun(Request $request, string $definitionId): bool { return $this->saveDraft($request, $definitionId); }
    public function viewRun(Request $request, string $runId): bool { return $this->viewCatalog($request); }
    public function retry(Request $request, string $runId): bool { return $request->user()?->can('automations.retry') ?? false; }

    // Optional: who is recorded as the author of a retry / re-run (default: ['type' => 'user', 'id' => auth id]).
    public function actor(Request $request): array { return ['type' => 'user', 'id' => (string) $request->user()->getAuthIdentifier()]; }
}
```

```php
// config/flow-studio.php
'middleware' => ['api', 'auth:sanctum'],
'authorizer' => App\Automations\AutomationsAuthorizer::class,
'catalog' => App\Automations\AutomationsCatalog::class,
```

`{id}` in the definition routes is the definition **name** used by the core `DefinitionRepository`.

### Describe the palette: `NodeCatalog`

Return one `NodeTypeSchema` per node type the current user may place. Types must exist in the core `NodeRegistry`; port ids must match the node's `#[Input]`/`#[Output]` keys.

```php
use Illuminate\Http\Request;
use Padosoft\LaravelFlowStudio\Contracts\NodeCatalog;
use Padosoft\LaravelFlowStudio\Schema\NodeCategory;
use Padosoft\LaravelFlowStudio\Schema\NodeTypeSchema;
use Padosoft\LaravelFlowStudio\Schema\Port;

final class AutomationsCatalog implements NodeCatalog
{
    public function nodes(Request $request): array
    {
        return [
            new NodeTypeSchema(
                type: 'notify',
                category: NodeCategory::Action,
                label: 'Notify',
                description: 'Send a notification',
                icon: 'bell',
                inputs: [new Port('in', 'In')],
                outputs: [],
                configSchema: [
                    'type' => 'object',
                    'required' => ['recipients'],
                    'properties' => [
                        'recipients' => ['type' => 'array', 'title' => 'Recipients', 'items' => ['type' => 'string']],
                        'apiKey' => ['type' => 'string', 'title' => 'Provider key', 'writeOnly' => true],
                    ],
                ],
                uiSchema: ['recipients' => ['renderer' => 'customer', 'props' => ['multiple' => true]]],
                disabledReason: $request->user()->can('notify') ? null : 'Missing permission',
            ),
        ];
    }
}
```

`writeOnly` config fields never leave the server: they are removed from every GET (also inside array `items` and `additionalProperties`) and, on save, an omitted, `null` or empty value keeps the stored one.

The catalog is per user. A stored node whose type is not in the current user's catalog is sent with an empty `config` (it may hold secrets the user cannot see) and is kept unchanged on save; a *new* node of such a type is refused with 422.

Since 3.2 two optional named arguments shape the palette: `group` (the id of one of the Studio's `paletteGroups`, see [Palette sections and badges](#palette-sections-badges-and-entry--terminal-blocks)) and `badge` (`'new'` shows the translated `badge.new`, any other text is shown as it is). Both are serialised only when set.

Optional `RunNodePresenter::present(string $nodeType, array $node): array` receives each node of a run view and may add a `summary` (for example the reason given by an AI decision).

## The 8 routes

All under `{prefix}` (default `/flow-studio/api`), JSON in and out, named `flow-studio.*`.

| Method and path | Name | Response |
|---|---|---|
| `GET catalog` | `flow-studio.catalog` | `{nodes: NodeTypeSchema[]}` |
| `GET definitions/{id}` | `flow-studio.definitions.show` | `{definition, versions}` |
| `PUT definitions/{id}/draft` | `flow-studio.definitions.draft` | `{checksum, version, changed}` |
| `POST definitions/{id}/publish` | `flow-studio.definitions.publish` | `{version, checksum, status}` |
| `POST definitions/{id}/dry-run` | `flow-studio.definitions.dry-run` | `{result}` |
| `GET runs/{runId}` | `flow-studio.runs.show` | `RunView` |
| `POST runs/{runId}/retry` | `flow-studio.runs.retry` | 202 `{runId}` |
| `POST runs/{runId}/nodes/{nodeId}/rerun` | `flow-studio.runs.nodes.rerun` | 202 `{runId}` |

```jsonc
// GET definitions/rimborsi
{
  "definition": {
    "id": "rimborsi", "version": 2, "status": "draft", "checksum": "9f2c…", "publishedVersion": 1,
    "graph": { "schema_version": 1, "kind": "laravel-flow", "metadata": {},
               "nodes": [{ "id": "t", "type": "request.created", "config": {}, "position": { "x": 0, "y": 0 } }],
               "connections": [{ "sourceNodeId": "t", "sourcePortKey": "out", "targetNodeId": "decide", "targetPortKey": "in" }] }
  },
  "versions": [{ "version": 2, "status": "draft", "checksum": "9f2c…", "publishedAt": null },
               { "version": 1, "status": "published", "checksum": "41ab…", "publishedAt": "2026-12-01T09:00:00+00:00" }]
}

// PUT definitions/rimborsi/draft   body: {"graph": {…}, "baseChecksum": "9f2c…"}
{ "checksum": "c07e…", "version": 3, "changed": true }
// 409 when someone saved in the meantime:
{ "message": "The definition was changed by someone else. Reload it before saving.", "code": "checksum_superato", "currentChecksum": "77d1…" }
// 422 when the core refuses the graph:
{ "message": "The graph is invalid.", "errors": [{ "nodeId": "decide", "message": "…" }] }

// POST definitions/rimborsi/publish   body: {"version": 3, "checksum": "c07e…"}
{ "version": 3, "checksum": "c07e…", "status": "published" }

// POST definitions/rimborsi/dry-run   body: {"input": {…}, "version": 3}   (version optional: the current version)
{ "result": { "runId": "…", "state": "succeeded", "nodeStates": { "t": "succeeded" }, "nodeOutputs": { "t": {} }, "errors": {} } }

// POST runs/{runId}/retry   body: {"fromNodeId": "notify"}   (optional)
{ "runId": "new-run-id" }
```

`RunView` (pass it unchanged to `FlowStudio` and `RunTimeline`):

```jsonc
{
  "id": "…", "status": "failed", "definitionName": "rimborsi", "version": 3,
  "startedAt": "…", "finishedAt": "…", "durationMs": 3084,
  "path": ["t", "decide", "notify"],
  "pathConnections": [{ "sourceNodeId": "t", "sourcePortKey": "out", "targetNodeId": "decide", "targetPortKey": "in" }],
  "graph": { /* the graph the run executed */ },
  "can": { "retry": true },
  "nodes": [{
    "id": "notify", "type": "notify", "category": "action", "label": "Notify",
    "status": "failed", "rawStatus": "failed",          // pending | running | succeeded | failed | skipped | timed_out | waiting
    "startedAt": "…", "finishedAt": "…", "durationMs": 1000, "attempts": 3,
    "error": "…", "input": {}, "output": {}               // redacted previews, "_truncated": true past output_preview_bytes
  }]
}
```

Errors: 403 `{message: "Forbidden."}`, 404 `{message: "Not found."}`, 409 lifecycle conflicts (including a retry of a run that has not finished), 422 validation (`errors: [{path, message}]`) or invalid graph (`errors: [{nodeId?, message}]`), 429 dry-run or retry throttle.

### Mount the routes in your own group

By default the routes register themselves under `flow-studio.prefix` with `flow-studio.middleware`. To put them behind your own authentication, tenancy and throttling, turn auto-registration off and mount them where you want:

```php
// config/flow-studio.php
'register_routes' => false,
'prefix' => '',
'middleware' => [],

// routes/api.php
use Padosoft\LaravelFlowStudio\FlowStudio;

Route::prefix('{tenant}/api/v1/studio')
    ->middleware(['api', 'auth:sanctum', 'throttle:api'])
    ->name('api.v1.')
    ->group(fn () => FlowStudio::routes());
```

The route names keep the `flow-studio.` part (`api.v1.flow-studio.catalog`), so the JSON error shape still applies.

### Embedded mode (laravel-flow 3.2)

Studio 3.x reads runs through the core `RunRepository` and `RunNodeRepository`, which the container resolves from the bound `FlowStore`. It does not query `flow_*` tables and does not use `FlowDashboardReadModel`. With `persistence.mode=owned` (the default) nothing changes.

With `persistence.mode=embedded`:

- Keep the Flow tables and publish `laravel-flow-embedded-migrations`, **or** bind a host `FlowStore` whose `runs()` / `runNodes()` return the same record shapes. Binding only `RunRepository` is not enough for retry: the engine writes through `FlowStore`.
- Enter the current tenant **before** the Studio request (middleware that sets the core `TenantStamp`, and on PostgreSQL the RLS GUC). `RunRepository::find()` is tenant-scoped; a missing tenant or another tenant's id is a 404. The Studio never calls `SystemRunLookup` and never uses `embedded.system_connection` (`BYPASSRLS` stays reserved for the timer sweeper).
- Retry and re-run go through `FlowEngine`, which loads the source run with the same tenant-scoped `find()`. A retry started in tenant A is stamped for A and is invisible to tenant B.
- Cancel, approval resume and host-gate resume are not Studio routes. Call the core APIs (`cancelRun`, `resumeFromHostGate`, …) inside the same tenant context.
- Definition read / draft / publish still use `DefinitionRepository` on `laravel-flow.default_storage`. Flow 3.2 does not put `tenant_key` on `flow_definitions`.

CI covers Flow 3.1 and 3.2 on SQLite, plus a PostgreSQL job that runs the embedded Studio reads under `FORCE ROW LEVEL SECURITY`.

## Install the npm package

The package is published on GitHub Packages. Add to the host `.npmrc` (with a token that can read packages, e.g. `GITHUB_TOKEN` in CI):

```ini
@padosoft:registry=https://npm.pkg.github.com
//npm.pkg.github.com/:_authToken=${NODE_AUTH_TOKEN}
```

```bash
npm install @padosoft/flow-studio @xyflow/react elkjs @cfworker/json-schema
```

`@xyflow/react`, `elkjs` and `@cfworker/json-schema` are regular dependencies (installed automatically); React 19 is a peer dependency. Config validation is interpreted (no `eval`/`new Function`), so the editor works under a Content-Security-Policy without `unsafe-eval`.

## Mount the editor

```tsx
import { FlowStudio, type GraphV2, type NodeTypeSchema } from '@padosoft/flow-studio';
import '@padosoft/flow-studio/style.css'; // required: theme + xyflow styles
import { useEffect, useState } from 'react';

export function AutomationEditor({ id }: { id: string }) {
  const [catalog, setCatalog] = useState<NodeTypeSchema[]>([]);
  const [graph, setGraph] = useState<GraphV2 | null>(null);

  useEffect(() => {
    fetch('/flow-studio/api/catalog').then((r) => r.json()).then((b) => setCatalog(b.nodes));
    fetch(`/flow-studio/api/definitions/${id}`).then((r) => r.json()).then((b) => setGraph(b.definition.graph));
  }, [id]);

  if (!graph) return null;

  return (
    <div style={{ height: 720 }}>
      <FlowStudio catalog={catalog} value={graph} onChange={setGraph} renderers={{ customer: CustomerPicker }} labels={{ 'palette.title': 'Blocchi' }} />
    </div>
  );
}
```

`FlowStudio` is fully controlled: every edit calls `onChange(newGraph)`; saving, publishing and dry runs are the host's buttons calling the routes above. Props:

| Prop | Type | |
|---|---|---|
| `catalog` | `NodeTypeSchema[]` | from `GET catalog` |
| `value` / `onChange` | `GraphV2` | controlled graph; every edit calls `onChange(newGraph)` (optional since 3.1). A `value` equal to the current graph (even a rebuilt copy) changes nothing, an edit of the same graph made by the host becomes one undo step, another graph (no node in common) restarts undo history |
| `historyKey` | `string \| number` | 3.1: changing it restarts undo history explicitly (another definition opened) |
| `renderers` | `Record<string, FieldRenderer>` | host controls named by `uiSchema` (`customer`, `project`, …); they override builtins with the same name |
| `readOnly` | `boolean` | canvas and inspector only, no editing |
| `run` | `RunView` | shows `run.graph`, read-only, painted with the executed path |
| `orientation` | `'LR' \| 'TB'` | layout direction (default `LR`) |
| `labels` | `Partial<StudioLabels>` | replaces visible strings |
| `onSelectNode` | `(id \| null) => void` | selection callback |
| `resolveRefOptions` | `(refType, query) => RefOption[] \| Promise<RefOption[]>` | options of `ref` condition fields (see below) |
| `touchMode`, `layout`, `onGraphChange`, `onRequestAddNode`, `selectedNodeId`, `commands`, `onCommandResult`, `ref` | | 3.1, see [Inside a mobile app / touch mode](#inside-a-mobile-app--touch-mode) |
| `paletteGroups` | `PaletteGroup[]` | 3.2: palette sections in order (`{id, label, category?}`), see [Palette sections and badges](#palette-sections-badges-and-entry--terminal-blocks) |

Also exported: `ConditionBuilder({fields, value, onChange, renderers?, readOnly?, labels?, resolveRefOptions?})`, `RunTimeline({run, onRetry?, onRerunNode?, labels?})` (retry buttons appear only with the callback, `run.can.retry` and a finished run; return the request's promise from the callback to keep them disabled until it settles), `autoLayout(graph, 'LR' | 'TB')`, `defaultLabels`, since 3.2 `ParamSchemaEditor`, `ParamSchemaField`, `toJsonSchema`, `fromJsonSchema`, `validateParamFields`, `paramKeyFrom`, `sanitizeParamKey`, `defaultParamTypes` (see [Field schema editor](#field-schema-editor-paramschemaeditor)) and the types (`GraphV2`, `NodeTypeSchema`, `ConditionGroup`, `ConditionLeaf`, `ConditionField`, `RefOption`, `ResolveRefOptions`, `RunView`, `StudioLabels`, …).

In read-only views (`readOnly` or `run`) host renderers receive `props.readOnly: true` and their `onChange` is ignored.

### Inside a mobile app / touch mode

Since 3.1 the Studio can run as **the canvas alone**, driven by a host that draws palette, inspector, toolbar and
save itself, for instance a React Native app embedding it in an Expo DOM component (`'use dom'`). Everything that
crosses that boundary is serializable: data goes in as props, callbacks are top-level and receive plain data, and
commands can be sent as props (no nested functions needed). The Studio makes no network call.

```tsx
'use dom';
import { FlowStudio, type GraphV2, type NodeTypeSchema, type StudioCommand } from '@padosoft/flow-studio';
import '@padosoft/flow-studio/style.css';

export default function StudioCanvas(props: {
  catalog: NodeTypeSchema[];
  graph: GraphV2;
  selected: string | null;
  commands: StudioCommand[];
  onGraph: (g: GraphV2) => Promise<void>;
  onSelect: (id: string | null) => Promise<void>;
  onAdd: (at: { x: number; y: number }, after: string | null) => Promise<void>;
}) {
  return (
    <div style={{ height: '100vh' }}>
      <FlowStudio
        catalog={props.catalog}
        value={props.graph}
        layout="canvas"
        touchMode
        selectedNodeId={props.selected}
        commands={props.commands}
        onGraphChange={props.onGraph}
        onSelectNode={props.onSelect}
        onRequestAddNode={props.onAdd}
      />
    </div>
  );
}
```

| Prop | Type | |
|---|---|---|
| `touchMode` | `boolean` | ports with a 44 px touch target on screen at any zoom, **two-tap connect** (tap an output, then the target block or one of its inputs; xyflow `connectOnClick`), blocks that can take the wire light up, an already used output is refused at the first tap, pinch to zoom and drag the background to pan, no box selection, bigger zoom buttons, no minimap, nothing behind hover |
| `layout` | `'full' \| 'canvas'` | `canvas` hides the built-in toolbar, palette and inspector. The Studio then keeps its own working copy: the host does not need to echo every graph back; a `value` it passes later updates the canvas (same graph: one undo step), and late echoes of graphs already superseded are ignored |
| `onGraphChange` | `(graph: GraphV2) => void` | same graphs as `onChange` (end of a drag, a wire, a command…) |
| `onRequestAddNode` | `(position: {x, y}, afterNodeId: string \| null) => void` | double tap (double click) on an empty spot: open your palette. `position` is in canvas coordinates, `afterNodeId` the node selected before the tap |
| `onSelectNode` | `(id: string \| null) => void` | open your inspector; also fired for selections made from code |
| `selectedNodeId` | `string \| null` | selection driven by the host (`null` clears) |
| `commands` | `StudioCommand[]` | each runs once per `id`: `addNode` (`nodeType`, `position?`, `after?` wires the first free output of that node to the new one, `select?`), `updateNodeConfig` (`nodeId`, `config`), `removeNodes` (`nodeIds`), `selectNode` (`nodeId`), `fitView`, `undo`, `redo`, `autoLayout`, `cancelConnect` |
| `onCommandResult` | `(r: {id, type, ok, nodeId?}) => void` | outcome of each command (`nodeId`: the node added) |
| `ref` | `Ref<FlowStudioHandle>` | the same commands as methods: `addNode(type, options?) => id \| null`, `updateNodeConfig(id, config)`, `removeNodes(ids)`, `selectNode(id \| null)`, `fitView()`, `undo()`, `redo()`, `autoLayout()`, `cancelConnect()`, `getGraph()`. Usable behind Expo's `useDOMImperativeHandle` |

Typical loop: the canvas reports `onSelectNode(id)`, the native inspector edits that node's settings and sends them
back either as a new `value` or as an `updateNodeConfig` command; undo and redo stay one history in the Studio. The
native palette answers `onRequestAddNode` (or its own "add step" button) with an `addNode` command.

Without `layout="canvas"` the full editor adapts to narrow containers too: below 760 px wide the canvas takes the full
width with the palette above and the inspector below, and the minimap is hidden. See the Storybook stories
"Studio/Touch + canvas only" (phone 390×844 and tablet 1194×834).

### Palette sections, badges and entry / terminal blocks

Since 3.2 the palette can follow your own sections instead of the five categories, e.g. *When / If / AI / Actions /
Response*. Pass the sections in order with `paletteGroups` and put the section id in each catalog entry's `group`:

```tsx
const paletteGroups: PaletteGroup[] = [
  { id: 'when', label: t('When'), category: 'trigger' },   // category = colour of the section dot
  { id: 'if', label: t('If'), category: 'condition' },
  { id: 'ai', label: 'AI', category: 'ai' },
  { id: 'actions', label: t('Actions'), category: 'action' },
  { id: 'response', label: t('Response'), category: 'flow' },
];

// catalog entries (from your NodeCatalog)
{ type: 'procedure.on_request', category: 'trigger', group: 'when', badge: 'new', icon: 'request', inputs: [], … }
{ type: 'procedure.on_schedule', category: 'trigger', group: 'when', badge: 'new', icon: 'schedule', inputs: [], … }
{ type: 'ai.decide', category: 'ai', group: 'if', … }                   // shown under "If", still painted as AI
{ type: 'procedure.respond', category: 'flow', group: 'response', badge: 'new', icon: 'response', outputs: [], … }

<FlowStudio catalog={catalog} paletteGroups={paletteGroups} … />
```

- Sections appear in the order of `paletteGroups`, then the categories in their fixed order for every entry without a
  listed `group` (an unknown id falls back to the category). A group whose id is a category name (`'condition'`) also
  takes that category's entries. Empty sections are hidden, search works across all of them.
- `badge: 'new'` shows the `badge.new` label ("New") next to the entry and on its blocks; any other text is shown as it is.
- Entry blocks (no inputs, e.g. "on request" and "on schedule" triggers) get `fs-node--entry`; terminal blocks (inputs but
  no outputs, e.g. a "respond" step) get `fs-node--terminal` and draw no output port. `--fs-node-terminal-edge` (default:
  the normal border) thickens their right edge, e.g. `.fs-root { --fs-node-terminal-edge: 4px; }`.
- New builtin icons for these kinds: `request` (aliases `on-request`, `manual`, `launch`), `schedule` (`clock`,
  `calendar`, `cron`, `timer`), `response` (`send`, `reply`, `respond`), `analyze` (`analysis`, `ai-analyze`), `table`
  (`recipe`, `chart`, `sheet`), `export` (`download`).

The trigger and the steps stay ordinary catalog entries: nothing in the package knows what a procedure is.

### Field schema editor: `ParamSchemaEditor`

An accessible editor of a list of typed fields, for parameters asked when a flow is launched by hand or for the data an
AI step must return. Fully controlled, themed with the `--fs-*` variables, every string through `labels`.

```tsx
import { ParamSchemaEditor, toJsonSchema, type ParamField, type ParamTypeOption } from '@padosoft/flow-studio';

const types: ParamTypeOption[] = [
  { value: 'person', label: 'Person', schema: { type: 'integer' }, defaultInput: 'none' }, // your own domain types
  { value: 'month', label: 'Month', schema: { type: 'string', format: 'month' } },
  { value: 'number', label: 'Number', schema: { type: 'number' } },
  { value: 'choice', label: 'Choice', schema: { type: 'string' }, hasOptions: true },
];

const [fields, setFields] = useState<ParamField[]>([]);
<ParamSchemaEditor value={fields} onChange={setFields} types={types} maxFields={12} aria-label="Parameters" />;
const schema = toJsonSchema(fields, { types }); // {type: 'object', properties, required?}
```

| Prop | | |
|---|---|---|
| `value` / `onChange` | `ParamField[]` | `{key, type, label, required?, default?, note?, options?}` in order |
| `types` | `ParamTypeOption[]` | `{value, label, schema?, hasOptions?, defaultInput?}`; default: text, number, yes/no, choice, list, date (labels `paramSchema.type.*`) |
| `maxFields` | `number` | default 12 |
| `variant` | `'parameters' \| 'output'` | `parameters` (default): label with a technical name generated from it, required, default value, note. `output`: name typed directly, type, required, description (e.g. the data an AI step returns) |
| `readOnly`, `labels`, `aria-label`, `id`, `aria-describedby`, `className` | | |

- Keys match `^[a-z][a-z0-9_]*$` (max 40 characters). In `parameters` the key follows the label (`Giorno di inizio` →
  `giorno_di_inizio`, accents folded, made unique) until the user edits it.
- Add, remove and reorder with buttons (the focus follows the moved field, moves are announced), options of
  `hasOptions` types as chips, validation shown next to each input (`paramSchema.error.*`).
- `toJsonSchema(fields, {types, annotations})`: with `annotations: true` (default) it adds `title`, `description`,
  `default`, `x-param-type` and `x-enum-labels`; with `false` only the type's keywords, `enum` and `description` (from the
  note) are written, for consumers that accept a closed subset (e.g. a model's structured output). Fields without a
  valid, unique key are left out. `fromJsonSchema(schema, {types})` is the inverse (`x-param-type`, else the first type
  whose schema matches). `validateParamFields`, `paramKeyFrom` and `sanitizeParamKey` are exported too.

**In the inspector.** Mark a config field with `x-widget: 'param-schema'` (or name the renderer `param-schema` in the
uiSchema) and pass the editor's options as uiSchema `props`. A field of `type: 'object'` stores the JSON Schema object
(`undefined` while no field is complete); a field of `type: 'array'` stores the `ParamField[]` list (`format` forces either).

```php
'configSchema' => ['type' => 'object', 'properties' => [
    'schema' => ['type' => 'object', 'title' => 'Data it returns', 'x-widget' => 'param-schema'],
]],
'uiSchema' => ['schema' => ['renderer' => 'param-schema', 'props' => [
    'variant' => 'output', 'maxFields' => 12, 'types' => [
        ['value' => 'text', 'label' => 'Text', 'schema' => ['type' => 'string']],
        ['value' => 'choice', 'label' => 'Choice', 'schema' => ['type' => 'string'], 'hasOptions' => true],
        ['value' => 'yesno', 'label' => 'Yes / no', 'schema' => ['type' => 'boolean']],
        ['value' => 'list', 'label' => 'List', 'schema' => ['type' => 'array', 'items' => ['type' => 'string']]],
        ['value' => 'number', 'label' => 'Number', 'schema' => ['type' => 'number']],
    ],
]]],
```

With `variant: 'output'` the stored schema has no annotations unless `annotations: true`. Hosts with their own inspector
can reuse the same control: `ParamSchemaField` is the `FieldRenderer`. Storybook: "Params/ParamSchemaEditor" and
"Studio/Procedures palette (3.2)".

### Condition fields

The package knows no domain names: every field has a generic type, and references to your own entities are `type: 'ref'` with a free `refType` that only your host understands.

| `type` | Value | Operators |
|---|---|---|
| `string` | text | `eq`, `neq`, `contains`, `starts_with`, `in`, `not_in`, `is_empty` |
| `number` | number (`unit` shown beside it) | `eq`, `neq`, `gt`, `gte`, `lt`, `lte`, `between`, `not_between`, `is_empty` |
| `boolean` | none | `is_true`, `is_false` |
| `date`, `datetime` | ISO date / date-time | `before`, `after`, `within_days`, `is_empty` |
| `time` | `HH:MM` | `before`, `after`, `is_empty` |
| `enum` | one of `options` | `eq`, `neq`, `in`, `not_in` |
| `ref` | ids of `refType` | `in`, `not_in`, `is_empty` |
| `list` | a list value | `is_empty` |

`operators` on a field narrows the list. Values are always ids or raw values, never labels.

```ts
const fields: ConditionField[] = [
  { key: 'customer', label: 'Customer', type: 'ref', refType: 'customer' },
  { key: 'project', label: 'Project', type: 'ref', refType: 'project', renderer: 'project' }, // your own control
  { key: 'amount', label: 'Amount', type: 'number', unit: '€' },
];

// Called with '' when the field is shown (to label chosen ids) and on every keystroke: keep the function stable (useCallback) and debounce on your side if needed.
const resolveRefOptions: ResolveRefOptions = async (refType, query) =>
  (await fetch(`/my-app/lookup/${refType}?q=${encodeURIComponent(query)}`)).json(); // [{value, label, description?}]

<FlowStudio catalog={catalog} value={graph} onChange={setGraph} resolveRefOptions={resolveRefOptions} />
```

A `ref` field picks its control in this order: the host renderer named by `renderer`, then a search box backed by `resolveRefOptions`, then chips from static `options`, then a comma-separated ids input.

Builtin field controls: `text`, `textarea`, `number`, `boolean`, `select`, `multiselect`, `json`, `conditions` (a `ConditionBuilder` whose fields come from `uiSchema[field].props.fields`), `param-schema` (3.2, the field schema editor; also chosen by `x-widget: 'param-schema'`). Without a `uiSchema` entry the JSON schema type decides. `writeOnly` fields render as an empty password input and are sent only when typed.

Fields of nested objects are addressed in `uiSchema` with a dotted path key or with a nested map (an entry without `renderer`); both forms can be mixed, and a dotted key wins on the same field. An entry with `renderer` on an object property renders the whole object with that control.

```php
uiSchema: [
    'approver.id' => ['renderer' => 'person'],                                   // dotted path
    'params' => ['mode' => ['renderer' => 'select', 'props' => ['options' => [   // nested map
        ['value' => 'fast', 'label' => 'Fast'], ['value' => 'safe', 'label' => 'Safe'],
    ]]]],
],
```

### A host renderer

```tsx
import type { FieldRenderer } from '@padosoft/flow-studio';

// Emits ids, shows names: values in the graph are always ids.
export const CustomerPicker: FieldRenderer = ({ value, onChange, props }) => {
  const ids = Array.isArray(value) ? (value as string[]) : [];
  return <MyCustomerSelect multiple={props?.multiple === true} value={ids} onChange={(next: string[]) => onChange(next)} />;
};
```

## Theme

Import `@padosoft/flow-studio/style.css` once. All colours, fonts and radii are CSS variables on `.fs-root`; override them in your own stylesheet. Dark mode: `data-fs-theme="dark"` on the root element or on any ancestor (e.g. `<html>`).

```css
.fs-root { --fs-brand: #0f766e; --fs-brand-ink: #115e59; --fs-brand-50: #f0fdfa; --fs-font: 'Inter', sans-serif; }
```

| Variable | Light default |
|---|---|
| `--fs-bg` | `#f6f7f9` |
| `--fs-surface` | `#ffffff` |
| `--fs-surface-sub` | `#f8f9fb` |
| `--fs-hover` | `#f2f4f7` |
| `--fs-ink` | `#0b1220` |
| `--fs-ink-2` | `#344054` |
| `--fs-muted` | `#5b6474` |
| `--fs-line` | `#e4e7ec` |
| `--fs-line-2` | `#f0f2f5` |
| `--fs-input` | `#d0d5dd` |
| `--fs-on-brand` | `#ffffff` |
| `--fs-brand` | `#4338ca` |
| `--fs-brand-ink` | `#3730a3` |
| `--fs-brand-50` | `#eef0ff` |
| `--fs-brand-200` | `#c7d2fe` |
| `--fs-ok` | `#047857` |
| `--fs-ok-50` | `#e7f6ef` |
| `--fs-warn` | `#b45309` |
| `--fs-warn-50` | `#fff4e5` |
| `--fs-err` | `#b42318` |
| `--fs-err-50` | `#fef3f2` |
| `--fs-ai` | `#6d28d9` |
| `--fs-ai-50` | `#f4f0ff` |
| `--fs-info` | `#175cd3` |
| `--fs-info-50` | `#eff8ff` |
| `--fs-cat-trigger` | `#0e9f6e` |
| `--fs-cat-condition` | `#f59e0b` |
| `--fs-cat-ai` | `#7c3aed` |
| `--fs-cat-action` | `#4338ca` |
| `--fs-cat-flow` | `#667085` |
| `--fs-cat-trigger-50` | `#e7f6ef` |
| `--fs-cat-condition-50` | `#fff4e5` |
| `--fs-cat-ai-50` | `#f4f0ff` |
| `--fs-cat-action-50` | `#eef0ff` |
| `--fs-cat-flow-50` | `#f2f4f7` |
| `--fs-radius` | `12px` |
| `--fs-radius-sm` | `9px` |
| `--fs-shadow` | `0 1px 2px rgba(16, 24, 40, 0.06), 0 6px 16px -10px rgba(16, 24, 40, 0.3)` |
| `--fs-shadow-pop` | `0 4px 12px -6px rgba(16, 24, 40, 0.25)` |
| `--fs-font` | `'Inter', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif` |
| `--fs-font-display` | `'Space Grotesk', 'Inter', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif` |
| `--fs-font-mono` | `'JetBrains Mono', ui-monospace, Menlo, monospace` |
| `--fs-canvas` | `#fafbfc` |
| `--fs-canvas-dot` | `#d0d5dd` |
| `--fs-edge` | `#98a2b3` |
| `--fs-edge-path` | `#0e9f6e` |
| `--fs-edge-muted` | `#d0d5dd` |
| `--fs-focus` | `#4338ca` |
| `--fs-selected-ring` | `#ede9fe` |
| `--fs-selected` | `#7c3aed` |
| `--fs-icon-color` | `currentColor` |
| `--fs-icon-size` | `14px` |
| `--fs-icon-size-node` | `11px` |
| `--fs-icon-size-inspector` | `18px` |
| `--fs-icon-stroke` | `2` |
| `--fs-icon-svg-display` | `block` |
| `--fs-entry-badge-bg` | `var(--fs-brand-50)` (3.2) |
| `--fs-entry-badge-ink` | `var(--fs-brand-ink)` (3.2) |
| `--fs-entry-badge-line` | `var(--fs-brand-200)` (3.2) |
| `--fs-node-terminal-edge` | `1.5px` (3.2, right edge of blocks without outputs) |
| `--fs-params-row-bg` | `var(--fs-surface)` (3.2) |
| `--fs-params-index-bg` | `var(--fs-hover)` (3.2) |
| `--fs-params-index-ink` | `var(--fs-ink-2)` (3.2) |

Icons are inline SVG (no fonts, no `data:` URIs, so they render under a strict CSP) drawn with `currentColor`. Builtins: `trigger`, `condition`, `action`, `flow`, `ai`, `approval`, `notification`, since 3.2 `request`, `schedule`, `response`, `analyze`, `table`, `export` (plus `lock`, `undo`, `redo`, `grid`); a node whose `icon` is not a builtin gets its category's icon, else a neutral fallback. Every icon keeps the `fs-icon fs-icon-{icon}` classes: to use your own, style `.fs-icon-{icon}` and set `--fs-icon-svg-display: none`.

## Labels

Every visible string has a key. Pass the ones you want to change through the `labels` prop (`FlowStudio`, `ConditionBuilder`, `RunTimeline`); the rest keep the English defaults below. `{name}` placeholders are filled at render time.

Since 3.1 the inspector's field errors are labels too: each violation is looked up as `validation.<keyword>` with the
keyword's params as placeholders (`{limit}`, `{type}`, `{allowedValue}`, `{multipleOf}`, `{additionalProperty}`); a
keyword without a label shows `field.invalid`.

| Key | Default (English) |
|---|---|
| `palette.title` | Blocks |
| `palette.search` | Search blocks |
| `palette.empty` | No block matches your search |
| `palette.disabled` | Not available |
| `palette.add` | Add “{label}” |
| `category.trigger` | Trigger |
| `category.condition` | Conditions |
| `category.ai` | AI |
| `category.action` | Actions |
| `category.flow` | Flow |
| `node.category.trigger` | Trigger |
| `node.category.condition` | Condition |
| `node.category.ai` | AI |
| `node.category.action` | Action |
| `node.category.flow` | Flow |
| `node.unknown` | Unknown block |
| `node.invalid` | This block has invalid settings |
| `badge.new` | New |
| `canvas.label` | Flow canvas |
| `canvas.hint` | Drag from the palette · Del removes a block |
| `canvas.zoomIn` | Zoom in |
| `canvas.zoomOut` | Zoom out |
| `canvas.fit` | Fit view |
| `canvas.zoom` | {percent}% |
| `canvas.empty` | Drag a trigger here to start |
| `canvas.minimap` | Minimap |
| `canvas.connectRefused.self_loop` | A block cannot be connected to itself |
| `canvas.connectRefused.duplicate` | These blocks are already connected |
| `canvas.connectRefused.unknown_port` | These ports cannot be connected |
| `canvas.connectRefused.output_taken` | This output is already connected: use a Flow block to branch |
| `canvas.hintTouch` | Pinch to zoom · drag the background to move · tap an output, then a block |
| `canvas.emptyTouch` | Double-tap the canvas to add a block |
| `canvas.connectPending` | Tap the block to connect “{output}” to |
| `canvas.connectCancel` | Cancel |
| `canvas.connected` | Connected |
| `toolbar.label` | Editor toolbar |
| `toolbar.undo` | Undo |
| `toolbar.redo` | Redo |
| `toolbar.layout` | Auto-layout |
| `toolbar.orientation.LR` | Left to right |
| `toolbar.orientation.TB` | Top to bottom |
| `readOnly.badge` | Read only |
| `inspector.label` | Inspector |
| `inspector.empty` | Select a block to see its settings |
| `inspector.tab.settings` | Settings |
| `inspector.tab.outputs` | Outputs |
| `inspector.delete` | Delete block |
| `inspector.unknownType` | Unknown node type “{type}” |
| `inspector.unknownHelp` | This block is no longer available. You can move or delete it; its settings are kept as they are. |
| `inspector.outputTarget` | {output} → {target} |
| `inspector.outputUnconnected` | Not connected |
| `inspector.noOutputs` | This block has no outputs |
| `field.required` | Required |
| `field.invalid` | Invalid value |
| `field.unknownRenderer` | Missing control “{name}” |
| `field.addItem` | Add |
| `field.removeItem` | Remove |
| `field.chars` | {count} / {max} characters |
| `field.secretPlaceholder` | •••• |
| `field.secretHelp` | Saved and hidden. Type to replace it. |
| `field.json` | JSON value |
| `field.choose` | Choose… |
| `validation.required` | This field is required |
| `validation.type` | Must be of type {type} |
| `validation.minimum` | Must be at least {limit} |
| `validation.maximum` | Must be at most {limit} |
| `validation.exclusiveMinimum` | Must be greater than {limit} |
| `validation.exclusiveMaximum` | Must be less than {limit} |
| `validation.minLength` | Must be at least {limit} characters |
| `validation.maxLength` | Must be at most {limit} characters |
| `validation.minItems` | Choose at least {limit} items |
| `validation.maxItems` | Choose at most {limit} items |
| `validation.enum` | Choose one of the allowed values |
| `validation.const` | Must be {allowedValue} |
| `validation.pattern` | The format is not valid |
| `validation.multipleOf` | Must be a multiple of {multipleOf} |
| `validation.uniqueItems` | Items must not repeat |
| `validation.additionalProperties` | Unexpected setting “{additionalProperty}” |
| `paramSchema.label` | Fields |
| `paramSchema.empty` | No fields yet |
| `paramSchema.add` | Add field |
| `paramSchema.count` | {count} / {max} fields |
| `paramSchema.max` | At most {max} fields |
| `paramSchema.field` | Field {index}: {name} |
| `paramSchema.untitled` | Untitled field |
| `paramSchema.type` | Type |
| `paramSchema.fieldLabel` | Label |
| `paramSchema.key` | Technical name |
| `paramSchema.keyHint` | Lowercase letters, digits and _, starting with a letter |
| `paramSchema.name` | Name |
| `paramSchema.required` | Required |
| `paramSchema.default` | Default value |
| `paramSchema.noDefault` | None |
| `paramSchema.yes` | Yes |
| `paramSchema.no` | No |
| `paramSchema.note` | Note |
| `paramSchema.description` | Description |
| `paramSchema.options` | Options |
| `paramSchema.optionNew` | New option |
| `paramSchema.optionAdd` | Add option |
| `paramSchema.optionRemove` | Remove option “{label}” |
| `paramSchema.moveUp` | Move “{name}” up |
| `paramSchema.moveDown` | Move “{name}” down |
| `paramSchema.remove` | Remove “{name}” |
| `paramSchema.moved` | “{name}” moved to position {index} |
| `paramSchema.removed` | “{name}” removed |
| `paramSchema.type.text` | Text |
| `paramSchema.type.number` | Number |
| `paramSchema.type.boolean` | Yes / no |
| `paramSchema.type.choice` | Choice |
| `paramSchema.type.list` | List |
| `paramSchema.type.date` | Date |
| `paramSchema.error.keyRequired` | Enter a technical name |
| `paramSchema.error.keyPattern` | Use lowercase letters, digits and _, starting with a letter |
| `paramSchema.error.keyDuplicate` | Another field already uses this name |
| `paramSchema.error.keyTooLong` | At most {max} characters |
| `paramSchema.error.labelRequired` | Enter a label |
| `paramSchema.error.typeUnknown` | Choose a type |
| `paramSchema.error.optionsRequired` | Add at least one option |
| `paramSchema.error.optionDuplicate` | Options must not repeat |
| `paramSchema.error.tooMany` | At most {max} fields: remove {extra} |
| `conditions.label` | Conditions |
| `conditions.and` | AND |
| `conditions.or` | OR |
| `conditions.groupAnd` | All of these (AND) |
| `conditions.groupOr` | Any of these (OR) |
| `conditions.addCondition` | Add condition |
| `conditions.addGroup` | Add group |
| `conditions.remove` | Remove |
| `conditions.maxDepth` | Groups can be nested at most 3 levels deep |
| `conditions.chooseField` | Choose a field |
| `conditions.searchField` | Search fields |
| `conditions.noField` | No field matches |
| `conditions.operator` | Operator |
| `conditions.value` | Value |
| `conditions.tooDeep` | These conditions are nested deeper than the editor supports: they are shown read only and will be kept as they are. |
| `conditions.empty` | No conditions yet |
| `conditions.op.eq` | is |
| `conditions.op.neq` | is not |
| `conditions.op.in` | is one of |
| `conditions.op.not_in` | is none of |
| `conditions.op.gt` | greater than |
| `conditions.op.gte` | at least |
| `conditions.op.lt` | less than |
| `conditions.op.lte` | at most |
| `conditions.op.between` | between |
| `conditions.op.contains` | contains |
| `conditions.op.starts_with` | starts with |
| `conditions.op.before` | before |
| `conditions.op.after` | after |
| `conditions.op.within_days` | within the next |
| `conditions.op.is_true` | is yes |
| `conditions.op.is_false` | is no |
| `conditions.betweenAnd` | and |
| `conditions.days` | days |
| `run.label` | Run timeline |
| `run.status.pending` | Pending |
| `run.status.running` | Running |
| `run.status.succeeded` | Succeeded |
| `run.status.failed` | Failed |
| `run.status.skipped` | Skipped |
| `run.status.timed_out` | Timed out |
| `run.status.waiting` | Waiting |
| `run.status.notReached` | Not reached |
| `run.retryAll` | Retry all |
| `run.retryFromHere` | Retry from here |
| `run.rerunNode` | Retry this action only |
| `run.duration` | {value} |
| `run.error` | Error |
| `run.notOnPath` | Not reached in this run |
| `run.attempts` | {count} attempts |
| `run.truncated` | Output truncated |
| `run.output` | Output |

## Development

```bash
composer install && npm ci
composer quality               # pint --test, PHPStan level 8, PHPUnit
npm run quality -w js          # eslint, tsc, vitest, library build, CSS colour check
npm run test:ct -w js          # Playwright component tests (screenshots compared locally)
npm run test:e2e -w js         # full scenario: builds the demo, runs `composer serve` (Testbench workbench on :8123)
npm run storybook -w js        # stories; `npm run build-storybook -w js && npm run screenshots -w js` refreshes docs/screenshots
composer serve                 # demo at http://127.0.0.1:8123/demo (after `npm run build:demo -w js`)
```

The `workbench/` folder (demo nodes, allow-all authorizer, seeder, `/demo` route) exists only for development and tests; it is not part of the package.

## License

Apache-2.0. See [LICENSE](LICENSE).
