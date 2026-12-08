# Spec Delta

## REMOVED Requirements

### Requirement: Team preferences persist through host settings
**Reason**: The self-built team sidebar and its host-stored preferences (`teamSidebar`, `teamAutonomyMode`, `teamWatchdog`, `teamForm`, `teamWidth`, `teamFeatures`) are removed in favor of DSH native Agent Team.
**Migration**: Toggle native Agent Team per session via the model picker's `conversation.input.model.options` switch or configure `@deepseek-ai/dsh-agent-team` in the profile patch.

### Requirement: Super-agent autonomy mode defaults to observe
**Reason**: Retired along with the self-built team subsystem.
**Migration**: Use DSH's native permission presets (`dsh-client-ui-permission-presets`).

### Requirement: Preferences observed across surfaces
**Reason**: Retired along with the self-built team preferences.
**Migration**: Native Agent Team state is synchronized by DSH host projections across views.

### Requirement: Browser mirror enables first paint
**Reason**: Retired along with the self-built team sidebar.
**Migration**: No client-side team preference mirror is required for native Agent Team.

### Requirement: Reset restores team defaults
**Reason**: Retired along with the self-built team settings controls.
**Migration**: Manage native Agent Team settings through DSH's built-in controls.

### Requirement: Stow state persists as a view preference
**Reason**: The custom team sidebar no longer exists to be stowed or unstowed.
**Migration**: Use DSH's native sidebar directly.
