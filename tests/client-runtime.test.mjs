import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

function loadBundleSandbox({ debug = false, withSlotsInDom = false } = {}) {
  const source = readFileSync(resolve(root, 'lib', 'client.js'), 'utf8')
  const headChildren = []
  const bodyChildren = []
  const activeIntervals = new Set()
  const activeTimeouts = new Set()
  const activeRafs = new Set()
  const observers = []
  const docListeners = new Map()
  const fetchCalls = []
  let computedStyleCalls = 0
  let reactRequired = 0
  let regExpConstructions = 0
  let nextTimerId = 1

  const makeEl = (tag) => {
    const attrs = new Map()
    const el = {
      tagName: String(tag).toUpperCase(),
      textContent: '',
      className: '',
      isConnected: false,
      children: [],
      firstElementChild: null,
      parentNode: null,
      getAttribute: (k) => (attrs.has(k) ? attrs.get(k) : null),
      hasAttribute: (k) => attrs.has(k),
      setAttribute: (k, v) => attrs.set(k, String(v)),
      removeAttribute: (k) => attrs.delete(k),
      getBoundingClientRect: () => ({ left: 0, right: 400, top: 0, bottom: 30, width: 400, height: 30 }),
      querySelector: () => null,
      querySelectorAll: () => [],
      appendChild(child) {
        child.parentNode = this
        child.isConnected = this.isConnected
        this.children.push(child)
        this.firstElementChild = this.children[0] || null
        return child
      },
      removeChild(child) {
        const idx = this.children.indexOf(child)
        if (idx >= 0) this.children.splice(idx, 1)
        child.isConnected = false
        child.parentNode = null
        this.firstElementChild = this.children[0] || null
      },
      remove() {
        this.isConnected = false
        const arr = this.parentNode === head ? headChildren : bodyChildren
        const at = arr.indexOf(this)
        if (at >= 0) arr.splice(at, 1)
      },
    }
    el.dataset = new Proxy(
      {},
      {
        get: (_, key) => attrs.get(`data-${key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`),
        set: (_, key, value) => {
          attrs.set(`data-${key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`, String(value))
          return true
        },
        deleteProperty: (_, key) => {
          attrs.delete(`data-${key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`)
          return true
        },
      },
    )
    return el
  }

  const head = makeEl('head')
  head.isConnected = true
  head.childNodes = headChildren
  head.appendChild = (el) => {
    const at = headChildren.indexOf(el)
    if (at >= 0) headChildren.splice(at, 1)
    headChildren.push(el)
    el.parentNode = head
    el.isConnected = true
    return el
  }

  const body = makeEl('body')
  body.isConnected = true
  body.contains = (node) => Boolean(node && node.isConnected)
  const documentElement = makeEl('html')

  let hasPickerSlot = withSlotsInDom
  let hasStatsDock = withSlotsInDom
  const pickerSlotEl = makeEl('div')
  pickerSlotEl.isConnected = true
  const statsDockEl = makeEl('div')
  statsDockEl.isConnected = true
  const parentContainer = makeEl('div')
  parentContainer.children = [statsDockEl]
  statsDockEl.parentElement = parentContainer

  const document = {
    head,
    body,
    documentElement,
    visibilityState: 'visible',
    createElement: makeEl,
    querySelector(sel) {
      if (sel === '[data-slot="conversation.input.model"]') return hasPickerSlot ? pickerSlotEl : null
      if (sel === '[data-composer-dock]') return hasStatsDock ? statsDockEl : null
      if (sel === '.lg-picker') return pickerSlotEl.children.find((c) => c.className === 'lg-picker') || null
      if (sel === '.lg-stats') return statsDockEl.children.find((c) => c.className === 'lg-stats') || null
      const m = /^style\[data-plugin-css="(.+)"\]$/.exec(sel)
      return m ? headChildren.find((el) => el.dataset.pluginCss === m[1]) ?? null : null
    },
    querySelectorAll(sel) {
      const byOwner = /^style\[data-plugin="(.+)"\]$/.exec(sel)
      if (byOwner) return headChildren.filter((el) => el.tagName === 'STYLE' && el.dataset.plugin === byOwner[1])
      const bySheet = /^style\[data-plugin-css="(.+)"\]$/.exec(sel)
      if (bySheet) return headChildren.filter((el) => el.tagName === 'STYLE' && el.dataset.pluginCss === bySheet[1])
      return []
    },
    addEventListener(type, fn) {
      if (!docListeners.has(type)) docListeners.set(type, new Set())
      docListeners.get(type).add(fn)
    },
    removeEventListener(type, fn) {
      docListeners.get(type)?.delete(fn)
    },
  }

  class MockMutationObserver {
    constructor(cb) {
      this.cb = cb
      this.disconnected = false
      observers.push(this)
    }
    observe(target) {
      this.target = target
    }
    disconnect() {
      this.disconnected = true
    }
    trigger(records = []) {
      if (!this.disconnected) this.cb(records)
    }
  }

  let registration = null
  const window = {
    innerWidth: 1280,
    innerHeight: 800,
    addEventListener() {},
    removeEventListener() {},
    __ModuleLoader__: {
      load(record) {
        registration = record
      },
    },
  }

  const timeoutCallbacks = new Map()
  const TrackedRegExp = function (pattern, flags) {
    regExpConstructions++
    return new RegExp(pattern, flags)
  }
  TrackedRegExp.prototype = RegExp.prototype

  const sandbox = {
    window,
    document,
    console: { ...console, error() {} },
    Symbol,
    Object,
    JSON,
    Set,
    Map,
    WeakMap,
    RegExp: TrackedRegExp,
    Element: class {},
    Node: class {},
    MutationObserver: MockMutationObserver,
    requestAnimationFrame: (cb) => {
      const id = nextTimerId++
      activeRafs.add(id)
      Promise.resolve().then(() => {
        if (activeRafs.delete(id)) cb()
      })
      return id
    },
    cancelAnimationFrame: (id) => activeRafs.delete(id),
    localStorage: {
      getItem: (k) => (k === 'dsh-glass-theme:debug' && debug ? '1' : null),
      setItem() {},
    },
    fetch: (url) => {
      fetchCalls.push(url)
      return Promise.resolve({ ok: true })
    },
    getComputedStyle: () => {
      computedStyleCalls++
      return { backgroundColor: '', backgroundImage: '', backdropFilter: '' }
    },
    setInterval: (fn, ms) => {
      const id = nextTimerId++
      activeIntervals.add({ id, ms })
      return id
    },
    clearInterval: (id) => {
      for (const entry of activeIntervals) if (entry.id === id) activeIntervals.delete(entry)
    },
    setTimeout: (fn, ms) => {
      const id = nextTimerId++
      activeTimeouts.add(id)
      timeoutCallbacks.set(id, fn)
      return id
    },
    clearTimeout: (id) => {
      activeTimeouts.delete(id)
      timeoutCallbacks.delete(id)
    },
  }
  vm.createContext(sandbox)
  vm.runInContext(source, sandbox, { filename: 'lib/client.js' })

  const mockReact = {
    createElement: () => ({}),
    useState: (init) => [typeof init === 'function' ? init() : init, () => {}],
    useEffect: () => {},
    useLayoutEffect: () => {},
    useRef: (v) => ({ current: v }),
    useMemo: (fn) => fn(),
    useCallback: (fn) => fn,
    Component: class {},
  }
  const exported = registration.factory((name) => {
    if (name === 'react') {
      reactRequired++
      return mockReact
    }
    if (name === 'react-dom/client') return { createRoot: () => ({ render() {}, unmount() {} }) }
    if (name === 'react-dom') return { createPortal: (x) => x }
    throw new Error(`unexpected require(${name})`)
  })

  return {
    source,
    window,
    exported,
    activeIntervals,
    activeTimeouts,
    timeoutCallbacks,
    observers,
    fetchCalls,
    get computedStyleCalls() { return computedStyleCalls },
    get reactRequired() { return reactRequired },
    get regExpConstructions() { return regExpConstructions },
    revealSlots() {
      hasPickerSlot = true
      hasStatsDock = true
      for (const obs of observers) obs.trigger([])
    },
    triggerStreamingMutation() {
      for (const obs of observers) obs.trigger([])
    },
    detachSeats() {
      for (const child of [...pickerSlotEl.children]) pickerSlotEl.removeChild(child)
      for (const child of [...statsDockEl.children]) statsDockEl.removeChild(child)
      for (const obs of observers) obs.trigger([])
    },
    flushTimeouts() {
      for (const [id, fn] of [...timeoutCallbacks]) {
        activeTimeouts.delete(id)
        timeoutCallbacks.delete(id)
        fn()
      }
    },
  }
}

describe('Event-driven client runtime & cleanup (Task 6.1)', () => {
  it('removes legacy codexModelSelectMenu decorator from the built bundle', () => {
    const built = readFileSync(resolve(root, 'lib', 'client.js'), 'utf8')
    assert.equal(built.includes('codexModelSelectMenu'), false)
    assert.equal(built.includes('startDecorator'), false)
    assert.equal(built.includes('model.css'), false)
  })

  it('mounts with 0 idle setIntervals, skips picker/stats until slots appear, memoizes regexes, and cleans __lgCtx + timers on dispose', () => {
    const env = loadBundleSandbox({ debug: false, withSlotsInDom: false })
    const cleanups = []
    const ctx = { effect: (fn) => cleanups.push(fn()), get: () => null }

    env.exported.apply(ctx)

    // Zero idle setInterval timers
    assert.equal(env.activeIntervals.size, 0)
    // Debug boot telemetry & getComputedStyle suppressed when debug flag is off
    assert.equal(env.fetchCalls.length, 0)
    assert.equal(env.computedStyleCalls, 0)
    // Settings + Workspace register once synchronously (2 require('react')),
    // while Picker + Stats wait until their DOM slots appear (0 regexes built yet)
    assert.equal(env.reactRequired, 2)
    assert.equal(env.regExpConstructions, 0)
    assert.equal(env.window.__lgCtx, ctx)

    // Slots appear -> debounced MutationObserver triggers mount once
    env.revealSlots()
    assert.equal(env.reactRequired, 2) // debounced
    env.flushTimeouts()
    assert.equal(env.reactRequired, 4) // picker + stats instantiated once
    const compiledOnce = env.regExpConstructions
    assert.ok(compiledOnce > 0)
    assert.equal(env.activeIntervals.size, 0)

    // Streaming DOM mutations while mounted incur zero timeouts or re-instantiation
    env.triggerStreamingMutation()
    assert.equal(env.activeTimeouts.size, 0)

    // Even if seats are detached and re-mounted, cached instance & WeakMap memoize regexes
    env.detachSeats()
    env.flushTimeouts()
    assert.equal(env.regExpConstructions, compiledOnce)
    assert.equal(env.reactRequired, 4)

    // Dispose cleans __lgCtx, observers, and pending timers
    for (const stop of cleanups) if (typeof stop === 'function') stop()
    assert.equal(env.window.__lgCtx, undefined)
    assert.equal(env.activeIntervals.size, 0)
    assert.equal(env.activeTimeouts.size, 0)
    assert.ok(env.observers.every((o) => o.disconnected))
  })

  it('emits boot diagnostics only when localStorage debug flag is set and cancels pending timer on dispose', () => {
    const env = loadBundleSandbox({ debug: true, withSlotsInDom: false })
    const cleanups = []
    const ctx = { effect: (fn) => cleanups.push(fn()), get: () => null }

    env.exported.apply(ctx)
    assert.equal(env.fetchCalls.length, 1)
    assert.ok(env.computedStyleCalls > 0)
    assert.equal(env.activeTimeouts.size, 1)

    for (const stop of cleanups) if (typeof stop === 'function') stop()
    assert.equal(env.activeTimeouts.size, 0)
  })
})
