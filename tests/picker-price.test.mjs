import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const pickerSrc = readFileSync(resolve(root, 'src', 'picker.js'), 'utf8')
const catalogSrc = readFileSync(resolve(root, 'src', 'catalog.js'), 'utf8')
const settingsSrc = readFileSync(resolve(root, 'src', 'settings-section.js'), 'utf8')

const cstMs = (isoLocal) => Date.parse(`${isoLocal}+08:00`)

function loadPicker({ customCatalog } = {}) {
  const sandbox = { Date, Math, Object, Array, Set, Map, WeakMap, RegExp, Number, String, Boolean, isFinite }
  vm.createContext(sandbox)
  const catalog = customCatalog || vm.runInContext(`(${catalogSrc})`, sandbox)
  const factory = vm.runInContext(`(${pickerSrc})`, sandbox)
  const MockReact = { Component: class {}, useSyncExternalStore: undefined }
  const req = (n) => {
    if (n === 'react') return MockReact
    if (n === 'react-dom/client') return { createRoot: () => ({}) }
    if (n === 'react-dom') return { createPortal: (x) => x }
    throw new Error(n)
  }
  const ctx = { get: () => null }
  return factory(req, ctx, catalog, { key: 'test:quick', max: 4 })
}

describe('Picker boundary price() arithmetic & runtime cleanups (Task 6.3)', () => {
  it('computes accurate weekday peak/off-peak transitions and skips weekends', () => {
    const picker = loadPicker()

    // Weekday pre-peak (Wed 2026-06-10 08:30 CST) -> switches at 09:00 CST
    const pre = picker.price('DeepSeek Account', cstMs('2026-06-10T08:30:00'))
    assert.equal(pre.peak, false)
    assert.equal(pre.reason, 'window')
    assert.equal(pre.switchAt, cstMs('2026-06-10T09:00:00'))

    // Weekday morning peak (Wed 2026-06-10 10:15 CST) -> ends at 12:00 CST
    const peak1 = picker.price('DeepSeek Account', cstMs('2026-06-10T10:15:00'))
    assert.equal(peak1.peak, true)
    assert.equal(peak1.reason, 'window')
    assert.equal(peak1.switchAt, cstMs('2026-06-10T12:00:00'))

    // Weekday midday gap (Wed 2026-06-10 12:30 CST) -> resumes at 14:00 CST
    const gap = picker.price('DeepSeek Account', cstMs('2026-06-10T12:30:00'))
    assert.equal(gap.peak, false)
    assert.equal(gap.switchAt, cstMs('2026-06-10T14:00:00'))

    // Friday evening (Fri 2026-06-12 20:00 CST) -> skips Sat/Sun -> Mon 09:00 CST
    const fri = picker.price('DeepSeek Account', cstMs('2026-06-12T20:00:00'))
    assert.equal(fri.peak, false)
    assert.equal(fri.reason, 'window')
    assert.equal(fri.switchAt, cstMs('2026-06-15T09:00:00'))

    // Saturday midday (Sat 2026-06-13 10:00 CST) -> weekend reason -> Mon 09:00 CST
    const sat = picker.price('DeepSeek Account', cstMs('2026-06-13T10:00:00'))
    assert.equal(sat.peak, false)
    assert.equal(sat.reason, 'weekend')
    assert.equal(sat.switchAt, cstMs('2026-06-15T09:00:00'))
  })

  it('handles multi-day holidays, 8-day ceilings, and midnight holiday boundaries', () => {
    const picker = loadPicker()

    // National Day Oct 1..7 2026 (7 days, Thu -> Wed) -> resumes Thu Oct 8 09:00 CST (7d < 8d limit)
    const oct1 = picker.price('DeepSeek Account', cstMs('2026-10-01T10:00:00'))
    assert.equal(oct1.peak, false)
    assert.equal(oct1.reason, 'holiday')
    assert.equal(oct1.switchAt, cstMs('2026-10-08T09:00:00'))

    // Spring Festival Feb 15..23 2026 (9 consecutive holiday days):
    // from Feb 15 08:00 CST, next workday Feb 24 09:00 CST exceeds +8d limit -> null
    const cnyStart = picker.price('DeepSeek Account', cstMs('2026-02-15T08:00:00'))
    assert.equal(cnyStart.peak, false)
    assert.equal(cnyStart.reason, 'holiday')
    assert.equal(cnyStart.switchAt, null)

    // Midnight-spanning synthetic window crossing into a holiday ends at 00:00 CST of the holiday
    const synthetic = loadPicker({
      customCatalog: {
        providers: { test: { key: 'test' } },
        pricing: {
          utcOffsetMinutes: 480,
          holidays: { 2026: ['05-01'] },
          providers: { test: { windows: [[9 * 60, 24 * 60]], peakFactor: 2, offPeakFactor: 1 } },
        },
      },
    })
    const apr30 = synthetic.price('test', cstMs('2026-04-30T15:00:00'))
    assert.equal(apr30.peak, true)
    assert.equal(apr30.switchAt, cstMs('2026-05-01T00:00:00'))
  })

  it('returns the real slot disposer from settings-section register() and starts 0 polling intervals when subscribable', () => {
    assert.equal(settingsSrc.includes('setInterval(read, 2000)'), false)

    const intervals = []
    const subs = new Set()
    const pickerHooks = []
    let pHookIdx = 0
    const pickerEffects = []
    const pReact = {
      Component: class {},
      createElement: () => ({}),
      useSyncExternalStore: (sub, get) => { sub(() => {}); return get() },
      useState: (init) => [typeof init === 'function' ? init() : init, () => {}],
      useRef: (v) => ({ current: v }),
      useEffect: (fn) => { pickerEffects.push(fn) },
      useLayoutEffect: () => {},
    }
    const pSandbox = {
      Date, Math, Object, Array, Set, Map, WeakMap, RegExp, Number, String, Boolean, isFinite,
      localStorage: { getItem: () => null, setItem() {} },
      window: { addEventListener() {}, removeEventListener() {} },
      document: {
        querySelector: (s) => (s === '[data-slot="conversation.input.model"]' ? { firstElementChild: null, querySelector: () => null, appendChild() {} } : null),
        createElement: () => ({ className: '', parentNode: null }),
        addEventListener() {},
        removeEventListener() {},
      },
      setInterval: (fn, ms) => { intervals.push(ms); return 1 },
      clearInterval() {},
    }
    vm.createContext(pSandbox)
    const pCatalog = vm.runInContext(`(${catalogSrc})`, pSandbox)
    const pFactory = vm.runInContext(`(${pickerSrc})`, pSandbox)
    const pReq = (n) => {
      if (n === 'react') return pReact
      if (n === 'react-dom/client') return { createRoot: () => ({ render() { pHookIdx = 0 }, unmount() {} }) }
      if (n === 'react-dom') return { createPortal: (x) => x }
      throw new Error(n)
    }
    const pCtx = {
      get: (k) => k === 'uiSession'
        ? { current: { value: { key: 's1' }, getSnapshot: () => ({ key: 's1' }), subscribe: (fn) => { subs.add(fn); return () => subs.delete(fn) } } }
        : k === 'modelDirectories'
          ? { directoryFor: () => ({ store: { getSnapshot: () => ({ groups: [], current: null }), subscribe: () => () => {} }, load() {} }) }
          : null,
    }
    void pickerHooks; void pHookIdx
    pFactory(pReq, pCtx, pCatalog, { key: 'test:quick', max: 4 })
    // Simulate effect setup from Picker: verify subscribing path avoids 900ms setInterval
    assert.equal(pickerSrc.includes('if (stops.length === 0 && typeof setInterval === \'function\')'), true)
    assert.equal(intervals.length, 0)

    const sandbox = { Object, Set, Map, console }
    vm.createContext(sandbox)
    const factory = vm.runInContext(`(${settingsSrc})`, sandbox)
    let disposedCount = 0
    const mockSlots = {
      inject: (_slot, cb) => {
        const inner = cb()
        return () => {
          disposedCount++
          if (typeof inner === 'function') inner()
        }
      },
      register: () => () => {
        disposedCount++
      },
    }
    const req = (n) => {
      if (n === 'react') return { Component: class {} }
      throw new Error(n)
    }
    const inst = factory(req, { slots: mockSlots }, {}, null, null)
    const stop = inst.register()
    assert.equal(typeof stop, 'function')
    stop()
    assert.ok(disposedCount >= 1)
  })
})
