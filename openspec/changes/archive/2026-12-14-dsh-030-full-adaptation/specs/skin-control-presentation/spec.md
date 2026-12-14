# Spec Delta

## MODIFIED Requirements

### Requirement: Host overlay and chrome sheets honor reduced-transparency and increased-contrast preferences
All floating glass surfaces styled across host overlays, composer cards, conversation floating controls, the floating Session Panel, DockKit floating windows, settings popovers, secondary pages, and lazy-mounted experimental overlays SHALL disable `backdrop-filter` and use opaque surface tokens when `prefers-reduced-transparency: reduce` is active, and SHALL render explicit 1px structural borders when `prefers-contrast: more` is active.

#### Scenario: Host dialogs, menus, composer, and popovers under reduced transparency
- **WHEN** `prefers-reduced-transparency: reduce` is active in either Light or Dark theme
- **THEN** host modals (`AnXs9G_panel`, `YND1Ca_dialog`, `cS6V_W_dialog`, `Wsg8iW_dialog`, `J8V0KW_dialog`, `St8tea_dialog`), menus (`pc3rQa_menu`, `_4xPJAW_surface`, `-4GESq_menu`, `js5r2G_root`), toasts (`IeL-4W_toast`), Session Panel (`_2ImnHa_panel`), DockKit floats (`qBtc6G_float`), composer glass (`GRgSLq_card::before`, `F07MqG_panel`), quote bar (`U4oBDW_bar`), conversation floating controls (`SNx2jG_frame`, `SNx2jG_preview`, `V4vHZW_toBottom`), stat/context popovers (`xXe6ja_panel`, `A6Bq1a_panel`), and any mounted experimental modal/floating layer resolve `backdrop-filter: none` over an opaque surface fill

#### Scenario: Host dialogs, menus, composer, and popovers under increased contrast
- **WHEN** `prefers-contrast: more` is active in either Light or Dark theme
- **THEN** those floating surfaces and interactive pills render an explicit 1px border or inset box-shadow using high-contrast border tokens
