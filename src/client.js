/**
 * Liquid Glass — client half.
 *
 * Two jobs:
 *
 *   1. get the stylesheets into the document, in order, owned by this package,
 *      and take them out again on unload. Everything visual lives in src/css/.
 *
 *   2. DECORATE two surfaces the skin does not own and the app does not
 *      describe: the composer model picker (rendered by dsh-codex-subscription)
 *      and — for the pricing chip — DeepSeek's published peak schedule. The app
 *      exposes a model's id and label and nothing else, so provider icons,
 *      one-line descriptions and the peak/off-peak factor can only come from
 *      here. src/catalog.js holds that data; this file holds the logic.
 *
 * Deliberately NOT done here:
 *   - no token registration via ctx.theme.overrideTokens(): the theme service
 *     writes overrides as inline custom properties on <body>, which outranks any
 *     stylesheet for body itself and would have to duplicate all ~150 tokens in
 *     two modes. src/css/tokens.css re-keys the same names on `body` and
 *     `body[data-ds-dark-theme]` instead — one source of truth, mode-aware by
 *     the app's own attribute.
 *   - no slot registration: the skin restyles shipped surfaces rather than
 *     adding new ones, so it must not take over any slot the app renders into.
 *   - no React: the host components are not ours to re-render, so decoration is
 *     additive DOM that the app can wipe at any time — which it does, on every
 *     re-render. The decorator therefore re-heals itself on a poll instead of
 *     assuming it runs once.
 *
 * Built by tools/build.mjs, which inlines src/css/*.css into `sheets` and
 * src/catalog.js into `catalog`. Edit the sources, never lib/client.js.
 */

window.__ModuleLoader__.load({
	id: 'dsh-glass-theme',
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' });

		/** @type {{ id: string, css: string }[]} — inlined at build time. */
		const sheets = /*__SHEETS__*/null;

		/** @type {object} — inlined from src/catalog.js at build time. */
		const catalog = /*__CATALOG__*/null;

		/** @type {Function} — inlined from src/picker.js at build time. */
		const createPicker = /*__PICKER__*/null;

		/** @type {Function} — inlined from src/stats.js at build time. */
		const createStats = /*__STATS__*/null;

		/** @type {Function} — inlined from src/settings-section.js at build time. */
		const createSettingsSection = /*__SETTINGS_SECTION__*/null;

		/** @type {Function} — inlined from src/workspace.js at build time. */
		const createWorkspace = /*__WORKSPACE__*/null;

		/** @type {Function} — inlined from src/layers.js at build time. */
		const createLayers = /*__LAYERS__*/null;

		/** Build stamp, inlined at build time. */
		const built = /*__BUILT__*/"";

		const PACKAGE = 'dsh-glass-theme';

	/* ================================================================== *
	 * Stylesheet mounting
	 * ================================================================== */

	/**
	 * Install the sheets and keep them installed — with a hard stop.
	 *
	 * Ordering matters twice over: the app injects its CSS-module tags as
	 * each client module loads, and several shipped rules win on equal
	 * specificity alone. Moving a style element to the end of <head> re-runs
	 * it in that position, which is cheaper and safer than escalating
	 * specificity everywhere.
	 *
	 * The mount is idempotent and event-driven. `raise` is the only writer:
	 * it reconciles the document toward the declared sheet set and writes
	 * NOTHING when the document already matches (`settled`). Its own writes
	 * are recorded and filtered out of the mutation records it observes, so
	 * the reconcile can never echo with itself — the failure mode of the
	 * append-always version, which moved its own tags on every frame and
	 * then reacted to the records of those moves forever.
	 *
	 * Ownership is registered on the document itself, so it also survives a
	 * full plugin reload: a newer mount reuses the same tags, and an
	 * obsolete disposer stops its own timers and observers but leaves the
	 * sheets and the active-skin markers to the mount that owns the
	 * document now.
	 */
	const mount = (shared) => {
		const OWNER_KEY = '__dshGlassSkinOwner';
		let disposed = false;
		let token = null;
		let registered = false;
		try {
			token = {};
			document[OWNER_KEY] = token;
			registered = true;
		} catch (error) {
			/* a document that refuses the property keeps legacy behavior */
			token = null;
			registered = false;
		}
		const isCurrentOwner = () => registered === false || document[OWNER_KEY] === token;
		const owned = () => disposed === false && isCurrentOwner();

		/* Nodes this mount itself inserted or moved; their mutation records
		 * are self-echo and must not schedule another repair. */
		const selfWrites = new Set();

		const attr = (node, name) => {
			try {
				if (node !== null && node !== undefined && typeof node.getAttribute === 'function') return node.getAttribute(name);
			} catch (error) {
				/* not an element */
			}
			return null;
		};
		const sheetIndexById = new Map(sheets.map((sheet, index) => [sheet.id, index]));
		const sheetIndex = (id) => (id === null || id === undefined ? -1 : sheetIndexById.get(id) ?? -1);
		const activeIds = new Set(sheets.filter((sheet) => sheet.lazy !== true).map((sheet) => sheet.id));
		if (shared && shared.pendingSheets) {
			for (const id of shared.pendingSheets) if (sheetIndex(id) >= 0) activeIds.add(id);
		}
		const activeSheets = () => sheets.filter((sheet) => activeIds.has(sheet.id));
		const isOurs = (node) => attr(node, 'data-plugin') === PACKAGE && activeIds.has(attr(node, 'data-plugin-css'));
		const isHostSheet = (node) => {
			const name = node === null || node === undefined ? '' : node.nodeName ?? node.tagName ?? '';
			const upper = String(name).toUpperCase();
			if (upper === 'STYLE') return attr(node, 'data-plugin') !== PACKAGE;
			if (upper === 'LINK') return /\bstylesheet\b/i.test(String(attr(node, 'rel') ?? ''));
			return false;
		};
		const head = () => document.head ?? document.documentElement ?? null;
		const childrenOf = (parent) => {
			const list = parent === null || parent === undefined ? null : parent.childNodes ?? parent.children;
			if (list === null || list === undefined || typeof list.length !== 'number') return [];
			const out = [];
			for (let i = 0; i < list.length; i++) {
				const node = list[i];
				if (node !== null && node !== undefined && (node.nodeType === undefined || node.nodeType === 1)) {
					out.push(node);
				}
			}
			return out;
		};
		const nodesOf = (list) => {
			if (list === null || list === undefined) return [];
			if (typeof list.length === 'number') {
				const out = [];
				for (let i = 0; i < list.length; i++) out.push(list[i]);
				return out;
			}
			return list;
		};

		/** The document already shows exactly the active sheet set, in declared
		 *  order, with no host stylesheet after our block. */
		const settled = (parent) => {
			try {
				const kids = childrenOf(parent);
				const active = activeSheets();
				let expected = 0;
				let firstOurs = -1;
				const seen = new Set();
				for (let at = 0; at < kids.length; at++) {
					const node = kids[at];
					if (isOurs(node)) {
						const id = attr(node, 'data-plugin-css');
						if (seen.has(id)) return false;
						seen.add(id);
						if (firstOurs === -1) firstOurs = at;
						if (expected >= active.length || active[expected].id !== id) return false;
						expected += 1;
						continue;
					}
					if (attr(node, 'data-plugin') === PACKAGE && sheetIndex(attr(node, 'data-plugin-css')) >= 0) {
						return false;
					}
					if (firstOurs !== -1 && isHostSheet(node)) return false;
				}
				return seen.size === active.length;
			} catch (error) {
				return false;
			}
		};

		/** Reconcile toward the active sheet set. Writes nothing when settled;
		 *  drops duplicates and avoids moving already-settled sheets. */
		const raise = (force) => {
			if (owned() === false) return;
			const parent = head();
			if (parent === null || typeof document.createElement !== 'function') return;
			if (force !== true && document.visibilityState === 'hidden') return;
			try {
				const kept = new Map();
				for (const node of childrenOf(parent)) {
					if (attr(node, 'data-plugin') !== PACKAGE) continue;
					const id = attr(node, 'data-plugin-css');
					if (sheetIndex(id) < 0) continue;
					if (!activeIds.has(id) || kept.has(id)) {
						selfWrites.add(node);
						node.remove();
					} else {
						kept.set(id, node);
					}
				}
				if (settled(parent)) return;
				const active = activeSheets();
				if (typeof parent.insertBefore === 'function') {
					const kids = childrenOf(parent);
					let lastHostIdx = -1;
					const posById = new Map();
					for (let at = 0; at < kids.length; at++) {
						const node = kids[at];
						if (isHostSheet(node)) lastHostIdx = at;
						else if (isOurs(node)) posById.set(attr(node, 'data-plugin-css'), at);
					}
					let anchor = null;
					let anchorOrigIdx = Infinity;
					for (let i = active.length - 1; i >= 0; i--) {
						const sheet = active[i];
						const existing = kept.get(sheet.id);
						const pos = posById.get(sheet.id);
						if (existing !== undefined && pos !== undefined && pos > lastHostIdx && pos < anchorOrigIdx) {
							anchor = existing;
							anchorOrigIdx = pos;
							continue;
						}
						let tag = existing ?? document.querySelector(`style[data-plugin-css="${sheet.id}"]`);
						if (tag === null || tag === undefined) {
							tag = document.createElement('style');
							tag.dataset.plugin = PACKAGE;
							tag.dataset.pluginCss = sheet.id;
							tag.textContent = sheet.css;
						}
						selfWrites.add(tag);
						if (anchor === null) parent.appendChild(tag);
						else parent.insertBefore(tag, anchor);
						anchor = tag;
					}
				} else {
					for (const sheet of active) {
						let tag = kept.get(sheet.id) ?? document.querySelector(`style[data-plugin-css="${sheet.id}"]`);
						if (tag === null || tag === undefined) {
							tag = document.createElement('style');
							tag.dataset.plugin = PACKAGE;
							tag.dataset.pluginCss = sheet.id;
							tag.textContent = sheet.css;
						}
						selfWrites.add(tag);
						parent.appendChild(tag);
					}
				}
			} catch (error) {
				/* the document went away mid-reconcile */
			}
		};

		const hasPendingOptionalSheets = () => owned() && activeIds.size < sheets.length;

		const ensureSheet = (id) => {
			if (owned() === false || sheetIndex(id) < 0) return;
			if (!activeIds.has(id)) activeIds.add(id);
			raise(true);
		};

		const OPTIONAL_SURFACE_SELECTORS = {
			settings: '[data-slot="settings.section"], .AnXs9G_panel, .AnXs9G_overlay',
			pages: '[data-global-panel], .V7pFBG_page, .olCj9W_page, .jrmgQW_section, .xeixwq_table, .St8tea_dialog, .J8V0KW_dialog, .GgDvFW_section, .-PnIza_page, .aSUjUq_dialog, .IaANiq_section, ._8CMxZG_section, .eYAgfq_section, .SapO1q_dialog',
			workspace: '.lgwsp-workspace-shell, .lgws-page',
			settingsSection: '.lg-settings',
			experimental: '._0gbsCq_root, .Fqi13q_panel, .m2ldKG_layer, ._5hIrkG_editor, ._i1n9a_root, .ZvNmUa_list, ._acXkG_root, ._99u7qW_modal, .O9N_wq_root, .fD5ZVa_trigger, .iy1EbG_toolbar, .QzlEZq_modal, .DV-DMW_banner, .-vOKNW_root',
		};

		const checkOptionalSurfaces = () => {
			if (!hasPendingOptionalSheets() || typeof document.querySelector !== 'function') return;
			try {
				if (!activeIds.has('dsh-glass-theme/settings.css') &&
					document.querySelector(OPTIONAL_SURFACE_SELECTORS.settings)) {
					ensureSheet('dsh-glass-theme/settings.css');
				}
				if (!activeIds.has('dsh-glass-theme/pages.css') &&
					document.querySelector(OPTIONAL_SURFACE_SELECTORS.pages)) {
					ensureSheet('dsh-glass-theme/pages.css');
					ensureSheet('dsh-glass-theme/settings.css');
				}
				if (!activeIds.has('dsh-glass-theme/workspace.css') &&
					document.querySelector(OPTIONAL_SURFACE_SELECTORS.workspace)) {
					ensureSheet('dsh-glass-theme/workspace.css');
				}
				if (!activeIds.has('dsh-glass-theme/settings-section.css') &&
					document.querySelector(OPTIONAL_SURFACE_SELECTORS.settingsSection)) {
					ensureSheet('dsh-glass-theme/settings-section.css');
				}
				if (!activeIds.has('dsh-glass-theme/experimental.css') &&
					document.querySelector(OPTIONAL_SURFACE_SELECTORS.experimental)) {
					ensureSheet('dsh-glass-theme/experimental.css');
				}
			} catch (error) {
				/* stub document without complex selectors */
			}
		};

		if (shared) {
			shared.ensureSheet = ensureSheet;
			shared.checkOptionalSurfaces = checkOptionalSurfaces;
			shared.hasPendingOptionalSheets = hasPendingOptionalSheets;
		}

		/* One scheduled repair at a time: frames first, a timeout as the
		 * scheduler of last resort. */
		let pending = null;
		const runRepair = () => {
			pending = null;
			raise(false);
		};
		const cancelRepair = () => {
			if (pending === null) return;
			if (pending.kind === 'raf' && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(pending.id);
			if (pending.kind === 'timeout' && typeof clearTimeout === 'function') clearTimeout(pending.id);
			pending = null;
		};
		const queueRepair = () => {
			if (owned() === false || pending !== null) return;
			if (typeof requestAnimationFrame === 'function') pending = { kind: 'raf', id: requestAnimationFrame(runRepair) };
			else if (typeof setTimeout === 'function') pending = { kind: 'timeout', id: setTimeout(runRepair, 0) };
			else runRepair();
		};

		let observedHead = null;
		const observer =
			typeof MutationObserver === 'function'
				? new MutationObserver((records) => {
						if (owned() === false) return;
						let relevant = false;
						for (const record of records) {
							for (const node of nodesOf(record.addedNodes)) {
								if (selfWrites.has(node)) continue;
								if (isHostSheet(node) || isOurs(node)) {
									relevant = true;
									break;
								}
							}
							if (relevant) break;
							for (const node of nodesOf(record.removedNodes)) {
								if (selfWrites.has(node)) continue;
								if (isHostSheet(node) || isOurs(node)) {
									relevant = true;
									break;
								}
							}
							if (relevant) break;
						}
						selfWrites.clear();
						if (relevant) queueRepair();
					})
				: null;
		const ensureObserving = (target) => {
			if (observer === null || target === null || target === undefined || target === observedHead) return;
			try {
				observer.disconnect();
			} catch (error) {
				/* not observing yet */
			}
			try {
				observer.observe(target, { childList: true });
				observedHead = target;
			} catch (error) {
				observedHead = null;
			}
		};

		let observedBody = null;
		const bodyObserver =
			typeof MutationObserver === 'function'
				? new MutationObserver(() => {
						checkOptionalSurfaces();
					})
				: null;
		const ensureBodyObserving = () => {
			if (bodyObserver === null || document.body === null || document.body === undefined || document.body === observedBody) return;
			try {
				bodyObserver.observe(document.body, { childList: true, subtree: false });
				observedBody = document.body;
			} catch (error) {
				observedBody = null;
			}
		};

		/* Observe documentElement for wholesale <head> replacement, and attach
		 * bodyObserver if document.body arrives after mount. */
		const rootObserver =
			typeof MutationObserver === 'function' && document.documentElement !== null && document.documentElement !== undefined
				? new MutationObserver((records) => {
						if (owned() === false) return;
						ensureBodyObserving();
						const currentHead = head();
						if (currentHead !== observedHead) {
							ensureObserving(currentHead);
							raise(false);
							return;
						}
						for (const record of records) {
							for (const node of nodesOf(record.addedNodes)) {
								if (String(node?.nodeName ?? node?.tagName ?? '').toUpperCase() === 'HEAD') {
									ensureObserving(currentHead);
									raise(false);
									return;
								}
							}
						}
					})
				: null;
		if (rootObserver !== null) {
			try {
				rootObserver.observe(document.documentElement, { childList: true });
			} catch (error) {
				/* documentElement unavailable */
			}
		}

		const onVisibility = () => {
			if (owned() === false || document.visibilityState === 'hidden') return;
			if (settled(head()) === false) raise(false);
		};
		if (typeof document.addEventListener === 'function') {
			document.addEventListener('visibilitychange', onVisibility);
		}

		/* Low-frequency visibility-gated fallback ONLY when MutationObserver is unavailable. */
		const timer =
			observer === null && typeof setInterval === 'function' && typeof document.querySelectorAll === 'function'
				? setInterval(() => {
						if (owned() === false) return;
						try {
							if (document.visibilityState === 'hidden') return;
							ensureBodyObserving();
							checkOptionalSurfaces();
							if (settled(head()) === false) raise(false);
						} catch (error) {
							/* the document went away mid-poll */
						}
					}, 5000)
				: null;

		raise(true);
		ensureObserving(head());
		ensureBodyObserving();
		checkOptionalSurfaces();
		queueRepair();

		return () => {
			disposed = true;
			cancelRepair();
			if (typeof document.removeEventListener === 'function') {
				try {
					document.removeEventListener('visibilitychange', onVisibility);
				} catch (error) {
					/* already removed */
				}
			}
			for (const obs of [observer, rootObserver, bodyObserver]) {
				if (obs !== null) {
					try {
						obs.disconnect();
					} catch (error) {
						/* already disconnected */
					}
				}
			}
			if (timer !== null) {
				try {
					clearInterval(timer);
				} catch (error) {
					/* already cleared */
				}
			}
			/* A newer mount owns the sheets and the markers now; this one
			 * stops its machinery and leaves the document to it. */
			if (isCurrentOwner() === false) return;
			try {
				for (const tag of nodesOf(document.querySelectorAll(`style[data-plugin="${PACKAGE}"]`))) tag.remove();
			} catch (error) {
				/* the document went away */
			}
			clear();
			if (registered === true) {
				try {
					if (document[OWNER_KEY] === token) delete document[OWNER_KEY];
				} catch (error) {
					/* property already gone */
				}
			}
		};
	};

		/** Mark the document so the skin's own rules can key on being active. */
		const stamp = () => {
			const root = document.documentElement;
			root.dataset.dshGlassTheme = '';
			root.dataset.dshGlassThemeBuilt = built;
			const mark = () => {
				if (document.body !== null && !document.body.hasAttribute('data-dsh-glass-theme')) {
					document.body.setAttribute('data-dsh-glass-theme', '');
				}
			};
			mark();
			if (document.body === null && typeof document.addEventListener === 'function') {
				document.addEventListener('DOMContentLoaded', mark, { once: true });
			}
		};

		/* ================================================================== *
		 * Input modality
		 * ================================================================== */

		/**
		 * Track the last input modality on `html[data-lg-input]`.
		 *
		 * The app autofocuses the first control of every dialog it opens. Chromium
		 * reports that programmatic focus as `:focus-visible`, so a plain
		 * `:focus-visible` ring paints on settings panels the user opened with a
		 * mouse — a ring where no keyboard was involved. Gating on the last real
		 * input separates the two cases: pointer users never see it, keyboard users
		 * always do.
		 *
		 * Listens in the CAPTURE phase because the app stops propagation on several
		 * of its own controls, and a missed keydown would strand the document in
		 * pointer mode with no focus ring at all.
		 */
		const trackModality = () => {
			const root = document.documentElement;
			const set = (mode) => {
				if (root.dataset.lgInput === mode) return;
				root.dataset.lgInput = mode;
			};
			set('pointer');
			const keyboard = (event) => {
				// Modifier keys alone do not mean keyboard navigation: Ctrl+C during
				// a mouse-driven session must not arm the ring.
				if (event.key === 'Shift' || event.key === 'Control' || event.key === 'Alt' || event.key === 'Meta') return;
				set('keyboard');
			};
			const pointer = () => set('pointer');
			const options = { capture: true, passive: true };
			const events = [
				['keydown', keyboard],
				['pointerdown', pointer],
				['mousedown', pointer],
				['touchstart', pointer],
			];
			for (const [type, handler] of events) document.addEventListener(type, handler, options);
			return () => {
				for (const [type, handler] of events) document.removeEventListener(type, handler, options);
			};
		};

		/* ================================================================== *
		 * Preferences — the host settings entry and its browser mirror
		 *
		 * The host's settings entry (`ui-skin-glass-theme`) is the fact source;
		 * the localStorage key is a PROJECTION of it (design D1). The projection
		 * exists because the picker must know the quick-provider selection at
		 * first paint: an async read there would either block the composer's
		 * first paint or reflow it a frame later, and the picker is a popover
		 * that is often the first thing the user opens.
		 *
		 * The two travel together in one record. `providers` is the pinned
		 * provider id list, `models` the per-provider model choice; a provider
		 * MISSING from `models` shows all of its models, while a provider mapped
		 * to `[]` has had every model explicitly deselected. That distinction is
		 * the whole reason the model choice is a map rather than pairs folded
		 * into the provider list (design D2).
		 *
		 * The record shape is `{ providers: [...], models: { id: [...] } }`. The
		 * previous build stored a bare array of provider ids; a mirror in that
		 * shape is read as `{ providers: [...], models: {} }`, which is exactly
		 * the old behaviour — pinned providers, no model narrowing.
		 * ================================================================== */

		const QUICK_KEY = 'dsh-glass-theme:quick-providers';
		const QUICK_MAX = 4;
		const PREF_NS = 'ui-skin-glass-theme';
		const QUICK_EVENT = 'lg-quick-providers';

		/** Strings only, trimmed, de-duplicated: the mirror is user-writable storage. */
		const prefStrings = (value) => {
			if (!Array.isArray(value)) return [];
			const out = [];
			for (const item of value) {
				if (typeof item !== 'string') continue;
				const text = item.trim();
				if (text === '' || out.indexOf(text) >= 0) continue;
				out.push(text);
			}
			return out;
		};

		/**
		 * Sanitise the model map. An empty array is KEPT — it means "this provider
		 * has been configured and nothing is wanted from it", which is different
		 * from the key being absent. Anything that is not an array is dropped.
		 */
		const prefModels = (value) => {
			const out = {};
			if (value === null || typeof value !== 'object' || Array.isArray(value)) return out;
			for (const provider of Object.keys(value)) {
				if (provider === '' || !Array.isArray(value[provider])) continue;
				out[provider] = prefStrings(value[provider]);
			}
			return out;
		};

		const EMPTY_SELECTION = Object.freeze({ providers: Object.freeze([]), models: Object.freeze({}) });

		const copySelection = (selection) => {
			const models = {};
			for (const provider of Object.keys(selection.models)) models[provider] = selection.models[provider].slice();
			return { providers: selection.providers.slice(), models };
		};

		const sameList = (a, b) => a.length === b.length && a.every((value, index) => value === b[index]);

		const sameModels = (a, b) => {
			const left = Object.keys(a).sort();
			const right = Object.keys(b).sort();
			return sameList(left, right) && left.every((key) => sameList(a[key], b[key]));
		};

		const sameSelection = (a, b) => sameList(a.providers, b.providers) && sameModels(a.models, b.models);

		/**
		 * Read the mirror. `null` means "never configured" — the picker treats
		 * that as its unconfigured state (list everything), which is not the same
		 * as an empty selection (nothing pinned, also everything, but the settings
		 * page can tell them apart).
		 */
		const readMirror = () => {
			try {
				const raw = window.localStorage.getItem(QUICK_KEY);
				if (raw === null) return null;
				const parsed = JSON.parse(raw);
				/* The pre-0.3.8 shape: a bare provider id list. */
				if (Array.isArray(parsed)) return { providers: prefStrings(parsed), models: {} };
				if (parsed === null || typeof parsed !== 'object') return null;
				return { providers: prefStrings(parsed.providers), models: prefModels(parsed.models) };
			} catch (error) {
				return null;
			}
		};

		const writeMirror = (selection) => {
			try {
				window.localStorage.setItem(
					QUICK_KEY,
					JSON.stringify({ providers: selection.providers, models: selection.models })
				);
				/* The picker subscribes to this; the `storage` event only fires in
				   OTHER windows, so a same-window edit needs its own signal. */
				window.dispatchEvent(new CustomEvent(QUICK_EVENT, { detail: selection }));
			} catch (error) {
				/* a private-mode quota failure must not break the page */
			}
		};

		const subscribeMirror = (onChange) => {
			try {
				window.addEventListener(QUICK_EVENT, onChange);
				window.addEventListener('storage', onChange);
				return () => {
					window.removeEventListener(QUICK_EVENT, onChange);
					window.removeEventListener('storage', onChange);
				};
			} catch (error) {
				return () => {};
			}
		};

		/**
		 * The one preference adapter (design D6): created once, handed to the
		 * settings page and to the workspace registration. The picker keeps
		 * reading the mirror directly — it needs a synchronous first-paint value
		 * and nothing else.
		 *
		 * `get(field)` / `set(field, value)` are the field-level face the task
		 * asks for; `selection()` / `commit(selection)` are the pair-level face
		 * the settings page writes with, because both fields describe one choice
		 * and must land in one interaction.
		 *
		 * DEGRADATION (design D5): `configForms` is in the inject list, so on a
		 * build that does not serve it `apply` never runs at all. If it is served
		 * but the namespace is absent, or the controller never leaves `loading`,
		 * everything here falls back to the mirror and the page keeps working.
		 */
		const createPreferences = (ctx) => {
			let form = null;
			try {
				const forms = ctx.get('configForms');
				if (forms && typeof forms.get === 'function') {
					const candidate = forms.get(PREF_NS);
					if (candidate && typeof candidate.getSnapshot === 'function') form = candidate;
				}
			} catch (error) {
				form = null;
			}

			const listeners = new Set();
			let state = EMPTY_SELECTION;
			/* The last raw host document value. `get('workspaceView')` and the
			   other scalar preferences are read straight off it — only the
			   quick-provider pair needs the sanitised shape above. */
			let documentValue = null;
			/* A committed-but-not-yet-echoed value. The host answers a write with
			   the new document, but the mirror listener may fire first; holding the
			   intent keeps the control from snapping back for one frame. */
			let pending = null;
			let hostReady = false;
			let settled = false;
			let resolveReady;
			const ready = new Promise((resolve) => {
				resolveReady = resolve;
			});

			const notify = () => {
				for (const listener of [...listeners]) {
					try {
						listener(state);
					} catch (error) {
						/* a listener must not break the others */
					}
				}
			};

			const fromSnapshot = (snapshot) => {
				const value = snapshot && snapshot.value !== undefined && snapshot.value !== null ? snapshot.value : {};
				documentValue = value;
				return {
					providers: prefStrings(value.quickProviders),
					models: prefModels(value.quickModels),
				};
			};

			/** Fold one observed value into the published state, and keep the mirror level with it. */
			const adopt = (next) => {
				const changed = !sameSelection(state, next);
				state = next;
				if (pending !== null && sameSelection(pending, next)) pending = null;
				const mirror = readMirror();
				if (mirror === null || !sameSelection(mirror, next)) writeMirror(next);
				if (changed) notify();
			};

			const readHost = () => {
				if (form === null) return null;
				try {
					const snapshot = form.getSnapshot();
					if (!snapshot) return null;
					if (snapshot.status === 'unavailable') return null;
					if (snapshot.status !== 'ready') return null;
					return fromSnapshot(snapshot);
				} catch (error) {
					return null;
				}
			};

			/**
			 * Boot (design D7). Runs exactly once, on the first READY host
			 * snapshot:
			 *
			 *   - an empty stored selection with a usable mirror → migrate the
			 *     mirror into the host, so an existing user's choice survives the
			 *     upgrade;
			 *   - a non-empty stored selection → overwrite the mirror from it, so a
			 *     stale mirror heals;
			 *   - a mirror that will not parse is simply ignored (readMirror
			 *     returns null), and the host value wins.
			 *
			 * A second load sees a non-empty stored selection, so it takes the
			 * second branch and never re-migrates.
			 */
			const boot = () => {
				const host = readHost();
				if (host === null) return false;
				hostReady = true;
				const mirror = readMirror();
				const stored = host.providers.length > 0 || Object.keys(host.models).length > 0;
				if (!stored && mirror !== null && (mirror.providers.length > 0 || Object.keys(mirror.models).length > 0)) {
					/* Migration: the host is empty, the browser knows better. Write it
					   up, and keep the mirror as it is. */
					state = mirror;
					pending = mirror;
					notify();
					void writeHost(mirror);
				} else {
					adopt(host);
				}
				return true;
			};

			const writeHost = async (selection) => {
				if (form === null) return false;
				try {
					/* ONE mutation carries both fields: the pair describes one
					   choice, and one revision means one echo. Two sequential
					   sets left a window where the first echo still carried the
					   old model map and a fast second click fought it — the
					   batched form is atomic end to end (verified live: two ops
					   land in a single revision bump). */
					const accepted = await form.mutate([
						{ op: 'set', path: ['quickProviders'], value: selection.providers },
						{ op: 'set', path: ['quickModels'], value: selection.models },
					]);
					if (!accepted) {
						/* The controller re-reads the document on a refused write, so
						   the subscription delivers the authoritative value; dropping
						   the intent here is what makes the control follow it. */
						pending = null;
						const host = readHost();
						if (host !== null) adopt(host);
						return false;
					}
					return true;
				} catch (error) {
					pending = null;
					return false;
				}
			};

			/** Whether any scalar field of the host document moved. Pair
			 *  fields are compared by `sameSelection` on their own; this
			 *  covers the remaining preferences (e.g. `workspaceView`), whose
			 *  change must reach listeners even when the pair is untouched. */
			const documentChanged = (before, after) => {
				if (before === after) return false;
				if (before === null || before === undefined || after === null || after === undefined) return true;
				for (const key of Object.keys(after)) {
					const value = after[key];
					if (value === null || typeof value !== 'object') {
						if (before[key] !== value) return true;
					}
				}
				return false;
			};

			const onSnapshot = () => {
				if (form === null) return;
				let snapshot;
				try {
					snapshot = form.getSnapshot();
				} catch (error) {
					return;
				}
				if (!snapshot) return;
				if (snapshot.status === 'unavailable') {
					/* The namespace left the document: keep the last known value and
					   stop treating the host as authoritative. */
					hostReady = false;
					if (!settled) {
						settled = true;
						resolveReady();
					}
					return;
				}
				if (snapshot.status !== 'ready') return;
				if (!hostReady) {
					/* First ready snapshot: run the one-shot boot. */
					const booted = boot();
					if (booted && !settled) {
						settled = true;
						resolveReady();
					}
					return;
				}
				const previous = documentValue;
				const next = fromSnapshot(snapshot);
				/* A host echo of a write we already applied changes nothing. */
				if (sameSelection(state, next)) {
					if (pending !== null) pending = null;
					/* The pair can be identical while a scalar preference moved
					   underneath it — the workspace switch writes exactly one
					   field — so the document still has to reach listeners. */
					if (documentChanged(previous, documentValue)) notify();
					return;
				}
				adopt(next);
			};

			/* Seed from the mirror synchronously, so anything reading before the
			   host answers gets the last known selection rather than "nothing
			   configured". */
			const seed = readMirror();
			if (seed !== null) state = seed;

			let stopForm = null;
			if (form !== null) {
				try {
					stopForm = form.subscribe(onSnapshot);
				} catch (error) {
					stopForm = null;
				}
				onSnapshot();
			}
			if (!settled) {
				settled = true;
				resolveReady();
			}

			/* A mirror edit from ANOTHER window (or a leftover writer) must reach
			   the page; the host echo arrives separately and wins when they differ. */
			const stopMirror = subscribeMirror(() => {
				if (hostReady) return;
				const mirror = readMirror();
				if (mirror === null) return;
				if (sameSelection(state, mirror)) return;
				state = mirror;
				notify();
			});

			return {
				ready,
				max: QUICK_MAX,
				key: QUICK_KEY,
				/** Whether the host entry answered at least once. */
				get hosted() {
					return hostReady;
				},
				/**
				 * Field read. `quickProviders` / `quickModels` come from the
				 * sanitised pair; anything else is a scalar preference read off the
				 * last host document (so `get('workspaceView')` answers `undefined`
				 * — "not known yet" — until the host has spoken, which is what the
				 * workspace effect needs to tell "not loaded" from "false").
				 */
				get(field) {
					if (field === 'quickProviders') return state.providers.slice();
					if (field === 'quickModels') return copySelection(state).models;
					if (documentValue === null || documentValue === undefined) return undefined;
					return documentValue[field];
				},
				set(field, value) {
					if (field === 'quickProviders' || field === 'quickModels') {
						const next = copySelection(state);
						if (field === 'quickProviders') next.providers = prefStrings(value);
						else next.models = prefModels(value);
						return this.commit(next);
					}
					return this.write(field, value);
				},
				selection() {
					return copySelection(state);
				},
				/** Write one scalar preference through the host entry. Some builds
				 *  of the config form only expose the batched `mutate` ops (the
				 *  same channel the quick-provider picker uses), so fall back
				 *  to it when the scalar helper is missing — otherwise every
				 *  scalar write would silently no-op. */
				async write(field, value) {
					if (form === null) return false;
					try {
						if (typeof form.set === 'function') return await form.set(field, value);
						const accepted = await form.mutate([{ op: 'set', path: [field], value }]);
						return accepted !== false;
					} catch (error) {
						return false;
					}
				},
				/**
				 * Write both quick-provider fields, then the mirror. The mirror
				 * write is part of the same interaction on purpose: the picker may
				 * be open in this very window and reads it synchronously.
				 *
				 * `known` is the live provider id list from the catalog. When the
				 * settings page passes it, model choices for providers that no
				 * longer exist are dropped — the map is keyed by provider and would
				 * otherwise grow for the life of the profile (design D2's stated
				 * risk). The boot path passes nothing, because a provider that is
				 * merely missing from this session's catalog must not lose its
				 * choice.
				 */
				async commit(selection, known) {
					const next = {
						providers: prefStrings(selection.providers),
						models: prefModels(selection.models),
					};
					if (Array.isArray(known)) {
						const live = new Set(known);
						for (const provider of Object.keys(next.models)) {
							if (!live.has(provider)) delete next.models[provider];
						}
					}
					/* Publish first, await second. The click must land on screen in
					   the same interaction — not one or two host round trips later —
					   and the mirror goes with it, because the picker may be open in
					   this very window and reads it synchronously. `pending` holds
					   the intent so the echo of THIS write reads as ours; a write the
					   host refuses re-reads and re-adopts the stored value below. */
					state = next;
					pending = next;
					writeMirror(next);
					notify();
					const accepted = form === null ? false : await writeHost(next);
					if (form !== null && !accepted) {
						/* Refused: writeHost's refusal path already re-adopted the
						   authoritative value and notified the page — do not clobber
						   it with the refused selection. Degraded (form === null)
						   keeps what was published: the mirror is the only surface the
						   picker reads, and it is already level with the page. */
						pending = null;
					} else {
						/* Success (or degraded): keep holding the intent until the echo
						   lands, so an in-flight snapshot cannot snap the control back
						   for a frame. */
						pending = next;
					}
					return form !== null && accepted;
				},
				dispose() {
					listeners.clear();
					try {
						stopMirror();
					} catch (error) {
						/* already stopped */
					}
					try {
						stopForm && stopForm();
					} catch (error) {
						/* already stopped */
					}
				},
				subscribe(listener) {
					listeners.add(listener);
					return () => listeners.delete(listener);
				},
			};
		};

		/* ================================================================== *
		 * Lifecycle
		 * ================================================================== */

		/* ================================================================== *
		 * Diagnostics
		 *
		 * A skin that fails to land looks exactly like a skin that never ran, and
		 * the renderer offers no way to ask which. One snapshot is posted to the
		 * host after mount — and once more when boot has settled — and written to
		 * a single JSON file under the OS temp directory. Counts, ids and computed
		 * colors only: no conversation content ever leaves the page.
		 * ================================================================== */

		const DIAG_PATH = '/dsh-glass-theme/ws/diag';

		const snapshot = () => {
			const out = {
				built,
				sheets: sheets.length,
				mounted: null,
				headStyles: null,
				lastOurs: null,
				theme: {
					html: document.documentElement === null || document.documentElement === undefined ? null : document.documentElement.getAttribute('data-dsh-glass-theme') !== null,
					body: document.body === null || document.body === undefined ? null : document.body.hasAttribute('data-dsh-glass-theme'),
					dark: document.body === null || document.body === undefined ? null : document.body.hasAttribute('data-ds-dark-theme'),
				},
				computed: null,
				viewport: null,
			};
			try {
				if (typeof document.querySelectorAll === 'function') {
					out.mounted = document.querySelectorAll(`style[data-plugin="${PACKAGE}"]`).length;
					out.headStyles = document.querySelectorAll('style').length;
				}
				const last = document.head === null || document.head === undefined ? null : document.head.lastElementChild;
				out.lastOurs = last !== null && last !== undefined && last.dataset !== undefined ? last.dataset.plugin === PACKAGE : null;
			} catch (error) {
				/* a stub document */
			}
			try {
				if (typeof getComputedStyle === 'function' && document.body !== null) {
					const body = getComputedStyle(document.body);
					const before = getComputedStyle(document.body, '::before');
					out.computed = {
						background: body.backgroundColor,
						image: String(body.backgroundImage ?? '').slice(0, 120),
						before: String(before.backgroundImage ?? '').slice(0, 120),
						filter: String(before.backdropFilter ?? before.webkitBackdropFilter ?? '').slice(0, 60),
					};
				}
				out.viewport = `${String(window.innerWidth)}x${String(window.innerHeight)}`;
			} catch (error) {
				/* older engines */
			}
			return out;
		};

		const report = () => {
			if (typeof fetch !== 'function') return undefined;
			let debug = false;
			try {
				debug = typeof localStorage !== 'undefined' && localStorage !== null && localStorage.getItem('dsh-glass-theme:debug') === '1';
			} catch (error) {
				debug = false;
			}
			if (!debug) return undefined;
			let disposed = false;
			const send = () => {
				if (disposed) return;
				try {
					void fetch(DIAG_PATH, {
						method: 'POST',
						headers: { 'content-type': 'application/json' },
						body: JSON.stringify(snapshot()),
						keepalive: true,
					}).catch(() => {});
				} catch (error) {
					/* the host is gone */
				}
			};
			send();
			// Second snapshot once the plugins and the theme layer have all landed;
			// the first one can be written before the shell's own CSS arrives.
			const timer = typeof setTimeout === 'function' ? setTimeout(send, 3000) : null;
			return () => {
				disposed = true;
				if (timer !== null && typeof clearTimeout === 'function') clearTimeout(timer);
			};
		};

		const clear = () => {
			document.documentElement.removeAttribute('data-dsh-glass-theme');
			document.documentElement.removeAttribute('data-dsh-glass-theme-built');
			document.documentElement.removeAttribute('data-lg-input');
			document.body?.removeAttribute('data-dsh-glass-theme');
		};

		function apply(ctx) {
			if (typeof document === 'undefined') return;
			try {
				window.__lgCtx = ctx;
				ctx.effect(() => () => {
					try {
						if (window.__lgCtx === ctx) delete window.__lgCtx;
					} catch (error) {
						/* read-only window */
					}
				});
			} catch (e) {}

			/* One preference adapter for the whole skin (design D6). Created before
			   any consumer so the settings page and the workspace registration see
			   the same instance, its one boot/migration pass runs once, and both
			   share one subscription instead of racing two. It lives in its own
			   effect so the subscription is disposed with the plugin. */
			let prefs = null;
			try {
				prefs = createPreferences(ctx);
				ctx.effect(() => () => {
					try {
						prefs && prefs.dispose();
					} catch (error) {
						/* already disposed */
					}
				});
			} catch (error) {
				console.error('dsh-glass-theme: could not start the preference adapter', error);
				prefs = null;
			}
			try {
				stamp();
			} catch (error) {
				console.error('dsh-glass-theme: could not mark the document', error);
			}

			/* One overlay coordinator for the whole skin (design D4). Every
			   surface the skin opens — picker cards, the stats popover, the
			   workspace inspector and dialogs, the settings drill-down —
			   registers here, so Escape and outside gestures always resolve
			   top-first, modal restrictions always restore, and unloading
			   the skin removes the handlers and restrictions it owns.
			   Created before any consumer effect runs; released with the
			   plugin. */
			const shared = {
				layers: null,
				pendingSheets: new Set(),
				ensureSheet: (id) => {
					shared.pendingSheets.add(id);
				},
			};
			try {
				// ctx.effect gives the disposer a defined lifetime: the sheets leave
				// with the plugin, including on hot reload.
				ctx.effect(() => {
					const unmount = mount(shared);
					const stopReport = report();
					return () => {
						try {
							if (typeof stopReport === 'function') stopReport();
						} catch (error) {
							/* already cleared */
						}
						try {
							unmount();
						} catch (error) {
							/* already torn down */
						}
					};
				});
			} catch (error) {
				console.error('dsh-glass-theme: could not mount the skin stylesheets', error);
			}
			try {
				ctx.effect(() => {
					shared.layers = createLayers();
					return () => {
						try {
							shared.layers && shared.layers.release();
						} catch (error) {
							/* already disposed */
						}
						shared.layers = null;
					};
				});
			} catch (error) {
				console.error('dsh-glass-theme: could not start the layer coordinator', error);
			}

			try {
				ctx.effect(() => trackModality());
			} catch (error) {
				console.error('dsh-glass-theme: could not track input modality', error);
			}

			/* Shared debounced MutationObserver coordinator for composer seats
			   (picker + stats). Streaming DOM mutations exit in O(1) via seat
			   connection checks; factory creation waits until the target slot is
			   actually present in the DOM. */
			const slotWatchers = new Set();
			let slotObserver = null;
			let slotRoot = null;
			let slotDebounce = null;
			const hasAddedElements = (records) => {
				if (!Array.isArray(records) || records.length === 0) return false;
				for (let i = 0; i < records.length; i++) {
					const added = records[i] && records[i].addedNodes;
					if (!added || typeof added.length !== 'number') continue;
					for (let j = 0; j < added.length; j++) {
						const node = added[j];
						if (node !== null && node !== undefined && (node.nodeType === 1 || node.nodeType === undefined)) {
							return true;
						}
					}
				}
				return false;
			};
			const flushSlotWatchers = () => {
				slotDebounce = null;
				for (const watcher of slotWatchers) {
					try {
						watcher.attach();
					} catch (error) {
						/* watcher isolated */
					}
				}
				if (typeof shared.checkOptionalSurfaces === 'function' && (!shared.hasPendingOptionalSheets || shared.hasPendingOptionalSheets())) {
					shared.checkOptionalSurfaces();
				}
			};
			const scheduleSlotWatchers = () => {
				if (slotDebounce !== null) return;
				if (slotWatchers.size === 0 && (!shared.hasPendingOptionalSheets || !shared.hasPendingOptionalSheets())) return;
				if (typeof setTimeout === 'function') slotDebounce = setTimeout(flushSlotWatchers, 80);
				else flushSlotWatchers();
			};
			const ensureSlotObserver = () => {
				if (typeof MutationObserver !== 'function') return;
				const target = document.body || document.documentElement;
				if (target === null || target === undefined) return;
				if (slotObserver !== null && slotRoot === target) return;
				if (slotObserver !== null) {
					try {
						slotObserver.disconnect();
					} catch (error) {
						/* already disconnected */
					}
				} else {
					slotObserver = new MutationObserver((records) => {
						if (document.visibilityState === 'hidden') return;
						const nextTarget = document.body || document.documentElement;
						if (nextTarget !== slotRoot) {
							ensureSlotObserver();
							scheduleSlotWatchers();
							return;
						}
						for (const watcher of slotWatchers) {
							if (!watcher.isSettled()) {
								scheduleSlotWatchers();
								return;
							}
						}
						if (typeof shared.hasPendingOptionalSheets === 'function' && shared.hasPendingOptionalSheets() && hasAddedElements(records)) {
							scheduleSlotWatchers();
						}
					});
				}
				try {
					slotObserver.observe(target, { childList: true, subtree: true });
					slotRoot = target;
				} catch (error) {
					slotObserver = null;
					slotRoot = null;
				}
			};
			const onSlotVisibility = () => {
				if (document.visibilityState === 'hidden') return;
				for (const watcher of slotWatchers) {
					if (!watcher.isSettled()) {
						scheduleSlotWatchers();
						return;
					}
				}
			};
			let slotEventsBound = false;
			const watchSlot = (slotSelector, seatSelector, label, buildInstance) => {
				if (typeof document === 'undefined') return undefined;
				let seat = null;
				let stop = null;
				let instance = null;
				const isSeatConnected = () =>
					seat !== null &&
					(seat.isConnected === true || (document.body !== null && document.body !== undefined && typeof document.body.contains === 'function' && document.body.contains(seat)));
				const watcher = {
					isSettled: isSeatConnected,
					attach: () => {
						if (isSeatConnected()) return;
						if (seat !== null) {
							try {
								stop && stop();
							} catch (error) {
								/* already disposed */
							}
							seat = null;
							stop = null;
						}
						if (typeof document.querySelector !== 'function' || document.querySelector(slotSelector) === null) return;
						if (instance === null) {
							try {
								instance = buildInstance();
							} catch (error) {
								console.error(`dsh-glass-theme: could not build ${label}`, error);
								return;
							}
						}
						try {
							stop = instance.mount();
							seat = document.querySelector(seatSelector);
						} catch (error) {
							console.error(`dsh-glass-theme: could not mount ${label}`, error);
						}
					},
				};
				if (slotWatchers.size === 0 && !slotEventsBound && typeof document.addEventListener === 'function') {
					document.addEventListener('visibilitychange', onSlotVisibility);
					slotEventsBound = true;
				}
				slotWatchers.add(watcher);
				ensureSlotObserver();
				watcher.attach();
				return () => {
					slotWatchers.delete(watcher);
					if (slotWatchers.size === 0) {
						if (slotDebounce !== null && typeof clearTimeout === 'function') {
							clearTimeout(slotDebounce);
							slotDebounce = null;
						}
						if (slotObserver !== null) {
							try {
								slotObserver.disconnect();
							} catch (error) {
								/* already disconnected */
							}
							slotObserver = null;
							slotRoot = null;
						}
						if (slotEventsBound && typeof document.removeEventListener === 'function') {
							try {
								document.removeEventListener('visibilitychange', onSlotVisibility);
							} catch (error) {
								/* already removed */
							}
							slotEventsBound = false;
						}
					}
					try {
						stop && stop();
					} catch (error) {
						/* already disposed */
					}
					seat = null;
					stop = null;
					instance = null;
				};
			};

			/* The ported picker replaces the composer's model seat. It mounts when
			   `conversation.input.model` enters the DOM and re-mounts cleanly when
			   session navigation swaps the composer. */
			try {
				ctx.effect(() =>
					watchSlot('[data-slot="conversation.input.model"]', '.lg-picker', 'the model picker', () =>
						createPicker(require, ctx, catalog, { key: QUICK_KEY, max: QUICK_MAX, layers: shared.layers })
					)
				);
			} catch (error) {
				console.error('dsh-glass-theme: could not install the model picker', error);
			}

			/* The merged usage panel replaces the host's three separate readouts
			   once `[data-composer-dock]` is mounted in an active session. */
			try {
				ctx.effect(() =>
					watchSlot('[data-composer-dock]', '.lg-stats', 'the usage panel', () =>
						createStats(require, ctx, catalog, shared)
					)
				);
			} catch (error) {
				console.error('dsh-glass-theme: could not install the usage panel', error);
			}

			/* The skin's own settings section: where the quick-provider list and the
			   工作空间 switch are chosen. It registers into the host's
			   `settings.section` slot, so it appears as one more page in the
			   settings shell rather than as a second dialog with its own idea of
			   navigation. The adapter is handed in rather than rebuilt: one
			   subscription, one migration pass (design D6). */
			try {
				ctx.effect(() => {
					let done = null;
					try {
						done = createSettingsSection(require, ctx, catalog, prefs, shared).register();
					} catch (error) {
						console.error('dsh-glass-theme: could not register the settings section', error);
					}
					return () => {
						try {
							if (typeof done === 'function') done();
						} catch (error) {
							/* already disposed */
						}
					};
				});
			} catch (error) {
				console.error('dsh-glass-theme: could not install the settings section', error);
			}

			/* The 工作空间 workbench: a whole page (sidebar entry + main
			   panel), registered the same way the host's own WSL page is —
			   the `sidebar.panellist` icon and the `main` slot share one id,
			   and the shell owns navigation. Like the settings section above,
			   it lives in its own effect so a registration failure cannot
			   take the skin down with it.

			   `workspaceView` decides whether it is registered AT ALL (design
			   D4): the registrations are torn down and re-created rather than
			   hidden, because a hidden-but-registered panel still occupies the
			   shell's panel list and stays programmatically selectable. The host
			   routes are untouched — this switch is presentation only. */
			try {
				ctx.effect(() => {
					const workspace = createWorkspace(require, ctx, catalog, shared);
					let handle = null;
					const open = () => {
						if (handle !== null) return;
						try {
							/* `register()` only builds the handle — it claims no
							   slot. `start()` is what puts the panel and its rail
							   icon into the shell, and it is deliberately separate
							   so the switch can take them out and put them back
							   without rebuilding the workspace. */
							handle = workspace.register();
							if (handle !== null && typeof handle.start === 'function') handle.start();
						} catch (error) {
							console.error('dsh-glass-theme: could not register the workspace panel', error);
							handle = null;
						}
					};
					const close = () => {
						if (handle === null) return;
						const current = handle;
						handle = null;
						try {
							current.stop();
						} catch (error) {
							/* already stopped */
						}
					};
					const wanted = () => {
						if (prefs === null) return true;
						const value = prefs.get('workspaceView');
						return value === undefined ? true : value !== false;
					};
					if (wanted()) open();
					let stopWatch = null;
					if (prefs !== null) {
						try {
							stopWatch = prefs.subscribe(() => {
								if (wanted()) open();
								else close();
							});
						} catch (error) {
							stopWatch = null;
						}
					}
					return () => {
						try {
							stopWatch && stopWatch();
						} catch (error) {
							/* already stopped */
						}
						close();
					};
				});
			} catch (error) {
				console.error('dsh-glass-theme: could not install the workspace panel', error);
			}
		}

		/* `slots` is declared because the skin registers a settings page into the
		   host's `settings.section` list. Without the service in this list the
		   context has no `slots` accessor, `ctx.slots.inject` throws, and the page
		   silently never appears — the failure looks exactly like "the code did
		   nothing", which is why it cost a round trip.

		   `configForms` is declared for the same reason, one step further: the
		   settings page persists through the host's settings entry, and that
		   service is how it reaches it. An inject entry that never arrives keeps
		   `apply` from running AT ALL (the package is parked, not degraded), which
		   is why the adapter also falls back to the mirror — but on a build that
		   serves `configForms` this is what makes `ctx.configForms` readable. */
		const inject = ['slots', 'configForms'];

		exports.apply = apply;
		exports.inject = inject;
		return module.exports;
	},
});
