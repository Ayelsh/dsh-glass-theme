# Spec Delta

## REMOVED Requirements

### Requirement: Rooms represent event-driven Threads
**Reason**: Superseded by DSH 0.2.2+ native Agent Team (`@deepseek-ai/dsh-agent-team`).
**Migration**: Coordinate multi-agent work through DSH's native Agent Team shared task board and subagent messaging.

### Requirement: Room rows show membership, goal, and subscription pass-through state
**Reason**: Superseded by DSH 0.2.2+ native Agent Team.
**Migration**: View teammate membership and tasks in DSH's native Team Board.

### Requirement: Two-stage trigger intake and observe/auto mandate modes
**Reason**: Superseded by DSH 0.2.2+ native Agent Team and native permission presets (`dsh-client-ui-permission-presets`).
**Migration**: Use DSH's native Agent Team task workflows and host permission controls.

### Requirement: Thread subscription direct pass-through preserves Mandate boundaries
**Reason**: Superseded by DSH 0.2.2+ native Agent Team.
**Migration**: Rely on DSH's native `send_message` and `list_agents` subagent routing.

### Requirement: Mention and unread markers
**Reason**: Superseded by DSH 0.2.2+ native Agent Team.
**Migration**: Track subagent activity through DSH's native session and Team Board indicators.
