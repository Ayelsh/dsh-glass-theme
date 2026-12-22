# dsh-glass-theme

**English** | [简体中文](README.zh-CN.md) | [日本語](README.ja.md) | [한국어](README.ko.md)

An Apple Liquid Glass material system for the **DeepSeek Harness** Web GUI (`>= 0.3.0-rc.1`). Every surface in the application is redesigned around one consistent material hierarchy: floating glass chrome over an ambient light field, an opaque reading surface for scrolling conversation transcripts, and unified elevation tokens across every panel, popover, and dialog.

Nothing in the shipped DeepSeek Harness binary is patched. `dsh-glass-theme` loads as a standard Harness plugin bundle (`lib/client.js` + `lib/host/`), mounting its consolidated core stylesheets and lazily injecting secondary/experimental sheets ahead of their views.

---

## Visual Overview

### Main Interface (Light & Dark)

| Light Mode | Dark Mode |
| --- | --- |
| ![Liquid Glass main chat interface in light mode](assets/screenshots/chat-light.png) | ![Liquid Glass main chat interface in dark mode](assets/screenshots/chat-dark.png) |

### Model Picker, Native Detail Pane & Merged Usage Panel

| Model Picker (Light) | Agent Team Detail Pane (Dark) | Merged Context & Usage Panel |
| --- | --- | --- |
| ![Model picker with peak pricing badge, model badges, Agent Team passthrough, and 6-level effort bar](assets/screenshots/picker-light.png) | ![In-place pushed Agent Team detail pane in dark mode](assets/screenshots/picker-detail-dark.png) | ![Merged context pressure, session timings, and token ledger panel](assets/screenshots/stats-panel.png) |

### Liquid Glass Settings

| Settings (Light) | Settings (Dark) |
| --- | --- |
| ![Liquid Glass settings page in light mode](assets/screenshots/settings-light.png) | ![Liquid Glass settings page in dark mode](assets/screenshots/settings-dark.png) |

| At Capacity (4 / 4) | Provider Model Checklist Drill-down |
| --- | --- |
| ![Quick providers board at 4/4 capacity](assets/screenshots/settings-capacity.png) | ![Provider model checklist drill-down with immediate persistence](assets/screenshots/settings-drilldown.png) |

### 工作空间 (Workspace Workbench)

| Workspace (Light, Demo Mode) | Workspace (Dark, Demo Mode) |
| --- | --- |
| ![Workspace workbench in light mode with unified toolbar and in-page inspector](assets/screenshots/workspace-light.png) | ![Workspace workbench in dark mode with unified toolbar and in-page inspector](assets/screenshots/workspace-dark.png) |

---

## What It Does

- **Full DSH `0.3.0-rc.1+` Token & Surface Adaptation (`src/css/tokens.css`)**: Re-keys `--dsw-*` semantic, palette, sidebar-glass (`--dsw-specific-sidebar-glass-*`), and split typography tokens on `body` and `body[data-ds-dark-theme]` while preserving host user font-family and font-size overrides (`--dsh-font-family-text`, `--dsh-font-family-code`, `--dsh-font-family-terminal`, `--dsh-content-font-size`, `--dsh-code-font-size`).
- **16-Sheet Layered Architecture with Coalesced Lazy Mounting**:
  - **11 core sheets** (`tokens`, `base`, `shell`, `sidebar`, `conversation`, `composer`, `overlays`, `picker`, `stats`, `widgets`, `motion`) compiled into one minified `dsh-glass-theme/core.css` (`143.8 KB`) on startup.
  - **5 lazy optional sheets** (`settings-section.css` `11.7 KB`, `settings.css` `11.2 KB`, `pages.css` `19.1 KB`, `workspace.css` `51.6 KB`, `experimental.css` `5.6 KB`) injected right before their views mount via coalesced `slotObserver` detection (`O(1)` fast path during streaming).
  - Covers DSH `0.3.0` extracted CSS-module primitives (`dsh-client-ui-primitives`, `dsh-client-ui-dockkit`), `dsh-client-ui-session-panel`, `dsh-client-ui-plugin-manager`, `dsh-client-ui-connectors`, `dsh-client-ui-connector-account`, `dsh-client-remote-connection`, `dsh-client-ui-exec-host`, `dsh-client-ui-read-aloud`, `dsh-message-quotes`, `dsh-session-auto-resume`, `dsh-deepseek-chat-import`, mobile sidebar drawers (`[data-sidebar-drawer]`), and outer shells for all 10 `0.3.0-rc.1` experimental UI packages (`dsh-cua`, `dsh-app-cast`, `dsh-client-ui-office-frame-forwarding`, `dsh-client-ui-slot-inspector`, `dsh-experimental-client-ui-forge`, `dsh-experimental-client-ui-stats`, `dsh-experimental-client-ui-voice-input`, `dsh-experimental-client-ui-cot-translation`, `dsh-experimental-liveshare`, `dsh-experimental-session-inspector`).
- **Custom Model Picker & Native Slot Passthrough (`src/picker.js`, `src/catalog.js`)**:
  - Replaces the composer trigger in `conversation.input.model` while rendering grouped providers, one-line descriptions, localized `model.badge` pills, reseller price ratios (`· xN.NN`), and a live peak/off-peak chip computed with `O(days)` boundary arithmetic for the **selected** model's provider (DeepSeek: weekdays 09:00–12:00 & 14:00–18:00 Beijing Time excluding 2026 Chinese public holidays, ≈2×; Zhipu: weekdays 14:00–18:00, ≈2×; providers without a published schedule show no chip).
  - Includes an inline 6-level thinking-effort segmented bar (`Off / Low / Medium / High / Xhigh / Max`), single-frame push/pop navigation (`main` / `all` / `detail`), and reactive passthrough of `conversation.input.model.options` (`{ locked, dismiss, reportFailure, openPane }`) plus keyed `conversation.input.model.pane` detail views so native Agent Team (`TeamModeToggle` / `TeamModePane`) remains fully operable.
  - Explicit selection feedback lifecycle: pending state keeps host `current` as the only checkmark, failed selections show retryable errors, and unconfirmed acknowledged selections surface an 8-second warning rather than silently rolling back.
- **Reactive Merged Context & Usage Panel (`src/stats.js`)**:
  - Combines the host's context meter and stat pills into one readout (`context %`, `turns · tok/s`, `total tokens · cache hit %`) opening a single popover with 3-bucket context breakdown (`系统提示词`, `工具定义`, `对话消息`), session timings, and token ledger.
  - Subscribes reactively to `uiSession.current` projections (rAF + 250 ms throttle, scalar equality) and aligns to the composer card right edge via delta-checked `ResizeObserver` with zero polling.
- **Liquid Glass Settings Page (`src/settings-section.js`, `src/host/settings.js`)**:
  - Registers into `settings.section` (`Liquid Glass`, `ui-skin-glass-theme`) with calm macOS-style grouped inset lists (`14px` elevated opaque `--lg-surface-raised`, `0.5px` inset hairline, tabular `已选 N / 4` counter).
  - Configures the `工作空间` toggle (`workspaceView`), `tapdCommand` / `wecomCommand` overrides, quick providers (max 4), and immediate-apply per-provider model checklists (`全选 / 全不选 / 反选`). Host `configForms` is the source of truth; `localStorage` serves as a synchronous first-paint mirror. See [docs/SETTINGS.md](docs/SETTINGS.md).
- **工作空间 Workbench (`src/workspace.js`, `src/host/workspace.js`)**:
  - Optional sidebar page (`lg-workspace`) integrating [tapd-ai-cli](https://github.com/studyzy/tapd-ai-cli) and [wecom-cli](https://github.com/WecomTeam/wecom-cli): TAPD bugs, stories/tasks, WeCom todos, attention list, WeCom doc search, inline workflow transitions, owner reassignment, and "start a session here".
  - Single-row unified toolbar, desktop opaque side inspector (`>900px`) / narrow modal bottom sheet (`<=900px`), sanitized rich HTML with proxied TAPD images, built-in demo mode when CLIs are missing, and one-click managed installation.
  - All CLI execution goes through 9 fenced async host routes under `/dsh-glass-theme/ws/*` (`status`, `diag`, `open-url`, `run`, `image`, `install`, `login`, `login-state`, `login-qr`) with loopback + same-origin fencing, subcommand whitelists, `shell: false`, `stdin: "ignore"`, bounded concurrency (`MAX_CLI_CONCURRENCY`), abort/dispose child termination, and `DSH_HOME` / `ctx.get("dshHomePath")`-scoped storage. See [docs/WORKSPACE.md](docs/WORKSPACE.md).
- **Unified Overlay Coordination & Accessibility (`src/layers.js`, `src/client.js`)**:
  - Session-scoped layer stack handling topmost `Escape` / outside-click routing, sibling-only `inert` modal containment, focus restoration, and clean DOM unmounting on close.
  - Full responses for `prefers-reduced-transparency`, `prefers-contrast: more`, `prefers-reduced-motion`, `hover: none`, 12px safe viewport clamping on narrow screens, and modality-gated focus rings (`html[data-lg-input="keyboard"]`).
  - Styles third-party plugin HTML inside `[data-slot="main"]` while excluding Markdown output.

---

## Install

`lib/` is prebuilt and committed, so installing requires no build step.

Prebuilt release tarballs are published on the [Releases page](https://github.com/Ayelsh/dsh-glass-theme/releases) as [`dsh-glass-theme.tgz`](https://github.com/Ayelsh/dsh-glass-theme/releases/latest/download/dsh-glass-theme.tgz) (compatible with DeepSeek Harness `>= 0.3.0-rc.1`; users on `0.2.x` can use release `0.5.4`).

1. Install or copy the package into your Harness profile's `node_modules` (e.g., `~/.dsh/profiles/desktop`):

   ```sh
   # From a release tarball
   cd ~/.dsh/profiles/desktop
   npm install https://github.com/Ayelsh/dsh-glass-theme/releases/latest/download/dsh-glass-theme.tgz --legacy-peer-deps --no-package-lock

   # Or copy a local clone directly
   cp -r . ~/.dsh/profiles/desktop/node_modules/dsh-glass-theme
   ```

2. Add `"dsh-glass-theme"` to your profile's bundle roster in `<profile>/package.json`:

   ```json
   {
     "dsh": {
       "profile": {
         "bundles": ["dsh-glass-theme"]
       }
     }
   }
   ```

3. **Fully quit and restart DeepSeek Harness.** Both the plugin roster (`cordis.patch.yml`) and the host half (`/dsh-glass-theme/ws/*` routes and settings schema) are assembled at startup. Removing the folder and bundle entry restores the stock UI completely.

---

## Project Layout

```text
src/css/                  16 source stylesheets (11 core + 5 lazy optional sheets)
src/client.js             Event-driven mount, modality tracking, preference adapter, lazy sheet triggers
src/layers.js             Unified overlay stack, Escape/outside routing, modal inert containment
src/catalog.js            Model catalog: providers, model families, descriptions, peak/off-peak schedules
src/picker.js             Custom model picker (openPane + model.pane, model.badge, 6-level effort bar)
src/stats.js              Reactive merged context & usage panel (ResizeObserver + rAF/250ms throttle)
src/settings-section.js   Liquid Glass settings page & immediate-apply model drill-down
src/workspace.js          工作空间 workbench page (TAPD + WeCom CLI integration)
src/host/                 7 async ESM host modules (DSH_HOME paths, fenced /ws/* CLI executor & proxy)
lib/client.js             Minified browser bundle (464.7 KB: 143.8 KB core.css + 5 lazy sheets + runtime)
lib/host/                 Shipped copy of src/host/ (7 ESM modules)
locale/                   Manifest metadata translations (en.json, zh.json)
icon.svg                  Liquid Glass plugin icon referenced by package.json
tools/                    Build, inventory extraction, static/headless verification & live CDP probes
tests/                    node:test unit, CSS performance & runtime lifecycle suites
docs/                     Feature & QA docs (SETTINGS.md, WORKSPACE.md, PRESENTATION-QA.md)
openspec/                 OpenSpec specifications and archived change history
```

---

## Build and Verify

```sh
node tools/build.mjs                    # Inline CSS & sources into lib/client.js and copy lib/host/
node tools/verify.mjs                   # Verify every selector & data-* hook against installed DSH inventories
node tools/leak.mjs                     # Ensure [class*=] selectors never over-match sibling modules
node tools/style-lifecycle-check.mjs    # 14 scenarios proving bounded idempotent stylesheet reconciliation
node tools/smoke.mjs                    # Evaluate built bundle in a stubbed DOM & verify clean disposal
node tools/host-check.mjs               # Verify host Config schema (5 keys) and route registration (9 routes)
node tools/ws-check.mjs                 # Workspace host routes: fence, whitelist, shims, concurrency, abort
node tools/ws-render.mjs                # Workspace component render & CLI 1.0 argument assertions
node tools/ws-rich-check.mjs            # Workspace rich HTML sanitizer, markdown, and image proxy checks
node tools/picker-feedback-check.mjs    # 27 picker lifecycle, effort, search, pane & slot-options checks
node tools/interaction-check.mjs        # 22 headless Chrome checks: layers, modal Tab trap, Escape, responsive UI
node tools/ws-package-check.mjs dsh-glass-theme-0.6.0.tgz  # Verify packed tarball workbench integrity
npm test                                # Run all tests under tests/*.test.mjs (19 tests)
```

> **Note on `verify.mjs` inventories:** `verify.mjs` resolves every selector against `../research/shipped-class-map.json` extracted from your installed DeepSeek Harness `app.asar` (including Rolldown stylesheet maps in DSH `0.3.0+`) and optional third-party plugin inventories. Regenerate them after installing or upgrading DSH:
>
> ```sh
> node tools/extract-inventories.mjs --asar "<install>/resources/app.asar"
> node tools/foreign-inventory.mjs --root ~/.dsh/profiles/desktop/node_modules
> ```

---

## Keyboard Navigation & Layer Coordination

All skin-owned floating surfaces register with the shared coordinator in `src/layers.js`:

| Surface | Entry | Navigation | Selection / Action | Dismissal & Focus Return |
| --- | --- | --- | --- | --- |
| **Model Picker** | Click / `Space` / `Enter` on trigger focuses search (`role="combobox"`). | `ArrowDown` / `ArrowUp` / `Home` / `End` moves active row; `ArrowLeft` / `ArrowRight` changes effort. | `Enter` selects active model; `openPane` switches in place to detail pane. | `Escape` pops detail / `"所有供应商"` pane first, then closes picker (returns focus to trigger). Outside click dismisses without stealing focus. |
| **Stats Panel** | Click dock pill opens dialog and focuses hidden heading. | `Tab` / `Shift+Tab` moves through naturally. | — | `Escape` closes and returns focus to stats pill; outside click leaves focus on clicked target. |
| **Workspace Project Menu** | Click project switcher opens nonmodal menu. | `ArrowUp` / `ArrowDown` / `Home` / `End` or `Tab`. | `Enter` / `Space` switches project. | `Escape` or outside click closes and returns focus to switcher. |
| **Workspace Inspector** | Click row opens side inspector (`>900px` nonmodal) or modal sheet (`<=900px`). | `Tab` moves freely on desktop; strictly trapped inside sheet on narrow viewports (`inert` outside). | Trigger inline actions (`流转状态`, `转派`, `在此开会话`, `复制 ID`). | `Escape` / close button dismisses, clears `inert`, and returns focus to the invoking row. |
| **Workspace Dialogs** | Opened from item actions or `执行 CLI`. | Modal `Tab` / `Shift+Tab` trap; background siblings marked `inert`. | Submit or confirm action. | `Escape` / cancel closes top dialog and restores focus to invoking button. |
| **Settings Drill-down** | Click trailing `›` chevron moves to provider model checklist. | `Tab` across bulk actions and model checkboxes. | Click / `Space` toggles models with immediate persistence. | `‹ 供应商` returns focus to originating provider row control (or heading fallback). |

---

## Design Principles

1. **Reading surfaces are opaque; floating chrome is glass.** Scrolling transcripts and dense data lists sit on opaque surfaces (`--lg-surface`, `--lg-surface-raised`) with subtle directional light tints, never over moving blurs.
2. **One elevation ladder, never glass on glass.** L1 chrome (`--lg-blur-chrome`), L2 floating popovers/composer (`--lg-blur-popover`), and L3 modal sheets (`--lg-blur-modal`) never stack more than two backdrop layers.
3. **Viewport-safe & modality-honest.** Popovers clamp within 12px viewport margins, custom focus rings only paint for keyboard navigation (`html[data-lg-input="keyboard"]`), and `prefers-reduced-transparency`, `prefers-contrast`, and `prefers-reduced-motion` each have dedicated fallbacks.
4. **Selector precision over fragile wildcards.** Class rules target exact DSH CSS-module classes validated by `verify.mjs` and `leak.mjs` instead of matching ARIA roles or unguarded substrings.

---

## License

[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-red.svg)](https://github.com/the-shop/mitnc/blob/main/LICENSE)

[MITNC-1.0](LICENSE) (MIT + NO CLAUDE License, `LicenseRef-MITNC-1.0`) © 2026 Ayelsh. The model picker and merged usage panel build on ideas ported from `dsh-claude-style` (MIT, Copyright © 2026 Nwflower; see [vendor/LICENSE-reference.txt](vendor/LICENSE-reference.txt)).
