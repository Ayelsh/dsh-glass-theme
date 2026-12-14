# Spec Delta

## MODIFIED Requirements

### Requirement: Model picker uses single-frame push navigation instead of side-by-side popovers
The model picker SHALL present pinned providers, the all-providers directory, and host-contributed `conversation.input.model.pane` detail views within a single floating popover frame using in-place horizontal push/pop navigation rather than opening a second sibling floating popover beside the first.

#### Scenario: User drills into all providers from the model picker
- **WHEN** the user activates the "所有供应商" row inside the model picker
- **THEN** the picker transitions in place within the same 360px popover frame to the all-providers view with a "‹ 快捷供应商" back bar, without spawning a second floating card

#### Scenario: User drills into a host-contributed model option detail pane
- **WHEN** a `conversation.input.model.options` entry calls `openPane({ key, title })` (such as `agent-team`)
- **THEN** the picker transitions in place within the same popover frame to a detail view displaying a back bar titled with `pane.title` and rendering the matching keyed `conversation.input.model.pane` entry

#### Scenario: User clicks outside while viewing all providers
- **WHEN** the user is inside the pushed all-providers view or a host detail pane and clicks outside the popover
- **THEN** the single popover closes completely in one click without requiring a second outside click

### Requirement: Only the top owned layer handles dismissal

For nested skin-owned layers, one Escape or outside-dismissal gesture SHALL dismiss at most the top eligible layer and SHALL stop Escape propagation once consumed so underlying host dialogs or active streams are not interrupted. Lower layers SHALL retain their view state and focus context.

#### Scenario: The all-providers card is above the main picker
- **WHEN** the user presses Escape while inside the pushed all-providers view of the model picker
- **THEN** the picker pops back to the primary quick-providers view, restores focus to the "所有供应商" trigger, leaves the picker open, and stops Escape from propagating to the host

#### Scenario: A model-option detail pane is active inside the picker
- **WHEN** the user presses Escape or activates the back button while viewing a `conversation.input.model.pane` detail view
- **THEN** the picker pops back to the primary view, restores focus to the originating `[data-model-menu-pane="<key>"]` button (or safe fallback if absent), leaves the picker open, and stops Escape from propagating to the host

#### Scenario: An action dialog is above item details
- **WHEN** the user presses Escape in a workspace action dialog opened from item details
- **THEN** the action dialog closes while the underlying item details remain open, receive return focus, and Escape does not propagate to host shortcuts

#### Scenario: A panel is removed with a layer open
- **WHEN** the workspace is disabled or the skin is unloaded while one of its layers is open
- **THEN** its dismissal handlers and focus restrictions are removed and no disconnected target receives focus

### Requirement: Bounded track thumbs and un-flicked overlays use non-overshooting settling curves
Switch knobs, segmented-control selection thumbs, and floating menus or modals that open without user flick velocity SHALL animate with a critically damped or gentle settling curve (`<= 4%` overshoot on popovers and `0%` overshoot on bounded track thumbs) so moving thumbs never cross their container borders.

#### Scenario: Toggling a settings switch keeps the knob inside the track
- **WHEN** a `.lg-settings-switch` toggles between `data-on="false"` and `data-on="true"`
- **THEN** `.lg-settings-knob` translates across its 14px travel using a non-overshooting curve and remains strictly inside the 2px inset of the 34px switch track throughout the transition

#### Scenario: Switching segmented-control stops keeps the thumb within the pill track
- **WHEN** the user selects a new stop in `.lg-picker-seg` or `.lgwsp-segmented`
- **THEN** the travelling thumb (`.lg-picker-seg-thumb`, `.lgwsp-segmented-plate`) settles smoothly onto the target segment without overshooting past the segment or pill boundary

#### Scenario: Opening a modal, menu, or popover settles without spring bounce
- **WHEN** a host modal (`AnXs9G_panel`, `YND1Ca_dialog`), menu (`pc3rQa_menu`, `i9XceG_root`), hover card (`KGxpjW_card`), toast (`IeL-4W_toast`), session panel (`_2ImnHa_panel`), model picker card (`.lg-picker-card`), or stats panel (`.lg-stats-panel`) opens from a click or keypress
- **THEN** its entrance animation uses a critically damped or gentle deceleration curve rather than a 40%-overshoot spring
