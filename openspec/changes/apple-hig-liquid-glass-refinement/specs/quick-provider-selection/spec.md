# Spec Delta

## ADDED Requirements

### Requirement: Main picker search spans all providers and reasoning effort scales to six levels
Typing a query into the model picker's primary search field SHALL search across all available providers (ranking pinned providers first and grouping remaining matches under an "其他供应商" section), and the reasoning-effort control SHALL display an explicit label and adapt cleanly when a model offers up to six effort levels (`off`, `low`, `medium`, `high`, `xhigh`, `max`).

#### Scenario: User searches for an unpinned provider's model from the main picker
- **WHEN** the user pins only one provider, opens the model picker, and types the name of a model belonging to an unpinned provider
- **THEN** matching models from unpinned providers appear directly under an "其他供应商" section without requiring the user to clear search and navigate to the all-providers view first

#### Scenario: Model declares six reasoning effort levels
- **WHEN** the active model exposes six effort levels (`off`, `low`, `medium`, `high`, `xhigh`, `max`)
- **THEN** the labeled reasoning-effort control presents all six options legibly without cramped overlap or horizontal overflow

## MODIFIED Requirements

### Requirement: Quick list is built from selected providers and models

The model picker SHALL show a pinned provider's models in its unfiltered view only when both the provider and the individual model are selected, and SHALL fall back to showing every provider when no provider is selected.

#### Scenario: Provider pinned with all models selected
- **WHEN** a user pins one provider and leaves all of that provider's models selected
- **THEN** the unfiltered picker shows that provider's section with all of its models, and other providers are browsable via the pushed all-providers view or directly searchable via the search input

#### Scenario: Provider pinned with a subset of models
- **WHEN** a user pins a provider and selects only some of its models
- **THEN** the picker shows that provider's section containing exactly the selected models, with the section count matching what is shown

#### Scenario: No provider selected
- **WHEN** a user has not pinned any provider
- **THEN** the picker shows every provider and every model, exactly as it does when the feature is unused

#### Scenario: Provider pinned but every model deselected
- **WHEN** a pinned provider has had every one of its models explicitly deselected
- **THEN** that provider does not appear in the quick list, and the remaining pinned providers are shown

### Requirement: Settings page configures providers and their models

The settings page SHALL let a user enable or disable a provider with a native grouped row layout placing the disclosure chevron on the trailing edge, and SHALL let the user open a provider's model checklist where checkbox toggles apply and persist immediately without a separate draft-save step.

#### Scenario: Opening a provider's model list
- **WHEN** the user activates a provider's trailing disclosure affordance on the settings page
- **THEN** the page transitions to that provider's models with their current selection and a back affordance to return to the provider list

#### Scenario: Choosing models
- **WHEN** the user checks or unchecks a model in that view
- **THEN** the change is committed immediately to host settings and the local mirror, and returning to the provider list preserves all toggled choices and reflects the updated model count

#### Scenario: Provider is not enabled
- **WHEN** a provider is disabled
- **THEN** its model list is not reachable, and enabling it again shows the previously chosen models

#### Scenario: Provider offers no models
- **WHEN** a provider's model list is empty or not yet loaded
- **THEN** the page states that no models are available for it instead of showing an empty list with no explanation
