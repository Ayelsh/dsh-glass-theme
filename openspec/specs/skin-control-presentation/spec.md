# skin-control-presentation Specification

## Purpose
Keeps essential auxiliary information readable and settings control states visually clear across the skin's themes, while preserving its existing floating-glass and opaque-content hierarchy.

## Requirements

### Requirement: Essential auxiliary text is readable by default

Model descriptions and rate labels, provider model counts, settings helper text, and workspace status, owner, and time metadata SHALL use at least 12 CSS pixels with at least 17 CSS pixels of line height at the default text scale. These roles SHALL reach a contrast ratio of at least 4.5:1 against their actual composited backgrounds in light and dark themes.

#### Scenario: Auxiliary text appears on an ordinary surface
- **WHEN** one of the named text roles is displayed in an ordinary non-disabled state in either theme
- **THEN** its computed size and line height meet the minimums and its rendered text/background pair meets the contrast target

#### Scenario: A model row is selected or hovered
- **WHEN** a model row containing a description and rate label is selected, hovered, or both selected and hovered
- **THEN** those text roles remain readable against that state-specific background and meet the same contrast target

#### Scenario: The host uses a different theme from the operating system
- **WHEN** the host theme changes independently of the operating system theme
- **THEN** the text and surfaces use the host-selected theme and continue meeting the readability targets

### Requirement: Provider enablement is visually distinct from interaction focus

Settings provider rows SHALL use their switch position and state as the primary enablement indicator. Ordinary enabled rows SHALL use restrained background emphasis without an accent outline or simultaneous accent treatment on their name and glyph. Hover and keyboard focus SHALL remain separately identifiable.

#### Scenario: Enabled and disabled providers appear together
- **WHEN** the provider board shows a mixture of enabled and disabled rows
- **THEN** their switches clearly distinguish enablement while enabled row names and identity marks retain the ordinary text and glyph treatment

#### Scenario: Keyboard focus reaches an enabled row control
- **WHEN** the user tabs to a control in an enabled provider row
- **THEN** its focus indicator is immediately visible and distinguishable from the row's persistent enabled state

### Requirement: Decorative settings effects remain subordinate to content

The Liquid Glass settings section SHALL render as calm macOS System Settings grouped inset lists using elevated surfaces and crisp 0.5px hairlines, without decorative multi-orb neon glows, colored outer shadows, SVG fractal-noise grain, or multi-hundred-millisecond cascading entrance staggers.

#### Scenario: The ordinary settings board is shown in either theme
- **WHEN** the user opens settings in the light or dark host theme
- **THEN** its grouped inset lists and controls remain visually foregrounded immediately on open with no ambient glow orbs, no SVG noise grain, and no cascading row stagger delay

### Requirement: Display preferences preserve control meaning

Under reduced transparency the settings board SHALL use an opaque readable surface without decorative glow or grain. Increased contrast SHALL retain strong control and focus boundaries. Reduced motion SHALL preserve final switch positions and control states without nonessential translation or scale motion.

#### Scenario: Reduced transparency is enabled
- **WHEN** the user requests reduced transparency
- **THEN** settings decoration is hidden, backdrop blur is removed, and text and enabled states remain readable on the solid surface

#### Scenario: Increased contrast overrides restrained row emphasis
- **WHEN** increased contrast is enabled
- **THEN** stronger outlines or boundaries can identify controls without being suppressed by ordinary-theme row styling

#### Scenario: The interface is used at larger display scaling
- **WHEN** the host runs at Windows display scaling of 125 percent or 150 percent
- **THEN** the named text roles remain legible within their controls and the new typography does not overlap switches, buttons, or adjacent labels

#### Scenario: Display preferences are combined
- **WHEN** reduced motion, reduced transparency, and increased contrast are enabled together
- **THEN** control state, focus, and readability remain intact without decorative motion or transparent surfaces

### Requirement: Nested settings surfaces inside blurred modals avoid glass-on-glass stacking
When the Liquid Glass settings section renders inside an already-blurred host settings modal, its nested board, utility controls, and meter badges SHALL use raised or tinted non-blurred surfaces and MUST NOT apply a second `backdrop-filter` blur or decorative ambient glow behind the nested board.

#### Scenario: Settings section rendered inside the host settings modal
- **WHEN** the Liquid Glass settings section is mounted inside the host settings dialog (`[class~='AnXs9G_panel']`)
- **THEN** `.lg-settings-board`, `.lg-settings-utility`, and `.lg-settings-meter` render with `backdrop-filter: none` and `.lg-settings-glow` is hidden so only the outer modal shell samples the backdrop

#### Scenario: Settings section rendered standalone in presentation fixtures
- **WHEN** the Liquid Glass settings section is mounted outside `[class~='AnXs9G_panel']` in a standalone fixture
- **THEN** `.lg-settings-board` retains its standalone presentation and still degrades to `backdrop-filter: none` with hidden glow, sheen, and grain under `prefers-reduced-transparency: reduce`

### Requirement: Concentric corner geometry on nested card rows
Nested interactive rows and footer buttons inside rounded cards SHALL use inner border radii aligned with `innerRadius = outerRadius - insetPadding` so outer and inner corners share a concentric curvature center.

#### Scenario: Settings board and model picker inner rows align concentrically
- **WHEN** `.lg-settings-board`, `.lg-picker-card`, or `[class~='V7pFBG_group']` renders nested rows or action buttons
- **THEN** each child row radius matches the container radius minus the container inset padding (within 1px), avoiding pinched or flared corner gaps

### Requirement: Host overlay and chrome sheets honor reduced-transparency and increased-contrast preferences
All floating glass surfaces styled across host overlays, composer cards, conversation floating controls, the floating Session Panel, DockKit floating windows, settings popovers, secondary pages, and lazy-mounted experimental overlays SHALL disable `backdrop-filter` and use opaque surface tokens when `prefers-reduced-transparency: reduce` is active, and SHALL render explicit 1px structural borders when `prefers-contrast: more` is active.

#### Scenario: Host dialogs, menus, composer, and popovers under reduced transparency
- **WHEN** `prefers-reduced-transparency: reduce` is active in either Light or Dark theme
- **THEN** host modals (`AnXs9G_panel`, `YND1Ca_dialog`, `cS6V_W_dialog`, `Wsg8iW_dialog`, `J8V0KW_dialog`, `St8tea_dialog`), menus (`pc3rQa_menu`, `_4xPJAW_surface`, `-4GESq_menu`, `js5r2G_root`), toasts (`IeL-4W_toast`), Session Panel (`_2ImnHa_panel`), DockKit floats (`qBtc6G_float`), composer glass (`GRgSLq_card::before`, `F07MqG_panel`), quote bar (`U4oBDW_bar`), conversation floating controls (`SNx2jG_frame`, `SNx2jG_preview`, `V4vHZW_toBottom`), stat/context popovers (`xXe6ja_panel`, `A6Bq1a_panel`), and any mounted experimental modal/floating layer resolve `backdrop-filter: none` over an opaque surface fill

#### Scenario: Host dialogs, menus, composer, and popovers under increased contrast
- **WHEN** `prefers-contrast: more` is active in either Light or Dark theme
- **THEN** those floating surfaces and interactive pills render an explicit 1px border or inset box-shadow using high-contrast border tokens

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
