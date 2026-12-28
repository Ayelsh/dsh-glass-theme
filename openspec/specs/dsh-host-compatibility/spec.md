# dsh-host-compatibility Specification

## Purpose

Ensures the Liquid Glass skin aligns with DeepSeek Harness 0.2.2+ host surfaces, CSS-module and Vite class inventories, theme token and font-preference contracts, native model-options slots (including native Agent Team), and `DSH_HOME`-aware host path resolution.

## Requirements

### Requirement: Skin selectors resolve cleanly against shipped DSH 0.2.2+ builds
Every host class selector and attribute hook authored in the skin stylesheets SHALL resolve against the installed DeepSeek Harness 0.3.0-rc.1+ build with zero dead rules, including primitives extracted from the Vite frontend shell into `dsh-client-ui-primitives` and `dsh-client-ui-dockkit`, consolidated session-panel and plugin-manager classes, and rotated CSS-module hashes.

#### Scenario: Verification gate runs against DSH 0.2.2-rc.5 inventory
- **WHEN** inventory extraction and selector verification run against an installed DSH `app.asar` bundle across all `@deepseek-ai/*/lib/client.js` UI bundles (supporting double-quoted strings, template literals, and Rolldown `"path.css": { text: context => ... }` metadata maps)
- **THEN** inventory extraction captures all shipped stylesheets, CSS-module classes, and `data-*` attributes and selector verification reports zero unresolved class references and zero unconfirmed attribute hooks

#### Scenario: Active sidebar destination and host overlays render in DSH 0.2.2+
- **WHEN** the user opens a sidebar destination, a `MenuSurface` context menu, a `Toast` notification, a `Modal` dialog, a `HoverCard`, a `UserMessageBubble`, or a markdown response containing `MarkdownText` tables and `CodeBlock` Shiki blocks in DSH 0.3.0+
- **THEN** the active sidebar entry displays the filled selection plate, overlays and toasts render with Liquid Glass materials without opaque backing plates, and user bubbles, code blocks, pills, reference chips, and tables receive the skin's styling

### Requirement: Skin preserves host user font preferences and defines current DSH theme tokens
The skin's token layer SHALL preserve user-configured host font family and font size overrides (`--dsh-font-family-text`, `--dsh-font-family-code`, `--dsh-font-family-terminal`, `--dsh-content-font-size`, `--dsh-code-font-size`), SHALL define current DSH 0.3.0+ semantic tokens in both light and dark modes (including macOS `darwin` platform dark-theme specificity), and SHALL prune tokens removed from DSH 0.3.0+.

#### Scenario: User changes text or code font family in DSH Settings
- **WHEN** the user configures a custom text or code font family in DSH's native appearance/font settings while the skin is active
- **THEN** the conversation transcript and code blocks render using the user's chosen font family ahead of the skin's fallback stack

#### Scenario: User adjusts font size via DSH Settings or keyboard shortcuts
- **WHEN** the user changes the text or code font size in DSH Settings or via `Cmd/Ctrl + =` and `Cmd/Ctrl + -`
- **THEN** transcript prose and code blocks scale accordingly without being overridden by fixed skin font declarations

#### Scenario: Native DSH sidebar glass and split typography tokens resolve
- **WHEN** a DSH 0.3.0+ component references `--dsw-alias-appearance-selected-border`, `--dsw-alias-appearance-selected-fill`, `--dsw-alias-bg-presentation-stage`, `--dsw-specific-sidebar-glass-*`, or split `--dsw-font-*-font-*` tokens in light or dark mode
- **THEN** each referenced token resolves to a valid skin-coherent value

#### Scenario: macOS Dark Mode platform selectors do not override skin menu or sidebar tokens
- **WHEN** the host runs with `html[data-platform="darwin"]` and `body[data-ds-dark-theme]` active simultaneously
- **THEN** `--dsw-specific-menu`, `--dsw-specific-sidebar-glass-fill`, `--dsw-specific-sidebar-glass-hover`, `--dsw-specific-sidebar-glass-collapsed-fill`, and `--dsw-specific-sidebar-glass-collapsed-hover` resolve to the skin's Dark Mode tokens rather than being overridden by higher-specificity host darwin declarations

### Requirement: Model picker preserves host model-options slot extensions
Because the skin's model picker replaces the host model trigger in `conversation.input.model`, the picker SHALL render the host's `conversation.input.model.options` slot with `{ locked, dismiss, reportFailure, openPane }` and SHALL render host-registered keyed `conversation.input.model.pane` detail views in place so native extensions — including DSH 0.3.0+'s `TeamModeToggle` and `TeamModePane` — remain discoverable and operable.

#### Scenario: User enables native Agent Team from the model picker
- **WHEN** the user opens the skin's model picker in a DSH 0.3.0+ session where `@deepseek-ai/dsh-agent-team` is enabled and activates the Agent Team option row
- **THEN** `openPane({ key: 'agent-team', title })` transitions the single picker popover in place to the `conversation.input.model.pane` entry (`TeamModePane`), reflects the live team-mode state, toggles team mode (or opens the host disable confirmation dialog on `dismiss()`), and returns cleanly to the main view on back or Escape

#### Scenario: Host registers no model options extensions
- **WHEN** no plugin or host module registers into `conversation.input.model.options`
- **THEN** the picker omits the options divider/section cleanly without empty spacing or errors

### Requirement: Newly shipped DSH 0.2.2+ UI surfaces receive Liquid Glass styling
The skin SHALL style newly shipped DSH 0.2.2+ and 0.3.0+ native stable UI surfaces — including the floating Session Panel, DockKit floating windows, Plugin Manager, Connectors, Remote Connection, Exec Host, Read Aloud, Quote Selection, Auto-Resume, Chat Import, Agent Team, and updated chat/settings modules — so they match the surrounding Liquid Glass chrome in both light and dark modes.

#### Scenario: Native Agent Team board and disable dialog open
- **WHEN** the user opens the Session Panel (`SessionPanelToggle`, `SessionPanel`, `ActivitySection`, `PanelDetails`) to inspect native Agent Team shared tasks, subagents (`SubagentCatalog`), background jobs (`JobActivityViews`), or execution environment, or views `TeamCommandRow` / `TeamDisableConfirmation` in light or dark mode
- **THEN** the trigger pill, floating panel, activity rows, command rows, and confirmation dialog render with the skin's radii, borders, typography, and glass elevation ladder

#### Scenario: New DSH 0.2.2+ settings and chat surfaces render
- **WHEN** the user encounters `dsh-client-ui-connectors`, `dsh-client-ui-connector-account`, `dsh-client-remote-connection`, `dsh-client-ui-exec-host`, `dsh-client-ui-dockkit`, `dsh-client-ui-read-aloud`, `dsh-message-quotes`, `dsh-session-auto-resume`, `dsh-deepseek-chat-import`, `dsh-client-ui-action-cards`, `creation-recommendations`, `permission-presets`, `account-notifications`, `settings-web-search`, `plugin-recommendations`, `entry-customization`, or chat modules
- **THEN** each surface renders with cohesive Liquid Glass surfaces, hairlines, and theme-aware typography

### Requirement: Host storage and managed CLI paths honor `DSH_HOME` and platform semantics
All host-side persistent state files, managed CLI binaries, and temporary diagnostic or login artifacts owned by the plugin SHALL resolve through `ctx.get("dshHomePath")` or `process.env.DSH_HOME` (falling back to `~/.dsh` only when unset or blank), isolate per-profile temp files, and normalize filesystem paths consistently on Windows and POSIX.

#### Scenario: DSH launches with a custom `DSH_HOME`
- **WHEN** DeepSeek Harness runs with `DSH_HOME` set to a non-default directory (such as `D:\workspace\DSH\.dsh`) and the user installs or configures managed workspace CLIs
- **THEN** managed binaries and workspace state files are written inside the active `DSH_HOME` directory rather than `%USERPROFILE%\.dsh`

#### Scenario: TAPD image proxy runs on Windows
- **WHEN** the workspace image proxy downloads a TAPD attachment on Windows and the CLI outputs a backslash-delimited local copy path inside the user's home directory
- **THEN** the proxy recognizes the normalized path and deletes the temporary local copy after reading it

### Requirement: Model picker displays native catalog model badges
When a host model catalog entry provides a `badge` descriptor (`{ text, tone }`), the custom model picker SHALL render the localized badge text with semantic tone styling in both the trigger and model option rows without conflating it with reseller multipliers or peak-pricing chips.

#### Scenario: Model entry carries a localized badge descriptor
- **WHEN** a model in the active directory declares `badge: { text, tone }` (either literal string or locale map)
- **THEN** the picker renders a distinct semantic badge tag beside the model name in the trigger and option list while keeping reseller multiplier and peak/off-peak chips visually separate

#### Scenario: Model entry omits a badge descriptor
- **WHEN** a model has no `badge` field
- **THEN** the picker renders the model label and description with no empty badge spacing or errors

### Requirement: Package manifest aligns with DSH 0.3.0+ plugin manager metadata
The plugin manifest (`package.json`) SHALL declare `dsh.manifestVersion: 1`, compatible `engines.dsh`, and a package icon asset so DSH 0.3.0+'s `dsh-client-ui-plugin-manager` presents the skin cleanly alongside its auto-linked `settings.section` configuration entry.

#### Scenario: Plugin appears in the DSH 0.3.0+ Plugins panel
- **WHEN** the user opens the sidebar Plugins panel in DSH 0.3.0+
- **THEN** `dsh-glass-theme` displays with its declared manifest metadata and icon and exposes the native Configure link routing to its `settings.section` entry

### Requirement: Experimental DSH 0.3.0+ UI packages receive cohesive Liquid Glass shell styling
When any DSH 0.3.0+ experimental UI package renders in the DOM, the skin SHALL apply Liquid Glass surfaces, radii, borders, and elevation to its outer panels, modals, toolbars, and floating layers while letting `--dsw-*` tokens govern inner details.

#### Scenario: User activates an experimental UI surface such as Forge, LiveShare, Voice Input, CUA, or App Cast
- **WHEN** any of the 10 DSH 0.3.0+ experimental packages (`dsh-cua`, `dsh-app-cast`, `dsh-client-ui-office-frame-forwarding`, `dsh-client-ui-slot-inspector`, `dsh-experimental-client-ui-forge`, `dsh-experimental-client-ui-stats`, `dsh-experimental-client-ui-voice-input`, `dsh-experimental-client-ui-cot-translation`, `dsh-experimental-liveshare`, `dsh-experimental-session-inspector`) mounts its root panel, modal, toolbar, or floating overlay in Light or Dark mode
- **THEN** the skin lazily loads `experimental.css` and renders the surface with cohesive Liquid Glass materials and hairlines while resolving zero dead selectors in `verify.mjs`
