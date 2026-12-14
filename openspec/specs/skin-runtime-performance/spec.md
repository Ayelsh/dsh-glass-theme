# skin-runtime-performance Specification

## Purpose

Establishes measurable client, CSS rendering/compositing, bundling, and host I/O performance contracts so the Liquid Glass skin adds negligible overhead during idle operation, conversation streaming, and interactive navigation.

## Requirements

### Requirement: Idle and hidden states incur zero recurring timers or disk writes
While the application is idle or the document is hidden, the skin SHALL NOT run recurring background polling intervals, rewrite stylesheets, re-parse DOM trees, or perform periodic host filesystem writes.

#### Scenario: Conversation sits idle with skin enabled
- **WHEN** a session is open and no user input, host state event, or stylesheet mutation occurs over a 10-second observation window
- **THEN** the skin executes zero stylesheet DOM writes, zero background HTTP polls, zero host filesystem writes, and zero React re-renders of the model picker or stats pill

#### Scenario: Legacy model-menu decorator is absent
- **WHEN** the skin mounts in DSH
- **THEN** no legacy `codexModelSelectMenu` polling timer, global capture click scanner, or `model.css` stylesheet is installed

### Requirement: CSS selector matching, typography, and motion stay fast during LLM streaming
The skin's stylesheets SHALL favor O(1) class selectors over attribute-bucket class selectors for exact class matches, SHALL NOT apply global `text-rendering: optimizeLegibility` or ancestor-walking `:not([class*='_markdown_'] *)` selectors to streaming conversation content, and SHALL restrict continuous animations to compositor-only properties (`transform`, `opacity`).

#### Scenario: Exact host class selectors use native class syntax
- **WHEN** a skin rule targets an exact shipped CSS-module class name
- **THEN** the built stylesheet emits a native `.className` selector (properly escaped when starting with `-` or a digit) instead of `[class~='className']`

#### Scenario: Active conversation streams tokens rapidly
- **WHEN** the assistant streams markdown paragraphs, links, tables, and code blocks while a live session indicator or running divider is visible
- **THEN** no global `optimizeLegibility` or ancestor-scanning markdown exclusion rule runs on streamed nodes, and active indicators animate only `transform` or `opacity` rather than `box-shadow` or `background-position`

#### Scenario: Heavy full-bleed filter blurs are omitted from scrolling surfaces
- **WHEN** a user scrolls the conversation transcript, settings sheet, or workspace list
- **THEN** no full-bleed `filter: blur(...)` ambient pseudo-element or SVG `<feTurbulence>` noise overlay sits behind the scrolling content, and floating overlays use bounded single-layer backdrop blurs

### Requirement: Client controls update reactively with bounded computation
Client components SHALL subscribe to host stores or DOM resize events rather than polling on fixed intervals, SHALL throttle or diff rapid streaming updates before committing React state, and SHALL compute peak/off-peak schedules in O(days) time rather than scanning minute by minute.

#### Scenario: Streaming projections update the collapsed usage pill
- **WHEN** host projections emit multiple updates per animation frame during streaming
- **THEN** the stats component batches reads via `requestAnimationFrame` (or a >= 250 ms throttle) and skips React state updates whenever the displayed pill metrics (or open panel values) are unchanged

#### Scenario: Session changes while the stats panel or model picker is mounted
- **WHEN** the user switches conversations
- **THEN** the picker and stats components re-bind to the new session via host session subscriptions without waiting for a fixed polling interval and release subscriptions from the previous session

#### Scenario: Peak pricing schedule computes next boundary across multi-day holidays
- **WHEN** the model picker computes the next peak/off-peak transition during an 8-day holiday window
- **THEN** the calculation evaluates day-level window boundaries directly in at most 9 iterations rather than scanning up to 11,520 minute steps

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

### Requirement: Host workspace routes use non-blocking async I/O and bounded subprocess concurrency
Hot-path host routes SHALL avoid synchronous filesystem reads and writes on the event loop, SHALL cache resolved CLI configuration and Windows shim targets in memory, SHALL accumulate subprocess stdout via byte buffers rather than repeated string reallocation, and SHALL bound concurrent CLI subprocesses while terminating orphaned child processes on request abort or plugin disposal.

#### Scenario: Multiple workspace requests arrive concurrently
- **WHEN** the workspace panel issues parallel CLI or image proxy requests
- **THEN** resolved command state and shim paths are served from memory cache without per-request `readFileSync`, concurrent subprocesses are bounded by a per-CLI semaphore, and duplicate in-flight probes or image fetches share one execution

#### Scenario: Client aborts a long-running workspace command or plugin unloads
- **WHEN** an in-flight `/ws/run` request disconnects or the plugin host disposes
- **THEN** the associated child process tree is terminated promptly rather than running until timeout
