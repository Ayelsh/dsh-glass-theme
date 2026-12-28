# Spec Delta

## MODIFIED Requirements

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
