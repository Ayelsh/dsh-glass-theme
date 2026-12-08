# Spec Delta

## MODIFIED Requirements

### Requirement: Confirmation follows the host's current selection

The picker SHALL present a model or effort as selected only when the host's current selection confirms it. An operation returning successfully without a matching current selection SHALL NOT be presented as a confirmed change.

#### Scenario: Command completion precedes current-selection confirmation
- **WHEN** a model change reports successful command completion before the host publishes the requested current selection
- **THEN** the picker does not move the confirmed selection indicator solely because the command completed

#### Scenario: Confirmation does not arrive within the client waiting period
- **WHEN** a command has succeeded but its requested selection is still unconfirmed after eight seconds of waiting for the current-selection update
- **THEN** the picker replaces waiting feedback with an AA-contrasting unconfirmed-status explanation and manual retry in both Light and Dark themes, continues reflecting the host's current selection, and does not cancel or automatically roll back the host command

#### Scenario: The current model uses its default effort
- **WHEN** the host confirms the requested model without an explicit effort but the model declares an effective default effort
- **THEN** the picker compares that default when determining whether the requested effort is confirmed and does not invent a default when none is declared

#### Scenario: A choice from all providers succeeds
- **WHEN** a model selected in the pushed all-providers view is confirmed by the host
- **THEN** if the confirmed model exposes reasoning-effort options the picker pops back to the primary view with focus on the effort control so the user can adjust effort; if the confirmed model declares no effort options the popover closes cleanly and returns focus to the picker trigger

### Requirement: Failed selections remain recoverable

The picker SHALL show an actionable, AA-contrasting failure banner for rejected model or effort changes in both Light and Dark themes, whether returned as a normal result or thrown. The failure SHALL NOT change the confirmed selection indicator, and the user SHALL be able to retry without reopening the picker or losing the current query.

#### Scenario: A command returns a failure result
- **WHEN** the host returns an unsuccessful model-selection result without throwing
- **THEN** the picker shows an AA-contrasting failure banner and retry action, retains the query and pushed all-providers view if open, and continues to reflect the host-confirmed model

#### Scenario: A command throws or rejects
- **WHEN** a model or effort command throws synchronously or rejects asynchronously
- **THEN** pending feedback ends with a visible failure banner and a retry action for that target

#### Scenario: An older operation completes late
- **WHEN** the user has moved to another selection or session before an older operation completes
- **THEN** the older completion cannot dismiss the current view, replace the current operation's feedback, or claim a selection for the new session

#### Scenario: The user has already closed the picker
- **WHEN** the user closes or leaves the picker while a selection is pending and the host later confirms it
- **THEN** the confirmed selection can update normally without reopening the popover or taking focus from the user's current task
