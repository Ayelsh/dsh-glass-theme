# Presentation QA Record

**Date**: 2026-12-08 (`2026-12-08T02:43:11.875Z`)  
**Plugin**: `dsh-glass-theme` (`apple-hig-liquid-glass-refinement`)  
**Host Environment**: DeepSeek Harness Nightly / Electron 44.7.0 / Chromium  
**Operating System**: Windows 11 Home Build 26300 (AppliedDPI: 96 / 100%)  
**Automated Verification**:
- `node tools/presentation-check.mjs` — `20 passed, 0 failed` (`out/presentation-qa/evidence.json`)
- `node tools/interaction-check.mjs` — `22 passed, 0 failed`
- `node tools/picker-feedback-check.mjs` — `27 passed, 0 failed` (`real-react-18`)
- `npm test` — `11 passed, 0 failed` (4 suites)
- `node tools/assert-built.mjs`, `node tools/verify.mjs`, `node tools/leak.mjs`, `node tools/ws-render.mjs`, `node tools/ws-rich-check.mjs` — all passed

---

## 1. Typography Minimums (12px / 17px)

In accordance with `apple-hig-liquid-glass-refinement` (`src/css/tokens.css`, 4-step font weights `400/500/600/700`, unified `--dsw-font-mono`, `tabular-nums`), all auxiliary and metadata text roles meet or exceed the **12px font-size** and **17px line-height** minimums at 100% scale:

| Role | Selector | Computed Size | Computed Line Height | Theme | Status |
| --- | --- | --- | --- | --- | --- |
| Model Count | `.lg-picker-count` | 12px | 17px | Light | Passed |
| Model Description | `.lg-picker-desc` | 12px | 17px | Light / Dark | Passed |
| Model Multiplier | `.lg-picker-mult` | 12px | 17px | Light / Dark | Passed |
| Settings Count | `.lg-settings-count` | 12px | 17px | Light | Passed |
| Settings Intro | `.lg-settings-intro` | 12px | 18px | Light / Dark | Passed |
| Settings Note | `.lg-settings-note` | 12px | 17px | Light / Dark | Passed |
| Settings Footnote | `.lg-settings-foot` | 12px | 17px | Light | Passed |
| Workspace Status Pill | `.lgwsp-status-pill` | 12px | 17px | Light | Passed |
| Workspace Sync Meta | `.lgwsp-sync-meta` | 12px | 17px | Light | Passed |
| Workspace Item Meta | `.lgwsp-item-meta` | 12px | 17px | Light / Dark | Passed |
| Workspace Item ID | `.lgwsp-item-id` | 12px | 17px | Light | Passed |
| Workspace Item Chip | `.lgwsp-item-chip` | 12px | 17px | Light | Passed |
| Workspace Item Due | `.lgwsp-item-due` | 12px | 17px | Light | Passed |
| Workspace Item Owner | `.lgwsp-item-owner` | 12px | 17px | Light | Passed |
| Workspace Detail ID | `.lgwsp-detail-id` | 12px | 17px | Light / Dark | Passed |
| Workspace Detail Chip | `.lgwsp-detail-chip` | 12px | 17px | Light | Passed |
| Detail Field Label | `.lgwsp-detail-field-label` | 12px | 17px | Light | Passed |
| Activity Timestamp | `.lgwsp-activity-time` | 12px | 17px | Light | Passed |

---

## 2. Composited Contrast Measurements

Contrast ratios are measured via WCAG 2.1 relative luminance on composited foreground/background colors across translucent layers (`out/presentation-qa/evidence.json`). Filled primary actions use AA-calibrated `--lg-accent-fill` / `--lg-accent-fill-hover` against `#ffffff`.

### Model Picker States

| State | Role | Foreground | Composited Background | Ratio | Target | Status |
| --- | --- | --- | --- | --- | --- | --- |
| **Normal (Unselected)** | `.lg-picker-count` | `rgba(16, 19, 26, 0.62)` | `rgb(252, 253, 255)` | **5.16:1** | >= 4.5:1 | Passed |
| **Selected** | `.lg-picker-desc` | `rgb(255, 255, 255)` | `rgb(44, 70, 232)` | **6.67:1** | >= 4.5:1 | Passed |
| **Selected** | `.lg-picker-mult` | `rgb(255, 255, 255)` | `rgb(44, 70, 232)` | **6.67:1** | >= 4.5:1 | Passed |
| **Hover (Unselected)** | `.lg-picker-desc` | `rgba(16, 19, 26, 0.62)` | `rgb(231, 233, 237)` | **4.87:1** | >= 4.5:1 | Passed |
| **Selected + Hover** | `.lg-picker-desc` | `rgb(255, 255, 255)` | `rgb(44, 70, 232)` | **6.67:1** | >= 4.5:1 | Passed |
| **Dark Selected** | `.lg-picker-desc` | `rgb(255, 255, 255)` | `rgb(74, 99, 216)` | **5.16:1** | >= 4.5:1 | Passed |
| **Dark Selected** | `.lg-picker-mult` | `rgb(255, 255, 255)` | `rgb(74, 99, 216)` | **5.16:1** | >= 4.5:1 | Passed |

### Settings & Workspace Metadata

| Role | Theme | Foreground | Composited Background | Ratio | Status |
| --- | --- | --- | --- | --- | --- |
| `.lg-settings-count` | Light | `rgba(16, 19, 26, 0.62)` | `rgb(238, 241, 247)` | **5.01:1** | Passed |
| `.lg-settings-intro` | Light | `rgba(16, 19, 26, 0.62)` | `rgb(238, 241, 247)` | **5.01:1** | Passed |
| `.lg-settings-intro` | Dark | `rgba(242, 244, 248, 0.64)` | `rgb(24, 27, 36)` | **7.07:1** | Passed |
| `.lg-settings-note` | Light | `rgba(16, 19, 26, 0.62)` | `rgb(255, 255, 255)` | **5.18:1** | Passed |
| `.lg-settings-note` | Dark | `rgba(242, 244, 248, 0.64)` | `rgb(22, 26, 34)` | **7.14:1** | Passed |
| `.lg-settings-foot` | Light | `rgba(16, 19, 26, 0.62)` | `rgb(255, 255, 255)` | **5.18:1** | Passed |
| `.lgwsp-status-pill` | Light | `rgba(16, 19, 26, 0.62)` | `rgb(244, 246, 250)` | **5.07:1** | Passed |
| `.lgwsp-sync-meta` | Light | `rgba(16, 19, 26, 0.62)` | `rgb(238, 241, 247)` | **5.01:1** | Passed |
| `.lgwsp-item-meta` / `.lgwsp-item-id` | Light | `rgba(16, 19, 26, 0.62)` | `rgb(255, 255, 255)` | **5.18:1** | Passed |
| `.lgwsp-item-meta` | Dark | `rgba(242, 244, 248, 0.64)` | `rgb(22, 26, 34)` | **7.14:1** | Passed |
| `.lgwsp-item-chip` (High) | Light | `rgb(192, 57, 43)` | `rgb(252, 234, 232)` | **4.68:1** | Passed |
| `.lgwsp-item-due` / `.lgwsp-item-owner` | Light | `rgba(16, 19, 26, 0.62)` | `rgb(255, 255, 255)` | **5.18:1** | Passed |
| `.lgwsp-detail-id` / `.lgwsp-detail-chip` / `.lgwsp-activity-time` | Light | `rgba(16, 19, 26, 0.62)` | `rgb(255, 255, 255)` | **5.18:1** | Passed |
| `.lgwsp-detail-field-label` | Light | `rgba(16, 19, 26, 0.62)` | `rgb(244, 246, 250)` | **5.07:1** | Passed |
| `.lgwsp-detail-id` | Dark | `rgba(242, 244, 248, 0.64)` | `rgb(22, 26, 34)` | **7.14:1** | Passed |

---

## 3. Restrained Settings Presentation

Settings panels follow native macOS System Settings grouped inset conventions:
1. **Elevated Opaque Inset Lists**: `14px` elevated opaque `--lg-surface-raised` groups separated by `0.5px` inset hairlines, with `.lg-settings-glow`, `::before` sheen, `::after` SVG `feTurbulence` grain, stadium-pill rows, and cascading row staggers removed.
2. **Tabular Counter & Trailing Disclosures**: Right-aligned plain tabular counter `已选 N / 4`, iOS-proportioned `.lg-settings-switch`, and trailing `›` disclosure buttons (`.lg-settings-modelDoor`, `>= 28px` hit target) placed after each switch.
3. **Neutral Glyph & Immediate-Apply Model Checklists**: Row titles keep neutral weight (`500`) and color; enabled state is conveyed by faint row tint and `.lg-settings-switch` (`aria-checked="true"`). Capacity cap (4) sets unpicked rows to `data-blocked="true"` (`aria-disabled="true"`). Model toggles and bulk buttons persist immediately via `prefs.commit()` alongside `tapdCommand`/`wecomCommand` overrides.

---

## 4. Display Preferences & Accessibility

### Prefers Reduced Transparency
- Settings grouped cards and desktop workspace inspector render on opaque `--lg-surface-raised` with `backdrop-filter: none`.
- Over-transcript composer and navigation glass fall back cleanly to opaque surfaces without double-blurred scrims.

### Prefers Reduced Motion
- Pseudo-element breathe/sheen/shimmer and overlay dialog/card animations halt under `@media (prefers-reduced-motion: reduce)` without imposing a global `1ms !important` rule that previously throttled `.lgwsp-inspector`.
- Switch thumb transforms (`translateX(12px)`) and active control states remain intact.

### Prefers Increased Contrast & Keyboard Focus Gating
- Explicit `1px` structural borders and `2px` offset focus rings preserve affordance boundaries in `prefers-contrast: more`.
- Custom `:focus-visible` focus rings are gated on `html[data-lg-input='keyboard']` so pointer interactions never show spurious focus outlines.

---

## 5. Visual Matrix (100% / 125% / 150% Scaling)

Verified via `tools/presentation-check.mjs` across 11 theme, DPI scale, viewport, and display-preference combinations:

| ID | Theme | Scale | Viewport | Display Preferences | Screenshot | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `01-light-100-overview` | Light | 100% (1.0) | 1440 x 960 | Default | `out/presentation-qa/01-light-100-overview.png` | Passed |
| `02-dark-100-overview` | Dark | 100% (1.0) | 1440 x 960 | Default | `out/presentation-qa/02-dark-100-overview.png` | Passed |
| `03-light-125` | Light | 125% (1.25) | 1440 x 960 | Default | `out/presentation-qa/03-light-125.png` | Passed |
| `04-dark-125` | Dark | 125% (1.25) | 1440 x 960 | Default | `out/presentation-qa/04-dark-125.png` | Passed |
| `05-light-125-reduced-motion` | Light | 125% (1.25) | 1440 x 960 | Reduced Motion | `out/presentation-qa/05-light-125-reduced-motion.png` | Passed |
| `06-light-125-reduced-transparency` | Light | 125% (1.25) | 1440 x 960 | Reduced Transparency | `out/presentation-qa/06-light-125-reduced-transparency.png` | Passed |
| `07-light-125-increased-contrast` | Light | 125% (1.25) | 1440 x 960 | Increased Contrast | `out/presentation-qa/07-light-125-increased-contrast.png` | Passed |
| `08-light-125-combined` | Light | 125% (1.25) | 1440 x 960 | Motion + Transp. + Contrast | `out/presentation-qa/08-light-125-combined.png` | Passed |
| `09-light-150` | Light | 150% (1.5) | 1440 x 960 | Default | `out/presentation-qa/09-light-150.png` | Passed |
| `10-dark-150` | Dark | 150% (1.5) | 1440 x 960 | Default | `out/presentation-qa/10-dark-150.png` | Passed |
| `11-narrow-150-combined` | Dark | 150% (1.5) | 430 x 932 | Motion + Transp. + Contrast | `out/presentation-qa/11-narrow-150-combined.png` | Passed |

---

## 6. Control Fit & Overlap Check

Bounding boxes of picker text/multipliers, settings rows/switches/disclosures, and workspace row metadata (`#ws-test-item-owner`) were checked across scales and viewports:
- **0 overlaps** recorded (`overlapRecords: [{ count: 0, issues: [] }]`).
- Minimum interactive hit targets satisfy `>= 28px` comfortable / `>= 24px` minimum across icon controls and trailing disclosures.

---

## 7. Apple HIG & Liquid Glass Alignment

Verified under `apple-hig-liquid-glass-refinement`:
1. **Calibrated Glass & Single-Backdrop Hierarchy**: Three blur tokens (`--lg-blur-chrome`, `--lg-blur-popover`, `--lg-blur-modal`), smoked Dark `--lg-glass-2` (`rgba(32, 36, 48, 0.64)`), zero `backdrop-filter` on dimming scrims (`AnXs9G_mask`, `mwbuSa_mask`, `.lgws-dialogScrim`), and light-mode tooltip specular fix.
2. **Single-Frame Pickers & Settings Drill-Down**: Single 360px `.lg-picker-card` with in-place 180ms horizontal push/pop panes (`所有供应商 ›` / `‹ 快捷供应商`), global primary search (`[data-lg-group="other"]`), labeled 6-level `.lg-picker-effort-bar` (`思考强度`), and auto-dismiss on zero-effort pick; System Settings drill-down with immediate persistence and focus restoration.
3. **Single-Frame Hosted Workspace & Modal Portal**: Hosted `[data-slot='main']` removes window-in-window padding/rounding, ambient blobs, and `.lgwsp-space-rail`; consolidates top chrome into one `.lgwsp-unified-toolbar` (`4` tabs with transform-only `ResizeObserver` plate alignment + secondary `执行 CLI` trigger); renders `.lgwsp-inspector` as an opaque elevated surface without duplicate headers or competing primary CTAs; and portals `Dialog` to `document.body` so `LAYERS.acquire({ kind: 'modal' })` marks siblings `inert` cleanly.
4. **Overlay Navigation Isolation**: `src/layers.js` consumes handled `Escape` events (`preventDefault`, `stopPropagation`, `stopImmediatePropagation`); stats popover targets a semantic heading without a card-wide focus rectangle.

---

## 8. Verification Commands

```bash
node tools/build.mjs
node tools/verify.mjs
node tools/leak.mjs
node tools/assert-built.mjs
node tools/presentation-check.mjs
node tools/interaction-check.mjs
node tools/picker-feedback-check.mjs
node tools/ws-render.mjs
node tools/ws-rich-check.mjs
npm test
```

Prerequisites:
- Test-only React installed at `tools/.react` (`npm install --prefix tools/.react react@18.2.0 react-dom@18.2.0`)
- Built plugin bundle at `lib/client.js` (`node tools/build.mjs`)
