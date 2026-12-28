# workspace-panel Specification

## Purpose

Defines whether the 工作空间 (workspace) workbench is present in the application: its sidebar icon, its central panel, and how a persisted preference turns both off and back on again without a restart.

## Requirements

### Requirement: Workspace presence is user-controlled

The skin SHALL expose a switch on its settings page that controls whether the 工作空间 panel and its sidebar icon are registered, and SHALL default to enabled.

#### Scenario: Fresh install
- **WHEN** a user has never touched the switch
- **THEN** the sidebar shows the 工作空间 icon and selecting it opens the panel

#### Scenario: User turns the workspace off
- **WHEN** the user turns the switch off
- **THEN** the sidebar icon disappears and the panel is no longer reachable, without a page reload

#### Scenario: User turns the workspace back on
- **WHEN** the user turns the switch back on
- **THEN** the sidebar icon reappears in its usual position and the panel opens as before, without a page reload

### Requirement: Turning the workspace off while it is open returns to the session

When the workspace panel is the visible central panel and the switch is turned off, the application SHALL return to the ordinary session view instead of leaving an empty or broken central area.

#### Scenario: Switch turned off from inside the workspace
- **WHEN** the user is looking at the 工作空间 panel and turns the switch off from the settings page
- **THEN** the central area shows the session conversation again and no blank panel remains

#### Scenario: Switch turned off while another panel is open
- **WHEN** the user is looking at a different central panel and turns the workspace switch off
- **THEN** the currently open panel stays open and only the workspace icon and panel are removed

### Requirement: Workspace preference survives restarts

The on/off state SHALL be persisted with the other skin preferences, so the choice holds across restarts and profile switches.

#### Scenario: Restart after turning it off
- **WHEN** the user turns the workspace off, restarts the application, and reopens it
- **THEN** the sidebar icon is still absent and the settings switch still shows off

### Requirement: Workspace removal is UI-only

Turning the workspace off SHALL only remove the panel and its sidebar icon. The background capabilities the panel uses SHALL remain available, so turning the panel back on needs no re-authentication or re-installation.

#### Scenario: Turning it off does not stop background work
- **WHEN** the user turns the workspace off and later turns it back on
- **THEN** the panel opens with its existing account, cached data, and configured commands intact

#### Scenario: Background endpoints stay registered
- **WHEN** the workspace panel is off
- **THEN** the skin's workspace endpoints still respond, and nothing in the application reports a missing route because of the toggle

### Requirement: Workspace registration failure stays contained

A failure while registering or removing the workspace SHALL NOT prevent the rest of the skin from loading.

#### Scenario: Registration throws
- **WHEN** registering the workspace panel throws during startup
- **THEN** the skin's other surfaces, including the settings page and the model picker, still load and work

### Requirement: Workspace controls and status indicators bind to semantic state tokens
The Workspace panel SHALL bind project glyphs, open-menu triggers, row status chips, focus metric cards, and CLI connection pills to matching CSS custom properties and state selectors so every visual state renders with its intended semantic color and geometry in both Light and Dark themes.

#### Scenario: Project trigger glyph and open state render accurately
- **WHEN** `.lgwsp-project-trigger` renders the current project and the user opens the project menu (`aria-expanded="true"`)
- **THEN** `.lgwsp-project-glyph` resolves its tinted background and foreground from `--space-color`, the trigger displays its active focus ring, and `.lgwsp-project-chevron` rotates `180deg`

#### Scenario: Row status chips and focus cards display semantic tones
- **WHEN** work item rows (`.lgwsp-item-row`) and focus metric cards (`.lgwsp-focus-card`) render in the Workspace panel
- **THEN** `.lgwsp-item-chip` displays a tinted pill background and foreground for the item's workflow state, and `.lgwsp-focus-bug`, `.lgwsp-focus-story`, `.lgwsp-focus-wecom`, and `.lgwsp-focus-attention` resolve distinct semantic `--card-color` tokens

#### Scenario: CLI status dot distinguishes live connection from demo or disconnected state
- **WHEN** a CLI status pill (`.lgwsp-status-pill`) renders for TAPD or WeCom
- **THEN** `.lgwsp-status-dot.lgwsp-is-live` renders with the active success color and halo, while a non-live/demo `.lgwsp-status-dot` renders with a neutral or warning tone without a false green live halo

### Requirement: Workspace project rail avoids competing L3 glass and dual-sidebar clutter
The Workspace space rail (`.lgwsp-space-rail`) SHALL remain hidden when hosted inside the main DSH shell (`[data-slot="main"]`) so the host sidebar and toolbar switcher never duplicate navigation, and when visible in standalone layouts SHALL use a quiet subordinate surface with a centered accent checkmark.

#### Scenario: Workspace rendered inside the hosted DSH shell
- **WHEN** `工作空间` is opened inside the DSH shell (`[data-slot="main"]`) alongside the host sidebar
- **THEN** `.lgwsp-space-rail` is not rendered as a duplicate sidebar, and the unified toolbar project switcher and segmented control provide single-hierarchy navigation

#### Scenario: Space rail active project indicator in standalone or wide layout
- **WHEN** `.lgwsp-space-rail` is visible in a standalone fixture and renders the selected project option (`.lgwsp-space-option.lgwsp-is-active`)
- **THEN** its checkmark indicator is vertically centered and styled in `--lg-accent` rather than as a top-aligned muted count badge

### Requirement: Workspace collaboration and CLI tabs share unified control styling
The `企微协作` (`docs`) view and the demoted `执行 CLI` utility sheet/trigger SHALL use unified `.lgwsp-*` controls and styling, and unused legacy `.lgws-*` CSS rules SHALL be removed from `workspace.css`.

#### Scenario: Interacting with WeCom document search and CLI runner tabs
- **WHEN** the user switches to `企微协作` or opens the secondary `执行 CLI` utility from the toolbar in Light or Dark theme
- **THEN** the search inputs, CLI selector, and action buttons render with consistent `.lgwsp-*` heights, radii, keyboard-gated focus rings, and `60ms` `:active` press feedback, while `执行 CLI` no longer occupies a primary workspace tab

### Requirement: Hosted workspace uses single-frame unified toolbar chrome without redundant row actions
When rendered inside the DSH main slot (`[data-slot="main"]`), the Workspace panel SHALL integrate directly into the center reading surface without nested window-in-window padding or ambient color blobs, SHALL consolidate project switching, view tabs, search, and connection/refresh status into a single compact toolbar, and SHALL omit redundant `查看详情` buttons on clickable work-item rows.

#### Scenario: User opens Workspace inside the hosted DSH window
- **WHEN** the user opens `工作空间` inside `[data-slot="main"]`
- **THEN** the workspace fills the center column cleanly without a nested rounded outer card or secondary ambient blobs, top chrome fits in a compact unified toolbar, and clicking any item row opens the inspector without a duplicate trailing `查看详情` button

#### Scenario: User navigates the project menu with the keyboard
- **WHEN** the user opens the toolbar project switcher menu
- **THEN** focus moves into the project search field and `ArrowDown`, `ArrowUp`, `Enter`, and `Escape` navigate, select, and dismiss projects reliably

### Requirement: Attention row indicators render as straight vertical accents inside rounded rows
Attention-flagged work-item rows in the Workspace panel SHALL display their leading warning indicator as a straight vertical accent bar inset from the rounded corners rather than an inset box-shadow that bends around the row's border radius.

#### Scenario: High-severity or overdue work item renders in the Attention list
- **WHEN** a work-item row marked as requiring attention renders in Light or Dark mode
- **THEN** a straight rounded vertical accent indicator aligns cleanly along the leading edge without curling into the row's top-left or bottom-left corners

### Requirement: Workspace banners, inspector wells, and scrims maintain Dark Mode depth clarity
Workspace CLI install/demo banners, inspector metadata fields, toolbar search inputs, selected work-item rows, and overlay inspector scrims SHALL use mode-aware elevated and translucent surface tokens so Dark Mode surfaces remain crisp, well-separated, and legible without pitch-black field pits, muddy amber washes, or invisible scrims.

#### Scenario: User inspects a work item and views the CLI demo banner in Dark Mode
- **WHEN** the Workspace panel displays the CLI demo banner and opens the in-page item inspector in Dark Mode
- **THEN** the demo banner uses a refined low-chroma warning accent over an elevated graphite card, inspector metadata fields use subtle cool-graphite inset surfaces with crisp hairlines instead of pitch-black boxes, and overlay inspector scrims visibly dim the underlying workbench
