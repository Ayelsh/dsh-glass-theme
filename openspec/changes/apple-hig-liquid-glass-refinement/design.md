# Design

## Context

See [proposal.md](./proposal.md) for motivation and capability scope. This change assumes `dsh-022-compat-and-performance` has landed first (retiring `src/team.js`/`src/css/team.css`, aligning DSH `0.2.2` selectors, and fixing runtime performance), leaving a clean baseline focused on Apple Human Interface Guidelines (macOS Sequoia / Tahoe Liquid Glass) design fidelity, WCAG AA contrast, and native desktop interaction ergonomics across the core theme tokens, Model Picker, Settings, Workspace, Stats, and Layer Coordinator.

## Goals / Non-Goals

**Goals:**
- Establish a single coherent Apple Liquid Glass token system (unified accent + AA dark-mode filled CTA token, semantic state tokens, smooth dark L1->L2->L3 material ladder, 3 standardized blur recipes, 4-step font weight scale, single monospace stack, universal `tabular-nums`, keyboard-gated focus rings).
- Eliminate all double-blur scrims, cross-stylesheet selector ownership collisions, neon glow orbs, SVG noise grain, and window-in-window nesting.
- Transform the Model Picker into an authentic macOS single-frame push-navigation popover with unified global search, labeled 6-level reasoning effort support, and smart auto-close.
- Transform Settings into calm macOS System Settings grouped inset lists with trailing disclosure chevrons and instant-apply checkboxes.
- Transform Workspace into a single-frame unified-toolbar master-detail workbench with clean inspector hierarchy and honest workflow dialogs.
- Fix modal `inert` background locking and `Escape` propagation containment in `src/layers.js` and `src/workspace.js`.

**Non-Goals:**
- Re-introducing custom Team Mode UI (permanently retired in `dsh-022-compat-and-performance` in favor of native DSH Agent Team).
- Changing host API routes or CLI execution semantics (already refactored in `dsh-022-compat-and-performance`).
- Adding new third-party feature integrations outside TAPD/WeCom Workspace, Model Picker, Stats, and Settings.

## Decisions

### D1. Unified Accent, Semantic State & Dark L2 Glass Token Architecture (`tokens.css`, `skin.json`)
- **Decision**:
  1. Unify all accent references around one palette (keeping the DeepSeek-aligned indigo `--lg-accent` in Light `#3d5afe` / Dark `#7b93ff` for links/tints/glyphs, and updating `skin.json` and `settings-section.css` away from stray `#007aff`/`#0A84FF` hardcodes) and add dedicated filled-CTA tokens `--lg-accent-fill` / `--lg-accent-fill-hover` (`#3d5afe` / `#2c46e8` Light, `#3f56c4` / `#4a63d8` Dark — matching `--lg-selection-fill`, >= 5.4:1 contrast with `#ffffff`). Update every filled primary button across `composer.css`, `settings.css`, `pages.css`, `workspace.css`, and `picker.css` to consume `--lg-accent-fill`.
  2. Define explicit semantic state tokens `--lg-state-success`, `--lg-state-warn`, `--lg-state-error` + soft fill variants in both Light and Dark modes (mapping dark alerts to high-luminance pastels >= 4.5:1 on `#1c202a`) and replace all hardcoded light hexes in `picker.css` notes and `workspace.js` `KIND_META` / space colors.
  3. Raise Dark `--lg-glass-2` from `rgba(255, 255, 255, 0.075)` to smoked dark glass `rgba(32, 36, 48, 0.64)` (bridging Dark L1 `rgba(255,255,255,0.05)` and Dark L3 `rgba(28,32,42,0.82)` cleanly without focus flashes). Fix light-mode dark tooltips (`overlays.css`) to use a subtle dark-surface specular rim (`rgba(255, 255, 255, 0.16)`) instead of 92% white `--lg-edge-top`.
  4. Standardize 3 blur tokens (`--lg-blur-chrome`, `--lg-blur-popover`, `--lg-blur-modal`), remove `backdrop-filter` from dimming scrims (`AnXs9G_mask`, `mwbuSa_mask`, `.lgws-dialogScrim`), snap all fractional weights (`450, 510, 520, 560, 580, 590, 620, 640, 650, 660, 680, 720`) to Apple's 4-step ramp (`400 / 500 / 600 / 700`), unify monospace on `--dsw-font-mono`, and route all custom `:focus-visible` outlines through `html[data-lg-input='keyboard']`.
- **Rationale**: Fixes every dark-mode WCAG AA contrast failure systematically from one token layer rather than per-component patches, and eliminates CJK/Windows fractional weight quantization jitter.
- **Alternatives Considered**: Switching the entire skin accent to Apple `#007AFF` / `#0A84FF`. Keeping DeepSeek's indigo family (`#3d5afe` / `#3f56c4`) preserves DeepSeek Harness brand identity while delivering true Apple material restraint and AA contrast; `skin.json` accent is aligned accordingly.

### D2. Single-Frame Push-Navigation Model Picker with Unified Global Search (`picker.js`, `picker.css`)
- **Decision**:
  1. Collapse the two side-by-side floating popovers (`mainCard` + `allCard`) into one 360 px `.lg-picker-card` containing a two-view horizontal slide container (`view: 'quick' | 'all'`). Activating `所有供应商 ›` pushes `'all'` in place with a `‹ 快捷供应商` header; pressing `Escape` in `'all'` pops back to `'quick'` and restores focus to the opener; clicking outside closes the single popover in one gesture.
  2. When the user types a non-empty query in the primary search bar, search across **all** catalog providers, displaying matching pinned-provider models first followed by an `其他供应商` group for remaining matches.
  3. Move reasoning effort to a clearly labeled footer bar (`思考强度`). When `effortChoices.length <= 4`, render the sliding pill segmented control; when `effortChoices.length > 4` (e.g., 6-level `off/low/medium/high/xhigh/max` models), switch cleanly to a compact wrapping/scrollable pill track or compact inline selector with concise labels so every stop remains legible and clickable (>= 28 px height).
  4. When a confirmed model has `effortChoices.length === 0`, auto-dismiss the popover and return focus to the trigger; when it has effort options, return to/stay on `'quick'` and focus the effort control. Bind `ArrowUp`/`ArrowDown`/`Home`/`End`/`Enter` at the card container level, default active highlight to index `0` when filtering, and sync active index on pointer hover.
- **Rationale**: Eliminates the 732 px double-popover HIG violation, removes the search dead-end when looking for unpinned models, and gracefully handles DSH 0.2.2's 6-tier reasoning effort configs.
- **Alternatives Considered**: Keeping two sibling popovers with tighter clamping. Rejected because Apple HIG explicitly advises against spawning popovers from popovers and dual outside-click dismissal creates friction.

### D3. Native macOS System Settings Grouped Inset List (`settings-section.js`, `settings-section.css`)
- **Decision**:
  1. Replace the stadium-pill `workspaceRow`, glowing 3-orb art board (`.lg-settings-glow`, `::before` sheen, `::after` SVG grain), and floating pip-meter chip with standard macOS System Settings grouped inset lists (`border-radius: 14px`, elevated opaque `--lg-surface-raised`, `0.5px` inset hairlines, plain right-aligned tabular count `已选 N / 4` in the section header).
  2. Place each provider row's disclosure chevron (`›`) on the **trailing edge** (or make the row body before the switch drill in cleanly with a trailing `›` beside the switch in standard order: icon + label + model-count metadata -> switch -> trailing chevron, or standard two-control split with >= 28 px hit areas).
  3. Replace the draft-and-save model checklist flow with **immediate-apply** checkboxes that commit on each toggle (matching the instant-apply switches on the parent list and eliminating silent discard on back navigation), while keeping a clean directional 180 ms horizontal slide transition (`data-lg-direction`) and removing all per-row cascading entrance stagger delays.
  4. Render the declared `tapdCommand` and `wecomCommand` overrides (or a clean collapsible "高级 CLI 路径" group) so `docs/WORKSPACE.md` and `settings.js` stay truthful.
- **Rationale**: Brings Settings in line with macOS Sequoia/Tahoe System Settings calm visual rhythm and removes the instant-vs-draft mental-model split.
- **Alternatives Considered**: Keeping draft-save with a dirty-state confirmation dialog on back. Rejected because macOS System Settings applies boolean preferences immediately without save buttons.

### D4. Uncluttered Hosted Workspace & Honest Inspector/Dialogs (`workspace.js`, `workspace.css`)
- **Decision**:
  1. When hosted inside `[data-slot='main']`, remove `.lgwsp-workspace-page` outer padding/rounding and ambient pseudo-elements so `[class*='_centerCol']` serves as the single frame; permanently hide `.lgwsp-space-rail` inside hosted mode (preserving it only for standalone wide previews).
  2. Consolidate the top ~400 px header stack into one compact macOS unified toolbar (`Project Switcher` | `Segmented View: 概览 / 缺陷 / 需求 / 企微` | `Search Field` | `Connection Dot + Refresh + CLI Utility button`). Demote `执行 CLI` from a primary tab into a secondary toolbar utility button opening a focused modal/drawer sheet.
  3. Remove redundant per-row `查看详情` buttons on clickable rows, delete ~1,700 lines of unused legacy `.lgws-*` CSS and the `.lgwsp-is-lgwsp-spinning` typo, replace `window.event` (`workspace.js:2795`) with the explicit React event parameter, and add autofocus + `ArrowUp`/`ArrowDown`/`Enter`/`Escape` keyboard support to `projectMenu`.
  4. In `.lgwsp-inspector`: render on an opaque elevated surface (no L3 blur wrapping an opaque white inner card), remove duplicate title/status/owner/ID blocks and duplicate `返回列表` close button, keep at most **one** primary filled CTA button (`--lg-accent-fill`) with secondary actions as neutral/ghost controls, highlight the current status in `TransitionDialog` (`.lgwsp-status-current`), and close (or switch cancel to "完成" with toast) immediately after successful status/owner updates.
  5. Replace `380ms` width/grid transitions on `.lgwsp-segmented-plate` with `200ms` `--lg-ease-settle` `transform` + `ResizeObserver` alignment.
- **Rationale**: Recovers ~250 px of vertical reading space above the fold, eliminates cognitive clutter and duplicate controls, and resolves real interaction bugs.

### D5. Airtight Modal `inert` & `Escape` Containment (`layers.js`, `workspace.js`, `stats.js`)
- **Decision**:
  1. Portal `workspace.js` `Dialog` (and its scrim wrapper) directly to `document.body` via `ReactDOM.createPortal` and register the portal root element as `surface` with `LAYERS.acquire({ kind: 'modal', ... })` so `applySiblingRestrictions` marks the entire application container (`#root` / app frame) `inert` and `aria-hidden="true"`. Memoize `onClose` via `useCallback` or ref indirection inside `Dialog` so parent re-renders never churn the modal layer.
  2. In `src/layers.js:131-137`, call `event.preventDefault()` and `event.stopPropagation()` whenever a registered skin layer consumes an `Escape` keypress, preventing host modals or streaming cancellation handlers from firing behind the overlay.
  3. In `src/stats.js`, focus a visually unobtrusive sr-only heading or container with `outline: none` (while keeping focusable inner actions keyboard-ringed) so opening the stats popover never draws an unintended full-card outline box.
  4. Resolve all remaining cross-stylesheet material collisions (`pages.css` overwriting `overlays.css` specular rims on `J8V0KW_dialog`/`Wsg8iW_dialog`; `composer.css` vs `settings.css` on `Ag-ohG_trigger`; `settings.css` vs `pages.css` on `Wd4N7W_*` and `iJmaOG_instructionsCard`; `composer.css` vs `overlays.css` on `_9r0rkG_cell`), standardize `60ms` `:active` compression, and add missing dialogs/controls to `prefers-reduced-motion: reduce`.

## Risks / Trade-offs

- **[Risk] Changing Settings provider model checklists from draft-save to instant-apply alters existing test expectations** -> **Mitigation**: Update `quick-provider-selection` and `skin-overlay-navigation` specs explicitly (already captured in this change's delta specs) and update `tools/interaction-check.mjs` and `tools/settings-page.mjs` in the same task group.
- **[Risk] Switching Model Picker from two cards to single-frame push navigation breaks tests querying `.lg-picker-all` as a separate portal** -> **Mitigation**: Update `tools/picker-feedback-check.mjs`, `tools/interaction-check.mjs`, and `tools/two-level.mjs` to assert the single-frame pushed view and back-bar focus return.
- **[Risk] Portaling `Dialog` to `document.body` outside `.lgwsp-workspace-page` could lose scoped CSS variables** -> **Mitigation**: Define workspace dialog tokens on `body` (or apply `.lgwsp-dialog-portal` scope class on the portal container) so both Light and Dark tokens and scoped focus rules resolve identically.

## Migration Plan

1. Update `tokens.css`, `skin.json`, `base.css`, `overlays.css`, `composer.css`, `settings.css`, `pages.css`, and `motion.css` to lock down contrast, dark L2 glass, single-blur scrims, selector ownership, 4-step weights, and keyboard-gated focus rings.
2. Fix `layers.js` Escape containment and `stats.js` focus presentation.
3. Refactor `picker.js` + `picker.css` to single-frame push navigation, global search, labeled 6-level effort bar, and AA alert contrast.
4. Refactor `settings-section.js` + `settings-section.css` to macOS grouped inset lists with trailing chevrons and immediate-apply model checkboxes.
5. Refactor `workspace.js` + `workspace.css` to hosted single-frame unified toolbar, demoted CLI utility, cleaned inspector, honest `TransitionDialog`, portalled `Dialog`, and zero legacy `.lgws-*` rules.
6. Re-run `node tools/presentation-check.mjs`, `node tools/interaction-check.mjs`, `node tools/picker-feedback-check.mjs`, `node tools/verify.mjs`, and update `docs/PRESENTATION-QA.md`, `docs/SETTINGS.md`, and `docs/WORKSPACE.md`.
