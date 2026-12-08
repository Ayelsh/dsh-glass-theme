# Proposal

## Why

DeepSeek Harness (`@deepseek-ai/dsh-desktop` `0.2.2-rc.5`) introduced rotated frontend Vite class hashes, renamed CSS-module classes, a native Agent Team subsystem (`@deepseek-ai/dsh-agent-team`), user-configurable font family/size settings (`ctx.theme`), and 9 new UI packages — leaving 26 skin selectors silently broken, hiding the native Agent Team toggle, and breaking custom user fonts. Simultaneously, profiling the current `0.5.2` plugin exposed severe runtime performance defects — most critically a browser `NodeList` check bug (`Array.isArray(head.childNodes) === false`) that detaches and re-inserts all 17 stylesheets (426 KB CSS) every 750 ms forever, plus a 2.5 s custom-team poll that performs synchronous disk rewrites on every idle tick and leaks `sessionQuery.observeSession()` handles.

## What Changes

- **BREAKING**: Remove the plugin's self-built Team Mode subsystem (`src/team.js`, `src/css/team.css`, `src/host/team-store.js`, `src/host/team-live.js`, `/dsh-glass-theme/team` routes, and team preferences in `settings-section.js`/`settings.js`) in favor of DSH's native `@deepseek-ai/dsh-agent-team`.
- Pass through the host `conversation.input.model.options` slot inside `src/picker.js` so DSH's native Agent Team toggle (`TeamModeToggle`) and future model-menu extensions remain accessible, and style DSH `0.2.2` native Agent Team (`dsh-client-ui-agent-team`) plus the other newly added DSH `0.2.2` UI packages and CSS modules.
- Update all 26 broken selectors for DSH `0.2.2-rc.5` (Vite overlay/toast/DockKit/Shiki/table hashes and renamed CSS-module classes such as `wtg9ga_panelEntryActive`), sync missing `--dsw-*` tokens (including native sidebar glass tokens and split font tokens), preserve `--dsh-font-family-*` user font overrides in `tokens.css`, and fix `tools/extract-inventories.mjs` to parse template-literal CSS-module maps.
- Fix `DSH_HOME` / `ctx.get("dshHomePath")` path resolution and Windows image cleanup in `src/host/workspace.js` so managed CLIs, state files, and temp artifacts honor custom `DSH_HOME` directories and multi-profile isolation.
- Fix the catastrophic `src/client.js` stylesheet reconciliation bug (`childrenOf` rejecting `NodeList`), consolidate core stylesheets, lazy-inject optional page stylesheets (`workspace.css`, `settings.css`, `settings-section.css`, `pages.css`), and remove the 750 ms style-reconcile polling loop.
- Eliminate client-side runtime & streaming bottlenecks: remove the dead 400 ms legacy model-menu decorator and `model.css`, replace polling loops with host subscriptions or event-driven observers, convert ~983 `[class~='...']` selectors to native `.class` selectors, remove global `text-rendering: optimizeLegibility` and ancestor-walking `:not([class*='_markdown_'] *)` rules, convert non-composited infinite `box-shadow`/`background-position` animations to GPU-composited transforms, reduce over-transcript `backdrop-filter` cost, throttle `Stats` projection updates, and replace the 11,520-iteration peak-pricing loop with O(8) boundary math.
- Eliminate host-side blocking I/O and packaging bloat: migrate hot-path host filesystem operations to async `node:fs/promises` with in-memory caching, replace O(N^2) string stdout accumulation with `Buffer[]`, add per-CLI concurrency caps and abort/dispose child-process cleanup, prune 11 dead upstream routes/modules and 1.6 MB of unused vendored assets, and minify `lib/client.js` at build time.

## Capabilities

### New Capabilities
- `dsh-host-compatibility`: Guarantees alignment with DSH 0.2.2+ shipped class inventories, token contracts, user font preferences, native model-options slots (including native Agent Team), newly added DSH UI modules, inventory extraction tooling, and `DSH_HOME`-aware host path resolution.
- `skin-runtime-performance`: Defines client, CSS rendering/compositing, build-output, and host I/O performance budgets — zero idle timers or idle disk writes, O(1) class selector matching, streaming-safe typography and GPU-composited motion, throttled projection updates, bounded async host execution, and minified lazy-loaded client assets.

### Modified Capabilities
- `skin-stylesheet-lifecycle`: Strengthen stylesheet reconciliation to work with live DOM collections (`NodeList` / `HTMLCollection`), support consolidated core sheets plus lazy-mounted optional sheets, and converge via `MutationObserver` without periodic full-stylesheet re-insertion.
- `team-live-inspector`: **BREAKING** — Remove all self-built team live-inspector requirements (superseded by native DSH Agent Team).
- `team-rooms`: **BREAKING** — Remove all self-built team room requirements (superseded by native DSH Agent Team).
- `team-roster`: **BREAKING** — Remove all self-built team roster requirements (superseded by native DSH Agent Team).
- `team-sidebar-actions`: **BREAKING** — Remove all self-built team sidebar action requirements (superseded by native DSH Agent Team).
- `team-sidebar-panels`: **BREAKING** — Remove all self-built team sidebar panel requirements (superseded by native DSH Agent Team).
- `team-sidebar-preferences`: **BREAKING** — Remove all self-built team preference requirements (superseded by native DSH Agent Team).
- `team-sidebar-shell`: **BREAKING** — Remove all self-built team sidebar shell requirements (superseded by native DSH Agent Team).

## Impact

- **Client runtime**: `src/client.js`, `src/picker.js`, `src/stats.js`, `src/settings-section.js`, `src/workspace.js`; deletion of `src/team.js`.
- **Stylesheets**: `src/css/tokens.css`, `base.css`, `shell.css`, `sidebar.css`, `conversation.css`, `composer.css`, `overlays.css`, `pages.css`, `settings.css`, `settings-section.css`, `widgets.css`, `motion.css`, `workspace.css`; deletion of `src/css/model.css` and `src/css/team.css`; new/extended rules for DSH 0.2.2 native Agent Team and new UI modules.
- **Host runtime**: `src/host/index.js`, `routes.js`, `settings.js`, `workspace.js`, `harness-home.js`, `cache-file.js`; deletion of `src/host/team-store.js`, `team-live.js`, and dead upstream `dsh-claude-style` host modules (`brand.js`, `hdsl.js`, `peakrate.js`, `peakrate-catalog.js`, `search.js`, `usage*.js`) plus unused `vendor/fonts`, `vendor/assets`, and legacy JSON catalogs.
- **Tooling & tests**: `tools/build.mjs`, `tools/extract-inventories.mjs`, `tools/verify.mjs`, `tools/style-lifecycle-check.mjs`, `package.json`, and removal/update of `tests/team-*.test.mjs`.
