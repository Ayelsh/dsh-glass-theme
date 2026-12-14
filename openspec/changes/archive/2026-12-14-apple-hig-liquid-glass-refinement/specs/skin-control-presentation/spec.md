# Spec Delta

## ADDED Requirements

### Requirement: Primary actions, semantic badges, and dark L2 glass meet AA contrast
All filled primary CTA buttons, alert notes, and semantic item badges SHALL use dedicated light/dark tokens that achieve at least 4.5:1 text contrast in both themes, and dark L2 glass surfaces SHALL maintain a smoked-glass fill progression between L1 chrome and L3 dialogs.

#### Scenario: Primary buttons and alert notes render in Dark Mode
- **WHEN** a filled primary action button (composer send, settings add, workspace action) or a model-picker failure/unconfirmed banner renders in Dark Mode
- **THEN** its foreground text achieves at least 4.5:1 contrast against both resting and hovered button/banner fills using unified semantic accent and state tokens

#### Scenario: Dark L2 glass surfaces transition smoothly without flash
- **WHEN** a user focuses the composer card or views a toast, hover preview, or command palette in Dark Mode
- **THEN** `--lg-glass-2` renders with a legible smoked-glass fill (`rgba(32, 36, 48, 0.62)` range) so legibility holds over bright content and focusing does not flash harshly into L3

### Requirement: Modal dimming scrims avoid double backdrop blur
Dimming backdrop scrims behind blurred modal panels and dialogs SHALL use clean translucent dimming fills without applying a second `backdrop-filter: blur(...)` beneath an already-blurred sheet.

#### Scenario: Settings dialog or workspace modal opens over the application
- **WHEN** `AnXs9G_mask`, `mwbuSa_mask`, or `.lgws-dialogScrim` displays behind a blurred modal dialog
- **THEN** the scrim resolves `backdrop-filter: none` so only the floating modal panel blurs underlying content once

### Requirement: Typography weights, tabular numerals, and hit targets follow Apple desktop hierarchy
Skin stylesheets SHALL use a four-step font weight scale (`400`, `500`, `600`, `700`), a single shared monospace stack token, `font-variant-numeric: tabular-nums` on all dynamic counters and timestamps, and at least 28 CSS pixels comfortable (24 CSS pixels minimum) interactive hit targets.

#### Scenario: Live counters and custom controls render across themes and DPI scales
- **WHEN** picker countdowns, workspace item IDs/sync timestamps, or settings/picker interactive controls render in Light or Dark mode
- **THEN** numeric readouts align with `tabular-nums`, text uses standard 4-step weights without fractional-weight jitter, and interactive buttons meet the minimum target size

## MODIFIED Requirements

### Requirement: Decorative settings effects remain subordinate to content

The Liquid Glass settings section SHALL render as calm macOS System Settings grouped inset lists using elevated surfaces and crisp 0.5px hairlines, without decorative multi-orb neon glows, colored outer shadows, SVG fractal-noise grain, or multi-hundred-millisecond cascading entrance staggers.

#### Scenario: The ordinary settings board is shown in either theme
- **WHEN** the user opens settings in the light or dark host theme
- **THEN** its grouped inset lists and controls remain visually foregrounded immediately on open with no ambient glow orbs, no SVG noise grain, and no cascading row stagger delay

### Requirement: Scoped focus and reduced-motion rules do not leak globally across stylesheets
All component-specific stylesheets MUST scope focus-ring and reduced-motion rules to their own root container and gate keyboard focus outlines on `html[data-lg-input='keyboard']` so pointer clicks never paint focus rings and global reduced-motion opacity/color transitions remain intact.

#### Scenario: Pointer click on a non-workspace button does not trigger an unscoped focus outline
- **WHEN** the user clicks any button inside or outside Settings, Picker, Stats, or Workspace using a pointer (`html[data-lg-input='pointer']`)
- **THEN** no focus outline paints on the clicked control

#### Scenario: Reduced motion preserves non-spatial opacity and color transitions globally
- **WHEN** `prefers-reduced-motion: reduce` is active
- **THEN** no stylesheet forces `transition-duration: 1ms !important` across global elements, and all dialog, menu, and button active transforms are disabled while keeping smooth state fades

### Requirement: Cross-stylesheet selector ownership avoids conflicting material rules
Each host component selector decorated by the skin SHALL have a single authoritative material, shadow, and radius definition without conflicting overrides across `overlays.css`, `composer.css`, `settings.css`, `pages.css`, and `widgets.css`.

#### Scenario: Ask-question card and goal bar retain consistent material definitions
- **WHEN** `[class~='ZG377q_card']`, `[class~='Gc24Bq_bar']`, or shared dialogs (`J8V0KW_dialog`, `Wsg8iW_dialog`) render
- **THEN** their background, border-radius, specular rim box-shadow, and backdrop-filter come from one authoritative rule set without being stripped by a later stylesheet
