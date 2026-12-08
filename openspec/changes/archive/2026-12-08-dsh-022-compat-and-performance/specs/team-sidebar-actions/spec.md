# Spec Delta

## REMOVED Requirements

### Requirement: Context menus on member and room rows
**Reason**: Superseded by DSH 0.2.2+ native Agent Team; removes custom sidebar DOM management.
**Migration**: Manage agents and tasks via DSH's native Agent Team UI and slash commands.

### Requirement: Member rename and configuration flow updates profile in place
**Reason**: Superseded by DSH 0.2.2+ native Agent Team and native Agent Presets (`dsh-client-ui-agent-preset`).
**Migration**: Configure reusable agent personas in DSH's native Agent Preset settings.

### Requirement: Room edit flow updates goal and subscribed members in place
**Reason**: Superseded by DSH 0.2.2+ native Agent Team.
**Migration**: Manage team tasks and goals via DSH's native Team Board.

### Requirement: Inline forms preserve user drafts across polling ticks
**Reason**: The custom 2.5 s team polling subsystem and its inline DOM forms are removed entirely.
**Migration**: Use native DSH chat composer and Agent Team controls.

### Requirement: Ticket dispatch, observe approval, and Watchdog intervention actions
**Reason**: Superseded by DSH 0.2.2+ native Agent Team task workflows and host approval dialogs, eliminating unconditional 2.5 s `watchdog-check` disk writes.
**Migration**: Use DSH's native Team Board and native approval prompts.

### Requirement: Command palette searches team surface and Super-agent actions
**Reason**: Removing the custom team command palette eliminates the global `Cmd/Ctrl+K` capture hijack.
**Migration**: Use DSH's native command and shortcut surfaces.

### Requirement: Member creation flow
**Reason**: Superseded by DSH 0.2.2+ native subagent creation and Agent Presets.
**Migration**: Spawn teammates via native DSH Agent Team mode and subagent presets.
