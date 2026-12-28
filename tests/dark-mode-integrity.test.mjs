import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { createServer } from 'node:http'
import { dirname, resolve } from 'node:path'
import { describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'
import { launch } from '../tools/cdp.mjs'
import { stripCssComments } from '../tools/css-selectors.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '..')
const cssDir = resolve(root, 'src', 'css')

const SHEET_ORDER = [
  'tokens.css',
  'base.css',
  'shell.css',
  'sidebar.css',
  'conversation.css',
  'composer.css',
  'overlays.css',
  'picker.css',
  'stats.css',
  'widgets.css',
  'motion.css',
  'settings-section.css',
  'settings.css',
  'pages.css',
  'workspace.css',
  'experimental.css',
]

function getOrderedCssFiles() {
  const disk = readdirSync(cssDir).filter((f) => f.endsWith('.css')).sort()
  const ordered = SHEET_ORDER.filter((f) => disk.includes(f))
  for (const f of disk) {
    if (!ordered.includes(f)) ordered.push(f)
  }
  return ordered
}

/**
 * Check brace, comment, and string balance for a single CSS source string.
 * Properly ignores comments and quoted strings (including backslash escapes)
 * while tracking exact 1-indexed line numbers for every error.
 */
function checkCssSyntaxBalance(css) {
  const errors = []
  let balance = 0
  let line = 1
  let i = 0
  const n = css.length

  while (i < n) {
    const ch = css[i]
    if (ch === '\n') {
      line++
      i++
      continue
    }

    if (ch === '/' && css[i + 1] === '*') {
      const startLine = line
      i += 2
      let closed = false
      while (i < n) {
        if (css[i] === '\n') line++
        if (css[i] === '*' && css[i + 1] === '/') {
          i += 2
          closed = true
          break
        }
        i++
      }
      if (!closed) {
        errors.push(`unclosed comment starting at line ${startLine}`)
      }
      continue
    }

    if (ch === '"' || ch === "'") {
      const q = ch
      const startLine = line
      i++
      let closed = false
      while (i < n) {
        const c = css[i]
        if (c === '\\') {
          if (css[i + 1] === '\n') line++
          i += 2
          continue
        }
        if (c === '\n') line++
        if (c === q) {
          i++
          closed = true
          break
        }
        i++
      }
      if (!closed) {
        errors.push(`unterminated string literal starting at line ${startLine}`)
      }
      continue
    }

    if (ch === '{') {
      balance++
    } else if (ch === '}') {
      balance--
      if (balance < 0) {
        errors.push(`stray closing brace '}' at line ${line}`)
        balance = 0
      }
    }
    i++
  }

  if (balance > 0) {
    errors.push(`${balance} unclosed '{' block(s) at EOF`)
  }
  return errors
}

function collectCustomPropertyInventory(files) {
  const defined = new Map()
  const referenced = new Map()

  for (const file of files) {
    const stripped = stripCssComments(readFileSync(resolve(cssDir, file), 'utf8'))
    for (const m of stripped.matchAll(/(--(?:lg|lgws|dsw)[a-zA-Z0-9_-]*)\s*:/g)) {
      const name = m[1]
      if (!defined.has(name)) defined.set(name, new Set())
      defined.get(name).add(file)
    }
    for (const m of stripped.matchAll(/var\(\s*(--(?:lg|lgws|dsw)[a-zA-Z0-9_-]*)/g)) {
      const name = m[1]
      if (!referenced.has(name)) referenced.set(name, new Set())
      referenced.get(name).add(file)
    }
  }
  return { defined, referenced }
}

/**
 * Parse a computed CSS color string (`rgb(...)`, `rgba(...)`, or CSS Color 4
 * `color(srgb r g b / a)`) into `{ r, g, b, a }` with RGB in [0, 255] and a in [0, 1].
 */
function parseColor(raw) {
  if (!raw || raw === 'transparent') return { r: 0, g: 0, b: 0, a: 0 }
  const s = raw.trim()

  const srgb = /^color\(\s*srgb\s+([\d.eE+-]+)\s+([\d.eE+-]+)\s+([\d.eE+-]+)(?:\s*\/\s*([\d.eE+-]+%?))?\s*\)$/.exec(s)
  if (srgb) {
    const aRaw = srgb[4]
    const a = aRaw === undefined ? 1 : aRaw.endsWith('%') ? parseFloat(aRaw) / 100 : parseFloat(aRaw)
    return {
      r: Math.max(0, Math.min(255, parseFloat(srgb[1]) * 255)),
      g: Math.max(0, Math.min(255, parseFloat(srgb[2]) * 255)),
      b: Math.max(0, Math.min(255, parseFloat(srgb[3]) * 255)),
      a: Math.max(0, Math.min(1, a)),
    }
  }

  const rgb = /^rgba?\(([^)]+)\)$/.exec(s)
  if (rgb) {
    const inner = rgb[1].trim()
    let parts
    let a = 1
    if (inner.includes('/')) {
      const [lhs, rhs] = inner.split('/')
      parts = lhs.trim().split(/\s+/).map(parseFloat)
      const aStr = rhs.trim()
      a = aStr.endsWith('%') ? parseFloat(aStr) / 100 : parseFloat(aStr)
    } else {
      parts = inner.split(/[\s,]+/).filter(Boolean).map(parseFloat)
      if (parts.length >= 4) a = parts[3]
    }
    return {
      r: Math.max(0, Math.min(255, parts[0])),
      g: Math.max(0, Math.min(255, parts[1])),
      b: Math.max(0, Math.min(255, parts[2])),
      a: Math.max(0, Math.min(1, a)),
    }
  }

  throw new Error(`Unsupported computed color format: ${raw}`)
}

function compositeOver(fg, bg) {
  const a = fg.a
  return {
    r: fg.r * a + bg.r * (1 - a),
    g: fg.g * a + bg.g * (1 - a),
    b: fg.b * a + bg.b * (1 - a),
    a: 1,
  }
}

function relativeLuminance({ r, g, b }) {
  const lin = (v) => {
    const c = v / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}

function contrastRatio(c1, c2) {
  const l1 = relativeLuminance(c1)
  const l2 = relativeLuminance(c2)
  const lighter = Math.max(l1, l2)
  const darker = Math.min(l1, l2)
  return (lighter + 0.05) / (darker + 0.05)
}

function rgbDistance(c1, c2) {
  return Math.hypot(c1.r - c2.r, c1.g - c2.g, c1.b - c2.b)
}

function assertContrastAA(label, fgColor, bgColor, min = 4.5) {
  const effectiveFg = compositeOver(fgColor, bgColor)
  const ratio = contrastRatio(effectiveFg, bgColor)
  assert.ok(
    ratio >= min,
    `${label}: contrast ${ratio.toFixed(2)}:1 is below ${min}:1 (fg=${JSON.stringify(fgColor)}, bg=${JSON.stringify(bgColor)})`,
  )
  return ratio
}

async function withTestPage(html, fn) {
  const server = createServer((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', Connection: 'close' })
    res.end(html)
  })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  const { port } = server.address()

  const browser = await launch({ headless: true, width: 1440, height: 960 })
  try {
    const page = await browser.newPage()
    await page.goto(`http://127.0.0.1:${port}/`, { settleMs: 160 })
    return await fn(page)
  } finally {
    await browser.close()
    server.closeAllConnections?.()
    await new Promise((r) => server.close(r))
  }
}

describe('Dark Mode CSS integrity, token resolution, darwin precedence, and WCAG AA contrast (Task 3.3)', () => {
  it('all src/css/*.css files have balanced braces, comments, and strings; src/stats.js uses token for tool chart tint', () => {
    const files = getOrderedCssFiles()
    assert.ok(files.length >= 16, `expected at least 16 CSS sheets, found ${files.length}`)

    const allErrors = []
    for (const file of files) {
      const css = readFileSync(resolve(cssDir, file), 'utf8')
      const errs = checkCssSyntaxBalance(css)
      for (const e of errs) allErrors.push(`${file}: ${e}`)
    }
    assert.deepEqual(allErrors, [], `CSS syntax/brace balance failures:\n${allErrors.join('\n')}`)

    const statsJs = readFileSync(resolve(root, 'src', 'stats.js'), 'utf8')
    assert.equal(statsJs.includes('#a78bfa'), false, 'src/stats.js must not hardcode #a78bfa')
    assert.ok(
      statsJs.includes('var(--dsw-alias-chart-tools)'),
      'src/stats.js must reference var(--dsw-alias-chart-tools)',
    )
  })

  it('zero undefined --lg-*, --lgws*, and --dsw-* references across all src/css/*.css (static + Light/Dark Chromium)', async () => {
    const files = getOrderedCssFiles()
    const { defined, referenced } = collectCustomPropertyInventory(files)

    const staticMissing = []
    for (const [name, usedIn] of [...referenced.entries()].sort()) {
      if (!defined.has(name)) {
        staticMissing.push(`${name} (used in: ${[...usedIn].join(', ')})`)
      }
    }
    assert.deepEqual(
      staticMissing,
      [],
      `Undefined custom properties referenced in src/css/*.css:\n${staticMissing.join('\n')}`,
    )

    const combinedCss = files.map((f) => readFileSync(resolve(cssDir, f), 'utf8')).join('\n')
    const refNames = [...referenced.keys()].sort()

    const html = `<!doctype html>
<html>
  <head>
    <meta charset="utf-8">
    <style>${combinedCss}</style>
  </head>
  <body>
    <div id="probe-frame" class="mP3x-q_frame"></div>
    <div id="probe-menu" class="pc3rQa_menu _4xPJAW_surface"></div>
    <div id="probe-md" class="_markdown_probe"></div>
    <div id="probe-ws" class="lgws-page"></div>
  </body>
</html>`

    const unresolved = await withTestPage(html, async (page) => {
      return await page.evaluate(`(() => {
        const names = ${JSON.stringify(refNames)};
        const probes = [
          document.body,
          document.getElementById('probe-ws'),
          document.getElementById('probe-frame'),
          document.getElementById('probe-menu'),
          document.getElementById('probe-md'),
        ];

        const checkMode = (mode) => {
          const bad = [];
          const styles = probes.map((el) => getComputedStyle(el));
          for (const name of names) {
            const ok = styles.some((cs) => cs.getPropertyValue(name).trim() !== '');
            if (!ok) bad.push(mode + ': ' + name);
          }
          return bad;
        };

        const lightBad = checkMode('light');
        document.body.setAttribute('data-ds-dark-theme', '');
        const darkBad = checkMode('dark');
        document.body.removeAttribute('data-ds-dark-theme');
        return [...lightBad, ...darkBad];
      })()`)
    })

    assert.deepEqual(
      unresolved,
      [],
      `Custom properties that did not resolve in Chromium:\n${unresolved.join('\n')}`,
    )
  })

  it('macOS html[data-platform="darwin"] body[data-ds-dark-theme] overrides simulated host darwin rules', async () => {
    const tokensCss = readFileSync(resolve(cssDir, 'tokens.css'), 'utf8')

    // Simulated shipped DSH host darwin dark rules (loaded before plugin CSS).
    const hostDarwinCss = `
      html[data-platform="darwin"] body {
        --dsw-specific-menu: #f8f9faf0;
        --dsw-specific-sidebar-glass-fill: #ffffff8c;
        --dsw-specific-sidebar-glass-hover: #ffffff4d;
        --dsw-specific-sidebar-glass-collapsed-fill: transparent;
        --dsw-specific-sidebar-glass-collapsed-hover: #00000010;
      }
      html[data-platform="darwin"] body[data-ds-dark-theme] {
        --dsw-specific-menu: #303136f0;
        --dsw-specific-sidebar-glass-fill: #ffffff26;
        --dsw-specific-sidebar-glass-hover: #fff3;
        --dsw-specific-sidebar-glass-collapsed-fill: #ffffff26;
        --dsw-specific-sidebar-glass-collapsed-hover: #fff3;
      }
    `

    const html = `<!doctype html>
<html>
  <head>
    <meta charset="utf-8">
    <style id="host-darwin">${hostDarwinCss}</style>
    <style id="skin-tokens">${tokensCss}</style>
  </head>
  <body data-ds-dark-theme></body>
</html>`

    const res = await withTestPage(html, async (page) => {
      return await page.evaluate(`(() => {
        const keys = [
          '--dsw-specific-menu',
          '--dsw-specific-sidebar-glass-fill',
          '--dsw-specific-sidebar-glass-hover',
          '--dsw-specific-sidebar-glass-collapsed-fill',
          '--dsw-specific-sidebar-glass-collapsed-hover',
        ];
        const read = () => {
          const cs = getComputedStyle(document.body);
          const out = {};
          for (const k of keys) out[k] = cs.getPropertyValue(k).trim();
          return out;
        };
        const standardDark = read();
        document.documentElement.setAttribute('data-platform', 'darwin');
        const darwinDark = read();
        return { standardDark, darwinDark };
      })()`)
    })

    const forbiddenHostValues = new Set(['#303136f0', '#ffffff26', '#fff3'])
    for (const key of Object.keys(res.standardDark)) {
      assert.ok(res.darwinDark[key], `darwin dark ${key} must resolve to a non-empty value`)
      assert.equal(
        forbiddenHostValues.has(res.darwinDark[key].toLowerCase()),
        false,
        `darwin dark ${key} was overwritten by host value (${res.darwinDark[key]})`,
      )
      assert.equal(
        res.darwinDark[key],
        res.standardDark[key],
        `darwin dark ${key} (${res.darwinDark[key]}) should match skin dark token (${res.standardDark[key]})`,
      )
    }
  })

  it('Dark Mode keeps --dsw-specific-sidebar-fill and .mP3x-q_sidebarCol transparent against host dark rules (Windows titleBarOverlay + gutters)', async () => {
    const tokensCss = readFileSync(resolve(cssDir, 'tokens.css'), 'utf8')
    const shellCss = readFileSync(resolve(cssDir, 'shell.css'), 'utf8')

    // Simulated shipped DSH host dark rules (dsh-client-ui-theme + AppFrame.module.css).
    const hostCss = `
      body[data-ds-dark-theme] {
        --dsw-static-neutral-bluish-900: rgb(27, 27, 28);
        --dsw-specific-sidebar-fill: var(--dsw-static-neutral-bluish-900);
      }
      [data-windows-titlebar] .mP3x-q_frame {
        background: var(--dsw-specific-sidebar-fill);
      }
      .mP3x-q_sidebarCol {
        background: var(--dsw-specific-sidebar-fill);
      }
    `

    const html = `<!doctype html>
<html data-windows-titlebar>
  <head>
    <meta charset="utf-8">
    <style id="host-chrome">${hostCss}</style>
    <style id="skin-tokens">${tokensCss}</style>
    <style id="skin-shell">${shellCss}</style>
  </head>
  <body data-ds-dark-theme>
    <div id="frame" class="mP3x-q_frame">
      <div id="sidebar-col" class="mP3x-q_sidebarCol"></div>
    </div>
    <span id="wco-probe" style="background-color: var(--dsw-specific-sidebar-fill)"></span>
  </body>
</html>`

    const res = await withTestPage(html, async (page) => {
      return await page.evaluate(`(() => {
        const read = () => ({
          token: getComputedStyle(document.body).getPropertyValue('--dsw-specific-sidebar-fill').trim(),
          frameBg: getComputedStyle(document.getElementById('frame')).backgroundColor,
          sidebarColBg: getComputedStyle(document.getElementById('sidebar-col')).backgroundColor,
          wcoProbeBg: getComputedStyle(document.getElementById('wco-probe')).backgroundColor,
        });
        const winDark = read();
        document.documentElement.setAttribute('data-platform', 'darwin');
        const darwinDarkToken = getComputedStyle(document.body).getPropertyValue('--dsw-specific-sidebar-fill').trim();
        return { winDark, darwinDarkToken };
      })()`)
    })

    assert.equal(res.winDark.token, 'transparent', 'Dark --dsw-specific-sidebar-fill must stay transparent')
    assert.equal(res.darwinDarkToken, 'transparent', 'Darwin dark --dsw-specific-sidebar-fill must stay transparent')
    assert.equal(parseColor(res.winDark.frameBg).a, 0, `.mP3x-q_frame background must be transparent (got ${res.winDark.frameBg})`)
    assert.equal(parseColor(res.winDark.sidebarColBg).a, 0, `.mP3x-q_sidebarCol background must be transparent (got ${res.winDark.sidebarColBg})`)
    assert.equal(parseColor(res.winDark.wcoProbeBg).a, 0, `Windows titleBarOverlay probe must resolve to transparent rgba(0, 0, 0, 0) (got ${res.winDark.wcoProbeBg})`)
  })

  it('PluginManager .V7pFBG_page stays full-width under CSS size containment and never clips .V7pFBG_myWorkspace', async () => {
    const tokensCss = readFileSync(resolve(cssDir, 'tokens.css'), 'utf8')
    const settingsCss = readFileSync(resolve(cssDir, 'settings.css'), 'utf8')

    // Simulated shipped DSH 0.4.0 PluginManagerPage.module.css rules.
    const hostPluginCss = `
      html, body { margin: 0; height: 100%; }
      .mP3x-q_mainPanel { display: flex; flex-direction: column; width: 1200px; height: 700px; }
      .V7pFBG_page {
        --plugin-page-inset: clamp(24px, 4vw, 48px);
        --plugin-page-content-max: 960px;
        box-sizing: border-box;
        height: 100%;
        padding: 0 var(--plugin-page-inset);
        flex-direction: column;
        align-items: center;
        display: flex;
        container: V7pFBG_plugin-page / size;
      }
      .V7pFBG_page > * { width: 100%; max-width: var(--plugin-page-content-max); flex: none; }
      .V7pFBG_page > .V7pFBG_pageBody {
        min-height: 0;
        width: calc(100% + 2 * var(--plugin-page-inset));
        max-width: none;
        margin-inline: calc(-1 * var(--plugin-page-inset));
        box-sizing: border-box;
        flex: 1;
        display: flex;
        flex-direction: column;
        align-items: center;
        overflow: hidden auto;
      }
      .V7pFBG_page > .V7pFBG_pageBody:has(> .V7pFBG_myWorkspace) {
        --plugin-header-compact-height: 52px;
        align-items: flex-start;
        padding: 0;
      }
      .V7pFBG_pageBody > .V7pFBG_pageBar.V7pFBG_pageBarWorkspace {
        width: calc(100cqw + 2 * var(--plugin-page-inset));
        max-width: none;
        margin-inline: 0;
        height: 52px;
      }
      .V7pFBG_pageBody > .V7pFBG_myWorkspace {
        width: calc(100cqw + 2 * var(--plugin-page-inset));
        max-width: none;
        display: grid;
        grid-template-columns: 228px minmax(0, 1fr);
      }
    `

    const html = `<!doctype html>
<html>
  <head>
    <meta charset="utf-8">
    <style id="host-plugins">${hostPluginCss}</style>
    <style id="skin-tokens">${tokensCss}</style>
    <style id="skin-settings">${settingsCss}</style>
  </head>
  <body data-ds-dark-theme>
    <div id="main" class="mP3x-q_mainPanel">
      <div id="page" class="V7pFBG_page">
        <div id="body" class="V7pFBG_pageBody">
          <div id="bar" class="V7pFBG_pageBar V7pFBG_pageBarWorkspace"></div>
          <div id="ws" class="V7pFBG_myWorkspace">
            <div id="nav"></div>
            <div id="content"></div>
          </div>
        </div>
      </div>
    </div>
  </body>
</html>`

    const res = await withTestPage(html, async (page) => {
      return await page.evaluate(`(() => {
        const w = (id) => Math.round(document.getElementById(id).getBoundingClientRect().width);
        const h = (id) => Math.round(document.getElementById(id).getBoundingClientRect().height);
        return {
          mainW: w('main'),
          pageW: w('page'),
          pageH: h('page'),
          mainH: h('main'),
          bodyW: w('body'),
          barW: w('bar'),
          wsW: w('ws'),
          contentW: w('content'),
          contentMax: getComputedStyle(document.getElementById('page')).getPropertyValue('--plugin-page-content-max').trim(),
        };
      })()`)
    })

    assert.equal(res.pageW, res.mainW, `.V7pFBG_page must span full panel width (got ${res.pageW} vs ${res.mainW})`)
    assert.equal(res.pageH, res.mainH, `.V7pFBG_page must span full panel height without extra bottom padding (got ${res.pageH} vs ${res.mainH})`)
    assert.equal(res.bodyW, res.mainW, `.V7pFBG_pageBody must span full panel width (got ${res.bodyW} vs ${res.mainW})`)
    assert.equal(res.barW, res.mainW, `.V7pFBG_pageBarWorkspace must span full panel width (got ${res.barW} vs ${res.mainW})`)
    assert.equal(res.wsW, res.mainW, `.V7pFBG_myWorkspace must span full panel width (got ${res.wsW} vs ${res.mainW})`)
    assert.equal(res.contentW, res.mainW - 228, `detail column must fill remaining width (got ${res.contentW})`)
    assert.equal(res.contentMax, '1000px', 'inner content max measure should remain 1000px')
  })

  it('Dark Mode WCAG AA (>= 4.5:1) contrast, control separation, compact header tabs, dark webview, and straight attention bar', async () => {
    const files = getOrderedCssFiles()
    const combinedCss = files.map((f) => readFileSync(resolve(cssDir, f), 'utf8')).join('\n')

    // Authentic shipped host rules for .an3WzG_* header tabs, .Wsg8iW_brokenBadge, and .bZwPEG_* webview.
    const hostFixtureCss = `
      .an3WzG_header { box-sizing:border-box; border-bottom:.5px solid var(--dsw-alias-border-l3); flex:none; grid-template-columns:auto minmax(0,1fr); min-height:76px; padding:10px 28px 0 20px; display:grid; width:1200px; }
      .an3WzG_tabs { z-index:1; box-sizing:border-box; flex-wrap:wrap; grid-column:1/-1; align-items:flex-start; gap:16px 20px; width:100%; min-width:0; margin-top:10px; padding-left:8px; display:flex; position:relative; }
      .an3WzG_viewTabs { flex-wrap:wrap; gap:32px; min-width:0; min-height:25px; display:flex; }
      .an3WzG_tab { --dsh-tab-hit-inline:10px; box-sizing:border-box; min-height:35px; margin:-10px calc(-1 * var(--dsh-tab-hit-inline)) 0; padding:10px var(--dsh-tab-hit-inline) 9px; color:var(--dsw-alias-label-tertiary); cursor:pointer; background:0 0; border:none; font-size:13px; font-weight:500; line-height:16px; position:relative; }
      .an3WzG_tab:after { content:""; right:var(--dsh-tab-hit-inline); bottom:-1px; left:var(--dsh-tab-hit-inline); background:0 0; border-radius:2px; height:2px; position:absolute; }
      .an3WzG_tabActive { color:var(--dsw-alias-state-business-primary); }
      .an3WzG_tabActive:after { background:var(--dsw-alias-state-business-primary); }
      .Wsg8iW_brokenBadge { white-space:nowrap; background:var(--dsw-alias-state-error-primary); color:var(--dsw-alias-bg-layer-3); border-radius:999px; padding:1px 8px; font-size:11px; font-weight:500; line-height:17px; }
      .bZwPEG_viewport { flex:auto; min-width:0; min-height:0; display:flex; }
      .bZwPEG_webview { border:0; flex:auto; width:100%; min-width:0; height:100%; min-height:0; display:flex; }
    `

    const html = `<!doctype html>
<html>
  <head>
    <meta charset="utf-8">
    <style id="host-fixture">${hostFixtureCss}</style>
    <style id="skin-all">${combinedCss}</style>
    <style>
      #swatches { position: relative; }
      .sw-floor { background-color: var(--lg-ambient-floor); }
      .sw-surface { background-color: var(--lg-surface); }
      .sw-raised { background-color: var(--lg-surface-raised); }
      .sw-sunken { background-color: var(--lg-surface-sunken); }
      .sw-glass-1 { background-color: var(--lg-glass-1); }
      .sw-glass-2 { background-color: var(--lg-glass-2); }
      .sw-glass-3 { background-color: var(--lg-glass-3); }
      .sw-accent-fill { background-color: var(--lg-accent-fill); color: #ffffff; }
      .sw-accent-fill-hover { background-color: var(--lg-accent-fill-hover); color: #ffffff; }
      .sw-accent-sel { background-color: var(--lg-accent-soft); color: var(--lg-accent); }
      .sw-label-primary { color: var(--dsw-alias-label-primary); }
      .sw-label-secondary { color: var(--dsw-alias-label-secondary); }
      .sw-label-tertiary { color: var(--dsw-alias-label-tertiary); }
      .sw-label-caption { color: var(--dsw-alias-label-caption); }
      .sw-badge-success { background-color: var(--lg-state-success-soft); color: var(--lg-state-success); }
      .sw-badge-warn { background-color: var(--lg-state-warn-soft); color: var(--lg-state-warn); }
      .sw-badge-error { background-color: var(--lg-state-error-soft); color: var(--lg-state-error); }
      .sw-badge-teal { background-color: var(--lg-state-teal-soft); color: var(--lg-state-teal); }
      .sw-control-bg { background-color: var(--lg-control-bg); }
      .sw-control-track { background-color: var(--lg-control-track); }
      .sw-hover { background-color: var(--lg-hover); }
    </style>
  </head>
  <body data-ds-dark-theme>
    <div id="swatches">
      <div id="sw-floor" class="sw-floor"></div>
      <div id="sw-surface" class="sw-surface"></div>
      <div id="sw-raised" class="sw-raised"></div>
      <div id="sw-sunken" class="sw-sunken"></div>
      <div id="sw-glass-1" class="sw-glass-1"></div>
      <div id="sw-glass-2" class="sw-glass-2"></div>
      <div id="sw-glass-3" class="sw-glass-3"></div>
      <div id="sw-accent-fill" class="sw-accent-fill">Send</div>
      <div id="sw-accent-fill-hover" class="sw-accent-fill-hover">Send</div>
      <div id="sw-accent-sel" class="sw-accent-sel">Active</div>
      <div id="sw-label-primary" class="sw-label-primary">Primary</div>
      <div id="sw-label-secondary" class="sw-label-secondary">Secondary</div>
      <div id="sw-label-tertiary" class="sw-label-tertiary">Tertiary</div>
      <div id="sw-label-caption" class="sw-label-caption">Caption</div>
      <div id="sw-badge-success" class="sw-badge-success">Success</div>
      <div id="sw-badge-warn" class="sw-badge-warn">Warn</div>
      <div id="sw-badge-error" class="sw-badge-error">Error</div>
      <div id="sw-badge-teal" class="sw-badge-teal">Teal</div>
      <div id="sw-control-bg" class="sw-control-bg"></div>
      <div id="sw-control-track" class="sw-control-track"></div>
      <div id="sw-hover" class="sw-hover"></div>
    </div>

    <!-- Header tabs geometry fixture -->
    <div id="hdr" class="an3WzG_header">
      <div id="tabs" class="an3WzG_tabs">
        <div id="view-tabs" class="an3WzG_viewTabs">
          <button id="tab-active" class="an3WzG_tab an3WzG_tabActive" type="button"><span class="an3WzG_tabLabel">对话</span></button>
          <button id="tab-2" class="an3WzG_tab" type="button"><span class="an3WzG_tabLabel">轨迹</span></button>
          <button id="tab-3" class="an3WzG_tab" type="button"><span class="an3WzG_tabLabel">上下文</span></button>
        </div>
      </div>
    </div>

    <!-- Composer CTAs -->
    <div class="GRgSLq_card">
      <button id="cta-send" class="GRgSLq_primary" type="button">发送</button>
      <button id="cta-send-disabled" class="GRgSLq_primary" type="button" disabled>发送</button>
    </div>

    <!-- Sidebar active selection -->
    <div class="wtg9ga_panelList">
      <div id="sidebar-active" class="wtg9ga_panelEntryActive">
        <button id="sidebar-active-row" class="wtg9ga_panelRow" type="button">工作空间</button>
      </div>
    </div>

    <!-- Settings controls & broken badge -->
    <div class="lg-settings">
      <div id="settings-group" class="lg-settings-group">
        <div class="lg-settings-row">
          <input id="settings-input" class="lg-settings-cmdInput" value="tapd" placeholder="tapd" />
          <button id="settings-switch-off" class="lg-settings-switch" data-on="false" type="button"><span class="lg-settings-knob"></span></button>
          <button id="settings-switch-on" class="lg-settings-switch" data-on="true" type="button"><span class="lg-settings-knob"></span></button>
        </div>
      </div>
    </div>
    <span id="broken-badge" class="Wsg8iW_brokenBadge">Broken</span>
    <button id="pages-cta" class="jrmgQW_primaryButton" type="button">Add Provider</button>

    <!-- Floating glass sheen & widgets -->
    <div id="picker-card" class="lg-picker-card"></div>
    <div id="stats-panel" class="lg-stats-panel"></div>
    <div id="snx-frame" class="SNx2jG_frame"></div>
    <div id="snx-preview" class="SNx2jG_preview"></div>
    <div id="notif-card" class="_2krJUq_card">Notification</div>
    <div id="webview-vp" class="bZwPEG_viewport">
      <div id="webview-el" class="bZwPEG_webview"></div>
    </div>

    <!-- Workspace attention bar, selected row, inset fields -->
    <div class="lgws-page">
      <div class="lgwsp-workspace-shell lgwsp-has-inspector">
        <div class="lgwsp-workspace-main">
          <input id="ws-search" class="lgwsp-list-search" value="bug" />
          <div id="ws-list" class="lgwsp-item-list">
            <div id="ws-attn-row" class="lgwsp-item-row lgwsp-is-attention">
              <div class="lgwsp-item-title">Attention Item</div>
            </div>
            <div id="ws-sel-row" class="lgwsp-item-row lgwsp-is-selected">
              <div id="ws-sel-title" class="lgwsp-item-title">Selected Item</div>
            </div>
          </div>
          <button id="ws-cta" class="lgws-buttonPrimary" type="button">流转状态</button>
        </div>
        <div id="ws-inspector" class="lgwsp-inspector">
          <div id="ws-detail-field" class="lgwsp-detail-field">
            <div class="lgwsp-detail-field-label">当前状态</div>
            <div class="lgwsp-detail-field-value">已修复</div>
          </div>
        </div>
      </div>
    </div>
  </body>
</html>`

    const data = await withTestPage(html, async (page) => {
      return await page.evaluate(`(() => {
        const bg = (id) => getComputedStyle(document.getElementById(id)).backgroundColor;
        const fg = (id) => getComputedStyle(document.getElementById(id)).color;
        const cs = (id, pseudo) => getComputedStyle(document.getElementById(id), pseudo);

        const hdrRect = document.getElementById('hdr').getBoundingClientRect();
        const tabsRect = document.getElementById('tabs').getBoundingClientRect();
        const viewTabsRect = document.getElementById('view-tabs').getBoundingClientRect();
        const tabActiveCs = cs('tab-active');
        const tabActiveAfterCs = cs('tab-active', '::after');
        const tab2AfterCs = cs('tab-2', '::after');

        const attnCs = cs('ws-attn-row');
        const attnBeforeCs = cs('ws-attn-row', '::before');

        return {
          swatches: {
            floor: bg('sw-floor'),
            surface: bg('sw-surface'),
            raised: bg('sw-raised'),
            sunken: bg('sw-sunken'),
            glass1: bg('sw-glass-1'),
            glass2: bg('sw-glass-2'),
            glass3: bg('sw-glass-3'),
            accentFill: { bg: bg('sw-accent-fill'), fg: fg('sw-accent-fill') },
            accentFillHover: { bg: bg('sw-accent-fill-hover'), fg: fg('sw-accent-fill-hover') },
            accentSel: { bg: bg('sw-accent-sel'), fg: fg('sw-accent-sel') },
            labels: {
              primary: fg('sw-label-primary'),
              secondary: fg('sw-label-secondary'),
              tertiary: fg('sw-label-tertiary'),
              caption: fg('sw-label-caption'),
            },
            badges: {
              success: { bg: bg('sw-badge-success'), fg: fg('sw-badge-success') },
              warn: { bg: bg('sw-badge-warn'), fg: fg('sw-badge-warn') },
              error: { bg: bg('sw-badge-error'), fg: fg('sw-badge-error') },
              teal: { bg: bg('sw-badge-teal'), fg: fg('sw-badge-teal') },
            },
            controlBg: bg('sw-control-bg'),
            controlTrack: bg('sw-control-track'),
            hoverBg: bg('sw-hover'),
          },
          ctas: {
            send: { bg: bg('cta-send'), fg: fg('cta-send'), opacity: cs('cta-send').opacity },
            sendDisabled: {
              bg: bg('cta-send-disabled'),
              fg: fg('cta-send-disabled'),
              opacity: cs('cta-send-disabled').opacity,
            },
            pagesCta: { bg: bg('pages-cta'), fg: fg('pages-cta') },
            wsCta: { bg: bg('ws-cta'), fg: fg('ws-cta') },
          },
          selections: {
            sidebarActiveBg: bg('sidebar-active'),
            sidebarActiveRowBg: bg('sidebar-active-row'),
            sidebarActiveRowFg: fg('sidebar-active-row'),
            wsSelBg: bg('ws-sel-row'),
            wsSelFg: fg('ws-sel-title'),
          },
          brokenBadge: { bg: bg('broken-badge'), fg: fg('broken-badge') },
          controls: {
            settingsGroupBg: bg('settings-group'),
            switchOffBg: bg('settings-switch-off'),
            switchOnBg: bg('settings-switch-on'),
            settingsInputBg: bg('settings-input'),
            settingsInputFg: fg('settings-input'),
            wsSearchBg: bg('ws-search'),
            wsDetailFieldBg: bg('ws-detail-field'),
          },
          headerTabs: {
            headerWidth: hdrRect.width,
            tabsWidth: tabsRect.width,
            viewTabsWidth: viewTabsRect.width,
            tabMarginTop: tabActiveCs.marginTop,
            tabMarginLeft: tabActiveCs.marginLeft,
            tabMarginRight: tabActiveCs.marginRight,
            tabActiveAfterDisplay: tabActiveAfterCs.display,
            tabActiveAfterContent: tabActiveAfterCs.content,
            tab2AfterDisplay: tab2AfterCs.display,
          },
          webview: {
            viewportBg: bg('webview-vp'),
            webviewBg: bg('webview-el'),
          },
          attention: {
            rowBoxShadow: attnCs.boxShadow,
            rowPosition: attnCs.position,
            beforeContent: attnBeforeCs.content,
            beforePosition: attnBeforeCs.position,
            beforeWidth: attnBeforeCs.width,
            beforeLeft: attnBeforeCs.left,
            beforeTop: attnBeforeCs.top,
            beforeBottom: attnBeforeCs.bottom,
            beforeRadius: attnBeforeCs.borderRadius,
            beforeBg: attnBeforeCs.backgroundColor,
          },
          glassBlend: {
            picker: cs('picker-card').backgroundBlendMode,
            stats: cs('stats-panel').backgroundBlendMode,
            snxFrame: cs('snx-frame').backgroundBlendMode,
            snxPreview: cs('snx-preview').backgroundBlendMode,
          },
          notifTransition: cs('notif-card').transitionDuration,
        };
      })()`)
    })

    // --- 1. Surface & label contrast (>= 4.5:1 across base, raised, and glass surfaces) ---
    const floor = parseColor(data.swatches.floor)
    const surface = parseColor(data.swatches.surface)
    const raised = parseColor(data.swatches.raised)
    const glass1OverFloor = compositeOver(parseColor(data.swatches.glass1), floor)
    const glass2OverSurface = compositeOver(parseColor(data.swatches.glass2), surface)
    const glass3OverSurface = compositeOver(parseColor(data.swatches.glass3), surface)

    const surfaces = {
      base: surface,
      raised,
      glass1: glass1OverFloor,
      glass2: glass2OverSurface,
      glass3: glass3OverSurface,
    }
    const labels = {
      primary: parseColor(data.swatches.labels.primary),
      secondary: parseColor(data.swatches.labels.secondary),
      tertiary: parseColor(data.swatches.labels.tertiary),
      caption: parseColor(data.swatches.labels.caption),
    }

    for (const [surfaceName, bgColor] of Object.entries(surfaces)) {
      for (const [labelName, fgColor] of Object.entries(labels)) {
        assertContrastAA(`Dark ${labelName} label on ${surfaceName}`, fgColor, bgColor, 4.5)
      }
    }

    // --- 2. Primary CTAs (resting & hover) and disabled send button ---
    assertContrastAA(
      'Dark accent fill resting CTA',
      parseColor(data.swatches.accentFill.fg),
      parseColor(data.swatches.accentFill.bg),
      4.5,
    )
    assertContrastAA(
      'Dark accent fill hover CTA',
      parseColor(data.swatches.accentFillHover.fg),
      parseColor(data.swatches.accentFillHover.bg),
      4.5,
    )
    for (const [name, cta] of [
      ['composer .GRgSLq_primary', data.ctas.send],
      ['pages .jrmgQW_primaryButton', data.ctas.pagesCta],
      ['workspace .lgws-buttonPrimary', data.ctas.wsCta],
    ]) {
      const ctaBg = compositeOver(parseColor(cta.bg), raised)
      assertContrastAA(`Dark CTA ${name}`, parseColor(cta.fg), ctaBg, 4.5)
    }

    assert.ok(
      parseFloat(data.ctas.sendDisabled.opacity) >= 0.9,
      `Disabled .GRgSLq_primary should use frosted neutral opacity: 1 instead of dim opacity (${data.ctas.sendDisabled.opacity})`,
    )
    const sendDisabledBg = parseColor(data.ctas.sendDisabled.bg)
    const accentFillBg = parseColor(data.swatches.accentFill.bg)
    assert.ok(
      rgbDistance(compositeOver(sendDisabledBg, glass2OverSurface), accentFillBg) > 40,
      'Disabled .GRgSLq_primary should not stay on accent blue fill',
    )

    // --- 3. Active selections ---
    const accentSelFg = parseColor(data.swatches.accentSel.fg)
    const accentSelBg = parseColor(data.swatches.accentSel.bg)
    assertContrastAA('Dark accent selection on base', accentSelFg, compositeOver(accentSelBg, surface), 4.5)
    assertContrastAA('Dark accent selection on raised', accentSelFg, compositeOver(accentSelBg, raised), 4.5)

    const sidebarPlateBg = compositeOver(
      parseColor(data.selections.sidebarActiveRowBg),
      compositeOver(parseColor(data.selections.sidebarActiveBg), glass1OverFloor),
    )
    assertContrastAA(
      'Dark active sidebar entry',
      parseColor(data.selections.sidebarActiveRowFg),
      sidebarPlateBg,
      4.5,
    )

    const wsSelBg = compositeOver(parseColor(data.selections.wsSelBg), raised)
    assertContrastAA('Dark workspace selected row title', parseColor(data.selections.wsSelFg), wsSelBg, 4.5)

    // --- 4. Semantic badges (success, warn, error, teal + .Wsg8iW_brokenBadge) ---
    for (const [name, badge] of Object.entries(data.swatches.badges)) {
      const badgeBgOnRaised = compositeOver(parseColor(badge.bg), raised)
      assertContrastAA(`Dark semantic badge (${name}) on raised`, parseColor(badge.fg), badgeBgOnRaised, 4.5)
      const badgeBgOnSurface = compositeOver(parseColor(badge.bg), surface)
      assertContrastAA(`Dark semantic badge (${name}) on base`, parseColor(badge.fg), badgeBgOnSurface, 4.5)
    }

    const brokenBgRaw = parseColor(data.brokenBadge.bg)
    assert.ok(
      brokenBgRaw.a > 0,
      `.Wsg8iW_brokenBadge background must resolve (not transparent): got ${data.brokenBadge.bg}`,
    )
    const brokenBg = compositeOver(brokenBgRaw, raised)
    assertContrastAA('Dark .Wsg8iW_brokenBadge', parseColor(data.brokenBadge.fg), brokenBg, 4.5)

    // --- 5. Switches (off-state track visibly distinct & lifted above raised card) ---
    const groupBg = parseColor(data.controls.settingsGroupBg)
    const switchOffBg = compositeOver(parseColor(data.controls.switchOffBg), groupBg)
    assert.ok(
      relativeLuminance(switchOffBg) > relativeLuminance(groupBg),
      `Off-state .lg-settings-switch must be lifted above raised card (not sunken black): track=${data.controls.switchOffBg}, card=${data.controls.settingsGroupBg}`,
    )
    assert.ok(
      rgbDistance(switchOffBg, groupBg) >= 18,
      `Off-state .lg-settings-switch must be visibly distinct from raised card (distance=${rgbDistance(switchOffBg, groupBg).toFixed(1)})`,
    )

    // --- 6. Inset inputs & metadata fields (--lg-control-bg distinct from card, not black pit) ---
    for (const [label, rawBg] of [
      ['.lg-settings-cmdInput', data.controls.settingsInputBg],
      ['.lgwsp-detail-field', data.controls.wsDetailFieldBg],
      ['.lgwsp-list-search', data.controls.wsSearchBg],
    ]) {
      const effective = compositeOver(parseColor(rawBg), raised)
      assert.ok(
        relativeLuminance(effective) > relativeLuminance(raised),
        `Dark ${label} must use subtle graphite --lg-control-bg lighter than raised card (got ${rawBg} on ${data.swatches.raised})`,
      )
      assert.ok(
        rgbDistance(effective, raised) >= 8,
        `Dark ${label} must be visually distinct from raised card (distance=${rgbDistance(effective, raised).toFixed(1)})`,
      )
    }
    const inputBgEffective = compositeOver(parseColor(data.controls.settingsInputBg), groupBg)
    assertContrastAA('Dark .lg-settings-cmdInput text', parseColor(data.controls.settingsInputFg), inputBgEffective, 4.5)
    assertContrastAA('Dark .lg-settings-cmdInput placeholder', labels.tertiary, inputBgEffective, 4.5)

    // --- 7. Compact .an3WzG_tabs header geometry (shrink-wrapped, no ::after underline) ---
    assert.ok(
      data.headerTabs.tabsWidth < data.headerTabs.headerWidth * 0.5,
      `.an3WzG_tabs must shrink-wrap its tabs instead of stretching across header (tabsWidth=${data.headerTabs.tabsWidth}, headerWidth=${data.headerTabs.headerWidth})`,
    )
    assert.ok(
      data.headerTabs.tabsWidth <= data.headerTabs.viewTabsWidth + 32,
      `.an3WzG_tabs width (${data.headerTabs.tabsWidth}) should tightly wrap .an3WzG_viewTabs (${data.headerTabs.viewTabsWidth})`,
    )
    assert.equal(data.headerTabs.tabMarginTop, '0px', '.an3WzG_tab must clear negative top margin')
    assert.equal(data.headerTabs.tabMarginLeft, '0px', '.an3WzG_tab must clear negative left margin')
    assert.equal(data.headerTabs.tabMarginRight, '0px', '.an3WzG_tab must clear negative right margin')
    assert.ok(
      data.headerTabs.tabActiveAfterDisplay === 'none' || data.headerTabs.tabActiveAfterContent === 'none',
      `.an3WzG_tabActive::after underline must be suppressed (display=${data.headerTabs.tabActiveAfterDisplay}, content=${data.headerTabs.tabActiveAfterContent})`,
    )
    assert.ok(
      data.headerTabs.tab2AfterDisplay === 'none',
      `.an3WzG_tab::after underline must be suppressed (display=${data.headerTabs.tab2AfterDisplay})`,
    )

    // --- 8. .bZwPEG_viewport / .bZwPEG_webview dark surface (not #fff) ---
    for (const [label, raw] of [
      ['.bZwPEG_viewport', data.webview.viewportBg],
      ['.bZwPEG_webview', data.webview.webviewBg],
    ]) {
      const c = parseColor(raw)
      assert.ok(c.a > 0.9, `${label} must paint an opaque dark surface (got ${raw})`)
      assert.ok(
        c.r < 40 && c.g < 40 && c.b < 40,
        `${label} must use dark --lg-surface instead of white flash (got ${raw})`,
      )
    }

    // --- 9. .lgwsp-item-row.lgwsp-is-attention::before straight vertical accent bar ---
    assert.equal(
      /\binset\b/i.test(data.attention.rowBoxShadow),
      false,
      `.lgwsp-item-row.lgwsp-is-attention must not use corner-curving inset box-shadow (got: ${data.attention.rowBoxShadow})`,
    )
    assert.equal(data.attention.rowPosition, 'relative', '.lgwsp-item-row must have position: relative')
    assert.notEqual(data.attention.beforeContent, 'none', '.lgwsp-item-row.lgwsp-is-attention::before must render')
    assert.equal(data.attention.beforePosition, 'absolute', 'attention ::before must be position: absolute')
    const barWidth = parseFloat(data.attention.beforeWidth)
    const barLeft = parseFloat(data.attention.beforeLeft)
    const barTop = parseFloat(data.attention.beforeTop)
    const barBottom = parseFloat(data.attention.beforeBottom)
    assert.ok(barWidth >= 2 && barWidth <= 5, `attention ::before width should be 2-5px (got ${data.attention.beforeWidth})`)
    assert.ok(barLeft >= 2, `attention ::before left should be inset >= 2px (got ${data.attention.beforeLeft})`)
    assert.ok(barTop >= 6 && barBottom >= 6, `attention ::before top/bottom should be inset >= 6px from rounded corners (top=${data.attention.beforeTop}, bottom=${data.attention.beforeBottom})`)
    assert.ok(parseFloat(data.attention.beforeRadius) >= 2, `attention ::before should be rounded (got ${data.attention.beforeRadius})`)
    assert.ok(
      parseColor(data.attention.beforeBg).a > 0.8,
      `attention ::before must have visible warning background (got ${data.attention.beforeBg})`,
    )

    // --- 10. Glass sheen (no soft-light banding), hover token, and notification transition ---
    for (const [name, mode] of Object.entries(data.glassBlend)) {
      assert.equal(mode, 'normal', `${name} must not use soft-light background-blend-mode (got ${mode})`)
    }
    assert.ok(
      parseColor(data.swatches.hoverBg).a > 0,
      `--lg-hover must resolve to a visible hover tint (got ${data.swatches.hoverBg})`,
    )
    assert.notEqual(
      data.notifTransition,
      '0s',
      '._2krJUq_card transition duration must resolve via --lg-t-base (not undefined --lg-t-mid)',
    )
  })
})
