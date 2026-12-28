# Spec Delta

## MODIFIED Requirements

### Requirement: Primary actions, semantic badges, and dark L2 glass meet AA contrast
All filled primary CTA buttons, active selection plates, alert notes, auxiliary labels, and semantic item badges SHALL use dedicated light/dark tokens that achieve at least 4.5:1 text contrast against their composited backgrounds in both themes, and dark surfaces SHALL follow a neutral-cool Obsidian/Graphite elevation ladder paired with a smoked-glass progression from L1 chrome through L2 floating controls to L3 modals.

#### Scenario: Primary buttons and alert notes render in Dark Mode
- **WHEN** a filled primary action button (composer send, settings add, workspace action), an active sidebar or settings selection plate, or a model-picker failure/unconfirmed banner renders in Dark Mode
- **THEN** its foreground text achieves at least 4.5:1 contrast against both resting and hovered fills using a vibrant Apple-calibrated cobalt accent and unified semantic state tokens

#### Scenario: Dark L2 glass surfaces transition smoothly without flash
- **WHEN** a user views the floating sidebar (L1), focuses the composer card or views a toast, session panel, hover preview, or command palette (L2), or opens the model picker, stats panel, or settings sheet (L3) in Dark Mode
- **THEN** each smoked-glass layer steps cleanly in opacity and depth over the ambient light field while preserving legibility over bright content and avoiding harsh focus flashes

#### Scenario: Tertiary and caption labels render across Dark Mode surfaces
- **WHEN** timestamps, composer placeholders, stats dock readouts, reasoning summaries, or helper captions render on Dark Mode base, raised card, or L3 glass surfaces
- **THEN** the composited text achieves at least 4.5:1 WCAG AA contrast without appearing washed out or indistinct

## ADDED Requirements

### Requirement: Dark mode differentiates opaque surface highlights from glass specular rims
Opaque Dark Mode reading surfaces, grouped cards, focus metric tiles, and user message bubbles SHALL use restrained surface-edge highlights separate from translucent floating-glass specular rims, and Dark Mode floating glass cards SHALL use calibrated dark-compatible specular sheens without `soft-light` grey banding.

#### Scenario: Opaque cards and bubbles render alongside floating glass in Dark Mode
- **WHEN** Dark Mode displays opaque user message bubbles, settings cards, or workspace cards beside floating glass chrome (composer, model picker, stats panel)
- **THEN** opaque cards display a subtle hairline border and soft surface edge without glaring bright-white top lines, while floating glass surfaces carry crisp luminous specular rims without muddy diagonal banding

### Requirement: Interactive control tracks, inputs, shadows, and scrims adapt to dark mode
Off-state switch tracks, inset text inputs, card and tab elevation shadows, embedded browser viewports, and overlay backdrop scrims SHALL resolve through mode-aware tokens so Dark Mode controls remain visually separated, elevated, and free of pitch-black recesses, white background flashes, or invisible light-mode shadows.

#### Scenario: Settings switches and inputs render in Dark Mode
- **WHEN** the user views unchecked switches and CLI text inputs in the Liquid Glass settings section in Dark Mode
- **THEN** off-state switch tracks use a legible translucent dark-gray track fill above the card surface rather than a sunken black recess, and inset inputs display a distinct graphite field surface with readable placeholder text

#### Scenario: Elevated cards, active segmented plates, and scrims render in Dark Mode
- **WHEN** cards, active segmented tabs, keycap badges, embedded browser viewports, or overlay scrims render in Dark Mode
- **THEN** shadows use dark-calibrated depth tokens, embedded browser viewports initialize to the dark surface token instead of pure white, and scrims provide visible separation behind floating sheets

### Requirement: Conversation header view tabs render as compact segmented controls
The conversation header view-tab control SHALL size tightly to its tab items as a compact segmented pill container with clean raised active-tab presentation, without stretching across unused header width or displaying colliding host bottom underlines.

#### Scenario: User views the conversation header with multiple view tabs
- **WHEN** the conversation header displays view tabs (such as Conversation, Trajectory, Context, or Team) in Light or Dark mode
- **THEN** the segmented track wraps only its tab items without spanning empty header width, tab spacing stays balanced without negative-margin overlap, and the active tab renders cleanly as a raised plate without a conflicting underline bar

### Requirement: Skin stylesheets resolve all referenced custom properties with valid CSS syntax
Every custom property referenced across skin stylesheets SHALL resolve to a defined token in both Light and Dark modes, and all authored stylesheets SHALL parse with balanced blocks and zero stray syntax delimiters.

#### Scenario: Hovering settings rows, rendering broken preset badges, and animating notification cards
- **WHEN** the user hovers a Liquid Glass settings row or model checklist item, encounters a broken agent preset badge, or triggers an account notification stack transition
- **THEN** each referenced hover background, error-surface tint, and transition duration resolves to a defined token rather than falling back to an invalid or transparent value

#### Scenario: Static stylesheet validation runs against skin CSS sources
- **WHEN** CSS syntax and custom-property validation inspect all files in `src/css/`
- **THEN** every stylesheet has balanced braces with zero stray delimiters and zero unresolved skin or alias custom properties
