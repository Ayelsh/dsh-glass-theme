# Proposal

## Why

DeepSeek Harness (`@deepseek-ai/dsh-desktop` `0.3.0-rc.1`) refactored its frontend architecture by extracting 372 Vite shell primitives into CSS-module packages (`dsh-client-ui-primitives` and `dsh-client-ui-dockkit`), consolidating Jobs/Subagents/TeamBoard into a new floating `dsh-client-ui-session-panel`, replacing `settings-plugins` with `dsh-client-ui-plugin-manager`, upgrading `conversation.input.model.options` with `openPane()` + keyed `conversation.input.model.pane` detail panes (breaking native Agent Team toggling in our custom model picker), and switching client bundle CSS packaging to Rolldown metadata maps (breaking `tools/extract-inventories.mjs`). Adapting `dsh-glass-theme` to `0.3.0-rc.1` restores full functional compatibility, repairs all 96 unresolved selectors, and extends Liquid Glass coverage across all new stable, responsive, and experimental `0.3.0-rc.1` surfaces.

## What Changes

- **Inventory & Verification Tooling**: Upgrade `tools/extract-inventories.mjs` to scan all `@deepseek-ai/*/lib/client.js` UI bundles (including non-`dsh-client-*` packages) and extract Rolldown `"path.css": { text: context => ... }` stylesheets alongside legacy formats so `verify.mjs` and `leak.mjs` validate `0.3.0-rc.1+` builds accurately.
- **Model Picker `0.3.0` Protocol Alignment (`src/picker.js` & `src/css/picker.css`)**: Pass `openPane({ key, title })` into `conversation.input.model.options`, support in-place single-frame push/pop rendering of keyed `conversation.input.model.pane` entries (restoring native Agent Team `TeamModePane` switching with Escape pop and focus return to `[data-model-menu-pane]`), and render native catalog `model.badge` tags alongside existing provider/pricing metadata.
- **Selector Migration & Token Sync (`src/css/*.css`)**: Repair all 96 broken CSS selectors across `composer.css`, `conversation.css`, `motion.css`, `overlays.css`, `pages.css`, `picker.css`, `settings.css`, and `widgets.css` — remapping extracted Vite primitives (`MenuSurface`, `Menu`, `Toast`, `Modal`, `HoverCard`, `UserMessageBubble`, `MarkdownText`, `CodeBlock`, `Pill`, `ReferenceChip`, `DockKit`), removing retired `settings-plugins` (`XAL7Ya_*`, `qgYWUG_*`) and retired `JobListAction`/`SubagentHeaderLineage`/`TeamBoard` selectors, and updating rotated card hashes. Sync the 3 new `0.3.0-rc.1` `--dsw-*` tokens and prune 5 retired tokens in `tokens.css`.
- **New Stable `0.3.0-rc.1` UI Surfaces & Manifest Metadata**: Style `dsh-client-ui-session-panel` (floating panel, header pill toggle, activity sections, panel details), full `dsh-client-ui-dockkit` floating windows/split panes, `dsh-client-ui-connectors` & `dsh-client-ui-connector-account`, `dsh-client-remote-connection`, `dsh-client-ui-exec-host`, `dsh-client-ui-read-aloud`, `dsh-message-quotes`, `dsh-session-auto-resume`, and `dsh-deepseek-chat-import`. Expand `src/client.js` lazy-sheet surface detection for new Connectors/Remote/Plugin Manager views and update `package.json` with `dsh.manifestVersion: 1`, `icon`, and updated metadata.
- **Responsive & Mobile Viewport Support**: Align custom skin surfaces (`picker.js`, `stats.js`, `workspace.js`, `settings-section.js`) and shell/drawer stylesheets with DSH `0.3.0-rc.1`'s `dsh-client-ui-responsive` mobile/narrow-viewport modes so popovers clamp cleanly, touch targets stay operable, and narrow/drawer layouts render without clipping or overlap.
- **Lazy-Mounted Experimental UI Coverage (`src/css/experimental.css`)**: Add a dedicated lazy-mounted optional stylesheet in `tools/build.mjs` and `src/client.js` that styles the outer glass shells, modals, toolbars, and floating layers of all 10 `0.3.0-rc.1` experimental UI packages (`dsh-cua`, `dsh-app-cast`, `dsh-client-ui-office-frame-forwarding`, `dsh-client-ui-slot-inspector`, `dsh-experimental-client-ui-forge`, `dsh-experimental-client-ui-stats`, `dsh-experimental-client-ui-voice-input`, `dsh-experimental-client-ui-cot-translation`, `dsh-experimental-liveshare`, `dsh-experimental-session-inspector`) only when mounted in the DOM, keeping zero cold-boot overhead when experimental flags are off.

## Capabilities

### New Capabilities
- `skin-responsive-layout`: Guarantees clean layout, popover viewport clamping, drawer/sheet adaptation, and touch-safe sizing across narrow viewports and mobile devices aligned with DSH `0.3.0-rc.1` responsive surfaces.

### Modified Capabilities
- `dsh-host-compatibility`: Upgrade selector inventory/extraction, token contracts, model-picker slot passthrough (`openPane` + `conversation.input.model.pane` + `model.badge`), package manifest metadata, and Liquid Glass surface coverage to DSH `0.3.0-rc.1+` (including all stable and lazy-loaded experimental UI packages).
- `skin-overlay-navigation`: Extend single-frame model-picker push/pop navigation and Escape/focus-return semantics to host-contributed `conversation.input.model.pane` detail panes, and update overlay motion targets to `0.3.0-rc.1` primitive classes.
- `skin-control-presentation`: Extend reduced-transparency and increased-contrast guarantees across new `0.3.0-rc.1` floating glass surfaces (`SessionPanel`, `DockKit`, `MenuSurface`, `Toast`, `Modal`, `QuoteSelection`, and lazy experimental overlays).
- `skin-runtime-performance`: Extend lazy optional stylesheet loading to `experimental.css` and updated `0.3.0-rc.1` secondary page triggers while preserving zero idle timers and zero cold-boot overhead for unmounted surfaces.

## Impact

- **Client runtime**: `src/client.js`, `src/picker.js`, `src/stats.js`, `src/workspace.js`, `src/settings-section.js`.
- **Stylesheets**: `src/css/tokens.css`, `shell.css`, `sidebar.css`, `conversation.css`, `composer.css`, `overlays.css`, `picker.css`, `stats.css`, `widgets.css`, `motion.css`, `settings.css`, `pages.css`, `workspace.css`, plus new lazy `src/css/experimental.css`.
- **Build, manifest & tooling**: `tools/extract-inventories.mjs`, `tools/build.mjs`, `tools/verify.mjs` (if needed for any new selector/token edge cases), `package.json`, optional plugin icon SVG asset.
- **Tests**: `tests/host-compat.test.mjs`, `tests/client-runtime.test.mjs`, `tests/css-perf.test.mjs`, `tests/tokens-font.test.mjs`, and new test coverage for `conversation.input.model.pane` passthrough, `model.badge`, lazy `experimental.css` mounting, and responsive clamping.
