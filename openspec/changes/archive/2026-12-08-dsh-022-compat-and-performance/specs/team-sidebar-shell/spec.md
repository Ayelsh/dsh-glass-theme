# Spec Delta

## REMOVED Requirements

### Requirement: Team mode is user-controlled
**Reason**: The plugin's custom team sidebar and settings toggle are removed in favor of DSH 0.2.2+ native Agent Team (`@deepseek-ai/dsh-agent-team`).
**Migration**: Enable or disable native Agent Team using the host toggle exposed inside the model picker (`conversation.input.model.options`).

### Requirement: Team panel lives in the sidebar region
**Reason**: The plugin no longer mounts a custom team panel into `sidebar.workspaces` or `sidebar.footer.action`.
**Migration**: Use DSH's native sidebar session browser and native Team Board.

### Requirement: Team panel stows by default
**Reason**: The custom team panel is removed entirely.
**Migration**: DSH's native sidebar displays sessions by default without custom stow controls.

### Requirement: Stow swaps content back to the browser
**Reason**: The custom team panel is removed entirely.
**Migration**: No swap toggle is needed; the native session browser remains visible.

### Requirement: Glass presentation binds to skin tokens
**Reason**: `src/css/team.css` (along with its unscoped `button:active` leak and `@keyframes lg-pulse` collision) is removed; Liquid Glass styling is instead applied directly to DSH's native `dsh-client-ui-agent-team` classes under `dsh-host-compatibility`.
**Migration**: Native DSH Agent Team surfaces inherit Liquid Glass tokens and styles automatically.

### Requirement: Team registration failure stays contained
**Reason**: Custom team registration is removed from `src/client.js`.
**Migration**: Native Agent Team lifecycle is managed by DeepSeek Harness itself.
