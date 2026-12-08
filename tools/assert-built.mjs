/* Assert that the BUILT bundle carries the rules we authored.
 *
 * The jobs-panel hashes churn with every upstream rebuild (foD-wG before
 * 2026-10-23, Ag-ohG since) — when this file fails wholesale on one family,
 * re-derive the prefix from research/shipped-class-map.json, do not delete the
 * assertions.
 *
 * The bundle embeds each sheet as a JSON string, so every newline appears as
 * the two characters `\` + `n` and every quote as `\"`. A regex written against
 * the SOURCE text therefore misses in the bundle — not because the rule is
 * absent, but because the text is escaped. Unescape once, then assert.
 */
import { readFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const built = readFileSync(resolve(here, '..', 'lib', 'client.js'), 'utf8')
const css = built.replace(/\\n/g, '\n').replace(/\\"/g, '"').replace(/\\\\/g, '\\')

const checks = [
  ['jobs: every row line is flat',
    /\.Ag-ohG_rowLine,\s*\.Ag-ohG_rowLineLive\s*\{[^}]*background-color:\s*transparent/],
  ['jobs: live row line is flat (no accent wash)',
    /\.Ag-ohG_rowLineLive[^{]*\{[^}]*background-color:\s*transparent/],
  ['jobs: primary is a text column',
    /\.Ag-ohG_primary\s*\{[^}]*background-color:\s*transparent/],
  ['jobs: live command text is tinted',
    /\.Ag-ohG_rowLineLive\s+\.Ag-ohG_label\s*\{[^}]*color:/],
  ['jobs: state indicator only stops shrinking',
    /\.Ag-ohG_rowDot,\s*\.Ag-ohG_textModeActivity\s*\{[^}]*flex:\s*none/],
  ['jobs: shell radius is the panel radius',
    /\.Ag-ohG_menu\s*\{[^}]*border-radius:\s*var\(--lg-r-lg\)/],
  ['jobs: kind chip is an outline',
    /\.Ag-ohG_kind\s*\{[^}]*background-color:\s*transparent/],
  ['jobs: no 999px capsule survives on a row line',
    /\.Ag-ohG_rowLine(?![^{]*\{[^}]*999px)/],
  /* Quick-provider settings: calm macOS grouped inset lists without glow/sheen/grain/stagger. */
  ['quick: the board uses 14px elevated opaque grouped card',
    /\.lg-settings-group,\s*\.lg-settings-board\s*\{[^}]*border-radius:\s*14px[^}]*background-color:\s*var\(--lg-surface-raised\)/],
  ['quick: the board carries 0.5px inset hairline',
    /\.lg-settings-group,\s*\.lg-settings-board\s*\{[^}]*inset 0 0 0 0?\.5px var\(--lg-hairline\)/],
  ['quick: trailing disclosure chevron meets >= 28px hit target',
    /\.lg-settings-modelDoor\s*\{[^}]*min-width:\s*28px[^}]*min-height:\s*28px/],
  ['quick: plain right-aligned tabular counter 已选 N / 4',
    /className:\s*'lg-settings-count'[\s\S]{0,200}'已选 '/],
  ['quick: model checklist commits immediately via prefs.commit',
    /const commitProviderModels\s*=[\s\S]{0,260}commit\(\{\s*providers:\s*pinned,\s*models\s*\}\)/],
  ['quick: command overrides expose tapdCommand and wecomCommand',
    /tapdCommand[\s\S]{0,240}wecomCommand/],
  ['perf: breathe/sheen/shimmer animate transform/opacity on pseudo-elements',
    /\.wnFoaW_sessionRow \.wnFoaW_dot::after\s*\{[^}]*animation:\s*lg-breathe/],
  ['perf: running divider sheen uses GPU transform pseudo-element',
    /\.V4vHZW_runningDivider::after\s*\{[^}]*animation:\s*lg-sheen/],
  ['perf: skeletons use GPU transform shimmer pseudo-element',
    /\.GAkraW_skeletonBar::after[^{]*\{[^}]*animation:\s*lg-shimmer/],
  ['perf: reduced-motion stops pseudo-element animations',
    /prefers-reduced-motion:\s*reduce\)\s*\{[^@]*?\.V4vHZW_runningDivider,\s*\.V4vHZW_runningDivider::after[\s\S]*?animation:\s*none/],
  ['perf: reduced-transparency clears over-transcript composer and nav blur',
    /prefers-reduced-transparency:\s*reduce\)\s*\{[\s\S]*?\.V4vHZW_toBottom[\s\S]*?backdrop-filter:\s*none/],
  ['perf: motion row transitions omit box-shadow',
    /transition-property:\s*background-color,\s*border-color,\s*color,\s*transform,\s*opacity/],
  ['perf: over-transcript overlays use bounded 14px-16px blur',
    /\.GRgSLq_card::before\s*\{[^}]*backdrop-filter:\s*(?:blur\(1[456]px\)|var\(--lg-blur-popover\))/],
  ['quick: the switch keeps iOS proportions',
    /\.lg-settings-switch\s*\{[^}]*width:\s*34px[^}]*height:\s*20px/],
  ['quick: the knob lands without motion too',
    /prefers-reduced-motion:\s*reduce\)\s*\{[^@]*?\.lg-settings-switch\[data-on='true'\]\s+\.lg-settings-knob\s*\{[^}]*translateX\(14px\)/],
  /* Usage pill: right edge rides the input box's right edge. */
  ['stats: the dock row is stretched and end-aligned',
    /html\[data-lg-stats\]\s+\[data-composer-dock\]\s*\{[^}]*width:\s*100%[^}]*justify-content:\s*flex-end/],
  ['stats: the gap rides the seat, not the dock',
    /marginInlineEnd\s*=\s*Math\.max\(0,\s*Math\.round\(inset\)\)/],
  ['stats: the card is re-found, never cached',
    /const findCard\s*=\s*\(\)\s*=>\s*Array\.prototype\.find\.call\(\s*dock\.parentElement\.children,?\s*\(el\)\s*=>\s*el\s*!==\s*dock\s*&&\s*el\.querySelector\('textarea,\s*\[contenteditable=true\]'\)/],
  ['stats: the panel hangs off the trigger right edge',
    /let left\s*=\s*a\.right\s*-\s*panelWidth;?/],
  ['stats: the panel is measured at layout size, not animated size',
    /const panelWidth\s*=\s*panel\.offsetWidth;?/],
]

let bad = 0
for (const [name, re] of checks) {
  const ok = re.test(css)
  if (!ok) bad++
  console.log(`${ok ? 'ok  ' : 'FAIL'}  ${name}`)
}

/* Negative checks: things that must NOT be in the bundle. */
const forbidden = [
  ['perf: no settings decorative glow or cascading row stagger', /\.lg-settings-glow|@keyframes lg-settings-row-in/],
  ['jobs: no pill-radius row plate', /\.Ag-ohG_rowLine[^{]*\{[^}]*border-radius:\s*999px/],
  ['jobs: no accent fill on a row line', /\.Ag-ohG_rowLineLive[^{]*\{[^}]*--lg-accent-soft/],
  ['perf: no SVG feTurbulence noise filter in bundle', /feTurbulence/],
  ['perf: no full-bleed ambient filter blur pass', /\.lg-settings-glow\s*\{[^}]*filter:\s*blur\(/],
  ['perf: no workspace ambient filter blur pass', /\.lgws-ambient\s*\{[^}]*filter:\s*blur\(/],
  ['perf: no workspace pseudo ambient filter blur pass', /\.lgwsp-workspace-page::before[^{]*\{[^}]*filter:\s*blur\(/],
  ['perf: no non-composited box-shadow keyframes in lg-breathe', /@keyframes lg-breathe\s*\{[^}]*box-shadow/],
  ['perf: no non-composited background-position keyframes in lg-sheen', /@keyframes lg-sheen\s*\{[^}]*background-position/],
  ['perf: no non-composited background-position keyframes in lg-shimmer', /@keyframes lg-shimmer\s*\{[^}]*background-position/],
  ['perf: motion.css row list does not transition box-shadow', /\.V4vHZW_toBottom\s*\{\s*transition-property:\s*[^}]*box-shadow/],
  ['perf: no high-radius blur on over-transcript composer', /\.GRgSLq_card::before\s*\{[^}]*backdrop-filter:\s*blur\((?:1[7-9]|[2-9]\d)px\)/],
]
for (const [name, re] of forbidden) {
  const ok = !re.test(css)
  if (!ok) bad++
  console.log(`${ok ? 'ok  ' : 'FAIL'}  ${name}`)
}

console.log(bad ? `\n${bad} assertion(s) failed` : '\nall built-bundle assertions pass')
process.exit(bad ? 1 : 0)
