import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { dirname, resolve } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { launch } from '../tools/cdp.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const tokensCss = readFileSync(resolve(root, 'src/css/tokens.css'), 'utf8')

test('tokens.css honors inline --dsh-font-* preferences and defines DSH 0.2.2 tokens in light and dark modes', async () => {
  const html = `<!doctype html>
<html>
  <head>
    <meta charset="utf-8">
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
      const readTokens = () => {
        const cs = getComputedStyle(document.body);
        return {
          sidebarGlass: cs.getPropertyValue('--dsw-specific-sidebar-glass-fill').trim(),
          sidebarGlassHover: cs.getPropertyValue('--dsw-specific-sidebar-glass-hover').trim(),
          sidebarGlassCollapsed: cs.getPropertyValue('--dsw-specific-sidebar-glass-collapsed-fill').trim(),
          borderSelected: cs.getPropertyValue('--dsw-alias-border-selected').trim(),
          cardFill: cs.getPropertyValue('--dsw-alias-card-fill').trim(),
          stateDone: cs.getPropertyValue('--dsw-alias-state-done-primary').trim(),
          hovercardBg: cs.getPropertyValue('--dsw-alias-hovercard-bg').trim(),
          s14Size: cs.getPropertyValue('--dsw-font-s-14-font-size').trim(),
        };
      };

      const light = readTokens();
      document.body.setAttribute('data-ds-dark-theme', '');
      const dark = readTokens();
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
    ]) {
      assert.ok(t.sidebarGlass, `${modeName} --dsw-specific-sidebar-glass-fill missing`)
      assert.ok(t.sidebarGlassHover, `${modeName} --dsw-specific-sidebar-glass-hover missing`)
      assert.ok(t.sidebarGlassCollapsed, `${modeName} --dsw-specific-sidebar-glass-collapsed-fill missing`)
      assert.ok(t.borderSelected, `${modeName} --dsw-alias-border-selected missing`)
      assert.ok(t.cardFill, `${modeName} --dsw-alias-card-fill missing`)
      assert.ok(t.stateDone, `${modeName} --dsw-alias-state-done-primary missing`)
      assert.ok(t.hovercardBg, `${modeName} --dsw-alias-hovercard-bg missing`)
      assert.equal(t.s14Size, '14px', `${modeName} split font size mismatch`)
    }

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
