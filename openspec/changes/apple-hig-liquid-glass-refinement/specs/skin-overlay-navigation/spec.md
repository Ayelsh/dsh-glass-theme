# Spec Delta

## ADDED Requirements

### Requirement: Model picker uses single-frame push navigation instead of side-by-side popovers
The model picker SHALL present pinned providers and the all-providers directory within a single floating popover frame using in-place horizontal push/pop navigation rather than opening a second sibling floating popover beside the first.

#### Scenario: User drills into all providers from the model picker
- **WHEN** the user activates the "所有供应商" row inside the model picker
- **THEN** the picker transitions in place within the same 360px popover frame to the all-providers view with a "‹ 快捷供应商" back bar, without spawning a second floating card

#### Scenario: User clicks outside while viewing all providers
- **WHEN** the user is inside the pushed all-providers view and clicks outside the popover
- **THEN** the single popover closes completely in one click without requiring a second outside click

## MODIFIED Requirements

### Requirement: Only the top owned layer handles dismissal

For nested skin-owned layers, one Escape or outside-dismissal gesture SHALL dismiss at most the top eligible layer and SHALL stop Escape propagation once consumed so underlying host dialogs or active streams are not interrupted. Lower layers SHALL retain their view state and focus context.

#### Scenario: The all-providers card is above the main picker
- **WHEN** the user presses Escape while inside the pushed all-providers view of the model picker
- **THEN** the picker pops back to the primary quick-providers view, restores focus to the "所有供应商" trigger, leaves the picker open, and stops Escape from propagating to the host

#### Scenario: An action dialog is above item details
- **WHEN** the user presses Escape in a workspace action dialog opened from item details
- **THEN** the action dialog closes while the underlying item details remain open, receive return focus, and Escape does not propagate to host shortcuts

#### Scenario: A panel is removed with a layer open
- **WHEN** the workspace is disabled or the skin is unloaded while one of its layers is open
- **THEN** its dismissal handlers and focus restrictions are removed and no disconnected target receives focus

### Requirement: Modal and nonmodal layers have different focus boundaries

A skin-owned modal layer SHALL portal to a top-level document container with siblings outside the modal marked `inert`, SHALL maintain a stable layer registration across React re-renders, SHALL contain keyboard focus, and SHALL expose an accessible title. Nonmodal picker and statistics panels SHALL allow keyboard users to leave them without a focus trap.

#### Scenario: Focus cycles inside a modal action dialog
- **WHEN** a workspace modal action dialog is open and the user presses Tab or Shift+Tab or the workspace re-renders asynchronously
- **THEN** underlying application siblings remain marked `inert`, the modal layer does not tear down or steal focus during re-renders, and keyboard focus cycles strictly inside the dialog

#### Scenario: The user leaves a nonmodal picker
- **WHEN** the user tabs beyond a nonmodal picker
- **THEN** focus can continue to the surrounding interface and the picker does not force it back

#### Scenario: A narrow inspector blocks the page with a scrim
- **WHEN** the workspace inspector is presented as a blocking sheet over the page
- **THEN** its accessible title, background `inert` state, and focus boundary match that modal presentation until it is closed

### Requirement: Settings drill-down returns to a live control

Entering the provider-model settings view SHALL focus its heading or return control. Leaving that view SHALL restore focus to the newly rendered control for the originating provider, or to a safe settings target if that provider is no longer available, while keeping every checkbox change immediately persisted.

#### Scenario: A user returns without saving
- **WHEN** the user opens a provider's model settings, adjusts model checkboxes, and activates the back control
- **THEN** all changes remain immediately persisted without a separate save step and focus returns to that provider's current control on the provider list

#### Scenario: The provider disappears during editing
- **WHEN** the originating provider is no longer present when the user returns
- **THEN** focus reaches a connected settings heading or equivalent safe fallback

### Requirement: Interactive triggers and list rows provide immediate pointer-down tactile feedback
Interactive triggers, menu items, and navigation rows across the skin SHALL respond on pointer-down (`:active`) with a consistent `60ms` transition using a subtle inward scale (`0.97` to `0.99`) and neutral translation, releasing smoothly over `120ms–160ms`, and disabling scale transforms under `prefers-reduced-motion: reduce`.

#### Scenario: Pressing model picker, stats, sidebar, and menu controls
- **WHEN** the user presses and holds (pointer-down `:active`) `.lg-picker-trigger`, `.lg-picker-option`, `.lg-picker-more`, `.lg-picker-seg-item`, `.lg-stats-trigger`, sidebar panel rows, settings nav cells, or menu items
- **THEN** the control compresses inward via `transform: scale(...)` with a `60ms` transition duration and suppresses scale when reduced motion is enabled

#### Scenario: Pressing the composer primary send button
- **WHEN** the user presses `:active` on an enabled composer send button
- **THEN** the button compresses with `scale(0.95)` over `60ms` without lifting upward
