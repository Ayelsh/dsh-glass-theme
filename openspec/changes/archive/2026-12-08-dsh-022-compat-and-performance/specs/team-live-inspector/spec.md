# Spec Delta

## REMOVED Requirements

### Requirement: Live telemetry projects thinking, tool execution, and conversation turns
**Reason**: Superseded by DeepSeek Harness 0.2.2+ native Agent Team (`@deepseek-ai/dsh-agent-team` and `@deepseek-ai/dsh-client-ui-agent-team`). Removing the parallel plugin implementation also eliminates the `sessionQuery.observeSession()` handle leak and 2.5 s polling overhead.
**Migration**: Enable native Agent Team via the model picker's `conversation.input.model.options` toggle and inspect subagent progress using DSH's native Team Board and session views.

### Requirement: Automatic and manual Worker session binding
**Reason**: Superseded by DSH native Agent Team subagent lineage tracking.
**Migration**: Native DSH subagents and teammates are automatically correlated by the host runtime without manual worker binding.

### Requirement: Wide slide-over inspector drawer and main-canvas Mission Control
**Reason**: Superseded by DSH native Agent Team UI (`TeamBoard` and session header subagent views), eliminating the conflicting `z-index: 10000` overlay.
**Migration**: Use DSH's native session header subagent and Team Board surfaces styled by the Liquid Glass skin.

### Requirement: Programmatic native session switching works while team sidebar is open
**Reason**: The plugin no longer replaces the native session list DOM with a custom team sidebar.
**Migration**: Switch sessions directly in DSH's native sidebar session browser.
