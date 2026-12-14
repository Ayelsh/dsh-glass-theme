/**
 * Inline every src/css/*.css sheet (in manifest order) and src/catalog.js into
 * lib/client.js.
 *
 * The DSH client-module loader expects a plain script that calls
 * window.__ModuleLoader__.load({ id, factory }) — no bundler, no ESM syntax in
 * the shipped file. Authoring happens in readable .css/.js sources; this script
 * emits the single self-contained bundle the loader consumes.
 *
 * The catalog is spliced in as a BARE OBJECT EXPRESSION rather than JSON: it
 * carries regular expressions (the family matchers), which JSON cannot round
 * trip. It is written as `{ ... }` for exactly that reason.
 *
 *   node tools/build.mjs
 */
import { readFileSync, writeFileSync, mkdirSync, readdirSync, copyFileSync, rmSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import vm from 'node:vm'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '..')

/** Core sheets are consolidated into one bundle sheet; optional page sheets lazy-mount on demand. */
const CORE_SHEETS = [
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
]

const OPTIONAL_SHEETS = [
  'settings-section.css',
  'settings.css',
  'pages.css',
  'workspace.css',
  'experimental.css',
]

/**
 * Safe zero-dependency CSS minifier: strips comments and unnecessary whitespace
 * outside quoted strings, drops redundant `;` before `}`, and compacts `:`, `,`,
 * `{`, `}`, `>`, `~` while preserving spaces needed around `calc()` operators and
 * `@media (` keywords.
 */
const minifyCss = (css) => {
  const n = css.length
  const tokens = []
  let i = 0
  while (i < n) {
    const ch = css[i]
    if (ch === '"' || ch === "'") {
      const q = ch
      let j = i + 1
      while (j < n) {
        if (css[j] === '\\') { j += 2; continue }
        if (css[j] === q) { j++; break }
        j++
      }
      tokens.push({ kind: 'str', text: css.slice(i, j) })
      i = j
    } else if (ch === '/' && css[i + 1] === '*') {
      const end = css.indexOf('*/', i + 2)
      i = end === -1 ? n : end + 2
      tokens.push({ kind: 'ws', text: ' ' })
    } else if (/\s/.test(ch)) {
      let j = i + 1
      while (j < n && /\s/.test(css[j])) j++
      tokens.push({ kind: 'ws', text: ' ' })
      i = j
    } else {
      let j = i + 1
      while (j < n && css[j] !== '"' && css[j] !== "'" && !/\s/.test(css[j]) && !(css[j] === '/' && css[j + 1] === '*')) {
        j++
      }
      tokens.push({ kind: 'raw', text: css.slice(i, j) })
      i = j
    }
  }
  let out = ''
  for (let k = 0; k < tokens.length; k++) {
    const tok = tokens[k]
    if (tok.kind === 'str') {
      out += tok.text
    } else if (tok.kind === 'raw') {
      out += tok.text
        .replace(/\s*([{};:,>~])\s*/g, '$1')
        .replace(/\(\s+/g, '(')
        .replace(/\s+\)/g, ')')
        .replace(/\b0(?:px|em|rem)\b/g, '0')
        .replace(/#([0-9a-fA-F])\1([0-9a-fA-F])\2([0-9a-fA-F])\3\b/g, '#$1$2$3')
        .replace(/;\}/g, '}')
    } else {
      const prev = out[out.length - 1] || ''
      const next = tokens[k + 1]?.text?.[0] || ''
      if (prev === '' || next === '') continue
      if ('{};:,>~('.includes(prev) || '{};:,>~)'.includes(next)) continue
      if (out.endsWith(' ')) continue
      out += ' '
    }
  }
  return out
    .replace(/-webkit-backdrop-filter:[^;{}]+(?:;|(?=\}))/g, '')
    .replace(/(\b|[^0-9.])0\.([0-9])/g, '$1.$2')
    .replace(/;\}/g, '}')
    .trim()
}

/**
 * Token-aware JS comment & whitespace minifier: strips // and /* comments,
 * collapses horizontal whitespace runs outside string/template/regex literals,
 * strips whitespace around safe punctuators and operators, and omits redundant
 * line breaks after non-ASI tokens without mangling identifiers.
 */
const REGEX_PREFIX_KW = new Set([
  'return', 'typeof', 'void', 'delete', 'throw', 'new', 'in', 'of',
  'instanceof', 'case', 'else', 'yield', 'await', 'do',
])
const isJsIdentChar = (c) => /[a-zA-Z0-9_$]/.test(c)
const SPACE_FREE_PUNCT = new Set(['{', '}', '[', ']', ';', ',', ':'])
const SAFE_OP_SPACE_STRIP = new Set(['=', '!', '&', '|', '<', '>', '*', '%', '^', '~', '?', '(', ')', '+', '-'])
const NON_ASI_TAIL = new Set([',', '(', '[', '{', ';', ':', '?', '=', '&', '|', '+', '-', '*', '/', '%', '<', '>'])
const NEXT_CONTINUATION_CHAR = new Set(['}', ')', ']', '.', ':', '?', ',', ';', '&', '|'])

const canDropJsSpace = (prev, next, tail = '') => {
  if (prev === '' || next === '') return true
  if (SPACE_FREE_PUNCT.has(prev) || SPACE_FREE_PUNCT.has(next)) return true
  if (SAFE_OP_SPACE_STRIP.has(prev) || SAFE_OP_SPACE_STRIP.has(next)) {
    if (prev === '?' && (next === '.' || /[0-9]/.test(next))) return false
    if ((prev === '<' || prev === '>' || prev === '!') && next === '/') return false
    if (prev === '/' || next === '/') return false
    if (prev === '+' && next === '+') return false
    if (prev === '-' && next === '-') return false
    return true
  }
  return false
}

const nextNonWsChar = (src, start) => {
  let k = start
  while (k < src.length && (src[k] === ' ' || src[k] === '\t' || src[k] === '\r')) k++
  return k < src.length ? src[k] : ''
}

const minifyJs = (src) => {
  const n = src.length
  let i = 0

  const scanTemplate = () => {
    let out = '`'
    i++ // skip opening `
    while (i < n) {
      const ch = src[i]
      if (ch === '\\') {
        out += src.slice(i, i + 2)
        i += 2
        continue
      }
      if (ch === '$' && src[i + 1] === '{') {
        out += '${'
        i += 2
        out += scanSegment(true)
        if (i < n && src[i] === '}') {
          out += '}'
          i++
        }
        continue
      }
      out += ch
      i++
      if (ch === '`') break
    }
    return out
  }

  const scanSegment = (stopOnCloseBrace) => {
    let out = ''
    let braceDepth = 0
    let canRegex = true
    let atLineStart = true
    while (i < n) {
      const ch = src[i]
      if (stopOnCloseBrace && ch === '}' && braceDepth === 0) break

      if (ch === "'" || ch === '"') {
        const q = ch
        let j = i + 1
        while (j < n) {
          if (src[j] === '\\') { j += 2; continue }
          if (src[j] === q) { j++; break }
          j++
        }
        out += src.slice(i, j)
        i = j
        canRegex = false
        atLineStart = false
        continue
      }

      if (ch === '`') {
        out += scanTemplate()
        canRegex = false
        atLineStart = false
        continue
      }

      if (ch === '/' && src[i + 1] === '/') {
        const nl = src.indexOf('\n', i + 2)
        i = nl === -1 ? n : nl
        continue
      }

      if (ch === '/' && src[i + 1] === '*') {
        const end = src.indexOf('*/', i + 2)
        const slice = end === -1 ? src.slice(i + 2) : src.slice(i + 2, end)
        i = end === -1 ? n : end + 2
        if (slice.startsWith('__') && slice.endsWith('__')) {
          out += `/*${slice}*/`
          atLineStart = false
          continue
        }
        if (slice.includes('\n')) {
          const prev = out[out.length - 1] || ''
          if (!atLineStart && out.length > 0 && prev !== '\n' && !NON_ASI_TAIL.has(prev)) {
            out += '\n'
            atLineStart = true
          }
        } else if (!atLineStart && out.length > 0 && isJsIdentChar(out[out.length - 1])) {
          out += ' '
        }
        continue
      }

      if (ch === '/' && canRegex) {
        let j = i + 1
        let inClass = false
        while (j < n) {
          if (src[j] === '\\') { j += 2; continue }
          if (src[j] === '[') inClass = true
          else if (src[j] === ']') inClass = false
          else if (src[j] === '/' && !inClass) { j++; break }
          else if (src[j] === '\n') break
          j++
        }
        while (j < n && /[a-z]/i.test(src[j])) j++
        out += src.slice(i, j)
        i = j
        canRegex = false
        atLineStart = false
        continue
      }

      if (ch === '\r') { i++; continue }

      if (ch === '\n') {
        i++
        const prev = out[out.length - 1] || ''
        const next = nextNonWsChar(src, i)
        if (!atLineStart && out.length > 0 && prev !== '\n' && !NON_ASI_TAIL.has(prev) && !NEXT_CONTINUATION_CHAR.has(next)) {
          out += '\n'
          atLineStart = true
        }
        continue
      }

      if (ch === ' ' || ch === '\t') {
        let j = i + 1
        while (j < n && (src[j] === ' ' || src[j] === '\t')) j++
        const prev = out[out.length - 1] || ''
        const next = src[j] || ''
        if (!atLineStart && next !== '\n' && next !== '\r' && j < n) {
          if (!canDropJsSpace(prev, next) && !out.endsWith(' ')) out += ' '
        }
        i = j
        continue
      }

      if (isJsIdentChar(ch)) {
        let j = i + 1
        while (j < n && isJsIdentChar(src[j])) j++
        const word = src.slice(i, j)
        out += word
        i = j
        canRegex = REGEX_PREFIX_KW.has(word)
        atLineStart = false
        continue
      }

      if (out.endsWith(' ') && canDropJsSpace(out[out.length - 2] || '', ch)) {
        out = out.slice(0, -1)
      }
      if (ch === '}' && out.endsWith(';')) {
        out = out.slice(0, -1)
      }
      if (ch === '{') braceDepth++
      else if (ch === '}' && braceDepth > 0) braceDepth--
      out += ch
      canRegex = '([{,;:=!&|?+-*%^~<>'.includes(ch)
      atLineStart = false
      i++
    }
    return out.replace(/ +\n/g, '\n').trim()
  }

  return scanSegment(false)
}

const readSheet = (file) => {
  try {
    return minifyCss(readFileSync(resolve(root, 'src/css', file), 'utf8'))
  } catch {
    console.warn(`  skip ${file} (not written yet)`)
    return ''
  }
}

const sheets = []
const coreParts = CORE_SHEETS.map(readSheet).filter(Boolean)
if (coreParts.length > 0) {
  sheets.push({ id: 'dsh-glass-theme/core.css', css: coreParts.join(''), lazy: false })
}
for (const file of OPTIONAL_SHEETS) {
  const css = readSheet(file)
  if (css) sheets.push({ id: `dsh-glass-theme/${file}`, css, lazy: true })
}

const template = readFileSync(resolve(root, 'src/client.js'), 'utf8')

/**
 * The catalog is authored as a bare object expression so its regex literals
 * survive. Strip only a leading comment block, then verify it parses before
 * splicing it in — a typo in the catalog would otherwise only surface as a
 * syntax error in the browser.
 */
const catalogSource = minifyJs(
  readFileSync(resolve(root, 'src/catalog.js'), 'utf8')
    .replace(/^(?:\s*\/\*[\s\S]*?\*\/\s*)?/, '')
    .trim(),
)
if (!catalogSource.startsWith('{') || !catalogSource.endsWith('}')) {
  console.error('catalog.js must be a bare object expression starting with { and ending with }')
  process.exit(1)
}
try {
  // eslint-disable-next-line no-new-func
  new Function(`return (${catalogSource})`)()
} catch (error) {
  console.error(`catalog.js does not parse: ${error.message}`)
  process.exit(1)
}

/**
 * The picker and the stats panel are authored as bare FUNCTION EXPRESSIONS,
 * for the same reason the catalog is a bare object: they are spliced in as
 * source text, so each must parse on its own. They are wrapped, not evaluated,
 * because they close over `require` and `ctx` at the call site.
 */
const spliceFunction = (file) => {
  const source = minifyJs(
    readFileSync(resolve(root, 'src', file), 'utf8')
      .replace(/^(?:\s*\/\*[\s\S]*?\*\/\s*)?/, '')
      .trim(),
  )
  if (!source.startsWith('function ')) {
    console.error(`${file} must be a bare function expression`)
    process.exit(1)
  }
  try {
    // eslint-disable-next-line no-new-func
    new Function(`return (${source})`)()
  } catch (error) {
    console.error(`${file} does not parse: ${error.message}`)
    process.exit(1)
  }
  return source
}

const pickerSource = spliceFunction('picker.js')
const statsSource = spliceFunction('stats.js')
const settingsSectionSource = spliceFunction('settings-section.js')
const workspaceSource = spliceFunction('workspace.js')
const layersSource = spliceFunction('layers.js')

const literal = (value) => JSON.stringify(value, null, 0)

const out = minifyJs(template)
  .replace('/*__SHEETS__*/null', () => literal(sheets))
  .replace('/*__CATALOG__*/null', () => catalogSource)
  .replace('/*__PICKER__*/null', () => pickerSource)
  .replace('/*__STATS__*/null', () => statsSource)
  .replace('/*__SETTINGS_SECTION__*/null', () => settingsSectionSource)
  .replace('/*__WORKSPACE__*/null', () => workspaceSource)
  .replace('/*__LAYERS__*/null', () => layersSource)
  .replace('/*__BUILT__*/""', () => literal(new Date().toISOString()))

try {
  new vm.Script(out, { filename: 'lib/client.js' })
} catch (error) {
  console.error(`built lib/client.js does not parse: ${error.message}`)
  process.exit(1)
}

mkdirSync(resolve(root, 'lib'), { recursive: true })
writeFileSync(resolve(root, 'lib/client.js'), out, 'utf8')

/**
 * Host half. The client bundle above is the only file the browser loads; the
 * host modules are plain ESM and are loaded by the app's own module loader, so
 * they are copied verbatim rather than bundled. `src/host/` is the readable
 * source; `lib/host/` is what ships.
 */
const hostDir = resolve(root, 'src/host')
const hostOut = resolve(root, 'lib/host')
let hostCount = 0
try {
  rmSync(hostOut, { recursive: true, force: true })
  mkdirSync(hostOut, { recursive: true })
  for (const entry of readdirSync(hostDir)) {
    if (!entry.endsWith('.js')) continue
    copyFileSync(resolve(hostDir, entry), resolve(hostOut, entry))
    hostCount += 1
  }
} catch (error) {
  console.error(`host half not copied: ${error.message}`)
  process.exit(1)
}

const libDir = resolve(root, 'lib')
for (const obsolete of ['assets', 'fonts', 'model-descriptions.json', 'peakrate-catalog.json']) {
  rmSync(resolve(libDir, obsolete), { recursive: true, force: true })
}

const bytes = Buffer.byteLength(out)
console.log(`built lib/client.js — ${sheets.length} sheet(s), ${(bytes / 1024).toFixed(1)} KB`)
console.log(`copied ${hostCount} host module(s)`)
for (const s of sheets) console.log(`  ${s.id.padEnd(38)} ${(Buffer.byteLength(s.css) / 1024).toFixed(1)} KB`)
