# Spec Delta

## MODIFIED Requirements

### Requirement: Build output is minified and optional page stylesheets load lazily
The build pipeline SHALL emit minified client JavaScript and CSS, exclude unused upstream assets and dead host modules from the shipped package, and inject optional full-page and experimental stylesheets (`workspace.css`, `settings.css`, `settings-section.css`, `pages.css`, `experimental.css`) only when their corresponding surfaces are enabled or rendered.

#### Scenario: Cold startup loads only core chat stylesheets
- **WHEN** the application starts on the conversation view without opening Settings, Workspace, secondary pages, or any experimental UI surface
- **THEN** only the core chat and overlay stylesheet payload is injected into `<head>`, and optional page or experimental sheets (`workspace.css`, `settings.css`, `settings-section.css`, `pages.css`, `experimental.css`) remain absent until their views activate

#### Scenario: Experimental stylesheet injects on first mount of any experimental UI surface
- **WHEN** a DSH 0.3.0+ experimental surface (such as Forge, LiveShare, Voice Input, CoT Translation, Experimental Stats, Session Inspector, Slot Inspector, CUA, App Cast, or Office Preview) appears in the DOM
- **THEN** the skin injects `dsh-glass-theme/experimental.css` once in declared cascade order without introducing recurring polling timers or disturbing settled core stylesheets

#### Scenario: Shipped package omits unused legacy assets and dead host routes
- **WHEN** `tools/build.mjs` produces `lib/`
- **THEN** unused upstream fonts, `.br` reference assets, legacy catalog JSON files, and unreferenced legacy host routes/modules are absent from `lib/` and the host router
