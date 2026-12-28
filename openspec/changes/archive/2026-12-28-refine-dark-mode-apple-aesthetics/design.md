# Design

## Context

See `proposal.md` for motivation and the delta specs (`specs/skin-control-presentation/spec.md`, `specs/workspace-panel/spec.md`, `specs/dsh-host-compatibility/spec.md`) for normative requirements.

`dsh-glass-theme` styles DeepSeek Harness 0.3.0+ primarily through 16 CSS stylesheets under `src/css/` (11 core sheets bundled into `dsh-glass-theme/core.css`, 5 optional sheets lazy-mounted on demand) built into `lib/client.js` by `tools/build.mjs`. Mode switching is keyed strictly on `body[data-ds-dark-theme]` (never `prefers-color-scheme`), while all host selectors are gated by `node tools/verify.mjs` (requiring 0 unresolved classes and 0 unconfirmed attributes).

Auditing the current Dark Mode build and reference screenshots (`chat-dark.png`, `picker-detail-dark.png`, `settings-dark.png`, `workspace-dark.png`) revealed both structural bugs (a stray `}` in `workspace.css:171`, undefined `--lg-hover`, `--lg-t-mid`, and `--dsw-alias-state-error-tertiary`, stretched `.an3WzG_tabs` colliding with host underlines, corner-curving `inset` attention borders, `#fff` webview flash, macOS `darwin` dark specificity override, and sub-AA tertiary/caption text contrast) and systemic Dark Mode material flaws (muddy low-step navy-slate surfaces, dull purple-indigo `#3f56c4` fill, `30%` white top-edge glare on opaque dark cards, `soft-light` smudge banding, black-hole off switches and sunken inputs, and ~40+ invisible light-mode `rgba(16, 22, 40, ...)` shadows).

## Goals / Non-Goals

**Goals:**
- Re-architect Dark Mode tokens in `src/css/tokens.css` around Apple's neutral-cool Obsidian & Graphite surface hierarchy and luminous smoked Liquid Glass materials, with mathematically verified WCAG AA (>= 4.5:1) legibility across all readable text, badges, selections, and CTAs.
- Separate opaque surface highlights from translucent glass specular rims and tokenize all mode-dependent shadows, control fills, switch tracks, glass sheens, and scrims.
- Eliminate every identified CSS syntax, undefined-token, specificity, layout, and rendering bug across `src/css/*.css` and `src/stats.js`.
- Add automated Dark Mode CSS syntax, undefined-custom-property, and WCAG AA contrast regression tests, and refresh Dark Mode screenshots.

**Non-Goals:**
- Redesigning Light Mode's aesthetic direction (Light Mode receives only shared structural bug fixes and maintains visual parity).
- Altering DSH host DOM structure, adding background polling timers, or introducing nested glass-on-glass `backdrop-filter` layers.
- Changing preference schemas, host IPC routes, or user font-family/font-size override contracts.

## Decisions

### 1. Neutral-Cool Obsidian & Graphite Surface Ladder (Dark Mode)

**Decision:** Replace the cramped, navy-tinted dark surface ramp (`#0a0c11` / `#0f1116` / `#161a22`) with a cleaner, Apple-calibrated neutral-cool Obsidian & Graphite hierarchy with clear luminance steps:

| Role | Token | Old Dark | New Dark | Rationale |
| --- | --- | --- | --- | --- |
| Ambient floor | `--lg-ambient-floor` | `#0a0c11` | `#090a0d` | Deep obsidian canvas well so floating chrome detaches cleanly |
| Reading plane (L0) | `--lg-surface` | `#0f1116` | `#111216` | Calm carbon reading surface (avoids pure-black OLED halation and navy mud) |
| Sunken code/well | `--lg-surface-sunken` | `#0a0c11` | `#0c0d10` | Recessed code blocks and terminal wells on L0 |
| Raised cards (L1) | `--lg-surface-raised` | `#161a22` | `#1b1d23` | Crisp step (+10 luminance) for grouped settings, focus cards, and inspector |
| Elevated layer 2 | `--dsw-alias-bg-layer-2` | `#1b2029` | `#22252d` | Clear secondary container / hover card separation |
| Elevated layer 3 | `--dsw-alias-bg-layer-3` | `#222833` | `#2a2e38` | Active segmented plates and elevated badges |
| Inset control fill | `--lg-control-bg` | *(reused sunken `#0a0c11`)* | `rgba(255, 255, 255, 0.065)` | Soft graphite inset fields/glyphs inside dark cards (eliminates black-pit inputs) |
| Off-switch track | `--lg-control-track` | *(reused sunken `#0a0c11`)* | `rgba(255, 255, 255, 0.17)` | Matches macOS System Settings off toggle track (eliminates black-hole switches) |

Pair with a refined dark ambient light field (`--lg-ambient-1`: subtle sapphire `#15254d`, `--lg-ambient-2`: subtle twilight violet `#261b3a`, `--lg-ambient-3`: deep ocean `#0e1c38`) and ultra-quiet reading-plane directional lift (`#181c26` / `#1b1929`) so glass surfaces sample depth without tinting text surfaces muddy purple.

**Alternatives considered:**
- *Pure OLED `#000000` canvas:* Rejected because pure black causes strong white-text halation on long transcripts and flattens drop shadows completely, contrary to macOS desktop Dark Mode (`#1e1e1e`/`#141416` families).
- *Keeping navy-slate hues and only adjusting alpha:* Rejected because the high blue-violet chroma in `#161a22`–`#222833` is the root cause of the dull "muddy slate" appearance.

### 2. Smoked Liquid Glass Progression & Specular Rim Split

**Decision:** Decouple translucent floating-glass edges from opaque surface edges and replace `soft-light` gradient blending on dark glass popovers with a mode-aware specular sheen token:
- **Dark glass fills**:
  - `--lg-glass-1`: `rgba(24, 26, 33, 0.62)` (replaces foggy `rgba(255, 255, 255, 0.045)` so the floating sidebar reads as true smoked dark glass rather than a pale wash brighter than the reading plane).
  - `--lg-glass-2`: `rgba(28, 30, 38, 0.74)` (composer, floating session panel `._2ImnHa_panel`, toasts, hover previews).
  - `--lg-glass-3`: `rgba(24, 26, 34, 0.88)` (model picker, stats popover, settings sheet, dialogs — high legibility over transcript text).
  - `--lg-glass-solid`: `rgba(24, 26, 33, 0.96)` (reduced-transparency and non-backdrop-filter fallback).
  - `--lg-glass-tint`: `rgba(255, 255, 255, 0.065)` (quiet translucent chips and control plates).
- **Rim & sheen separation**:
  - Glass specular rim (`--lg-edge-top`): lowered from glaring `rgba(255, 255, 255, 0.30)` to `rgba(255, 255, 255, 0.16)` with `--lg-edge-bottom: rgba(255, 255, 255, 0.05)` and `--lg-hairline: rgba(255, 255, 255, 0.09)` / `--lg-hairline-strong: rgba(255, 255, 255, 0.16)`.
  - New `--lg-card-edge-top`: `rgba(255, 255, 255, 0.07)` in Dark Mode (`rgba(255, 255, 255, 0.90)` in Light Mode) applied to opaque raised cards, user message bubbles, focus tiles, and workspace lists — eliminating harsh white top lines while retaining subtle top-lit volume.
  - New `--lg-glass-sheen`: `linear-gradient(155deg, rgba(255, 255, 255, 0.075) 0%, rgba(255, 255, 255, 0) 42%)` in Dark Mode (`linear-gradient(145deg, rgba(255, 255, 255, 0.65) 0%, rgba(255, 255, 255, 0) 48%)` in Light Mode) without `background-blend-mode: soft-light` on `.lg-picker-card`, `.lg-stats-panel`, `.SNx2jG_frame`, and `.SNx2jG_preview`.
- **Blur vibrancy**: `--lg-blur-chrome: blur(22px) saturate(180%)`, `--lg-blur-popover: blur(20px) saturate(180%)`, `--lg-blur-modal: blur(34px) saturate(190%)` — crisp Apple glass refraction while preserving single-layer blur discipline and full `prefers-reduced-transparency: reduce` fallback.

**Alternatives considered:**
- *Keeping `--lg-edge-top` shared by glass and cards:* Rejected because any alpha bright enough to read as a glass rim looks like a broken wireframe border on opaque dark cards.

### 3. Apple-Calibrated Electric Sapphire-Cobalt Accent & AA Label Ramp

**Decision:** Replace muddy indigo `#3f56c4` with a vibrant, clean Apple-inspired Sapphire-Cobalt palette that preserves DeepSeek's blue identity and exceeds WCAG AA 4.5:1 across every state:
- **Primary filled accent**: `--lg-accent-fill: #1868e8` (`5.02:1` vs `#ffffff`), `--lg-accent-fill-hover: #1f70ef` (`4.58:1` vs `#ffffff`).
- **Foreground accent ink & tints**: `--lg-accent: #64a8ff` (`7.65:1` on `#111216`, `6.89:1` on `#1b1d23`, `5.20:1` on `--lg-accent-soft` over `#1b1d23`), `--lg-accent-strong: #85beff`, `--lg-accent-soft: rgba(100, 168, 255, 0.16)`, `--lg-accent-ring: rgba(100, 168, 255, 0.45)`.
- **Apple HIG Dark Mode semantic states**:
  - Success: `#32d74b` (`6.70:1` on `rgba(50, 215, 75, 0.14)`)
  - Warning: `#ffd043` (`8.23:1` on `rgba(255, 208, 67, 0.14)`)
  - Error: `#ff6961` (`4.90:1` on `rgba(255, 105, 97, 0.14)`)
  - Teal: `#5ac8fa` (`6.68:1` on `rgba(90, 200, 250, 0.14)`)
- **Dark Mode label ink ramp** (cool-neutral white `#f5f6fa` / `rgb(235, 238, 248)`):
  - Primary: `#f5f6fa` (`17.33:1` on surface, `15.60:1` on raised)
  - Secondary: `rgba(235, 238, 248, 0.74)` (`9.12:1` on surface, `8.47:1` on raised)
  - Tertiary: `rgba(235, 238, 248, 0.58)` (`5.99:1` on surface, `5.72:1` on raised)
  - Caption: `rgba(235, 238, 248, 0.51)` (`4.89:1` on surface, `4.73:1` on raised)
  - Dimmed: `rgba(235, 238, 248, 0.38)` (strictly for decorative dividers/disabled glyphs)

**Alternatives considered:**
- *Using raw Apple `#0a84ff` directly as `--lg-accent-fill`:* Rejected because `#ffffff` on `#0a84ff` is only `3.65:1` (fails WCAG AA 4.5:1 required by `skin-control-presentation`). `#1868e8` keeps the crisp Apple blue hue while clearing `5.02:1`.

### 4. Mode-Aware Elevation Shadows, Scrims, and Platform Token Specificity

**Decision:**
- Define mode-aware utility tokens in `tokens.css` (light + dark):
  - `--lg-hover`: `var(--dsw-alias-interactive-bg-hover)` (restores hover feedback on `.lg-settings-row` and `.lg-settings-check`).
  - `--lg-shadow-card`, `--lg-shadow-control`, `--lg-shadow-control-hover`, `--lg-shadow-inset`, `--lg-shadow-tab-active` (replacing ~40+ hardcoded light-mode `rgba(16, 22, 40, 0.04..0.16)` declarations across `sidebar.css`, `conversation.css`, `composer.css`, `overlays.css`, `settings.css`, `settings-section.css`, `pages.css`, `widgets.css`, and `workspace.css`).
  - `--lg-scrim-soft` (`rgba(11, 14, 22, 0.14)` light / `rgba(0, 0, 0, 0.44)` dark) and `--lg-scrim-strong` (`rgba(11, 14, 22, 0.28)` light / `rgba(0, 0, 0, 0.62)` dark) for mobile sidebar drawers, inspector scrims, and modal backdrops.
  - `--dsw-alias-state-error-tertiary` (`var(--dsw-static-red-100)` light / `var(--dsw-static-red-900)` dark) to fix `.Wsg8iW_brokenBadge`.
- Add `html[data-platform='darwin'] body[data-ds-dark-theme]` alongside `body[data-ds-dark-theme]` for `--dsw-specific-menu`, `--dsw-specific-sidebar-glass-fill`, `--dsw-specific-sidebar-glass-hover`, `--dsw-specific-sidebar-glass-collapsed-fill`, and `--dsw-specific-sidebar-glass-collapsed-hover` so macOS host rules (specificity `(0, 3, 1)`) never override the skin's Dark Mode tokens.

### 5. Targeted Component & Structural Bug Fixes

**Decision:** Apply surgical, spec-verified fixes to every broken or sub-Apple Dark Mode surface:
1. **Conversation header tabs (`conversation.css`)**: Shrink-wrap `.an3WzG_tabs` (`width: fit-content; max-width: 100%; justify-self: start; align-items: center; gap: 4px; padding: 3px;`), tighten `.an3WzG_viewTabs` (`gap: 2px; min-height: 0; align-items: center;`), neutralize host negative margins on `.an3WzG_tab` (`margin: 0; min-height: 28px; padding: 4px 12px;`), and suppress `.an3WzG_tab::after { display: none; }` so the header renders as a crisp Apple segmented control with zero empty full-width bar or colliding underline.
2. **Composer (`composer.css`)**: Give `.GRgSLq_card:focus-within` a refined luminous hairline glow (`inset 0 0 0 0.5px color-mix(in srgb, var(--lg-accent) 42%, var(--lg-hairline)), var(--lg-shadow-3)`), upgrade `.GRgSLq_primary:disabled` from muddy `opacity: 0.34` on blue to a clean frosted neutral button (`background-color: var(--lg-control-bg); color: var(--dsw-alias-label-tertiary); opacity: 1; box-shadow: inset 0 0 0 0.5px var(--lg-hairline);`), and calibrate resting/hover toolbar pill elevation.
3. **Floating Session Panel & Widgets (`overlays.css`, `widgets.css`, `stats.js`)**:
   - Promote `._2ImnHa_panel` from `--lg-glass-1` to `--lg-glass-2` (with `--lg-glass-3` for `[data-session-panel='overlay']`) so it reads as luminous dark smoked glass over the conversation canvas.
   - Change `.bZwPEG_viewport, .bZwPEG_webview` from hardcoded `#fff` to `var(--lg-surface)`.
   - Replace undefined `var(--lg-t-mid)` on `._2krJUq_card` with `var(--lg-t-base)`.
   - Replace hardcoded `'#a78bfa'` in `src/stats.js` (`BUCKETS[1].tint`) with `'var(--dsw-alias-chart-tools)'`.
4. **Workspace (`workspace.css`)**:
   - Remove the stray extra `}` at line 171.
   - Replace `.lgwsp-item-row.lgwsp-is-attention`'s curved `box-shadow: inset 2px 0 0 ...` with a straight rounded vertical bar via `::before` (`position: absolute; left: 4px; top: 10px; bottom: 10px; width: 3px; border-radius: 999px; background-color: var(--dsw-alias-state-warn-primary);`).
   - Replace `.lgws-demoBanner`'s muddy `warn-tertiary` mix and curved inset edge with a subtle warning-tinted graphite surface (`color-mix(in srgb, var(--lg-state-warn) 7%, var(--lg-surface-raised))`) and crisp `var(--lg-state-warn-border)` hairline.
   - Move `.lgwsp-detail-field` and `.lgwsp-list-search` from `--lg-surface-sunken` (black pits) to `--lg-control-bg` with `0.5px` hairline, use `--lg-card-edge-top` on opaque `.lgwsp-focus-card` and `.lgwsp-item-list`, refine `.lgwsp-item-row.lgwsp-is-selected` with a crisp accent hairline, and bind inspector scrims to `--lg-scrim-soft` / `--lg-scrim-strong`.
5. **Settings & Secondary Pages (`settings-section.css`, `settings.css`, `pages.css`, `sidebar.css`)**:
   - Bind `.lg-settings-switch` off track to `--lg-control-track`, `.lg-settings-cmdInput` and `.lg-settings-glyph` to `--lg-control-bg`, and `.lg-settings-row:hover` / `.lg-settings-check:hover` to `--lg-hover` (defined in `tokens.css`).
   - Tune `sidebar.css` `.wtg9ga_newSession` and active selection plates with mode-aware shadows and crisp subtle inner specular highlights.
   - Ensure every opaque card surface uses `--lg-card-edge-top` and `--lg-shadow-card` instead of glaring glass rims or invisible light shadows.

## Risks / Trade-offs

- **[Risk] New host class selectors could break `tools/verify.mjs` if unconfirmed** → Mitigation: Verify `.an3WzG_viewTabs` and every touched selector against `research/shipped-class-map.json` via `node tools/verify.mjs` (0 unresolved gate).
- **[Risk] Shared token or sheet refactors could subtly alter Light Mode appearance** → Mitigation: Keep Light Mode token equivalents tightly matched to current visual values, place aesthetic palette/lighting changes strictly under `body[data-ds-dark-theme]`, and visually check both Light and Dark renders.
- **[Risk] Higher glass opacity or adjusted alpha could reduce contrast on specific badges or pills** → Mitigation: Add an automated Node/CDP test that parses all `src/css/*.css` for balanced braces and defined custom properties, verifies `html[data-platform="darwin"] body[data-ds-dark-theme]` token resolution, and checks WCAG AA (>= 4.5:1) contrast across key Dark Mode surfaces and controls.
- **[Risk] Slightly stronger dark blur (`blur(22px)` / `blur(34px)`) on low-end GPUs** → Mitigation: Keep single-layer blur rule intact (no blur-on-blur, no blur on scrolling surfaces), preserve `prefers-reduced-transparency: reduce` opaque fallbacks, and verify `tests/css-perf.test.mjs`.

## Migration Plan

No user data, preference schema, or host API migration is required. After editing `src/css/*.css`, `src/stats.js`, and tests, rebuild `lib/client.js` via `npm run build`, run `node tools/verify.mjs` and `npm test`, and regenerate Dark Mode verification screenshots. Rollback is a clean git revert of the stylesheet and token changes.
