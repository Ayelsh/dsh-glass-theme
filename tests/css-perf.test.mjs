import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { dirname, resolve } from 'node:path'
import { describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'
import { launch } from '../tools/cdp.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const cssDir = resolve(here, '..', 'src', 'css')

describe('CSS selector & layout hot-path cleanup (Task 5.2)', () => {
  it('contains no text-rendering: optimizeLegibility, *:hover, or ancestor-walking markdown exclusion', () => {
    const base = readFileSync(resolve(cssDir, 'base.css'), 'utf8')
    const conv = readFileSync(resolve(cssDir, 'conversation.css'), 'utf8')
    const pages = readFileSync(resolve(cssDir, 'pages.css'), 'utf8')
    assert.equal(/text-rendering:\s*optimizeLegibility/i.test(base), false)
    assert.equal(/\*:hover/.test(conv), false)
    assert.equal(/:not\(\[class\*='_markdown_'\] \*\)/.test(pages), false)
  })

  it('styles foreign pages in [data-slot="main"] while excluding .an3WzG_root markdown elements', async () => {
    const tokens = readFileSync(resolve(cssDir, 'tokens.css'), 'utf8')
    const base = readFileSync(resolve(cssDir, 'base.css'), 'utf8')
    const pages = readFileSync(resolve(cssDir, 'pages.css'), 'utf8')

    const html = `<!doctype html>
<html>
  <head>
    <meta charset="utf-8">
    <style>${tokens}\n${base}\n${pages}</style>
  </head>
  <body>
    <div id="foreign-host" data-slot="main">
      <h1>Foreign</h1>
      <p>Body</p>
      <a>Link</a>
      <table><thead><tr><th>Head</th></tr></thead><tbody><tr><td>Cell</td></tr></tbody></table>
    </div>
    <div id="conv-host" data-slot="main">
      <div class="an3WzG_root">
        <div class="_markdown_x12ab_1">
          <h1>ConvH1</h1>
          <p>Stream</p>
          <a>MDLink</a>
          <table><thead><tr><th>CH</th></tr></thead><tbody><tr><td>CC</td></tr></tbody></table>
        </div>
      </div>
    </div>
  </body>
</html>`

    const server = createServer((_req, res) => {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', Connection: 'close' })
      res.end(html)
    })
    await new Promise((r) => server.listen(0, '127.0.0.1', r))
    const { port } = server.address()

    const browser = await launch({ headless: true })
    try {
      const page = await browser.newPage()
      await page.goto(`http://127.0.0.1:${port}/`, { settleMs: 120 })
      const result = await page.evaluate(`(() => {
        const foreignMain = document.getElementById('foreign-host');
        const convMain = document.getElementById('conv-host');

        const fh1 = getComputedStyle(foreignMain.querySelector('h1'));
        const fp = getComputedStyle(foreignMain.querySelector('p'));
        const fa = getComputedStyle(foreignMain.querySelector('a'));
        const ftd = getComputedStyle(foreignMain.querySelector('td'));

        const ch1 = getComputedStyle(convMain.querySelector('h1'));
        const ctd = getComputedStyle(convMain.querySelector('td'));
        const ca = getComputedStyle(convMain.querySelector('a'));

        return {
          bodyTextRendering: getComputedStyle(document.body).textRendering,
          foreign: {
            h1Size: fh1.fontSize,
            pSize: fp.fontSize,
            aColor: fa.color,
            tdBorderBottomWidth: ftd.borderBottomWidth,
          },
          conversation: {
            h1Size: ch1.fontSize,
            aColor: ca.color,
            tdBorderBottomWidth: ctd.borderBottomWidth,
          },
        };
      })()`)

      assert.equal(result.bodyTextRendering, 'auto')
      assert.equal(result.foreign.h1Size, '24px')
      assert.equal(result.foreign.pSize, '14px')
      assert.equal(result.foreign.tdBorderBottomWidth, '1px')
      assert.equal(result.conversation.tdBorderBottomWidth, '0px')
      assert.notEqual(result.conversation.h1Size, '24px')
      assert.notEqual(result.conversation.aColor, result.foreign.aColor)
    } finally {
      await browser.close()
      server.close()
    }
  })
})
