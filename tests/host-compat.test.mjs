import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
	discoverClientBundles,
	extractCssFromBundle,
	extractModuleClasses,
} from '../tools/extract-inventories.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

test('self-built Team Mode artifacts are removed', () => {
	const removedFiles = [
		'src/team.js',
		'src/css/team.css',
		'src/host/team-store.js',
		'src/host/team-live.js',
		'lib/host/team-store.js',
		'lib/host/team-live.js',
	];
	for (const rel of removedFiles) {
		assert.equal(existsSync(join(root, rel)), false, `${rel} should be removed`);
	}
	const clientBundle = readFileSync(join(root, 'lib/client.js'), 'utf8');
	for (const token of ['team-store', 'team-live', 'createTeam', '/dsh-glass-theme/team']) {
		assert.equal(clientBundle.includes(token), false, `lib/client.js must not reference ${token}`);
	}
	for (const entry of readdirSync(join(root, 'src/host'))) {
		const content = readFileSync(join(root, 'src/host', entry), 'utf8');
		for (const token of ['team-store', 'team-live', 'createTeam', '/dsh-glass-theme/team']) {
			assert.equal(content.includes(token), false, `src/host/${entry} must not reference ${token}`);
		}
	}
});

test('extract-inventories discovers deduplicated @deepseek-ai/* client bundles', () => {
	const packed = [
		{ path: '/dsh/node_modules/nested/node_modules/@deepseek-ai/dsh-cua/lib/client.js', size: 10 },
		{ path: '/dsh/node_modules/@deepseek-ai/dsh-cua/lib/client.js', size: 20 },
		{ path: '/dsh/node_modules/@deepseek-ai/dsh-client-ui-primitives/lib/client.js', size: 30 },
		{ path: '/dsh/node_modules/@deepseek-ai/dsh-experimental-liveshare/lib/client.js', size: 40 },
		{ path: '/dsh/node_modules/@deepseek-ai/dsh-cua/lib/index.js', size: 50 },
		{ path: '/dsh/node_modules/other-pkg/dsh-foo/lib/client.js', size: 60 },
	];
	const discovered = discoverClientBundles(packed);
	assert.deepEqual(
		discovered.map((b) => [b.pkg, b.path]),
		[
			['dsh-client-ui-primitives', '/dsh/node_modules/@deepseek-ai/dsh-client-ui-primitives/lib/client.js'],
			['dsh-cua', '/dsh/node_modules/@deepseek-ai/dsh-cua/lib/client.js'],
			['dsh-experimental-liveshare', '/dsh/node_modules/@deepseek-ai/dsh-experimental-liveshare/lib/client.js'],
		],
	);
});

test('extract-inventories extracts Rolldown CSS metadata maps, legacy const css, and module classes', () => {
	const rolldownFixture = `
		var Panel_module_css_default={"panel":\`_2ImnHa_panel\`,"title":\`_2ImnHa_title\`};
		return {
			meta: () => ({
				stylesheets: {
					"src/client/Panel.module.css": { text: context => \`._2ImnHa_panel{display:flex}\\n._2ImnHa_title{color:var(--dsw-alias-label-primary)}\` },
					"src/client/Extra.css": { text: (ctx) => ".extra{gap:4px}" }
				}
			})
		};
	`;
	const legacyFixture = `
		const css$1 = ".legacy_cls{padding:4px}";
		var Legacy_module_css_default = { "box": "legacy_box" };
	`;
	const rolldownCss = extractCssFromBundle(rolldownFixture);
	assert.equal(rolldownCss.length, 2);
	assert.ok(rolldownCss[0].includes('._2ImnHa_panel{display:flex}'));
	assert.ok(rolldownCss[1].includes('.extra{gap:4px}'));

	const legacyCss = extractCssFromBundle(legacyFixture);
	assert.deepEqual(legacyCss, ['.legacy_cls{padding:4px}']);

	const modules = extractModuleClasses(rolldownFixture + legacyFixture);
	assert.deepEqual(modules, {
		Panel: { panel: '_2ImnHa_panel', title: '_2ImnHa_title' },
		Legacy: { box: 'legacy_box' },
	});
});

function createPickerHarness({ snapshot, slots = [], lang = 'en-US', locale = null, sessionKey = 'session-a' } = {}) {
	const focusLog = [];
	const docHandlers = new Map();
	const winHandlers = new Map();
	const lsData = new Map();
	const activeRef = { current: null };

	const matchesSimple = (node, sel) => {
		if (!node || typeof node !== 'object' || !node.props) return false;
		const s = sel.trim();
		if (!s) return false;
		if (s === 'input') return node.type === 'input';
		if (s.startsWith('.')) {
			const cls = String(node.props.className || '');
			return cls.split(/\s+/).includes(s.slice(1));
		}
		if (s.startsWith('[') && s.endsWith(']')) {
			const inner = s.slice(1, -1);
			const eq = inner.indexOf('=');
			if (eq === -1) return node.props[inner] !== undefined;
			const attr = inner.slice(0, eq);
			const val = inner.slice(eq + 1).replace(/^['"]|['"]$/g, '');
			return node.props[attr] === val;
		}
		if (s.startsWith('button')) return node.type === 'button' && !node.props.disabled;
		return false;
	};

	const walkQuery = (node, selectorList, out) => {
		if (!node || typeof node !== 'object') return out;
		for (const sel of selectorList) {
			if (matchesSimple(node, sel)) {
				out.push(node.__dom);
				break;
			}
		}
		for (const child of Array.isArray(node.children) ? node.children : []) {
			walkQuery(child, selectorList, out);
		}
		return out;
	};

	function attachDomNode(node) {
		if (node.__dom) return node.__dom;
		const dom = {
			isConnected: true,
			get disabled() {
				return Boolean(node.props && node.props.disabled);
			},
			get offsetHeight() {
				return 180;
			},
			get offsetWidth() {
				return 360;
			},
			getBoundingClientRect() {
				return { top: 420, bottom: 452, left: 100, right: 320, width: 220, height: 32 };
			},
			getAttribute(attr) {
				return node.props ? node.props[attr] ?? null : null;
			},
			contains(other) {
				if (other === dom) return true;
				for (const c of Array.isArray(node.children) ? node.children : []) {
					if (c && typeof c === 'object' && attachDomNode(c).contains(other)) return true;
				}
				return false;
			},
			closest() {
				return null;
			},
			querySelectorAll(selectors) {
				const list = String(selectors).split(',').map((s) => s.trim());
				return walkQuery(node, list, []);
			},
			querySelector(selectors) {
				return dom.querySelectorAll(selectors)[0] || null;
			},
			focus() {
				activeRef.current = dom;
				const paneKey = node.props && node.props['data-model-menu-pane'];
				const aria = node.props && node.props['aria-label'];
				const cls = node.props && node.props.className;
				focusLog.push(paneKey ? `pane:${paneKey}` : aria ? `aria:${aria}` : cls || node.type);
			},
		};
		node.__dom = dom;
		return dom;
	}

	const slotNode = {
		firstElementChild: { setAttribute() {}, removeAttribute() {} },
		querySelector() {
			return null;
		},
		appendChild() {},
	};

	class MockNode {}
	class MockElement extends MockNode {}

	const savedGlobals = {
		window: Object.getOwnPropertyDescriptor(globalThis, 'window'),
		document: Object.getOwnPropertyDescriptor(globalThis, 'document'),
		Node: Object.getOwnPropertyDescriptor(globalThis, 'Node'),
		Element: Object.getOwnPropertyDescriptor(globalThis, 'Element'),
		localStorage: Object.getOwnPropertyDescriptor(globalThis, 'localStorage'),
		ResizeObserver: Object.getOwnPropertyDescriptor(globalThis, 'ResizeObserver'),
	};

	const setDoc = {
		documentElement: { lang },
		body: { appendChild() {}, removeChild() {} },
		get activeElement() {
			return activeRef.current;
		},
		querySelector(sel) {
			if (sel === '[data-slot="conversation.input.model"]') return slotNode;
			return null;
		},
		createElement() {
			return {
				className: '',
				parentNode: { removeChild() {} },
				querySelector() {
					return null;
				},
				appendChild() {},
			};
		},
		addEventListener(type, fn) {
			if (!docHandlers.has(type)) docHandlers.set(type, new Set());
			docHandlers.get(type).add(fn);
		},
		removeEventListener(type, fn) {
			if (docHandlers.has(type)) docHandlers.get(type).delete(fn);
		},
	};
	const setWin = {
		innerWidth: 1280,
		innerHeight: 800,
		addEventListener(type, fn) {
			if (!winHandlers.has(type)) winHandlers.set(type, new Set());
			winHandlers.get(type).add(fn);
		},
		removeEventListener(type, fn) {
			if (winHandlers.has(type)) winHandlers.get(type).delete(fn);
		},
	};

	Object.defineProperties(globalThis, {
		window: { configurable: true, writable: true, value: setWin },
		document: { configurable: true, writable: true, value: setDoc },
		Node: { configurable: true, writable: true, value: MockNode },
		Element: { configurable: true, writable: true, value: MockElement },
		localStorage: {
			configurable: true,
			writable: true,
			value: {
				getItem: (k) => (lsData.has(k) ? lsData.get(k) : null),
				setItem: (k, v) => {
					lsData.set(k, String(v));
				},
				removeItem: (k) => {
					lsData.delete(k);
				},
			},
		},
		ResizeObserver: {
			configurable: true,
			writable: true,
			value: class {
				observe() {}
				disconnect() {}
			},
		},
	});

	/* Stateful single-root hook + Class Component harness matching React 18 ordering */
	let currentInst = null;
	const pending = new Set();
	const passiveQueue = new Set();
	let flushQueued = false;
	const PORTAL = Symbol('portal');

	class Component {
		constructor(props) {
			this.props = props;
		}
	}

	const h = (type, props, ...children) => ({
		type,
		key: props && props.key !== undefined ? props.key : null,
		props: Object.assign({}, props || {}, { children: children.length === 1 ? children[0] : children }),
		children: children.flat(16).filter((c) => c !== null && c !== undefined && c !== false && c !== true),
	});

	function scheduleFlush() {
		if (flushQueued) return;
		flushQueued = true;
		Promise.resolve().then(() => {
			flushQueued = false;
			for (const inst of [...pending]) {
				pending.delete(inst);
				inst.commit();
			}
		});
	}

	function buildHost(el, parent) {
		if (el === null || el === undefined || el === false || el === true) return [];
		if (typeof el === 'string' || typeof el === 'number') return [String(el)];
		if (Array.isArray(el)) return el.flatMap((c) => buildHost(c, parent));
		if (el.$$typeof === PORTAL) return buildHost(el.children, parent);
		if (typeof el.type === 'function') {
			if (el.type.prototype && el.type.prototype.isReactComponent !== undefined || el.type.prototype instanceof Component) {
				const comp = new el.type(el.props);
				return buildHost(comp.render(), parent);
			}
			return buildHost(el.type(el.props), parent);
		}
		const node = { type: el.type, key: el.key, props: el.props, children: [], parent };
		node.children = buildHost(el.children, node);
		attachDomNode(node);
		return [node];
	}

	function attachRefs(node, sink) {
		if (Array.isArray(node.children)) {
			for (const c of node.children) if (c && typeof c === 'object') attachRefs(c, sink);
		}
		const ref = node.props && node.props.ref;
		const dom = attachDomNode(node);
		if (typeof ref === 'function') {
			ref(dom);
			sink.push(ref);
		} else if (ref && typeof ref === 'object') {
			ref.current = dom;
		}
	}

	function runEffects(inst, kind) {
		for (const slot of inst.hooks) {
			if (!slot || slot.kind !== 'effect' || slot.ran !== kind) continue;
			const changed =
				slot.deps === undefined ||
				slot.prevDeps === null ||
				slot.deps.length !== slot.prevDeps.length ||
				slot.deps.some((d, i) => !Object.is(d, slot.prevDeps[i]));
			if (!changed) continue;
			if (typeof slot.cleanup === 'function') slot.cleanup();
			slot.cleanup = slot.fn();
			slot.prevDeps = slot.deps;
		}
	}

	class Instance {
		constructor(el) {
			this.element = el;
			this.hooks = [];
			this.hookIndex = 0;
			this.mounted = false;
			this.queryRoot = null;
			this.prevRefCallbacks = [];
		}
		rerender() {
			if (!this.mounted) return;
			pending.add(this);
			scheduleFlush();
		}
		commit() {
			if (!this.mounted) return;
			this.hookIndex = 0;
			currentInst = this;
			const tree = this.element.type(this.element.props);
			currentInst = null;
			this.queryRoot = { type: 'h.root', props: {}, children: [] };
			this.queryRoot.children = buildHost(tree, this.queryRoot);
			for (const ref of this.prevRefCallbacks) ref(null);
			this.prevRefCallbacks = [];
			attachRefs(this.queryRoot, this.prevRefCallbacks);
			runEffects(this, 'layout');
			passiveQueue.add(this);
			Promise.resolve().then(() => {
				passiveQueue.delete(this);
				if (this.mounted) runEffects(this, 'passive');
			});
		}
	}

	const React = {
		Component,
		createElement: h,
		useState(initial) {
			const inst = currentInst;
			const idx = inst.hookIndex++;
			if (!inst.hooks[idx]) {
				inst.hooks[idx] = { kind: 'state', value: typeof initial === 'function' ? initial() : initial };
			}
			const slot = inst.hooks[idx];
			const set = (next) => {
				const v = typeof next === 'function' ? next(slot.value) : next;
				if (Object.is(v, slot.value)) return;
				slot.value = v;
				inst.rerender();
			};
			return [slot.value, set];
		},
		useLayoutEffect(fn, deps) {
			const inst = currentInst;
			const idx = inst.hookIndex++;
			if (!inst.hooks[idx]) inst.hooks[idx] = { kind: 'effect', ran: 'layout', fn, deps, prevDeps: null, cleanup: null };
			else Object.assign(inst.hooks[idx], { fn, deps });
		},
		useEffect(fn, deps) {
			const inst = currentInst;
			const idx = inst.hookIndex++;
			if (!inst.hooks[idx]) inst.hooks[idx] = { kind: 'effect', ran: 'passive', fn, deps, prevDeps: null, cleanup: null };
			else Object.assign(inst.hooks[idx], { fn, deps });
		},
		useRef(initial) {
			const inst = currentInst;
			const idx = inst.hookIndex++;
			if (!inst.hooks[idx]) inst.hooks[idx] = { kind: 'ref', current: initial };
			return inst.hooks[idx];
		},
	};

	const slotSubs = new Map();
	const currentSession = { key: sessionKey };
	const sessionSubs = new Set();
	let activeSlots = [...slots];

	const slotHost = {
		subscribe(key, fn) {
			if (!slotSubs.has(key)) slotSubs.set(key, new Set());
			slotSubs.get(key).add(fn);
			return () => slotSubs.get(key).delete(fn);
		},
		entriesOfSlot(key) {
			return activeSlots.filter((entry) => entry.slot === key);
		},
		reportEntryError() {},
	};

	const dirSubs = new Set();
	const dir = {
		store: {
			getSnapshot: () => snapshot,
			subscribe(fn) {
				dirSubs.add(fn);
				return () => dirSubs.delete(fn);
			},
		},
		load() {},
		async select() {},
	};

	const ctx = {
		slots: slotHost,
		...(locale ? { locale } : {}),
		get(name) {
			if (name === 'uiSession') {
				return {
					current: {
						get value() {
							return currentSession;
						},
						getSnapshot: () => currentSession,
						subscribe(fn) {
							sessionSubs.add(fn);
							return () => sessionSubs.delete(fn);
						},
					},
				};
			}
			if (name === 'modelDirectories') {
				return { directoryFor: () => dir };
			}
			throw new Error('service absent: ' + name);
		},
	};

	let rootInst = null;
	const requireShim = (id) => {
		if (id === 'react') return React;
		if (id === 'react-dom') return { createPortal: (children) => ({ $$typeof: PORTAL, children: [children] }) };
		if (id === 'react-dom/client') {
			return {
				createRoot() {
					return {
						render(el) {
							rootInst = new Instance(el);
							rootInst.mounted = true;
							rootInst.commit();
						},
						unmount() {
							if (!rootInst) return;
							rootInst.mounted = false;
							for (const s of rootInst.hooks) {
								if (s && s.kind === 'effect' && typeof s.cleanup === 'function') s.cleanup();
							}
							rootInst = null;
						},
					};
				},
			};
		}
		throw new Error('unexpected require: ' + id);
	};

	const catalogSrc = readFileSync(join(root, 'src/catalog.js'), 'utf8');
	const pickerSrc = readFileSync(join(root, 'src/picker.js'), 'utf8');
	const catalog = new Function(`return (${catalogSrc});`)();
	const createPicker = new Function(`${pickerSrc}\nreturn createPicker;`)();
	const api = createPicker(requireShim, ctx, catalog, { key: 'dsh-glass-theme:quick-providers', max: 4 });
	const unmountPicker = api.mount();

	const flush = async () => {
		for (let i = 0; i < 40; i += 1) {
			if (pending.size === 0 && passiveQueue.size === 0) break;
			await Promise.resolve();
			await new Promise((r) => setImmediate(r));
		}
	};

	const findAll = (pred, node = rootInst && rootInst.queryRoot, out = []) => {
		if (!node || typeof node !== 'object') return out;
		if (pred(node)) out.push(node);
		for (const c of Array.isArray(node.children) ? node.children : []) findAll(pred, c, out);
		return out;
	};
	const findOne = (pred) => findAll(pred)[0] || null;
	const textOf = (node) => {
		if (!node) return '';
		if (typeof node === 'string') return node;
		return (Array.isArray(node.children) ? node.children : []).map(textOf).join('');
	};

	const cleanup = () => {
		if (typeof unmountPicker === 'function') unmountPicker();
		for (const [key, desc] of Object.entries(savedGlobals)) {
			if (desc) Object.defineProperty(globalThis, key, desc);
			else delete globalThis[key];
		}
	};

	return {
		flush,
		findAll,
		findOne,
		textOf,
		focusLog,
		docHandlers,
		setSession(nextKey) {
			currentSession.key = nextKey;
			for (const fn of [...sessionSubs]) fn();
		},
		cleanup,
	};
}

test('model picker 0.3.0 openPane / model.pane detail navigation, Escape focus restoration, and session reset (Task 3.1)', async () => {
	const snapshot = {
		status: 'ready',
		pending: null,
		error: null,
		failures: [],
		routable: true,
		current: { provider: 'DeepSeek Account', model: 'deepseek-chat', reasoningEffort: null },
		groups: [
			{
				id: 'DeepSeek Account',
				name: 'DeepSeek Account',
				models: [{ id: 'deepseek-chat', name: 'DeepSeek Chat' }],
			},
		],
	};

	const receivedOptionOwnerProps = [];
	const receivedPaneOwnerProps = [];
	let teamEnabled = false;
	const toggleCalls = [];

	const TeamModeToggle = (props) => {
		receivedOptionOwnerProps.push(props);
		return {
			type: 'button',
			key: 'team-toggle',
			props: {
				type: 'button',
				role: 'menuitem',
				className: '_64OBAq_summary',
				'data-model-menu-pane': 'agent-team',
				disabled: props.locked,
				onClick: () => props.openPane({ key: 'agent-team', title: 'Agent Team' }),
			},
			children: ['Agent Team'],
		};
	};

	const TeamModePane = (props) => {
		receivedPaneOwnerProps.push(props);
		return {
			type: 'div',
			key: 'team-pane',
			props: { className: '_64OBAq_pane' },
			children: [
				{
					type: 'button',
					key: 'team-switch',
					props: {
						type: 'button',
						role: 'switch',
						'aria-checked': teamEnabled ? 'true' : 'false',
						className: '_64OBAq_toggle',
						onClick: () => {
							teamEnabled = !teamEnabled;
							toggleCalls.push(teamEnabled);
							props.dismiss();
						},
					},
					children: [teamEnabled ? 'ON' : 'OFF'],
				},
			],
		};
	};

	const h = createPickerHarness({
		snapshot,
		slots: [
			{ slot: 'conversation.input.model.options', options: { id: 'team-toggle' }, component: TeamModeToggle },
			{ slot: 'conversation.input.model.pane', options: { id: 'team-pane', key: 'agent-team' }, component: TeamModePane },
		],
	});

	try {
		await h.flush();
		const openPicker = async () => {
			const trigger = h.findOne((n) => n.props && n.props['aria-label'] === '选择模型');
			assert.ok(trigger, 'picker trigger renders');
			trigger.props.onClick();
			await h.flush();
		};

		// 1. Open picker -> option entry receives openPane -> click pushes single-frame detail view
		await openPicker();
		let card = h.findOne((n) => n.props && n.props.role === 'dialog');
		assert.equal(card.props['data-lg-view'], 'main');
		assert.equal(receivedOptionOwnerProps.length > 0, true);
		assert.equal(typeof receivedOptionOwnerProps.at(-1).openPane, 'function');

		const paneOpenerBtn = h.findOne((n) => n.props && n.props['data-model-menu-pane'] === 'agent-team');
		assert.ok(paneOpenerBtn, 'TeamModeToggle renders inside slot options');
		paneOpenerBtn.props.onClick();
		await h.flush();

		card = h.findOne((n) => n.props && n.props.role === 'dialog');
		assert.equal(card.props['data-lg-view'], 'detail');
		const detailBody = h.findOne((n) => n.props && typeof n.props.className === 'string' && n.props.className.includes('lg-picker-detail-body'));
		assert.ok(detailBody, 'detail pane renders detail body');
		assert.ok(h.textOf(card).includes('‹ 返回'), 'detail subhead includes back button');
		assert.ok(h.textOf(card).includes('Agent Team'), 'detail subhead includes pane title');
		assert.equal(receivedPaneOwnerProps.length > 0, true);
		assert.equal(receivedPaneOwnerProps.at(-1).openPane, undefined, 'conversation.input.model.pane must not receive openPane');

		// 2. Escape pops back to main and restores focus to [data-model-menu-pane="agent-team"]
		h.focusLog.length = 0;
		const keyHandlers = [...(h.docHandlers.get('keydown') || [])];
		assert.ok(keyHandlers.length > 0, 'Escape key handler attached');
		keyHandlers[0]({ key: 'Escape', preventDefault() {}, stopPropagation() {}, stopImmediatePropagation() {} });
		await h.flush();

		card = h.findOne((n) => n.props && n.props.role === 'dialog');
		assert.equal(card.props['data-lg-view'], 'main', 'Escape pops detail back to main');
		assert.equal(h.focusLog.includes('pane:agent-team'), true, 'Escape pop restores focus to [data-model-menu-pane="agent-team"]');

		// 3. Re-enter detail pane, toggle TeamModePane switch, and verify dismiss() closes card & clears detail view
		h.findOne((n) => n.props && n.props['data-model-menu-pane'] === 'agent-team').props.onClick();
		await h.flush();
		const switchBtn = h.findOne((n) => n.props && n.props.className === '_64OBAq_toggle');
		assert.ok(switchBtn, 'TeamModePane switch renders in detail body');
		switchBtn.props.onClick();
		await h.flush();
		assert.deepEqual(toggleCalls, [true]);
		assert.equal(h.findOne((n) => n.props && n.props.role === 'dialog'), null, 'dismiss() closes picker card');

		// 4. Reopening always starts cleanly on main view; switching sessions resets detail state
		await openPicker();
		card = h.findOne((n) => n.props && n.props.role === 'dialog');
		assert.equal(card.props['data-lg-view'], 'main', 'reopen after dismiss resets to main view');

		h.findOne((n) => n.props && n.props['data-model-menu-pane'] === 'agent-team').props.onClick();
		await h.flush();
		assert.equal(h.findOne((n) => n.props && n.props.role === 'dialog').props['data-lg-view'], 'detail');

		h.setSession('session-b');
		await h.flush();
		const switchedCard = h.findOne((n) => n.props && n.props.role === 'dialog');
		assert.equal(switchedCard.props['data-lg-view'], 'main', 'session switch clears detail view state back to main');
		assert.equal(
			h.findOne((n) => n.props && typeof n.props.className === 'string' && n.props.className.includes('lg-picker-detail-body')),
			null,
			'detail body unmounts on session switch',
		);
	} finally {
		h.cleanup();
	}
});

test('model picker 0.3.0 localized model.badge resolution & separation from multiplier/price chips (Task 3.2)', async () => {
	const makeSnapshot = (currentModelId = 'm-str') => ({
		status: 'ready',
		pending: null,
		error: null,
		failures: [],
		routable: true,
		current: { provider: 'workbuddy', model: currentModelId, reasoningEffort: null },
		groups: [
			{
				id: 'workbuddy',
				name: 'workbuddy',
				models: [
					{
						id: 'm-str',
						name: 'Model Alpha · x0.34',
						badge: { text: 'New', tone: 'info' },
					},
					{
						id: 'm-loc',
						name: 'Model Beta · x1.5',
						badge: { text: { en: 'Fast', zh: '极速' }, tone: 'success' },
					},
					{
						id: 'm-empty',
						name: 'Model Plain',
						badge: { text: '   ', tone: 'warning' },
					},
				],
			},
			{
				id: 'DeepSeek Account',
				name: 'DeepSeek Account',
				models: [{ id: 'deepseek-chat', name: 'DeepSeek Chat' }],
			},
		],
	});

	// 1. zh locale via documentElement.lang + string badge + empty badge omission + multiplier separation
	const hZh = createPickerHarness({ snapshot: makeSnapshot('m-loc'), lang: 'zh-CN' });
	try {
		await hZh.flush();
		const trigger = hZh.findOne((n) => n.props && n.props['aria-label'] === '选择模型');
		const triggerBadge = hZh.findAll((n) => n.props && n.props.className === 'lg-picker-model-badge', trigger);
		assert.equal(triggerBadge.length, 1);
		assert.equal(triggerBadge[0].props['data-lg-tone'], 'success');
		assert.equal(hZh.textOf(triggerBadge[0]), '极速');

		const triggerPriceBadge = hZh.findAll((n) => n.props && n.props.className === 'lg-picker-badge', trigger);
		const triggerEffortMult = hZh.findAll((n) => n.props && n.props.className === 'lg-picker-effort', trigger);
		assert.equal(triggerEffortMult.length, 1);
		assert.equal(hZh.textOf(triggerEffortMult[0]), '×1.5');
		assert.equal(triggerPriceBadge.length, 0, 'workbuddy model does not merge multiplier or model.badge into .lg-picker-badge');

		trigger.props.onClick();
		await hZh.flush();

		const optStr = hZh.findOne((n) => n.props && n.props['data-lg-model'] === 'm-str');
		const optLoc = hZh.findOne((n) => n.props && n.props['data-lg-model'] === 'm-loc');
		const optEmpty = hZh.findOne((n) => n.props && n.props['data-lg-model'] === 'm-empty');

		const strBadges = hZh.findAll((n) => n.props && n.props.className === 'lg-picker-model-badge', optStr);
		const strMults = hZh.findAll((n) => n.props && n.props.className === 'lg-picker-mult', optStr);
		assert.equal(strBadges.length, 1);
		assert.equal(strBadges[0].props['data-lg-tone'], 'info');
		assert.equal(hZh.textOf(strBadges[0]), 'New');
		assert.equal(strMults.length, 1);
		assert.equal(hZh.textOf(strMults[0]), '×0.34');

		const locBadges = hZh.findAll((n) => n.props && n.props.className === 'lg-picker-model-badge', optLoc);
		assert.equal(locBadges.length, 1);
		assert.equal(hZh.textOf(locBadges[0]), '极速');

		const emptyBadges = hZh.findAll((n) => n.props && n.props.className === 'lg-picker-model-badge', optEmpty);
		assert.equal(emptyBadges.length, 0, 'whitespace/missing badge text renders no badge node');
	} finally {
		hZh.cleanup();
	}

	// 2. Fallback to en when documentElement.lang is empty, and ctx.locale.resolveText override, plus DeepSeek price chip isolation
	const hEn = createPickerHarness({
		snapshot: { ...makeSnapshot('deepseek-chat'), current: { provider: 'DeepSeek Account', model: 'deepseek-chat', reasoningEffort: null } },
		lang: '',
	});
	try {
		await hEn.flush();
		const trigger = hEn.findOne((n) => n.props && n.props['aria-label'] === '选择模型');
		const modelBadges = hEn.findAll((n) => n.props && n.props.className === 'lg-picker-model-badge', trigger);
		assert.equal(modelBadges.length, 0);

		trigger.props.onClick();
		await hEn.flush();
		const card = hEn.findOne((n) => n.props && n.props.role === 'dialog');
		const priceBadge = hEn.findAll((n) => n.props && n.props.className === 'lg-picker-badge', card);
		assert.equal(priceBadge.length, 1, 'DeepSeek Account renders dedicated peak/off-peak .lg-picker-badge in card header');
		const optLoc = hEn.findOne((n) => n.props && n.props['data-lg-model'] === 'm-loc');
		const locBadges = hEn.findAll((n) => n.props && n.props.className === 'lg-picker-model-badge', optLoc);
		const locMults = hEn.findAll((n) => n.props && n.props.className === 'lg-picker-mult', optLoc);
		assert.equal(hEn.textOf(locBadges[0]), 'Fast', 'falls back to en when documentElement.lang is unset');
		assert.equal(hEn.textOf(locMults[0]), '×1.5', 'reseller multiplier stays separate in .lg-picker-mult');
	} finally {
		hEn.cleanup();
	}

	const hLocaleSvc = createPickerHarness({
		snapshot: makeSnapshot('m-loc'),
		lang: 'en-US',
		locale: { resolveText: (map) => (map && map.zh ? `服务:${map.zh}` : '') },
	});
	try {
		await hLocaleSvc.flush();
		const trigger = hLocaleSvc.findOne((n) => n.props && n.props['aria-label'] === '选择模型');
		const badge = hLocaleSvc.findAll((n) => n.props && n.props.className === 'lg-picker-model-badge', trigger)[0];
		assert.equal(hLocaleSvc.textOf(badge), '服务:极速', 'prefers ctx.locale.resolveText when provided');
	} finally {
		hLocaleSvc.cleanup();
	}
});

test('package.json declares 0.3.0 DshPackageManifest fields and valid icon.svg (Task 4.3)', () => {
	const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
	assert.equal(pkg.icon, './icon.svg');
	assert.ok(Array.isArray(pkg.files) && pkg.files.includes('icon.svg'), 'files array includes icon.svg');
	assert.equal(pkg.engines?.dsh, '>=0.3.0-rc.1');
	assert.equal(pkg.dsh?.manifestVersion, 1);
	assert.equal(pkg.dsh?.engines?.dsh, '>=0.3.0-rc.1');
	assert.deepEqual(pkg.dsh?.client?.inject, []);

	const iconPath = join(root, 'icon.svg');
	assert.equal(existsSync(iconPath), true, 'icon.svg exists at package root');
	const svg = readFileSync(iconPath);
	assert.ok(svg.byteLength > 0 && svg.byteLength <= 256 * 1024, 'icon.svg fits within 256 KiB manifest limit');
	assert.match(svg.toString('utf8'), /<svg[\s>]/, 'icon.svg contains an <svg> root element');
});


