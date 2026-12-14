# skin-responsive-layout Specification

## Purpose

Ensures Liquid Glass custom overlays, composer controls, settings views, workspace chrome, and host sidebar drawers remain legible, viewport-clamped, and touch-operable on narrow desktop windows and mobile devices aligned with DSH 0.3.0+ responsive presentation.

## Requirements

### Requirement: Skin floating popovers clamp cleanly inside narrow and mobile viewports
The model picker card and session usage panel SHALL clamp their width, height, and horizontal/vertical offsets inside the visible viewport (with safe edge padding) on narrow desktop windows and mobile devices so no controls, effort buttons, or close affordances clip off-screen.

#### Scenario: Model picker opens on a narrow viewport
- **WHEN** the user opens the model picker in a viewport narrower than 480 CSS pixels
- **THEN** the popover shrinks to fit within the viewport with horizontal inset margins, remains vertically scrollable without clipping the search bar, options slot, or effort control, and anchors cleanly to the visible viewport bounds

#### Scenario: Usage stats panel opens on a narrow viewport
- **WHEN** the user opens the merged usage stats panel in a narrow or mobile viewport
- **THEN** the panel clamps within the viewport width without horizontal overflow and aligns its dock pill without pushing past the composer edges

### Requirement: Custom skin surfaces adapt layout and touch targets for coarse-pointer and narrow screens
The Workspace panel, Liquid Glass settings section, and composer custom triggers SHALL reflow dense multi-column toolbars and grids into stacked or horizontally compact layouts on narrow viewports while preserving comfortable hit targets on coarse-pointer devices.

#### Scenario: Workspace opens at a narrow viewport width
- **WHEN** the user opens the Workspace panel in a viewport 768 CSS pixels wide or narrower
- **THEN** the unified toolbar wraps or compacts cleanly without overflowing the main column and item details present as a full-width blocking sheet with accessible dismissal

#### Scenario: Coarse-pointer device interacts with picker, stats, or settings rows
- **WHEN** the skin renders on a touch/coarse-pointer environment (`pointer: coarse` or mobile host state)
- **THEN** interactive triggers, switches, and picker rows maintain legible spacing and comfortable touch target heights without overlapping labels

### Requirement: Host mobile sidebar drawer and responsive chrome receive cohesive Liquid Glass styling
When DSH enters mobile or drawer sidebar layout (`[data-sidebar-drawer]`), the skin SHALL style the drawer chrome, backdrop scrim, and header controls with Liquid Glass materials that avoid double backdrop blur and honor reduced-transparency preferences.

#### Scenario: Sidebar opens as an overlay drawer on a narrow window
- **WHEN** the host switches the left sidebar into drawer mode (`[data-sidebar-drawer]`) in Light or Dark mode
- **THEN** the drawer renders with an elevated glass surface and crisp hairline separation, its backdrop scrim dims without double blur, and closing the drawer restores unobstructed conversation reading
