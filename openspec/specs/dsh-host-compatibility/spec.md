# dsh-host-compatibility Specification

## Purpose

Ensures the Liquid Glass skin aligns with DeepSeek Harness 0.2.2+ host surfaces, CSS-module and Vite class inventories, theme token and font-preference contracts, native model-options slots (including native Agent Team), and `DSH_HOME`-aware host path resolution.

## Requirements

### Requirement: Skin selectors resolve cleanly against shipped DSH 0.2.2+ builds
Every host class selector and attribute hook authored in the skin stylesheets SHALL resolve against the installed DeepSeek Harness 0.2.2+ build with zero dead rules, including updated Vite frontend shell classes (overlays, toasts, DockKit tab hosts, markdown tables, Shiki code blocks, and citation pills) and renamed CSS-module classes (such as active sidebar panel entries and schedule rule rows).

#### Scenario: Verification gate runs against DSH 0.2.2-rc.5 inventory
- **WHEN** inventory extraction and selector verification run against an installed DSH 0.2.2+ `app.asar` bundle whose CSS-module exports use either double-quoted strings or template literals
- **THEN** inventory extraction captures all shipped CSS-module classes and Vite classes and selector verification reports zero unresolved class references and zero unconfirmed attribute hooks

#### Scenario: Active sidebar destination and host overlays render in DSH 0.2.2+
- **WHEN** the user opens a sidebar destination, a context menu, a toast notification, or a markdown response containing code blocks and tables in DSH 0.2.2+
- **THEN** the active sidebar entry displays the filled selection plate, overlays and toasts render with Liquid Glass materials without opaque backing plates, and code blocks and tables receive the skin's styling

### Requirement: Skin preserves host user font preferences and defines current DSH theme tokens
The skin's token layer SHALL preserve user-configured host font family and font size overrides (`--dsh-font-family-text`, `--dsh-font-family-code`, `--dsh-font-family-terminal`, `--dsh-content-font-size`, `--dsh-code-font-size`) rather than unconditionally overwriting them, and SHALL define current DSH 0.2.2+ semantic and sidebar-glass custom properties in both light and dark modes.

#### Scenario: User changes text or code font family in DSH Settings
- **WHEN** the user configures a custom text or code font family in DSH's native appearance/font settings while the skin is active
- **THEN** the conversation transcript and code blocks render using the user's chosen font family ahead of the skin's fallback stack

#### Scenario: User adjusts font size via DSH Settings or keyboard shortcuts
- **WHEN** the user changes the text or code font size in DSH Settings or via `Cmd/Ctrl + =` and `Cmd/Ctrl + -`
- **THEN** transcript prose and code blocks scale accordingly without being overridden by fixed skin font declarations

#### Scenario: Native DSH sidebar glass and split typography tokens resolve
- **WHEN** a DSH 0.2.2+ component references `--dsw-specific-sidebar-glass-*` or split `--dsw-font-*-font-*` tokens in light or dark mode
- **THEN** each referenced token resolves to a valid skin-coherent value

### Requirement: Model picker preserves host model-options slot extensions
Because the skin's model picker replaces the host model trigger in `conversation.input.model`, the picker SHALL render the host's `conversation.input.model.options` slot so native extensions — including DSH's native Agent Team toggle (`dsh-client-ui-agent-team`) — remain discoverable and operable.

#### Scenario: User enables native Agent Team from the model picker
- **WHEN** the user opens the skin's model picker in a DSH 0.2.2+ session where `@deepseek-ai/dsh-agent-team` is enabled
- **THEN** the native Agent Team toggle rendered via `conversation.input.model.options` appears inside the picker, reflects the session's live team-mode state, and toggles native Agent Team mode on activation

#### Scenario: Host registers no model options extensions
- **WHEN** no plugin or host module registers into `conversation.input.model.options`
- **THEN** the picker omits the options divider/section cleanly without empty spacing or errors

### Requirement: Newly shipped DSH 0.2.2+ UI surfaces receive Liquid Glass styling
The skin SHALL style newly shipped DSH 0.2.2+ native UI surfaces — including native Agent Team, action cards, creation and plugin recommendations, permission presets, account notifications, web-search settings, entry customization, and new chat modules — so they match the surrounding Liquid Glass chrome in both light and dark modes.

#### Scenario: Native Agent Team board and disable dialog open
- **WHEN** the user views the native Agent Team board (`TeamBoard`, `TeamCommandRow`) in the session header or opens `TeamDisableConfirmation` in light or dark mode
- **THEN** the board, command rows, and confirmation dialog render with the skin's radii, borders, typography, and glass elevation ladder

#### Scenario: New DSH 0.2.2+ settings and chat surfaces render
- **WHEN** the user encounters `dsh-client-ui-action-cards`, `creation-recommendations`, `permission-presets`, `account-notifications`, `settings-web-search`, `plugin-recommendations`, `entry-customization`, or new chat modules (`ChatGroupSeat`, `ContextInjectionRow`, `TurnTriggerNodeView`)
- **THEN** each surface renders with cohesive Liquid Glass surfaces, hairlines, and theme-aware typography

### Requirement: Host storage and managed CLI paths honor `DSH_HOME` and platform semantics
All host-side persistent state files, managed CLI binaries, and temporary diagnostic or login artifacts owned by the plugin SHALL resolve through `ctx.get("dshHomePath")` or `process.env.DSH_HOME` (falling back to `~/.dsh` only when unset or blank), isolate per-profile temp files, and normalize filesystem paths consistently on Windows and POSIX.

#### Scenario: DSH launches with a custom `DSH_HOME`
- **WHEN** DeepSeek Harness runs with `DSH_HOME` set to a non-default directory (such as `D:\workspace\DSH\.dsh`) and the user installs or configures managed workspace CLIs
- **THEN** managed binaries and workspace state files are written inside the active `DSH_HOME` directory rather than `%USERPROFILE%\.dsh`

#### Scenario: TAPD image proxy runs on Windows
- **WHEN** the workspace image proxy downloads a TAPD attachment on Windows and the CLI outputs a backslash-delimited local copy path inside the user's home directory
- **THEN** the proxy recognizes the normalized path and deletes the temporary local copy after reading it
