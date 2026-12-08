# Spec Delta

## MODIFIED Requirements

### Requirement: Stylesheet reconciliation reaches a stable state

The skin SHALL maintain one stylesheet per active sheet identifier in the declared order after host styles, inspecting live browser DOM collections (`NodeList` and `HTMLCollection`) as well as array-backed test stubs. Once that state is reached, the skin SHALL stop changing stylesheet nodes until a relevant external change occurs, without running a recurring background polling interval that re-appends settled tags.

#### Scenario: Startup settles without external changes
- **WHEN** the skin has mounted and no external stylesheet changes occur
- **THEN** every active sheet is present exactly once in order and subsequent scheduled checks do not move, replace, or rewrite those stylesheet nodes

#### Scenario: Startup settles in a real browser DOM with `NodeList` children
- **WHEN** the skin mounts in a browser environment where `document.head.childNodes` is a live `NodeList` (not a JS `Array`) and no external stylesheet changes occur
- **THEN** every active sheet is present exactly once in order, `settled()` evaluates to `true`, and zero subsequent stylesheet DOM writes or CSSOM rebuilds occur

#### Scenario: Unrelated head content changes
- **WHEN** non-stylesheet metadata or script nodes are added after the skin's styles
- **THEN** the skin does not move its styles solely because those unrelated nodes are last

#### Scenario: Optional stylesheets mount lazily without disturbing core stability
- **WHEN** an optional sheet (such as workspace or settings CSS) is activated on demand after initial mount
- **THEN** it is inserted in its declared cascade position after host styles and reconciliation immediately returns to a stable zero-write state

### Requirement: Missing styles and replacement heads recover

While the document is visible, the skin SHALL recover removed skin sheets and a replaced document head via mutation observation (falling back to a low-frequency visibility-gated check only when `MutationObserver` is unavailable), retain unique sheet identifiers, and continue handling later host stylesheet additions.

#### Scenario: Skin sheets are removed
- **WHEN** the host removes one or all skin stylesheets while `MutationObserver` is available
- **THEN** the observer detects the removal, restores the missing sheets without duplicates, and stops writing once settled

#### Scenario: The host replaces the head
- **WHEN** the host replaces the document head and later adds another stylesheet to the new head
- **THEN** the skin detects the replacement, restores its active sheets in the new head, and continues preserving its cascade there
