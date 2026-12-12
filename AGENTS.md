# Agent instructions — `padosoft/laravel-flow-studio`

One repository, two products:

- `src/` — Laravel package `padosoft/laravel-flow-studio` (namespace `Padosoft\LaravelFlowStudio\`).
  **JSON API only**: 8 routes under `config('flow-studio.prefix')` (default `flow-studio/api`).
  No views, no Blade, no served assets. Authorization and the node catalog come from the host
  through `Contracts\StudioAuthorizer` and `Contracts\NodeCatalog`; the default authorizer denies everything.
- `js/` — npm workspace `@padosoft/flow-studio` (React 19, TypeScript strict, `@xyflow/react`, elkjs).
  Controlled components (`value`/`onChange` on `GraphV2`), theme only through `--fs-*` CSS variables,
  every visible string through `labels` (English defaults).

The binding contract between this package, the core `padosoft/laravel-flow` 3.0 and the host
application lives outside this repository (automation contracts §4); exported signatures must match it.

## Commands

- PHP: `composer quality` (= `pint --test` + PHPStan level 8 + PHPUnit).
- JS: `npm run quality -w js` (= eslint + `tsc --noEmit` + vitest + library build + `check:css`),
  `npm run test:ct -w js` (Playwright component tests), `npm run test:e2e -w js` (scenario against Testbench),
  `npm run storybook -w js`.
- Demo: `npm run build:demo -w js && composer serve` → http://127.0.0.1:8123/demo. `workbench/` (demo nodes,
  allow-all authorizer, seeder, `/demo` routes) is development-only and never part of the package.
- `composer.json` keeps a `path` repository to `../laravel-flow` until core 3.0.0 is tagged; remove it then
  (`PackageMetadataTest::no_path_repository_ships_in_the_release` is incomplete until that happens).

## Rules

- Tests: PHPUnit (PHP), Vitest + Testing Library and Playwright (JS). Write the failing test first.
- Never reference `Padosoft\LaravelFlow\{Persistence,Queue,Jobs,Console}\*` — they are internal to the core.
- No literal colours outside `js/src/theme/theme.css` (`npm run check:css -w js` enforces it).
- No hard-coded visible strings in components: add a key to `js/src/labels/defaultLabels.ts`.
- Code, comments, commits (conventional) and docs in English.
