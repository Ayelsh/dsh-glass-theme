# Spec Delta

## REMOVED Requirements

### Requirement: Memory panel shows long-term knowledge
**Reason**: Superseded by DSH 0.2.2+ native session context and Agent Team workflows.
**Migration**: Store project and session instructions using DSH's native instructions and workspace files.

### Requirement: Learning cards support manual and automated post-ticket extraction
**Reason**: Part of the retired self-built team subsystem.
**Migration**: Capture durable knowledge in workspace documentation or DSH native instructions.

### Requirement: Steward handoff checkpoints capture ticket and compaction transitions
**Reason**: Superseded by DSH native session compaction and subagent handoff continuity.
**Migration**: Rely on DSH's native compaction and `subagent_fork` continuation mechanisms.

### Requirement: Chain of Recall panel provides Inline summary and Spill continuation
**Reason**: Part of the retired self-built team subsystem.
**Migration**: Use DSH's native session history, compaction, and subagent delegation.

### Requirement: Side chat answers from a read-only member snapshot without polluting main state
**Reason**: Part of the retired self-built team subsystem.
**Migration**: Communicate with teammates via DSH's native subagent messaging or separate sessions.

### Requirement: Three-way segmented control organizes inspector views
**Reason**: Part of the retired custom team inspector panel.
**Migration**: Use DSH's native Team Board and subagent inspection UI.
