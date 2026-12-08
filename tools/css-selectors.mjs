/**
 * Shared CSS selector and CSS-escape parser for verify.mjs and leak.mjs.
 *
 * Extracts `[class~=...]`, `[class*=...]`, and native `.class` selectors from
 * stylesheet rule heads while ignoring comments, declaration blocks, `@keyframes`
 * blocks, `@media`/`@supports` conditions, and quoted strings inside attributes.
 */

/**
 * Unescape CSS identifier escape sequences per CSS Syntax Level 3:
 * - Hex escapes `\<1-6 hex>[optional single whitespace]`
 * - Single-character escapes `\<char>`
 */
export function unescapeCssIdent(raw) {
  return raw.replace(
    /\\(?:([0-9a-fA-F]{1,6})[\t \r\n\f]?|([^\n\r\f]))/g,
    (_, hex, ch) => {
      if (hex !== undefined) {
        const cp = parseInt(hex, 16)
        return cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : '\uFFFD'
      }
      return ch
    },
  )
}

/**
 * Validate that a raw (still-escaped) class token begins with a legal CSS
 * `<ident-token>` start: `\\`, `[a-zA-Z_]`, non-ASCII, or `-` followed by
 * `[a-zA-Z_-]`, non-ASCII, or `\\`. Leading digits or `-<digit>` must be
 * escaped (e.g. `.\-4GESq_menu`, `.\32 foo`) or Chromium drops the selector.
 */
export function isValidCssIdentStart(raw) {
  if (!raw) return false
  if (raw[0] === '\\') return true
  if (/^[a-zA-Z_\u0080-\uffff]/.test(raw)) return true
  if (raw[0] === '-' && raw.length > 1) {
    return /^[a-zA-Z_\\-\u0080-\uffff]/.test(raw[1])
  }
  return false
}

/**
 * Strip CSS comments while preserving quoted strings so `/*` inside data URIs
 * never truncates parsing.
 */
export function stripCssComments(css) {
  let out = ''
  let i = 0
  const n = css.length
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
      out += css.slice(i, j)
      i = j
    } else if (ch === '/' && css[i + 1] === '*') {
      const end = css.indexOf('*/', i + 2)
      i = end === -1 ? n : end + 2
      out += ' '
    } else {
      out += ch
      i++
    }
  }
  return out
}

/**
 * Collect all selector-list headers from a CSS string (excluding `@media`/etc.
 * headers themselves, `@keyframes`/`@font-face` bodies, and declaration blocks).
 */
export function extractSelectorLists(css) {
  const clean = stripCssComments(css)
  const lists = []
  const stack = [] // 'at-group' | 'skip'
  let skipDepth = 0
  let buf = ''
  let i = 0
  const n = clean.length

  while (i < n) {
    const ch = clean[i]
    if (ch === '"' || ch === "'") {
      const q = ch
      let j = i + 1
      while (j < n) {
        if (clean[j] === '\\') { j += 2; continue }
        if (clean[j] === q) { j++; break }
        j++
      }
      if (skipDepth === 0) buf += clean.slice(i, j)
      i = j
      continue
    }

    if (skipDepth > 0) {
      if (ch === '{') { stack.push('skip'); skipDepth++ }
      else if (ch === '}') { stack.pop(); skipDepth-- }
      i++
      continue
    }

    if (ch === ';') {
      buf = ''
      i++
      continue
    }

    if (ch === '{') {
      const header = buf.trim()
      buf = ''
      if (header.startsWith('@')) {
        if (/^@(?:-[a-z]+-)?(?:keyframes|font-face|page|property)\b/i.test(header)) {
          stack.push('skip')
          skipDepth++
        } else {
          stack.push('at-group')
        }
      } else {
        if (header) lists.push(header)
        stack.push('skip')
        skipDepth++
      }
      i++
      continue
    }

    if (ch === '}') {
      buf = ''
      if (stack.length > 0) stack.pop()
      i++
      continue
    }

    buf += ch
    i++
  }

  return lists
}

/** Blank quoted string literals inside a selector head so `.` inside `[attr="a.b"]` is ignored. */
function blankStrings(sel) {
  return sel.replace(/"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'/g, (m) => '_'.repeat(m.length))
}

const SKIN_OWNED_PREFIX = /^(?:lg|lgws|lgwsp)-/

/**
 * Determine if a native class at `pos` inside `blankedSel` is compounded with a
 * skin-owned `.lg-*`/`.lgws-*`/`.lgwsp-*` class (e.g. `.lg-settings-utility.has-features`).
 */
function isSkinCompoundModifier(blankedSel, pos) {
  let start = pos
  while (start > 0 && !/[\s,>+~()]/.test(blankedSel[start - 1])) start--
  let end = pos
  while (end < blankedSel.length && !/[\s,>+~()]/.test(blankedSel[end])) end++
  const compound = blankedSel.slice(start, end)
  return /\.(?:lg|lgws|lgwsp)-/.test(compound)
}

/**
 * Parse every `[class~=]`, `[class*=]`, and native `.class` token from CSS text.
 * Returns `{ attrSelectors: Array<{ op, token }>, classSelectors: Array<{ raw, token, validIdent, skinOwned }> }`.
 */
export function parseCssClassSelectors(css) {
  const attrSelectors = []
  const classSelectors = []
  const lists = extractSelectorLists(css)

  for (const list of lists) {
    for (const m of list.matchAll(/\[class([*~])=(['"])([^'"\]]+)\2\]/g)) {
      attrSelectors.push({ op: m[1], token: m[3] })
    }
    const blanked = blankStrings(list)
    // Match `.ident` where `.` is not preceded by `\` (escaped dot inside an ident is not a class boundary)
    const re = /(?<!\\)\.((?:\\[0-9a-fA-F]{1,6}[\t \r\n\f]?|\\[^\n\r\f]|[-_a-zA-Z0-9\u0080-\uffff])+)/g
    for (const m of blanked.matchAll(re)) {
      const dotIndex = m.index
      const raw = m[1]
      const validIdent = isValidCssIdentStart(raw)
      const token = unescapeCssIdent(raw)
      const skinOwned =
        SKIN_OWNED_PREFIX.test(token) ||
        ((token === 'has-features' || token.startsWith('is-')) && isSkinCompoundModifier(blanked, dotIndex))
      classSelectors.push({ raw, token, validIdent, skinOwned })
    }
  }

  return { attrSelectors, classSelectors }
}
