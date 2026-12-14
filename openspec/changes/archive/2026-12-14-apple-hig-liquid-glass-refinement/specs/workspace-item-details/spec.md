# Spec Delta

## ADDED Requirements

### Requirement: Inspector avoids duplicated metadata and workflow dialogs reflect live state cleanly
The work-item inspector SHALL present each metadata field (title, ID, status, owner) once without repeating headers or stacking competing primary filled buttons, SHALL render item-kind badges with AA contrast in both Light and Dark modes, and SHALL highlight the item's current status in `TransitionDialog` while closing or displaying explicit completion feedback after a successful mutation.

#### Scenario: User inspects a work item in Light or Dark theme
- **WHEN** the user opens a TAPD bug, story, or WeCom item in `.lgwsp-inspector`
- **THEN** title, status, owner, and ID appear once in a clean key-value hierarchy, at most one primary filled button appears alongside secondary actions, and item-kind badges achieve >= 4.5:1 contrast in Dark Mode

#### Scenario: User transitions a work item's status
- **WHEN** the user opens `TransitionDialog` for an item currently in status S and selects a new target status
- **THEN** status S is visually highlighted as current before selection, and once the transition succeeds the dialog either closes cleanly or updates its dismissal button to an explicit completion state instead of leaving an open `取消` modal

## MODIFIED Requirements

### Requirement: Inspector header uses honest native chrome without fake browser decorations
The in-page work item inspector (`.lgwsp-inspector`) SHALL present a clean opaque elevated inspector surface (avoiding glass-on-glass card nesting) with a single close affordance and honest interactive controls, and MUST NOT render decorative traffic-light window dots, fake protocol URL bars (`tapd://`, `wecom://`), redundant close buttons, or non-interactive external-link icons.

#### Scenario: Opening a TAPD or WeCom item in the inspector
- **WHEN** the user selects a work item row to open `.lgwsp-inspector`
- **THEN** the inspector renders on an elevated opaque surface with one close control, status/owner actions, `在此开会话`, and real external open button (`在 TAPD 打开` / `在企微打开`) without fake traffic-light dots, fake URL bars, or duplicate `返回列表` + `×` close controls
