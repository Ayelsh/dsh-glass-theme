# Spec Delta

## ADDED Requirements

### Requirement: Hosted workspace uses single-frame unified toolbar chrome without redundant row actions
When rendered inside the DSH main slot (`[data-slot="main"]`), the Workspace panel SHALL integrate directly into the center reading surface without nested window-in-window padding or ambient color blobs, SHALL consolidate project switching, view tabs, search, and connection/refresh status into a single compact toolbar, and SHALL omit redundant `查看详情` buttons on clickable work-item rows.

#### Scenario: User opens Workspace inside the hosted DSH window
- **WHEN** the user opens `工作空间` inside `[data-slot="main"]`
- **THEN** the workspace fills the center column cleanly without a nested rounded outer card or secondary ambient blobs, top chrome fits in a compact unified toolbar, and clicking any item row opens the inspector without a duplicate trailing `查看详情` button

#### Scenario: User navigates the project menu with the keyboard
- **WHEN** the user opens the toolbar project switcher menu
- **THEN** focus moves into the project search field and `ArrowDown`, `ArrowUp`, `Enter`, and `Escape` navigate, select, and dismiss projects reliably

## MODIFIED Requirements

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
