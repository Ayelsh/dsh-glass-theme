# Spec Delta

## ADDED Requirements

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
