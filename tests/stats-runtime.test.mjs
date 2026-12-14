import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const statsSrc = readFileSync(resolve(root, 'src', 'stats.js'), 'utf8')

function createStatsHarness() {
  let activeSession = null
  const sessionListeners = new Set()

  function makeSession(initial = {}) {
    const subs = {
      contextPressure: new Set(),
      contextBreakdown: new Set(),
      sessionStats: new Set(),
      tokenUsage: new Set(),
    }
    const snaps = {
      contextPressure: initial.contextPressure || { projectedTokens: 1000, contextWindow: 10000 },
      contextBreakdown: initial.contextBreakdown || { systemTokens: 200, toolsTokens: 300, messageTokens: 500 },
      sessionStats: initial.sessionStats || { turns: 1, steps: 2, llmMs: 1000, toolMs: 500, ttftMs: 200, ttftSteps: 1, decodeMs: 1000, decodeTokens: 50 },
      tokenUsage: initial.tokenUsage || { uncachedInputTokens: 1000, cacheReadTokens: 2000, cacheWriteTokens: 0, outputTokens: 100 },
    }
    return {
      subs,
      face: {
        projections: {
          faceOf: (name) => ({
            getSnapshot: () => snaps[name],
            subscribe: (fn) => {
              subs[name].add(fn)
              return () => subs[name].delete(fn)
            },
          }),
        },
      },
      emit(name, patch) {
        snaps[name] = { ...snaps[name], ...patch }
        for (const fn of subs[name]) fn()
      },
    }
  }

  const s1 = makeSession()
  const s2 = makeSession({
    contextPressure: { projectedTokens: 5000, contextWindow: 10000 },
    sessionStats: { turns: 9, steps: 10, llmMs: 2000, toolMs: 1000, ttftMs: 400, ttftSteps: 2, decodeMs: 1000, decodeTokens: 80 },
  })
  activeSession = s1

  let nowMs = 1000
  const rafQueue = new Map()
  const timers = new Map()
  const intervals = new Set()
  let nextId = 1
  const resizeObservers = []
  let dockRight = 600
  let cardRight = 540
  let styleWrites = 0

  let renderCount = 0
  let hooks = []
  let hookIdx = 0
  let effects = []
  let mountedComp = null
  let unmounted = false

  const seatEl = {
    className: 'lg-stats',
    parentNode: null,
    style: new Proxy({}, {
      set(t, k, v) {
        if (k === 'marginInlineEnd') styleWrites++
        t[k] = v
        return true
      },
    }),
  }
  const cardEl = {
    tagName: 'DIV',
    querySelector: (s) => (s.includes('textarea') ? {} : null),
    getBoundingClientRect: () => ({ right: cardRight, left: 100, top: 10, bottom: 50 }),
  }
  const dockEl = {
    children: [],
    parentElement: null,
    querySelector: () => null,
    appendChild(el) {
      el.parentNode = this
      this.children.push(el)
    },
    removeChild(el) {
      const at = this.children.indexOf(el)
      if (at >= 0) this.children.splice(at, 1)
    },
    getBoundingClientRect: () => ({ right: dockRight, left: 0, top: 60, bottom: 90 }),
  }
  const colEl = { children: [cardEl, dockEl] }
  dockEl.parentElement = colEl

  let lastTree = null
  let panelMetrics = { offsetWidth: 300, offsetHeight: 280 }
  let anchorRect = { left: 200, right: 280, top: 300, bottom: 332, width: 80, height: 32 }

  function attachRefs(node) {
    if (!node || typeof node !== 'object') return
    if (node.props && node.props.ref && typeof node.props.ref === 'object') {
      const cls = String(node.props.className || '')
      if (cls.includes('lg-stats-panel')) {
        node.props.ref.current = {
          offsetWidth: panelMetrics.offsetWidth,
          offsetHeight: panelMetrics.offsetHeight,
          focus() {},
          contains: () => false,
        }
      } else if (cls.includes('lg-stats')) {
        node.props.ref.current = {
          getBoundingClientRect: () => anchorRect,
          contains: () => false,
        }
      }
    }
    for (const c of Array.isArray(node.children) ? node.children : []) {
      if (Array.isArray(c)) c.forEach(attachRefs)
      else attachRefs(c)
    }
  }

  function flushComponent() {
    if (unmounted || !mountedComp) return
    hookIdx = 0
    renderCount++
    lastTree = mountedComp()
    attachRefs(lastTree)
    for (const eff of effects) {
      if (eff.pending) {
        eff.pending = false
        if (typeof eff.cleanup === 'function') eff.cleanup()
        eff.cleanup = eff.fn()
      }
    }
  }

  const MockReact = {
    createElement(type, props, ...children) {
      return { type, props, children }
    },
    useState(init) {
      const i = hookIdx++
      if (!(i in hooks)) hooks[i] = typeof init === 'function' ? init() : init
      const set = (up) => {
        const prev = hooks[i]
        const next = typeof up === 'function' ? up(prev) : up
        if (Object.is(prev, next)) return
        hooks[i] = next
        flushComponent()
      }
      return [hooks[i], set]
    },
    useRef(init) {
      const i = hookIdx++
      if (!(i in hooks)) hooks[i] = { current: init }
      return hooks[i]
    },
    useEffect(fn, deps) {
      const i = hookIdx++
      const prev = hooks[i]
      const changed = !prev || !deps || deps.length !== prev.deps?.length || deps.some((d, j) => !Object.is(d, prev.deps[j]))
      if (changed) {
        const entry = prev || { cleanup: null }
        entry.deps = deps
        entry.fn = fn
        entry.pending = true
        hooks[i] = entry
        if (!effects.includes(entry)) effects.push(entry)
      }
    },
    useLayoutEffect(fn, deps) {
      return MockReact.useEffect(fn, deps)
    },
  }

  const sandbox = {
    Date: { now: () => nowMs },
    Math,
    Object,
    Set,
    Map,
    requestAnimationFrame: (fn) => {
      const id = nextId++
      rafQueue.set(id, fn)
      return id
    },
    cancelAnimationFrame: (id) => rafQueue.delete(id),
    setTimeout: (fn, ms) => {
      const id = nextId++
      timers.set(id, { fn, at: nowMs + (ms || 0) })
      return id
    },
    clearTimeout: (id) => timers.delete(id),
    setInterval: (fn, ms) => {
      const id = nextId++
      intervals.add({ id, ms })
      return id
    },
    clearInterval: () => {},
    ResizeObserver: class {
      constructor(cb) {
        this.cb = cb
        this.disconnected = false
        resizeObservers.push(this)
      }
      observe() {}
      disconnect() {
        this.disconnected = true
      }
    },
    window: { innerWidth: 1280, innerHeight: 800, addEventListener() {}, removeEventListener() {} },
    document: {
      documentElement: { setAttribute() {}, removeAttribute() {} },
      body: {},
      createElement: () => seatEl,
      querySelector: (s) => (s === '[data-composer-dock]' ? dockEl : null),
      addEventListener() {},
      removeEventListener() {},
    },
    Node: class {},
  }
  vm.createContext(sandbox)
  const factory = vm.runInContext(`(${statsSrc})`, sandbox)
  const ctx = {
    get: (k) =>
      k === 'uiSession'
        ? {
            current: {
              getSnapshot: () => ({ hooks: { session: activeSession.face } }),
              subscribe: (fn) => {
                sessionListeners.add(fn)
                return () => sessionListeners.delete(fn)
              },
            },
          }
        : null,
  }
  const req = (n) => {
    if (n === 'react') return MockReact
    if (n === 'react-dom/client') {
      return {
        createRoot: () => ({
          render: (el) => { if (typeof el.type === 'function') { mountedComp = el.type; flushComponent() } },
          unmount: () => {
            unmounted = true
            for (const eff of effects) if (typeof eff.cleanup === 'function') eff.cleanup()
          },
        }),
      }
    }
    if (n === 'react-dom') return { createPortal: (x) => x }
    throw new Error(n)
  }
  const inst = factory(req, ctx, {}, null)
  const stopMount = inst.mount()

  return {
    s1,
    s2,
    intervals,
    rafQueue,
    timers,
    resizeObservers,
    seatEl,
    dockEl,
    window: sandbox.window,
    get lastTree() { return lastTree },
    setViewport(w, h) {
      sandbox.window.innerWidth = w
      sandbox.window.innerHeight = h
    },
    setPanelMetrics(w, h) {
      panelMetrics = { offsetWidth: w, offsetHeight: h }
    },
    setAnchorRect(r) {
      anchorRect = r
    },
    get renderCount() { return renderCount },
    get styleWrites() { return styleWrites },
    advance(ms) {
      nowMs += ms
      for (const [id, t] of [...timers]) {
        if (t.at <= nowMs) {
          timers.delete(id)
          t.fn()
        }
      }
      for (const [id, fn] of [...rafQueue]) {
        rafQueue.delete(id)
        fn()
      }
    },
    switchSession(next) {
      activeSession = next
      for (const fn of sessionListeners) fn()
    },
    triggerResize(nextDockRight, nextCardRight) {
      dockRight = nextDockRight
      cardRight = nextCardRight
      for (const ro of resizeObservers) if (!ro.disconnected) ro.cb()
    },
    unmount() {
      stopMount()
    },
  }
}

describe('Reactive throttled stats & delta-checked ResizeObserver (Task 6.2)', () => {
  it('mounts with 0 setIntervals, batches rapid projection ticks with throttle+scalar equality, switches sessions cleanly, and cleans up handles on unmount', () => {
    const h = createStatsHarness()
    assert.equal(h.intervals.size, 0)
    const r0 = h.renderCount
    assert.equal(r0, 2) // initial mount + initial useEffect sync
    assert.equal(h.styleWrites, 1)
    assert.equal(h.seatEl.style.marginInlineEnd, '60px')

    // Rapid duplicate projection ticks inside 250ms coalesce and skip commit when collapsed pill scalars are unchanged
    h.s1.emit('tokenUsage', { uncachedInputTokens: 1001 }) // compact() still '3.1K', hitRate still 67%
    h.s1.emit('contextBreakdown', { messageTokens: 505 }) // panel closed -> pill pct unchanged
    assert.equal(h.renderCount, r0)

    h.advance(260)
    // Scalar metrics for collapsed pill didn't change -> 0 re-renders!
    assert.equal(h.renderCount, r0)

    // Real pill change triggers at most 1 throttled commit across 10 rapid bursts
    for (let k = 1; k <= 10; k++) {
      h.s1.emit('contextPressure', { projectedTokens: 2000 + k * 500 }) // pct jumps 20% -> 70%
    }
    assert.equal(h.renderCount, r0)
    h.advance(260)
    assert.equal(h.renderCount, r0 + 1)

    // Session switch releases stale s1 listeners and subscribes to s2 without polling
    assert.equal(h.s1.subs.contextPressure.size, 1)
    h.switchSession(h.s2)
    assert.equal(h.s1.subs.contextPressure.size, 0)
    assert.equal(h.s2.subs.contextPressure.size, 1)
    assert.equal(h.renderCount, r0 + 2)

    // Stale s1 tick no longer triggers anything
    h.s1.emit('contextPressure', { projectedTokens: 9000 })
    h.advance(300)
    assert.equal(h.renderCount, r0 + 2)

    // ResizeObserver debounces via rAF and skips style writes when rounded delta is unchanged
    h.triggerResize(620, 560) // delta still 60px!
    h.triggerResize(620, 560)
    assert.equal(h.styleWrites, 1)
    h.advance(16)
    assert.equal(h.styleWrites, 1)

    h.triggerResize(620, 520) // delta becomes 100px
    h.advance(16)
    assert.equal(h.styleWrites, 2)
    assert.equal(h.seatEl.style.marginInlineEnd, '100px')

    // Unmount disconnects ResizeObserver, session & projection subscriptions, and cancels rAF/timers
    h.unmount()
    assert.equal(h.s2.subs.contextPressure.size, 0)
    assert.equal(h.rafQueue.size, 0)
    assert.equal(h.timers.size, 0)
    assert.ok(h.resizeObservers.every((ro) => ro.disconnected))
  })

  it('clamps stats popover placement within 12px safe viewport insets and guards dock inset on narrow screens (Task 6.1)', () => {
    const h = createStatsHarness()
    try {
      const dockCssVars = {}
      h.dockEl.style = { setProperty: (k, v) => { dockCssVars[k] = v } }

      // 1. Composer card flush/past dock right -> inset clamps cleanly to >= 0px
      h.triggerResize(320, 340)
      h.advance(16)
      assert.equal(h.seatEl.style.marginInlineEnd, '0px')

      // 2. Narrow dock where full gap would shove seat off left edge -> clamps to dockWidth - seatWidth
      h.seatEl.offsetWidth = 140
      h.triggerResize(300, 80)
      h.advance(16)
      assert.equal(h.seatEl.style.marginInlineEnd, '160px')
      assert.equal(dockCssVars['--lg-dock-inset'], '160px')

      // 3. Narrow/short viewport placement clamps top/left/maxWidth/maxHeight within 12px insets
      h.setViewport(340, 360)
      h.setPanelMetrics(300, 400)
      h.setAnchorRect({ left: 10, right: 80, top: 20, bottom: 52, width: 70, height: 32 })

      const findNode = (node, pred) => {
        if (!node || typeof node !== 'object') return null
        if (pred(node)) return node
        for (const c of Array.isArray(node.children) ? node.children : []) {
          const hit = Array.isArray(c) ? c.map((x) => findNode(x, pred)).find(Boolean) : findNode(c, pred)
          if (hit) return hit
        }
        return null
      }

      const trigger = findNode(h.lastTree, (n) => String(n.props?.className || '').includes('lg-stats-trigger'))
      assert.ok(trigger, 'stats trigger rendered')
      trigger.props.onClick()
      h.advance(16)

      const panel = findNode(h.lastTree, (n) => String(n.props?.className || '').includes('lg-stats-panel'))
      assert.ok(panel, 'stats panel opened')
      assert.equal(panel.props.style.maxWidth, '316px')
      assert.equal(panel.props.style.maxHeight, '336px')
      const top = Number.parseInt(panel.props.style.top, 10)
      const left = Number.parseInt(panel.props.style.left, 10)
      assert.ok(left >= 12 && left + 300 <= 340 - 12, `left (${left}) + width fits inside [12, 328]`)
      assert.equal(top, 12, 'oversized height clamps to top=12px inset with 336px maxHeight')
    } finally {
      h.unmount()
    }
  })
})
