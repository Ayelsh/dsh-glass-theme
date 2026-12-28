import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { dirname, resolve } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { launch } from '../tools/cdp.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const tokensCss = readFileSync(resolve(root, 'src/css/tokens.css'), 'utf8')

function parseRgba(cssColor) {
  const m = cssColor.match(/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)$/)
  if (!m) throw new Error(`Expected computed rgb/rgba color, got: ${cssColor}`)
  return [Number(m[1]), Number(m[2]), Number(m[3]), m[4] === undefined ? 1 : Number(m[4])]
}

function compositeOver(fg, bg) {
  const a = fg[3]
  return [
    fg[0] * a + bg[0] * (1 - a),
    fg[1] * a + bg[1] * (1 - a),
    fg[2] * a + bg[2] * (1 - a),
    1,
  ]
}

function relativeLuminance(rgb) {
  const [r, g, b] = rgb.slice(0, 3).map((v) => {
    const s = v / 255
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrastRatio(fgCss, bgStackCss) {
  let bg = [0, 0, 0, 1]
  for (const layer of bgStackCss) {
    bg = compositeOver(parseRgba(layer), bg)
  }
  const fg = compositeOver(parseRgba(fgCss), bg)
  const l1 = relativeLuminance(fg)
  const l2 = relativeLuminance(bg)
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)
}

test('tokens.css honors inline --dsh-font-* preferences and defines DSH 0.3.0 tokens in light and dark modes', async () => {
  const simulatedHostDarwinCss = `
    html[data-platform=darwin] body[data-ds-dark-theme] {
      --dsw-specific-menu: #303136f0;
      --dsw-specific-sidebar-glass-collapsed-fill: #ffffff26;
      --dsw-specific-sidebar-glass-collapsed-hover: #fff3;
      --dsw-specific-sidebar-glass-fill: #ffffff26;
      --dsw-specific-sidebar-glass-hover: #fff3;
    }
  `

  const html = `<!doctype html>
<html>
  <head>
    <meta charset="utf-8">
    <style>${simulatedHostDarwinCss}</style>
    <style>${tokensCss}</style>
    <style>
      .body-text { font-family: var(--dsw-font-family); }
      .md-base { font: var(--dsw-font-markdown-base); }
      .md-h1 { font-family: var(--dsw-font-markdown-h1-font-family); font-size: var(--dsw-font-markdown-h1-font-size); font-weight: var(--dsw-font-markdown-h1-font-weight); line-height: var(--dsw-font-markdown-h1-line-height); }
      .ui-split { font-family: var(--dsw-font-xs-13-font-family); font-size: var(--dsw-font-xs-13-font-size); line-height: var(--dsw-font-xs-13-line-height); }
      .code-text { font: var(--dsw-font-markdown-code); font-family: var(--dsw-font-mono); }
    </style>
  </head>
  <body>
    <p class="body-text">Body text</p>
    <p class="md-base">Markdown base</p>
    <h1 class="md-h1">Heading 1</h1>
    <span class="ui-split">UI split</span>
    <code class="code-text">const x = 1;</code>
    <div id="probe"></div>
  </body>
</html>`

  const server = createServer((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', Connection: 'close' })
    res.end(html)
  })
  await new Promise((resolveListen) => server.listen(0, '127.0.0.1', resolveListen))
  const { port } = server.address()

  const browser = await launch({ headless: true })
  try {
    const page = await browser.newPage()
    await page.goto(`http://127.0.0.1:${port}/`, { settleMs: 150 })

    const res = await page.evaluate(`(() => {
      const probe = document.getElementById('probe');
      const resolveColor = (expr) => {
        probe.style.color = '';
        probe.style.color = expr;
        return getComputedStyle(probe).color;
      };
      const resolveBg = (expr) => {
        probe.style.backgroundColor = '';
        probe.style.backgroundColor = expr;
        return getComputedStyle(probe).backgroundColor;
      };

      const structuralTokenNames = [
        '--lg-hover',
        '--lg-card-edge-top',
        '--lg-glass-sheen',
        '--lg-control-bg',
        '--lg-control-track',
        '--lg-shadow-card',
        '--lg-shadow-control',
        '--lg-shadow-control-hover',
        '--lg-shadow-inset',
        '--lg-shadow-tab-active',
        '--lg-scrim-soft',
        '--lg-scrim-strong',
        '--dsw-alias-state-error-tertiary',
      ];

      const readTokens = () => {
        const cs = getComputedStyle(document.body);
        const structural = {};
        for (const name of structuralTokenNames) {
          structural[name] = cs.getPropertyValue(name).trim();
        }
        return {
          sidebarGlass: cs.getPropertyValue('--dsw-specific-sidebar-glass-fill').trim(),
          sidebarGlassHover: cs.getPropertyValue('--dsw-specific-sidebar-glass-hover').trim(),
          sidebarGlassCollapsed: cs.getPropertyValue('--dsw-specific-sidebar-glass-collapsed-fill').trim(),
          sidebarGlassCollapsedHover: cs.getPropertyValue('--dsw-specific-sidebar-glass-collapsed-hover').trim(),
          specificMenu: cs.getPropertyValue('--dsw-specific-menu').trim(),
          borderSelected: cs.getPropertyValue('--dsw-alias-border-selected').trim(),
          cardFill: cs.getPropertyValue('--dsw-alias-card-fill').trim(),
          stateDone: cs.getPropertyValue('--dsw-alias-state-done-primary').trim(),
          hovercardBg: cs.getPropertyValue('--dsw-alias-hovercard-bg').trim(),
          appearanceSelectedBorder: cs.getPropertyValue('--dsw-alias-appearance-selected-border').trim(),
          appearanceSelectedFill: cs.getPropertyValue('--dsw-alias-appearance-selected-fill').trim(),
          presentationStage: cs.getPropertyValue('--dsw-alias-bg-presentation-stage').trim(),
          retiredFillL1: cs.getPropertyValue('--dsw-alias-fill-l1').trim(),
          retiredFillL2: cs.getPropertyValue('--dsw-alias-fill-l2').trim(),
          retiredFillTertiary: cs.getPropertyValue('--dsw-alias-fill-tertiary').trim(),
          retiredHovercardBg: cs.getPropertyValue('--dsw-hovercard-bg').trim(),
          retiredSidebarNavHover: cs.getPropertyValue('--dsw-specific-sidebar-nav-item-hover').trim(),
          s14Size: cs.getPropertyValue('--dsw-font-s-14-font-size').trim(),
          ambientFloor: cs.getPropertyValue('--lg-ambient-floor').trim(),
          surface: cs.getPropertyValue('--lg-surface').trim(),
          surfaceSunken: cs.getPropertyValue('--lg-surface-sunken').trim(),
          surfaceRaised: cs.getPropertyValue('--lg-surface-raised').trim(),
          layer2: cs.getPropertyValue('--dsw-alias-bg-layer-2').trim(),
          layer3: cs.getPropertyValue('--dsw-alias-bg-layer-3').trim(),
          glass1: cs.getPropertyValue('--lg-glass-1').trim(),
          glass2: cs.getPropertyValue('--lg-glass-2').trim(),
          glass3: cs.getPropertyValue('--lg-glass-3').trim(),
          glassSolid: cs.getPropertyValue('--lg-glass-solid').trim(),
          glassTint: cs.getPropertyValue('--lg-glass-tint').trim(),
          blurChrome: cs.getPropertyValue('--lg-blur-chrome').trim(),
          blurPopover: cs.getPropertyValue('--lg-blur-popover').trim(),
          blurModal: cs.getPropertyValue('--lg-blur-modal').trim(),
          edgeTop: cs.getPropertyValue('--lg-edge-top').trim(),
          edgeBottom: cs.getPropertyValue('--lg-edge-bottom').trim(),
          hairline: cs.getPropertyValue('--lg-hairline').trim(),
          hairlineStrong: cs.getPropertyValue('--lg-hairline-strong').trim(),
          accent: cs.getPropertyValue('--lg-accent').trim(),
          accentStrong: cs.getPropertyValue('--lg-accent-strong').trim(),
          accentFill: cs.getPropertyValue('--lg-accent-fill').trim(),
          accentFillHover: cs.getPropertyValue('--lg-accent-fill-hover').trim(),
          accentSoft: cs.getPropertyValue('--lg-accent-soft').trim(),
          accentRing: cs.getPropertyValue('--lg-accent-ring').trim(),
          stateSuccess: cs.getPropertyValue('--lg-state-success').trim(),
          stateWarn: cs.getPropertyValue('--lg-state-warn').trim(),
          stateError: cs.getPropertyValue('--lg-state-error').trim(),
          stateTeal: cs.getPropertyValue('--lg-state-teal').trim(),
          structural,
          resolved: {
            hover: resolveBg('var(--lg-hover)'),
            ambientFloor: resolveBg('var(--lg-ambient-floor)'),
            surface: resolveBg('var(--lg-surface)'),
            surfaceSunken: resolveBg('var(--lg-surface-sunken)'),
            surfaceRaised: resolveBg('var(--lg-surface-raised)'),
            glass1: resolveBg('var(--lg-glass-1)'),
            glass2: resolveBg('var(--lg-glass-2)'),
            glass3: resolveBg('var(--lg-glass-3)'),
            controlBg: resolveBg('var(--lg-control-bg)'),
            controlTrack: resolveBg('var(--lg-control-track)'),
            labelPrimary: resolveColor('var(--dsw-alias-label-primary)'),
            labelSecondary: resolveColor('var(--dsw-alias-label-secondary)'),
            labelTertiary: resolveColor('var(--dsw-alias-label-tertiary)'),
            labelCaption: resolveColor('var(--dsw-alias-label-caption)'),
            accent: resolveColor('var(--lg-accent)'),
            accentStrong: resolveColor('var(--lg-accent-strong)'),
            accentFill: resolveBg('var(--lg-accent-fill)'),
            accentFillHover: resolveBg('var(--lg-accent-fill-hover)'),
            accentSoft: resolveBg('var(--lg-accent-soft)'),
            stateSuccess: resolveColor('var(--lg-state-success)'),
            stateSuccessSoft: resolveBg('var(--lg-state-success-soft)'),
            stateWarn: resolveColor('var(--lg-state-warn)'),
            stateWarnSoft: resolveBg('var(--lg-state-warn-soft)'),
            stateError: resolveColor('var(--lg-state-error)'),
            stateErrorSoft: resolveBg('var(--lg-state-error-soft)'),
            stateErrorTertiary: resolveBg('var(--dsw-alias-state-error-tertiary)'),
            stateTeal: resolveColor('var(--lg-state-teal)'),
            stateTealSoft: resolveBg('var(--lg-state-teal-soft)'),
            specificMenu: resolveBg('var(--dsw-specific-menu)'),
            sidebarGlass: resolveBg('var(--dsw-specific-sidebar-glass-fill)'),
            sidebarGlassHover: resolveBg('var(--dsw-specific-sidebar-glass-hover)'),
            sidebarGlassCollapsed: resolveBg('var(--dsw-specific-sidebar-glass-collapsed-fill)'),
            sidebarGlassCollapsedHover: resolveBg('var(--dsw-specific-sidebar-glass-collapsed-hover)'),
          },
        };
      };

      const light = readTokens();
      document.body.setAttribute('data-ds-dark-theme', '');
      const dark = readTokens();

      document.documentElement.setAttribute('data-platform', 'darwin');
      const darwinDark = readTokens();

      document.documentElement.removeAttribute('data-platform');
      document.body.removeAttribute('data-ds-dark-theme');

      document.body.style.setProperty('--dsh-font-family-text', '"CustomTestSans"');
      document.body.style.setProperty('--dsh-font-family-code', '"CustomTestMono"');
      document.body.style.setProperty('--dsh-content-font-size', '18px');

      const bodyCs = getComputedStyle(document.querySelector('.body-text'));
      const mdCs = getComputedStyle(document.querySelector('.md-base'));
      const h1Cs = getComputedStyle(document.querySelector('.md-h1'));
      const splitCs = getComputedStyle(document.querySelector('.ui-split'));
      const codeCs = getComputedStyle(document.querySelector('.code-text'));

      return {
        light,
        dark,
        darwinDark,
        bodyFontFamily: bodyCs.fontFamily,
        mdFontFamily: mdCs.fontFamily,
        mdFontSize: mdCs.fontSize,
        mdLineHeight: mdCs.lineHeight,
        h1FontSize: h1Cs.fontSize,
        h1FontFamily: h1Cs.fontFamily,
        splitFontFamily: splitCs.fontFamily,
        codeFontFamily: codeCs.fontFamily,
      };
    })()`)

    for (const [modeName, t] of [
      ['light', res.light],
      ['dark', res.dark],
      ['darwinDark', res.darwinDark],
    ]) {
      assert.ok(t.sidebarGlass, `${modeName} --dsw-specific-sidebar-glass-fill missing`)
      assert.ok(t.sidebarGlassHover, `${modeName} --dsw-specific-sidebar-glass-hover missing`)
      assert.ok(t.sidebarGlassCollapsed, `${modeName} --dsw-specific-sidebar-glass-collapsed-fill missing`)
      assert.ok(t.sidebarGlassCollapsedHover, `${modeName} --dsw-specific-sidebar-glass-collapsed-hover missing`)
      assert.ok(t.borderSelected, `${modeName} --dsw-alias-border-selected missing`)
      assert.ok(t.cardFill, `${modeName} --dsw-alias-card-fill missing`)
      assert.ok(t.stateDone, `${modeName} --dsw-alias-state-done-primary missing`)
      assert.ok(t.hovercardBg, `${modeName} --dsw-alias-hovercard-bg missing`)
      assert.ok(t.appearanceSelectedBorder, `${modeName} --dsw-alias-appearance-selected-border missing`)
      assert.ok(t.appearanceSelectedFill, `${modeName} --dsw-alias-appearance-selected-fill missing`)
      assert.ok(t.presentationStage, `${modeName} --dsw-alias-bg-presentation-stage missing`)
      assert.equal(t.retiredFillL1, '', `${modeName} retired --dsw-alias-fill-l1 should be pruned`)
      assert.equal(t.retiredFillL2, '', `${modeName} retired --dsw-alias-fill-l2 should be pruned`)
      assert.equal(t.retiredFillTertiary, '', `${modeName} retired --dsw-alias-fill-tertiary should be pruned`)
      assert.equal(t.retiredHovercardBg, '', `${modeName} retired --dsw-hovercard-bg should be pruned`)
      assert.equal(t.retiredSidebarNavHover, '', `${modeName} retired --dsw-specific-sidebar-nav-item-hover should be pruned`)
      assert.equal(t.s14Size, '14px', `${modeName} split font size mismatch`)

      for (const [name, value] of Object.entries(t.structural)) {
        assert.ok(value, `${modeName} structural token ${name} must resolve to a non-empty value`)
      }
      assert.notEqual(t.resolved.hover, 'rgba(0, 0, 0, 0)', `${modeName} --lg-hover must resolve to a visible fill`)
      assert.notEqual(
        t.resolved.stateErrorTertiary,
        'rgba(0, 0, 0, 0)',
        `${modeName} --dsw-alias-state-error-tertiary must resolve to a visible fill`,
      )
    }

    // Dark Mode Apple Obsidian/Graphite surface ladder, smoked glass, blur, accent & semantic tokens
    assert.equal(res.dark.ambientFloor, '#090a0d')
    assert.equal(res.dark.surface, '#111216')
    assert.equal(res.dark.surfaceSunken, '#0c0d10')
    assert.equal(res.dark.surfaceRaised, '#1b1d23')
    assert.equal(res.dark.layer2, '#22252d')
    assert.equal(res.dark.layer3, '#2a2e38')
    assert.equal(res.dark.glass1, 'rgba(24, 26, 33, 0.62)')
    assert.equal(res.dark.glass2, 'rgba(28, 30, 38, 0.74)')
    assert.equal(res.dark.glass3, 'rgba(24, 26, 34, 0.88)')
    assert.equal(res.dark.glassSolid, 'rgba(24, 26, 33, 0.96)')
    assert.equal(res.dark.glassTint, 'rgba(255, 255, 255, 0.065)')
    assert.equal(res.dark.blurChrome, 'blur(22px) saturate(180%)')
    assert.equal(res.dark.blurPopover, 'blur(20px) saturate(180%)')
    assert.equal(res.dark.blurModal, 'blur(34px) saturate(190%)')
    assert.equal(res.dark.edgeTop, 'rgba(255, 255, 255, 0.16)')
    assert.equal(res.dark.edgeBottom, 'rgba(255, 255, 255, 0.05)')
    assert.equal(res.dark.hairline, 'rgba(255, 255, 255, 0.09)')
    assert.equal(res.dark.hairlineStrong, 'rgba(255, 255, 255, 0.16)')
    assert.equal(res.dark.accentFill, '#1868e8')
    assert.equal(res.dark.accentFillHover, '#1f70ef')
    assert.equal(res.dark.accent, '#64a8ff')
    assert.equal(res.dark.accentStrong, '#85beff')
    assert.equal(res.dark.accentSoft, 'rgba(100, 168, 255, 0.16)')
    assert.equal(res.dark.accentRing, 'rgba(100, 168, 255, 0.45)')
    assert.equal(res.dark.stateSuccess, '#32d74b')
    assert.equal(res.dark.stateWarn, '#ffd043')
    assert.equal(res.dark.stateError, '#ff6961')
    assert.equal(res.dark.stateTeal, '#5ac8fa')

    // Light vs Dark differentiation on mode-aware structural tokens
    assert.notEqual(res.light.structural['--lg-card-edge-top'], res.dark.structural['--lg-card-edge-top'])
    assert.notEqual(res.light.structural['--lg-glass-sheen'], res.dark.structural['--lg-glass-sheen'])
    assert.notEqual(res.light.structural['--lg-control-bg'], res.dark.structural['--lg-control-bg'])
    assert.notEqual(res.light.structural['--lg-control-track'], res.dark.structural['--lg-control-track'])
    assert.notEqual(res.light.structural['--lg-shadow-card'], res.dark.structural['--lg-shadow-card'])
    assert.notEqual(res.light.structural['--lg-shadow-inset'], res.dark.structural['--lg-shadow-inset'])
    assert.notEqual(res.light.structural['--lg-scrim-strong'], res.dark.structural['--lg-scrim-strong'])

    // macOS html[data-platform="darwin"] body[data-ds-dark-theme] overrides host darwin rules
    assert.equal(res.darwinDark.resolved.specificMenu, res.dark.resolved.specificMenu)
    assert.equal(res.darwinDark.resolved.sidebarGlass, res.dark.resolved.sidebarGlass)
    assert.equal(res.darwinDark.resolved.sidebarGlassHover, res.dark.resolved.sidebarGlassHover)
    assert.equal(res.darwinDark.resolved.sidebarGlassCollapsed, res.dark.resolved.sidebarGlassCollapsed)
    assert.equal(res.darwinDark.resolved.sidebarGlassCollapsedHover, res.dark.resolved.sidebarGlassCollapsedHover)
    assert.notEqual(res.darwinDark.resolved.specificMenu, 'rgba(48, 49, 54, 0.94)')

    // Dark Mode WCAG AA (>= 4.5:1) contrast verification
    const dr = res.dark.resolved
    const darkSurfaces = [
      ['surface', [dr.surface]],
      ['raised', [dr.surfaceRaised]],
      ['glass1/ambient', [dr.ambientFloor, dr.glass1]],
      ['glass2/surface', [dr.surface, dr.glass2]],
      ['glass3/surface', [dr.surface, dr.glass3]],
    ]
    const darkLabels = [
      ['primary', dr.labelPrimary],
      ['secondary', dr.labelSecondary],
      ['tertiary', dr.labelTertiary],
      ['caption', dr.labelCaption],
      ['accent', dr.accent],
      ['accentStrong', dr.accentStrong],
    ]
    for (const [surfaceName, stack] of darkSurfaces) {
      for (const [labelName, fg] of darkLabels) {
        const ratio = contrastRatio(fg, stack)
        assert.ok(
          ratio >= 4.5,
          `Dark Mode ${labelName} on ${surfaceName} must meet WCAG AA >= 4.5:1 (got ${ratio.toFixed(2)}:1)`,
        )
      }
    }

    const ctaRest = contrastRatio('rgb(255, 255, 255)', [dr.accentFill])
    const ctaHover = contrastRatio('rgb(255, 255, 255)', [dr.accentFillHover])
    assert.ok(ctaRest >= 4.5, `Dark CTA resting contrast >= 4.5:1 (got ${ctaRest.toFixed(2)}:1)`)
    assert.ok(ctaHover >= 4.5, `Dark CTA hover contrast >= 4.5:1 (got ${ctaHover.toFixed(2)}:1)`)

    const accentOnSoft = contrastRatio(dr.accent, [dr.surfaceRaised, dr.accentSoft])
    assert.ok(accentOnSoft >= 4.5, `Dark --lg-accent on --lg-accent-soft >= 4.5:1 (got ${accentOnSoft.toFixed(2)}:1)`)

    for (const [name, fg, soft] of [
      ['success', dr.stateSuccess, dr.stateSuccessSoft],
      ['warn', dr.stateWarn, dr.stateWarnSoft],
      ['error', dr.stateError, dr.stateErrorSoft],
      ['teal', dr.stateTeal, dr.stateTealSoft],
    ]) {
      const ratio = contrastRatio(fg, [dr.surfaceRaised, soft])
      assert.ok(ratio >= 4.5, `Dark semantic ${name} badge contrast >= 4.5:1 (got ${ratio.toFixed(2)}:1)`)
    }

    const darkBrokenBadge = contrastRatio(dr.stateError, [dr.stateErrorTertiary])
    const lightBrokenBadge = contrastRatio(res.light.resolved.stateError, [res.light.resolved.stateErrorTertiary])
    assert.ok(darkBrokenBadge >= 4.5, `Dark broken badge contrast >= 4.5:1 (got ${darkBrokenBadge.toFixed(2)}:1)`)
    assert.ok(lightBrokenBadge >= 4.5, `Light broken badge contrast >= 4.5:1 (got ${lightBrokenBadge.toFixed(2)}:1)`)

    // Verify prefers-reduced-transparency: reduce and prefers-contrast: more in Dark + darwin
    await page.evaluate(`(() => {
      document.documentElement.setAttribute('data-platform', 'darwin');
      document.body.setAttribute('data-ds-dark-theme', '');
    })()`)

    await page.send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }],
    })
    const rtDark = await page.evaluate(`(() => {
      const cs = getComputedStyle(document.body);
      return {
        glass1: cs.getPropertyValue('--lg-glass-1').trim(),
        glass2: cs.getPropertyValue('--lg-glass-2').trim(),
        glass3: cs.getPropertyValue('--lg-glass-3').trim(),
        sheen: cs.getPropertyValue('--lg-glass-sheen').trim(),
        menu: cs.getPropertyValue('--dsw-specific-menu').trim(),
        sidebarGlass: cs.getPropertyValue('--dsw-specific-sidebar-glass-fill').trim(),
      };
    })()`)
    assert.equal(rtDark.glass1, '#16181e')
    assert.equal(rtDark.glass2, '#1b1d23')
    assert.equal(rtDark.glass3, '#1e2027')
    assert.equal(rtDark.sheen, 'none')
    assert.equal(rtDark.menu, '#1e2027')
    assert.equal(rtDark.sidebarGlass, '#1b1d23')

    await page.send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-contrast', value: 'more' }],
    })
    const hcDark = await page.evaluate(`(() => {
      const cs = getComputedStyle(document.body);
      return {
        hairline: cs.getPropertyValue('--lg-hairline').trim(),
        cardEdgeTop: cs.getPropertyValue('--lg-card-edge-top').trim(),
        controlTrack: cs.getPropertyValue('--lg-control-track').trim(),
        labelPrimary: cs.getPropertyValue('--dsw-alias-label-primary').trim(),
        labelSecondary: cs.getPropertyValue('--dsw-alias-label-secondary').trim(),
        labelTertiary: cs.getPropertyValue('--dsw-alias-label-tertiary').trim(),
        labelCaption: cs.getPropertyValue('--dsw-alias-label-caption').trim(),
      };
    })()`)
    assert.equal(hcDark.hairline, 'rgba(255, 255, 255, 0.38)')
    assert.equal(hcDark.cardEdgeTop, 'rgba(255, 255, 255, 0.24)')
    assert.equal(hcDark.controlTrack, 'rgba(255, 255, 255, 0.28)')
    assert.equal(hcDark.labelPrimary, '#ffffff')
    assert.equal(hcDark.labelSecondary, 'rgba(245, 246, 250, 0.88)')
    assert.equal(hcDark.labelTertiary, 'rgba(245, 246, 250, 0.76)')
    assert.equal(hcDark.labelCaption, 'rgba(245, 246, 250, 0.68)')

    await page.send('Emulation.setEmulatedMedia', { features: [] })

    // User --dsh-font-* override contract
    assert.match(res.bodyFontFamily, /^"?CustomTestSans"?/)
    assert.match(res.mdFontFamily, /^"?CustomTestSans"?/)
    assert.match(res.h1FontFamily, /^"?CustomTestSans"?/)
    assert.match(res.splitFontFamily, /^"?CustomTestSans"?/)
    assert.match(res.codeFontFamily, /^"?CustomTestMono"?/)
    assert.equal(res.mdFontSize, '18px')
    assert.equal(res.mdLineHeight, '26px')
    assert.equal(res.h1FontSize, '26px')
  } finally {
    await browser.close()
    server.closeAllConnections?.()
    await new Promise((resolveClose) => server.close(resolveClose))
  }
})
