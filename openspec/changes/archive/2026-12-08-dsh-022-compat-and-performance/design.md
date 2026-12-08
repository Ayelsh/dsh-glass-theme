# Design

## Context

See [proposal.md](./proposal.md) for motivation and capability boundaries.

DeepSeek Harness `0.2.2-rc.5` changed three structural assumptions that `dsh-glass-theme` `0.5.2` relied on:
1. **CSS-module and Vite frontend bundling**: CSS-module exports now emit template-literal strings (`` `...` ``), Vite hashes rotated across overlays/toasts/DockKit/markdown/Shiki, and several local class names changed (`wtg9ga_panelActive` -> `wtg9ga_panelEntryActive`, `LOmM4q_bubble` removed, `AnXs9G_content` removed, `olCj9W_ruleCard` -> `ruleRow`).
2. **Native platform capabilities**: DSH now ships `@deepseek-ai/dsh-agent-team` (surfacing `TeamModeToggle` through `conversation.input.model.options` and `TeamBoard` in the session header), a `ctx.theme` runtime supporting user-configured font families (`--dsh-font-family-text/code/terminal`) and font sizes (`--dsh-content-font-size`, `--dsh-code-font-size`), and 9 new client UI packages.
3. **Runtime architecture**: Profiling revealed that `src/client.js:139` checks `Array.isArray(parent.childNodes)` (always `false` for browser `NodeList`s), forcing all 17 stylesheets (426 KB) to be re-appended every 750 ms; `src/team.js` + `src/host/team-store.js` poll every 2.5 s and rewrite `team-state.json` synchronously on every idle poll while leaking `observeSession()` handles; 1,029 CSS selectors use attribute-bucket matching (`[class~=]` / `[class*=]`); `base.css` enables global `text-rendering: optimizeLegibility`; `pages.css` runs 11 ancestor-walking `:not([class*='_markdown_'] *)` rules; `lib/` ships 1.6 MB of dead upstream `dsh-claude-style` assets and 11 dead host routes; and `src/host/workspace.js` uses synchronous FS I/O while ignoring `DSH_HOME`.

## Goals / Non-Goals

**Goals:**
- Achieve 100% selector and attribute verification pass against DSH `0.2.2-rc.5` (0 unresolved selectors, 0 unconfirmed attributes) with tooling (`extract-inventories.mjs`, `verify.mjs`) supporting both double-quoted and template-literal module maps.
- Retire the self-built Team subsystem completely and integrate cleanly with DSH native Agent Team (`conversation.input.model.options` passthrough + styling of `dsh-client-ui-agent-team`).
- Eliminate all idle background timers, periodic CSSOM rebuilds, idle disk writes, handle leaks, and hot-path synchronous FS calls.
- Improve streaming and interactive responsiveness by an order of magnitude through O(1) class selectors, fast-path text shaping, compositor-only animations, throttled projection subscriptions, O(days) pricing boundary math, and minified/lazy-loaded stylesheets.
- Honor `DSH_HOME` / `ctx.get("dshHomePath")` across all host paths and shrink shipped `lib/` by >60%.

**Non-Goals:**
- Visual redesign of custom surfaces (dark-mode CTA contrast, settings grouped-list redesign, single-popover push picker, workspace chrome de-cluttering) — deferred cleanly to Change 2 (`apple-hig-liquid-glass-refinement`).
- Migrating `tokens.css` away from CSS custom properties into `ctx.theme.overrideTokens()` (inline body properties set by `overrideTokens()` would duplicate ~250 tokens in JS and fight media-query overrides for `prefers-reduced-transparency` / `prefers-contrast`; keeping `tokens.css` while respecting `--dsh-font-family-*` preserves a single CSS source of truth).
- Modifying DeepSeek Harness itself or patching `app.asar`.

## Decisions

### D1. Retire Self-Built Team Mode Entirely in Favor of Native DSH Agent Team
- **Decision**: Delete `src/team.js`, `src/css/team.css`, `src/host/team-store.js`, `src/host/team-live.js`, `/dsh-glass-theme/team` routes in `src/host/routes.js`, team preference keys in `src/host/settings.js`, and team controls in `src/settings-section.js`. Render DSH's `conversation.input.model.options` slot inside `src/picker.js` and add Liquid Glass styling for `dsh-client-ui-agent-team` (`guikTG_*`, `_64OBAq_*`, `XNieoq_*`, `AtgMta_*`).
- **Rationale**: DSH 0.2.2 now owns durable shared task boards, teammate messaging, and cold recovery natively. Maintaining a parallel 196 KB plugin team engine duplicates features, causes 2.5 s polling/write storms, leaks `observeSession()` handles, and conflicts with DSH UX.
- **Alternatives Considered**: Keeping custom team mode behind an opt-in default-off switch. Rejected per explicit user choice (Decision 1 = B) to maximize simplicity, performance, and alignment with native DSH.

### D2. Host Slot Passthrough in `src/picker.js` for `conversation.input.model.options`
- **Decision**: Obtain the host slot renderer from `ctx.slots` (or `ctx.get('slots')`) inside `src/picker.js` and render `conversation.input.model.options` with the exact host contract `{ locked, dismiss, reportFailure }` used by `dsh-client-ui-model-selection`. Wrap the slot render in a defensive error boundary/null guard so older DSH builds without `model.options` registrations render nothing without error.
- **Rationale**: `dsh-client-ui-agent-team` registers `TeamModeToggle` exclusively into `conversation.input.model.options`. Because the skin hides the host picker trigger, rendering this slot is the only non-invasive way to keep native Agent Team (and future model-level options) reachable.
- **Alternatives Considered**: Leaving the native trigger visible alongside the skin trigger (breaks composer layout); reimplementing `remote.agentTeams.setEnabled` manually in `picker.js` (couples to private remote APIs and still drops any other plugin registering into `conversation.input.model.options`).

### D3. Fix `childrenOf` Live-Collection Traversal, Consolidate Core CSS, and Lazy-Inject Optional Sheets
- **Decision**:
  1. Replace `if (Array.isArray(list) === false) return [];` in `src/client.js` with safe iteration over any array-like collection (`list && typeof list.length === 'number'`, supporting `NodeList`, `HTMLCollection`, and test stub `Array`).
  2. Consolidate always-active core sheets (`tokens`, `base`, `shell`, `sidebar`, `conversation`, `composer`, `overlays`, `picker`, `stats`, `widgets`, `motion`) into one logical core bundle `<style data-plugin="dsh-glass-theme" data-plugin-css="core">` (or minimal logical groups if order isolation is needed), while keeping optional heavy page sheets (`workspace.css`, `settings.css`, `settings-section.css`, `pages.css`) lazy-mounted only when their respective surfaces activate or are enabled.
  3. Remove the 750 ms `setInterval` when `MutationObserver` is present; attach a `MutationObserver` on `document.head` (plus a `documentElement` childList observer to detect wholesale `<head>` replacement!). Retain a low-frequency fallback interval (>= 5 s, visibility-gated) ONLY when `typeof MutationObserver !== 'function'`.
  4. Update `tools/style-lifecycle-check.mjs` to test against a `NodeList`-like non-Array stub (`Array.isArray(head.childNodes) === false`) so this regression can never recur.
- **Rationale**: Eliminates 17 CSSOM rebuilds every 750 ms, cuts initial injected CSS by ~50% on cold chat boot, and prevents head replacement from going undetected without polling.
- **Alternatives Considered**: Using `document.adoptedStyleSheets`. Deferred because DSH's own modules inject `<style>` tags into `<head>` and `adoptedStyleSheets` order relative to dynamic `<style>` tags can diverge across Chromium/ShadowDOM contexts, whereas a single managed `<style>` kept after host `<style>` tags via `MutationObserver` is 100% deterministic and passes existing DOM lifecycle contracts.

### D4. Convert `[class~='...']` to Native `.class` Selectors & Eliminate Streaming Style/Paint Traps
- **Decision**:
  1. Convert exact-token `[class~='foo']` selectors (~983 occurrences) to native CSS class selectors `.foo` (escaping leading `-` or digit characters via `\` per CSS Syntax Level 3, e.g. `.\-4GESq_menu`, `.\39 r0rkG_menu` or `._9r0rkG_menu` — note leading `_` is a valid CSS identifier start so `._9r0rkG_menu` needs no escape, only leading `-` followed by digit or bare digit needs escaping!). Update `tools/verify.mjs` and `tools/leak.mjs` to validate both `.hashed_class` selectors and `[class*=]` / `[class~=]` selectors.
  2. For Vite frontend shell classes whose 5-char hashes rotate across builds (e.g. `_material_1w4el_21`, `_toast_af3m1_6`, `_shiki_kjs70_93`), update them to DSH `0.2.2-rc.5` hashes (or stable stem tokens verified by `verify.mjs` without collisions via `leak.mjs`, e.g., `[class*='_material_1w4el_']` or exact verified `.class` where unambiguous; prefer verified hash-free stems ONLY when `leak.mjs` proves zero collision across all 2,818 shipped classes, otherwise exact verified classes checked by `verify.mjs` on every DSH upgrade).
  3. Remove `text-rendering: optimizeLegibility` from `html body` (`src/css/base.css:33`).
  4. Replace the 11 ancestor-walking `[data-slot='main'] <tag>:not([class]):not([class*='_markdown_'] *)` rules in `pages.css` by scoping unclassed foreign-page typography under `[data-slot='main'] > :not(.an3WzG_root)` (or matching direct non-conversation foreign roots) so markdown elements inside `.an3WzG_root` are never evaluated.
  5. Replace infinite `box-shadow` (`lg-breathe`) and `background-position` (`lg-sheen`, `lg-shimmer`) animations with GPU-composited `transform`/`opacity` pseudo-element animations; remove `filter: blur(18px..52px)` on ambient blobs and SVG `<feTurbulence>` noise; remove `box-shadow` from `motion.css:115` row transition lists; reduce over-transcript `backdrop-filter` radii (`blur(30px)` -> `blur(14px–16px)` with calibrated fill alpha).
- **Rationale**: Moves ~983 selectors from Blink's monolithic `attr_rules_["class"]` bucket into O(1) `class_rules_` hash maps, unlocks HarfBuzz fast-path text shaping during streaming, and eliminates 60 Hz main-thread repaints.
- **Alternatives Considered**: Keeping `[class~='...']` because of historic tooling regexes. Rejected because upgrading `verify.mjs` takes ~20 lines of code and unlocks massive selector-matching speedup across every style recalculation.

### D5. Event-Driven Client Runtime & O(days) Peak Schedule Math
- **Decision**:
  1. Delete the dead legacy `codexModelSelectMenu` decorator (`src/client.js:395-1015`) and `src/css/model.css`.
  2. Replace the 1,200 ms `attach()` intervals for `picker` and `stats` in `src/client.js` with a lightweight, debounced `MutationObserver` on the shell root (plus check for the target slot DOM node BEFORE constructing `createPicker`/`createStats`, and memoize compiled catalog `RegExp`s once per bundle load instead of per factory call).
  3. In `src/stats.js`: subscribe reactively to `uiSession.current` (re-subscribing projection listeners when the active session changes, removing the 4 s unconditional poll), batch projection reads with `requestAnimationFrame` + 250 ms trailing throttle and shallow equality on displayed scalar fields, and replace the 2 s `getBoundingClientRect()` poll (`alignAndRetarget`) with pure CSS alignment (or a rAF-debounced `ResizeObserver` that writes `marginInlineEnd` only when pixel delta changes).
  4. In `src/picker.js`: replace the 900 ms session poll with a `uiSession` subscription; replace the 11,520-iteration minute scan in `price()` with direct day-by-day window boundary arithmetic (at most 9 iterations across 8 days); diff placement coordinates before calling `setPlacement`; remove unconditional diagnostic `getComputedStyle` boot `report()` (gate behind `localStorage.getItem('dsh-glass-theme:debug') === '1'`).
  5. In `src/settings-section.js`: remove the redundant 2 s `setInterval` (rely on `dir.store.subscribe`) and return the real slot disposer from `register()`.
  6. In `src/workspace.js`: stabilize `Dialog` `onClose` via `useCallback`, render only the active tab pane lazily, and memoize `descriptionToRichHtml` via `useMemo`. Clean up all global `window.__lg*` references and pending timers/rAFs on dispose.
- **Rationale**: Eliminates all 8 concurrent `setInterval` timers during idle chat and stops unnecessary React reconciliation and forced reflows.

### D6. Async Non-Blocking Host Runtime, `DSH_HOME` Alignment & Dead-Code Pruning
- **Decision**:
  1. Prune unused upstream `dsh-claude-style` host modules (`brand.js`, `hdsl.js`, `peakrate.js`, `peakrate-catalog.js`, `search.js`, `usage*.js`) and their 11 unreferenced routes from `src/host/routes.js`, prune 38 dead preference keys from `src/host/settings.js`, and remove unused `vendor/fonts`, `vendor/assets`, `vendor/model-descriptions.json`, `vendor/peakrate-catalog.json` (removing 1.6 MB / 58.5% of `lib/`). Keep only active workspace routes (`/ws/*`), active settings schema (`quickProviders`, `quickModels`, `workspaceView`, `tapdCommand`, `wecomCommand`), and hardened Schemastery loading.
  2. Export `harnessPath(ctx, ...segments)` from `src/host/harness-home.js` (guarding `process.env.DSH_HOME?.trim()`) and route `wsStatePath`, `installTapd`, and profile-scoped temp artifacts (`wecomLoginQrFile`, `diag`) through it. Fix Windows backslash normalization in `fetchTapdImage`.
  3. Refactor `src/host/workspace.js` and `src/host/cache-file.js` hot paths to `node:fs/promises`: cache `wsState` and `nodeShimEntry(shimPath, mtimeMs)` in memory, deduplicate concurrent `resolveCommand()`/`probeCli()`/`fetchTapdImage()` in-flight promises, add an install mutex, replace `stdout += String(chunk)` with `Buffer[]` + integer byte counter, enforce per-CLI concurrency semaphores (e.g. max 4 `/ws/run`, max 3 `/ws/image`) with a bounded 5-min/32 MB LRU image cache, and track active child processes to kill them on request abort or `dispose()`.
  4. Upgrade `tools/build.mjs`: clean `lib/host` before copying, fix the leading-comment stripper regex (`^(?:\s*\/\*[\s\S]*?\*\/\s*)?`), and minify both CSS and JS with a zero-dependency comment/whitespace minifier (targeting `lib/client.js` < 475 KB at Task 3.2 and < 435 KB post-Phase 6, down from 913.5 KB, without mangling identifiers verified by `tools/assert-built.mjs` and `tools/ws-package-check.mjs`).
- **Rationale**: Eliminates all event-loop blocking sync FS I/O, prevents runaway CLI spawning and orphaned child processes, fixes `DSH_HOME` on portable/custom installs, and slashes bundle size and attack surface.

## Risks / Trade-offs

- **[Risk] Removing self-built Team Mode breaks users relying on its custom rooms/memory/checkpoints** -> **Mitigation**: Explicitly marked as **BREAKING** in `proposal.md` and `team-*` REMOVED delta specs; DSH 0.2.2 native Agent Team toggle is immediately exposed in the model picker (`conversation.input.model.options`) and styled to match Liquid Glass; existing `team-state.json` on disk is left untouched (never deleted destructively) so user data is preserved if they ever inspect or migrate it.
- **[Risk] Converting `[class~='...']` to `.class` breaks CSS escaping on unusual generated hashes (leading `-` or digit)** -> **Mitigation**: Write a deterministic CSS identifier escaper in the migration and validate 100% of built selectors via updated `tools/verify.mjs`, `tools/assert-built.mjs`, and `tools/smoke.mjs`.
- **[Risk] Lazy-injecting optional CSS sheets causes a 1-frame unstyled flash (FOUC) when first opening Settings or Workspace** -> **Mitigation**: Inject the optional sheet synchronously *before* rendering the first paint of the Settings/Workspace component (`useLayoutEffect` or synchronous pre-mount call in the slot factory/toggle callback), guaranteeing the rules are in `<head>` before Chromium paints the frame.
- **[Risk] Pruning unused host routes (`/usage`, `/session-search`, `/peakrate`, `/brand`, `/assets`, `/fonts`) affects an external script or probe** -> **Mitigation**: Audit `tools/*.mjs` and `tests/*.test.mjs` during implementation and remove/update any legacy probe referencing retired upstream `dsh-claude-style` routes; verify `tools/host-check.mjs` and `npm test` pass cleanly.
- **[Risk] Vite frontend shell hashes rotate again on the next DSH release (0.2.3+)** -> **Mitigation**: Fix `tools/extract-inventories.mjs` to handle template literals, use collision-checked stable stems where `leak.mjs` guarantees zero collisions, and keep `node tools/verify.mjs` as a mandatory release gate.

## Migration Plan

1. Update `tools/extract-inventories.mjs` and `tools/verify.mjs` first, extract fresh inventories from the installed DSH `0.2.2-rc.5` `app.asar`, and establish baseline metrics (bundle size, selector pass count, style-lifecycle real-`NodeList` reproduction test).
2. Remove the self-built Team subsystem and unused upstream `dsh-claude-style` host modules/assets cleanly in one cohesive step, updating `package.json`, `tools/build.mjs`, `src/host/index.js`, `src/host/routes.js`, `src/host/settings.js`, and `src/client.js`.
3. Fix stylesheet lifecycle (`NodeList` bug + lazy sheet mounting) and client/host performance hotspots (`stats.js`, `picker.js`, `settings-section.js`, `workspace.js`, `src/host/workspace.js`).
4. Update all 26 broken selectors, add DSH 0.2.2 new-package styles (`dsh-client-ui-agent-team`, etc.), fix font-family/token preservation, convert `[class~=]` to `.class`, and optimize CSS/GPU animations.
5. Run full build and automated verification (`node tools/build.mjs`, `node tools/verify.mjs`, `node tools/leak.mjs`, `node tools/style-lifecycle-check.mjs`, `node tools/smoke.mjs`, `node tools/host-check.mjs`, `node tools/ws-check.mjs`, `npm test`) before proceeding to Change 2.
