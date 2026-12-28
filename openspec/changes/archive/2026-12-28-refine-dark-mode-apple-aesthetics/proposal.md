# Proposal

## Why

In Dark Mode (`body[data-ds-dark-theme]`), the current Liquid Glass skin suffers from both concrete UI/CSS bugs and a muddy, low-contrast visual palette that falls short of Apple Dark Mode and macOS Liquid Glass aesthetics. Multiple surfaces exhibit broken hover/transition/badge tokens, a stray CSS syntax brace, WCAG AA contrast failures on auxiliary labels, black-hole off-switches and sunken inputs, curved attention-border artifacts, a stretched full-width header tab bar, invisible light-mode shadows, harsh `30%` white top-edge glare on opaque cards, and a dull purple-slate accent fill (`#3f56c4`) over flat navy-black mud. Fixing these defects and rebuilding the Dark Mode color, material, lighting, and depth system around Apple's neutral-cool Obsidian/Graphite dark hierarchy and luminous smoked Liquid Glass will eliminate every visual bug while dramatically elevating Dark Mode polish and legibility.

## What Changes

- **Fix concrete CSS/UI bugs impacting Dark Mode (and shared chrome)**:
  - Remove the stray extra closing brace (`}`) in `src/css/workspace.css` (`lgws-installButton:active`).
  - Resolve all undefined custom properties: define `--lg-hover` (or bind to `--dsw-alias-interactive-bg-hover`) in `src/css/settings-section.css`, define `--dsw-alias-state-error-tertiary` in `src/css/tokens.css` (fixing `.Wsg8iW_brokenBadge` invisible background), and replace undefined `--lg-t-mid` with `--lg-t-base` in `src/css/widgets.css`.
  - Fix the conversation header tab bar (`.an3WzG_tabs`, `.an3WzG_viewTabs`, `.an3WzG_tab`, `.an3WzG_tabActive::after`) so it renders as a compact Apple segmented control instead of stretching 100% wide as an empty grey bar with colliding host underlines and negative margins.
  - Fix the Workspace attention row indicator (`.lgwsp-item-row.lgwsp-is-attention`) by replacing the corner-curving `inset 2px 0 0` box-shadow with a clean vertical `::before` accent bar, and eliminate the hardcoded `#fff` dark-mode flash on `.bZwPEG_viewport, .bZwPEG_webview`.
  - Replace hardcoded `#a78bfa` in `src/stats.js` with `var(--dsw-alias-chart-tools)` so context breakdown segments stay synchronized with the token layer.
  - Raise specificity for macOS Dark Mode token overrides (`html[data-platform='darwin'] body[data-ds-dark-theme]`) so the host's darwin rules no longer overwrite `--dsw-specific-menu` and `--dsw-specific-sidebar-glass-*`.
- **Redesign Dark Mode color, material, and lighting system to Apple Design aesthetics**:
  - Replace the muddy navy-slate dark surfaces (`#0a0c11` / `#0f1116` / `#161a22` / `#1b2029`) with a calibrated Apple neutral-cool Obsidian & Graphite elevation ladder (`#090a0d` ambient floor, `#111216` calm reading plane, `#1b1d23` elevated grouped cards, `#22252d` secondary elevated surfaces, `#2a2e38` interactive raised plates) paired with an atmospheric sapphire-moonlight ambient light field.
  - Replace the dull royal-indigo dark accent fill (`#3f56c4`) with a luminous, Apple-calibrated Electric Sapphire-Cobalt accent system (`#1868e8` resting / `#1f70ef` hover for filled CTAs and selections — both clearing >= 4.5:1 AA with `#ffffff` — paired with `#64a8ff` / `#85beff` foreground accent ink) and Apple HIG Dark semantic colors (Mint Green `#32d74b`, Amber `#ffd043`, Coral Red `#ff6961`, Cyan-Teal `#5ac8fa`).
  - Upgrade Dark Mode label opacity ladder (`secondary` 0.74, `tertiary` 0.58, `caption` 0.51) so every primary, secondary, tertiary, and auxiliary text role clears >= 4.5:1 WCAG AA contrast across base, raised, and glass surfaces.
  - Separate **glass specular rims** (`--lg-edge-top` calibrated for translucent glass + mode-aware `--lg-glass-sheen`, removing muddy `soft-light` banding in Dark Mode) from **opaque card top highlights** (`--lg-card-edge-top`), eliminating harsh `30%` white razor lines on opaque dark bubbles, focus cards, and grouped lists.
  - Introduce mode-aware semantic elevation, inset, control-fill, switch-track, and scrim tokens (`--lg-shadow-card`, `--lg-shadow-control`, `--lg-shadow-inset`, `--lg-control-bg`, `--lg-control-track`, `--lg-scrim-soft`, `--lg-scrim-strong`), replacing ~40+ hardcoded light-mode `rgba(16, 22, 40, ...)` shadows and fixing black-hole off switches and sunken dark inputs across Settings, Composer, Picker, Stats, Session Panel, and Workspace.
- **Polish key Dark Mode surfaces across the application**:
  - Elevate the floating Sidebar, Composer (with subtle luminous focus rim and refined disabled/enabled Send states), User Message Bubble, Code Blocks & Markdown Tables, Floating Session Panel (`._2ImnHa_panel`), Model Picker & Stats Popover, Settings Modal & Liquid Glass Section, and Workspace Workbench & Inspector to cohesive Apple Dark Liquid Glass craft while leaving Light Mode visually preserved.
  - Add automated dark-mode regression/contrast/syntax checks and refresh dark-mode reference screenshots.

## Capabilities

### New Capabilities

None — all behavior updates refine existing skin presentation, workspace, and host-compatibility capabilities without introducing duplicate capability boundaries.

### Modified Capabilities

- `skin-control-presentation`: Refine Dark Mode Apple material/elevation/specular differentiation, WCAG AA label & accent contrast requirements, mode-aware shadow/control-track/scrim tokens, conversation header segmented tab geometry, and stylesheet token/syntax integrity.
- `workspace-panel`: Require clean vertical accent indicators on rounded attention rows, mode-aware inspector metadata wells/banners/scrims in Dark Mode, and valid CSS structure in `workspace.css`.
- `dsh-host-compatibility`: Ensure Dark Mode skin tokens override host `html[data-platform="darwin"] body[data-ds-dark-theme]` menu and sidebar glass declarations consistently across platforms.

## Impact

- **CSS stylesheets (`src/css/`)**: `tokens.css`, `base.css`, `shell.css`, `sidebar.css`, `conversation.css`, `composer.css`, `overlays.css`, `picker.css`, `stats.css`, `widgets.css`, `settings.css`, `settings-section.css`, `pages.css`, `workspace.css`, `experimental.css`.
- **Client runtime (`src/`)**: Minor token alignment in `src/stats.js` (`#a78bfa` -> `var(--dsw-alias-chart-tools)`), rebuilt into `lib/client.js` via `npm run build`.
- **Verification & tests (`tests/`, `assets/screenshots/`)**: Extended automated CSS syntax/undefined-token/dark-contrast verification in `tests/`, `node tools/verify.mjs` (must remain 0 unresolved selectors), `npm test`, and refreshed dark-mode screenshots (`chat-dark.png`, `picker-detail-dark.png`, `settings-dark.png`, `workspace-dark.png`).
- **Light Mode & Performance**: Light Mode appearance stays intact (sharing only objective bug fixes); zero runtime polling, zero added backdrop-filter stacking, and strict compliance with `prefers-reduced-transparency`, `prefers-contrast: more`, and `prefers-reduced-motion`.
