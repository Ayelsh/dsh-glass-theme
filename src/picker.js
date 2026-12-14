/**
 * Liquid Glass — model picker (ported).
 *
 * This is a 1:1 port of the reference implementation's model picker
 * (dsh-claude-style, MIT, Copyright (c) 2026 Nwflower): the same two-level
 * popover, the same provider grouping, the same brand lockups, the same
 * description cascade and the same peak/off-peak badge. What changes is only
 * the material — every surface here is drawn with this skin's glass tokens
 * instead of the reference's Claude palette.
 *
 * WHY A REACT LAYER AND NOT A DECORATOR
 * The decorator this replaces could only add nodes INSIDE the third-party
 * `dsh-codex-subscription` menu, which owns its own width, row heights and
 * grouping. A menu cannot be redesigned from inside another component's tree
 * without fighting it on every render. The reference solves this by rendering
 * its own seat, and that is what this does: it hides the host trigger and
 * renders the picker itself.
 *
 * Contract used (all read from the shipped app, not guessed):
 *   ctx.get('modelDirectories').directoryFor(sessionId)
 *     -> { store: { subscribe, getSnapshot }, load(), select(selection) }
 *   store snapshot = { current, routable, groups, failures, status, pending, error }
 *   group = { id, name?, models: [{ id, name, description?, reasoning? }] }
 *   current = { provider, model, reasoningEffort? }
 *
 * Injected by tools/build.mjs over the literal `/*__PICKER__*​/null`, so this
 * file is authored as a bare function expression, never as a module.
 */
function createPicker(require, ctx, catalog, shared) {
	const React = require('react');
	const h = React.createElement;
	const { useState, useEffect, useLayoutEffect, useRef } = React;
	const ReactDOM = require('react-dom/client');
	const ReactDOMShared = require('react-dom');

	/** Reference-compatible provider monograms, drawn as text. */
	const MARK = {
		'DeepSeek Account': 'DS',
		workbuddy: 'WB',
		'zai-coding-cn': 'GLM',
		Gemini: 'GM',
		Grok: 'X',
		'ChatGPT subscription': 'GPT',
	};

	/** The class names this layer emits. Plain, unhashed, ours. */
	const C = {
		root: 'lg-picker',
		trigger: 'lg-picker-trigger',
		lockup: 'lg-picker-lockup',
		label: 'lg-picker-label',
		effort: 'lg-picker-effort',
		chevron: 'lg-picker-chevron',
		card: 'lg-picker-card',
		pane: 'lg-picker-pane',
		subhead: 'lg-picker-subhead',
		back: 'lg-picker-back',
		backMark: 'lg-picker-back-mark',
		subheadTitle: 'lg-picker-subhead-title',
		section: 'lg-picker-section',
		otherGroup: 'lg-picker-other',
		otherHeading: 'lg-picker-other-heading',
		heading: 'lg-picker-heading',
		mark: 'lg-picker-mark',
		count: 'lg-picker-count',
		option: 'lg-picker-option',
		copy: 'lg-picker-copy',
		name: 'lg-picker-name',
		desc: 'lg-picker-desc',
		check: 'lg-picker-check',
		badge: 'lg-picker-badge',
		more: 'lg-picker-more',
		search: 'lg-picker-search',
		empty: 'lg-picker-empty',
		headingName: 'lg-picker-headingName',
		/* The thinking-effort control: an inline segmented control that is
		   visible AT THE SAME TIME as the model list (the pane swap it
		   replaced hid one to show the other). One pill, translated — never
		   cross-faded — so the selection reads as one object moving. */
		seg: 'lg-picker-seg',
		segThumb: 'lg-picker-seg-thumb',
		segItem: 'lg-picker-seg-item',
		effortBar: 'lg-picker-effort-bar',
		effortHead: 'lg-picker-effort-head',
		effortTitle: 'lg-picker-effort-title',
		effortState: 'lg-picker-effort-state',
	};

	/* ---- quick providers ------------------------------------------------
	   Which providers are "quick", and which of their models, is the user's
	   choice and has to survive a reload. The host preference is now the
	   AUTHORITATIVE copy (the settings page writes it); this namespaced key is
	   a boot-time PROJECTION of it, mirrored into localStorage by src/client.js
	   so the picker can read the selection synchronously during its first
	   render. An async host read here would paint the whole catalog first and
	   reflow the card a frame later — the exact flash the mirror exists to
	   avoid.

	   The record is `{ providers: [providerId], models: { providerId:
	   [modelId] } }`. A pinned provider with NO entry in `models` was never
	   narrowed, so all of its models show — including models the catalog
	   gained after the pin. An entry of `[]` means every one of its models was
	   explicitly deselected, which is a different fact from "never chosen".
	   The unit of selection is the PAIR (provider, model): the same model id
	   under two providers is two independent choices. */
	const QUICK_KEY = shared.key;
	/* Read from the same record the settings page writes, so the page and the
	   picker can never disagree about the cap. The picker only RENDERS what is
	   stored — the cap is an editing rule enforced where the list is edited —
	   but the number still comes from one place instead of a second literal. */
	const QUICK_MAX = shared.max;
/* The skin's layer coordinator (design D4), handed in through the shared
   opts. Null when the component is driven directly, as in the feedback
   harness: then dismissal keeps running on the local listeners below. */
const LAYERS = shared.layers || null;
	/* Strings only, trimmed, de-duplicated. The mirror is user-writable storage,
	   so nothing read out of it may be trusted to have the shape it should. */
	function quickStrings(value) {
		if (!Array.isArray(value)) return [];
		const out = [];
		for (const item of value) {
			if (typeof item !== 'string') continue;
			const text = item.trim();
			if (text === '' || out.indexOf(text) >= 0) continue;
			out.push(text);
		}
		return out;
	}

	/* A missing key and unparsable JSON both mean "not configured", which is
	   what `null` means to the caller: list everything. An empty selection
	   parses to `{ providers: [], models: {} }` and renders the same way, but
	   stays distinguishable so the settings page can say "nothing pinned yet"
	   rather than "not loaded". */
	function readQuick() {
		try {
			const raw = window.localStorage.getItem(QUICK_KEY);
			if (raw === null) return null;
			const parsed = JSON.parse(raw);
			/* The pre-object shape was a bare provider id list. Reading it as
			   "pinned, models never narrowed" reproduces the old behaviour
			   exactly, so an upgrade does not silently empty the quick list. */
			if (Array.isArray(parsed)) return { providers: quickStrings(parsed), models: {} };
			if (parsed === null || typeof parsed !== 'object') return null;
			const models = {};
			if (parsed.models !== null && typeof parsed.models === 'object' && !Array.isArray(parsed.models)) {
				for (const provider of Object.keys(parsed.models)) {
					const value = parsed.models[provider];
					/* `__proto__` is a real own key once it has been through
					   JSON.parse, and assigning it would set this object's
					   prototype instead of adding an entry — a stored id can
					   never be that, so it is dropped rather than special-cased
					   at every read. */
					if (provider === '' || provider === '__proto__' || !Array.isArray(value)) continue;
					/* An empty array is KEPT: it is the explicit "none of these",
					   which must not collapse into "never configured". */
					models[provider] = quickStrings(value);
				}
			}
			return { providers: quickStrings(parsed.providers), models };
		} catch (error) {
			return null;
		}
	}

	/** The quick list changed on the settings page (or in another window). */
	function subscribeQuick(onChange) {
		try {
			window.addEventListener('lg-quick-providers', onChange);
			window.addEventListener('storage', onChange);
			return () => {
				window.removeEventListener('lg-quick-providers', onChange);
				window.removeEventListener('storage', onChange);
			};
		} catch (error) {
			return () => {};
		}
	}

	/** Reference's description cascade: exact table, then family, then tier. */
	const descriptions = (catalog && catalog.descriptions) || {};
	/* The catalog is authored as a bare object expression, so its matchers
	   arrive as REGEX LITERALS, not strings — `typeof test` is "object" and a
	   string-only guard silently drops every one of them. Read `source` so
	   both authoring styles work, and memoize per catalog so re-attaching
	   after a session switch never recompiles the regex list. */
	const compileCatalogRules = (cat) => {
		const cache = createPicker._ruleCache || (createPicker._ruleCache = new WeakMap());
		if (cat && typeof cat === 'object' && cache.has(cat)) return cache.get(cat);
		const ruleSource = (rule) => {
			if (typeof rule === 'string') return rule;
			if (rule && typeof rule.source === 'string') return rule.source;
			return '';
		};
		const compiled = [];
		for (const list of [(cat && cat.descriptionRules) || [], (cat && cat.tierRules) || []]) {
			for (const rule of list) {
				const source = ruleSource(rule && rule.test);
				if (source === '' || typeof rule.text !== 'string') continue;
				try {
					compiled.push({ re: new RegExp(source, 'i'), text: rule.text });
				} catch (error) {
					/* skipped */
				}
			}
		}
		if (cat && typeof cat === 'object') cache.set(cat, compiled);
		return compiled;
	};
	const tierRules = compileCatalogRules(catalog);

	const normalise = (value) => String(value == null ? '' : value).toLowerCase().replace(/[\s._·\-–—]/g, '');

	/* "Fast · x0.34" → { name: "Fast", mult: "×0.34" }. The ratio is a
	   RESELLER price ratio, not the peak/off-peak factor; keeping them apart
	   stops one number from being read as the other. */
	const MULTIPLIER_RE = /^(.*?)\s*·\s*x\s*([\d.]+)\s*$/i;
	function splitMultiplier(label) {
		const raw = String(label == null ? '' : label);
		const match = MULTIPLIER_RE.exec(raw);
		if (!match) return { name: raw, mult: '' };
		return { name: match[1].trim(), mult: '×' + match[2] };
	}

	/* The table is keyed by the human model name ("DeepSeek-V4.1-Flash") while
	   lookups are normalised, so the table has to be normalised ONCE at build
	   time — comparing a normalised key against raw keys silently missed all
	   35 entries and pushed every row down to the generic family line. */
	const descTable = new Map();
	for (const key of Object.keys(descriptions)) {
		const value = descriptions[key];
		if (typeof value !== 'string' || value.trim() === '') continue;
		descTable.set(normalise(key), value.trim());
	}

	/** The reference's lookup order, preserved: explicit, exact, family, tier. */
	function describe(name, explicit) {
		const key = normalise(name);
		/* The curated table wins over the host's own `description`. That field is
		   raw provider copy — the live directory returns full ENGLISH sentences
		   for some rows ("Stronger agentic coding, knowledge, and difficult
		   reasoning; suited to complex or quality-critical tasks at higher
		   cost."), which in a 360px card ellipsises after three words and leaves
		   the reader with a truncated sentence instead of a one-line summary.
		   A localised, hand-written line is the better answer wherever we have
		   one; the host text is the fallback, not the headline. */
		if (descTable.has(key)) return descTable.get(key);
		if (typeof explicit === 'string' && explicit.trim() !== '') return explicit.trim();
		/* `families` exists to pick a MARK and a TONE; it carries no copy, so it
		   must not be consulted for text — returning its empty `text` would end
		   the cascade before the tier rules ever ran. */
		for (const rule of tierRules) if (rule.re.test(name)) return rule.text || '';
		return '';
	}

	/** Provider monogram: the reference's lockups, reduced to a readable mark. */
	function markFor(group) {
		const named = MARK[group && group.name ? group.name : ''] || MARK[group && group.id ? group.id : ''];
		if (named) return named;
		const source = String((group && (group.name || group.id)) || '?').replace(/[^A-Za-z0-9]/g, '');
		return (source.slice(0, 2) || '?').toUpperCase();
	}

	/* ---- peak / off-peak --------------------------------------------------
	   The reference fetches a catalog from its host half. This port keeps the
	   schedule local so the badge works with no network, and states the reason
	   rather than only the state: "off-peak" on a Wednesday and "off-peak" on
	   National Day are different facts and the chip says which applies. */
	const PRICING = (catalog && catalog.pricing) || null;
	const SCHEDULES = PRICING && PRICING.providers ? PRICING.providers : null;
	/* catalog.providers is keyed by provider ID ("zai-coding-cn") and each
	   entry carries the short key ("zai") the schedules are keyed by. The
	   directory's live ids do not always match the catalog's casing or
	   spacing ("deepseek-account" vs "DeepSeek Account"), so the map also
	   indexes a slug of every id and the lookup slugs what it is handed. */
	const slugOf = (value) => String(value).toLowerCase().replace(/[^a-z0-9]/g, '');
	const PROVIDER_KEYS = (() => {
		const map = new Map();
		const table = catalog && catalog.providers ? catalog.providers : {};
		for (const id of Object.keys(table)) {
			const entry = table[id];
			if (!entry || typeof entry.key !== 'string') continue;
			map.set(id, entry.key);
			map.set(slugOf(id), entry.key);
		}
		return map;
	})();

	/** The schedule for a provider ID, or null when that provider has none. */
	function scheduleFor(providerId) {
		if (SCHEDULES === null || providerId == null) return null;
		const key =
			PROVIDER_KEYS.get(providerId) ||
			PROVIDER_KEYS.get(slugOf(providerId)) ||
			providerId;
		const schedule = SCHEDULES[key];
		return schedule && Array.isArray(schedule.windows) ? schedule : null;
	}

	const OFFSET = (PRICING && PRICING.utcOffsetMinutes) || 480;

	function stampIn(ms) {
		const shifted = new Date(ms + OFFSET * 60000);
		const year = shifted.getUTCFullYear();
		const month = String(shifted.getUTCMonth() + 1).padStart(2, '0');
		const day = String(shifted.getUTCDate()).padStart(2, '0');
		return {
			weekday: shifted.getUTCDay(),
			minutes: shifted.getUTCHours() * 60 + shifted.getUTCMinutes(),
			md: month + '-' + day,
			year: String(year),
		};
	}

	function holidayTable() {
		if (!PRICING || !PRICING.holidays) return null;
		return PRICING.holidays;
	}

	function isHoliday(stamp) {
		const table = holidayTable();
		if (!table) return false;
		const year = table[stamp.year];
		return Array.isArray(year) && year.indexOf(stamp.md) >= 0;
	}

	function isPeak(stamp, schedule) {
		if (stamp.weekday === 0 || stamp.weekday === 6) return false;
		if (isHoliday(stamp)) return false;
		for (const span of schedule.windows) {
			if (stamp.minutes >= span[0] && stamp.minutes < span[1]) return true;
		}
		return false;
	}

	function humanLeft(ms) {
		const total = Math.max(0, Math.round(ms / 60000));
		const days = Math.floor(total / 1440);
		const hours = Math.floor((total % 1440) / 60);
		const minutes = total % 60;
		if (days > 0) return days + ' 天 ' + hours + ' 小时';
		if (hours > 0) return hours + ' 小时 ' + minutes + ' 分';
		return minutes + ' 分';
	}

	function mergeWindows(windows) {
		const sorted = windows
			.filter((w) => Array.isArray(w) && w.length >= 2 && w[1] > w[0])
			.map((w) => [Math.max(0, w[0]), Math.min(1440, w[1])])
			.filter((w) => w[1] > w[0])
			.sort((a, b) => a[0] - b[0]);
		const merged = [];
		for (const w of sorted) {
			if (merged.length > 0 && w[0] <= merged[merged.length - 1][1]) {
				merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], w[1]);
			} else {
				merged.push([w[0], w[1]]);
			}
		}
		return merged;
	}

	/* One cache entry per provider: switching models must re-read the other
	   schedule immediately, not serve the neighbour's clock for 20 seconds. */
	const priceCache = new Map();
	function price(providerId, nowOverride) {
		const schedule = scheduleFor(providerId);
		if (schedule === null) return null;
		const fixedNow = nowOverride !== undefined;
		const now = fixedNow ? nowOverride : Date.now();
		if (!fixedNow) {
			const hit = priceCache.get(providerId);
			if (hit && now - hit.at < 20000) return hit.value;
		}
		const today = stampIn(now);
		const peak = isPeak(today, schedule);
		const merged = mergeWindows(schedule.windows);
		const offsetMs = OFFSET * 60000;
		const todayMidnightMs = Math.floor((now + offsetMs) / 86400000) * 86400000 - offsetMs;
		const limit = now + 8 * 86400000;
		/* Walk at most 9 calendar days using merged window boundaries rather than
		   scanning 11,520 minute steps. */
		let switchAt = null;
		for (let d = 0; d <= 8; d++) {
			const dayBase = todayMidnightMs + d * 86400000;
			if (dayBase >= limit) break;
			const dayStamp = d === 0 ? today : stampIn(dayBase);
			const dayActive = !(dayStamp.weekday === 0 || dayStamp.weekday === 6 || isHoliday(dayStamp));
			if (!peak) {
				if (!dayActive) continue;
				for (const span of merged) {
					if (d === 0 && span[0] <= today.minutes) continue;
					const candidate = dayBase + span[0] * 60000;
					if (candidate > now && candidate < limit) switchAt = candidate;
					break;
				}
				if (switchAt !== null) break;
			} else {
				if (!dayActive) {
					if (dayBase > now && dayBase < limit) switchAt = dayBase;
					break;
				}
				if (d === 0) {
					let continues = false;
					for (const span of merged) {
						if (today.minutes >= span[0] && today.minutes < span[1]) {
							if (span[1] < 1440) {
								const candidate = dayBase + span[1] * 60000;
								if (candidate > now && candidate < limit) switchAt = candidate;
							} else {
								continues = true;
							}
							break;
						}
					}
					if (switchAt !== null || !continues) break;
				} else {
					if (merged.length === 0 || merged[0][0] > 0) {
						if (dayBase > now && dayBase < limit) switchAt = dayBase;
						break;
					}
					if (merged[0][1] < 1440) {
						const candidate = dayBase + merged[0][1] * 60000;
						if (candidate > now && candidate < limit) switchAt = candidate;
						break;
					}
				}
			}
		}
		let reason = 'window';
		if (isHoliday(today)) reason = 'holiday';
		else if (today.weekday === 0 || today.weekday === 6) reason = 'weekend';
		const value = {
			peak,
			reason,
			switchAt,
			/* The factor is stated from the provider's own convention: DeepSeek
			   prices (peak 2× / off 1×), 智谱 quota (peak 1× / off 0.5×). */
			factor: peak ? schedule.peakFactor : schedule.offPeakFactor,
			note: typeof schedule.note === 'string' ? schedule.note : '',
		};
		if (!fixedNow) priceCache.set(providerId, { at: now, value });
		return value;
	}

	/** 2 -> "≈2×", 0.5 -> "≈0.5×". For a subscription plan the factor reads
	   "how much of the quota one use burns", not a currency price. */
	function factorText(value) {
		const n = Number(value);
		if (!isFinite(n) || n <= 0) return '';
		return '≈' + String(Math.round(n * 100) / 100) + '×';
	}

	/* ---- the seat -------------------------------------------------------- */

	/** Read the session id the way the reference does, then fall back. */
	function sessionIdFor() {
		try {
			const ui = ctx.get('uiSession');
			const live = ui && ui.current && ui.current.value;
			if (live && typeof live.key === 'string') return live.key;
		} catch (error) {
			/* service absent */
		}
		try {
			const sessions = ctx.get('sessions');
			const current = sessions && sessions.list && sessions.list.getSnapshot().current;
			if (typeof current === 'string') return current;
		} catch (error) {
			/* service absent */
		}
		return null;
	}

	function directoryFor(sessionId) {
		try {
			const models = ctx.get('modelDirectories');
			if (!models || typeof models.directoryFor !== 'function') return null;
			return models.directoryFor(sessionId);
		} catch (error) {
			return null;
		}
	}

	const SLOT_OPTIONS_KEY = 'conversation.input.model.options';
	const SLOT_PANE_KEY = 'conversation.input.model.pane';

	function resolveBadgeText(text) {
		if (text == null) return '';
		if (typeof text === 'string') return text.trim();
		if (typeof text !== 'object') return '';
		try {
			const loc = ctx && ctx.locale;
			if (loc && typeof loc.resolveText === 'function') {
				const resolved = loc.resolveText(text);
				if (typeof resolved === 'string' && resolved.trim() !== '') return resolved.trim();
			}
		} catch (error) {
			/* fallback below */
		}
		const rawLang =
			typeof document !== 'undefined' && document.documentElement && typeof document.documentElement.lang === 'string'
				? document.documentElement.lang.trim()
				: '';
		const candidates = [];
		if (rawLang) {
			candidates.push(rawLang, rawLang.toLowerCase(), rawLang.replace(/_/g, '-').toLowerCase());
			const dash = rawLang.split(/[-_]/)[0];
			if (dash) candidates.push(dash, dash.toLowerCase());
		}
		candidates.push('en', 'zh');
		for (const key of candidates) {
			if (Object.prototype.hasOwnProperty.call(text, key) && typeof text[key] === 'string' && text[key].trim() !== '') {
				return text[key].trim();
			}
		}
		for (const key of Object.keys(text)) {
			if (typeof text[key] === 'string' && text[key].trim() !== '') return text[key].trim();
		}
		return '';
	}

	function resolveModelBadge(model) {
		const raw = model && model.badge;
		if (!raw || typeof raw !== 'object') return null;
		const text = resolveBadgeText(raw.text);
		if (!text) return null;
		const tone = typeof raw.tone === 'string' && raw.tone.trim() !== '' ? raw.tone.trim() : 'neutral';
		return { text, tone };
	}

	function resolveSlotsHost() {
		let service = null;
		try {
			service = ctx && (ctx.slots || (typeof ctx.get === 'function' ? ctx.get('slots') : null));
		} catch (error) {
			service = null;
		}
		if (!service) return null;
		if (typeof service.hostFace === 'function') {
			try {
				return service.hostFace();
			} catch (error) {
				return null;
			}
		}
		if (typeof service.entriesOfSlot === 'function' || Array.isArray(service.entries)) return service;
		return null;
	}

	function hookName(name) {
		return 'use' + name.charAt(0).toUpperCase() + name.slice(1);
	}

	function readSnapshotSafe(source) {
		if (!source || typeof source.getSnapshot !== 'function') return undefined;
		try {
			return source.getSnapshot();
		} catch (error) {
			return undefined;
		}
	}

	function shallowEqualObj(a, b) {
		if (Object.is(a, b)) return true;
		if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) || Array.isArray(b)) return false;
		const ka = Object.keys(a);
		const kb = Object.keys(b);
		if (ka.length !== kb.length) return false;
		for (let i = 0; i < ka.length; i++) {
			const k = ka[i];
			if (!Object.prototype.hasOwnProperty.call(b, k) || !Object.is(a[k], b[k])) return false;
		}
		return true;
	}

	const absentSource = { getSnapshot: () => undefined, subscribe: () => () => {} };
	const SNAP_UNSET = {};

	function makeSourceHook(source) {
		const valid = source && typeof source.subscribe === 'function' && typeof source.getSnapshot === 'function';
		const targetSource = valid ? source : absentSource;
		return (selector) => {
			let snap;
			if (typeof React.useSyncExternalStore === 'function') {
				const lastRef = useRef(SNAP_UNSET);
				const sub = React.useCallback((cb) => targetSource.subscribe(cb), [targetSource]);
				const get = React.useCallback(() => {
					const next = readSnapshotSafe(targetSource);
					if (lastRef.current !== SNAP_UNSET && shallowEqualObj(lastRef.current, next)) {
						return lastRef.current;
					}
					lastRef.current = next;
					return next;
				}, [targetSource]);
				snap = React.useSyncExternalStore(sub, get, get);
			} else {
				snap = readSnapshotSafe(targetSource);
			}
			return typeof selector === 'function' ? selector(snap) : snap;
		};
	}

	function makeKeyedSourceHook(resolver, defaultKey) {
		if (typeof resolver !== 'function') {
			return (keyOrSel, second) => {
				const fn = typeof keyOrSel === 'function' ? keyOrSel : typeof second === 'function' ? second : null;
				return fn ? fn(undefined) : undefined;
			};
		}
		return (keyOrSel, second) => {
			const key = typeof keyOrSel === 'string' ? keyOrSel : defaultKey;
			const hasMember = typeof keyOrSel === 'string' && typeof second === 'string';
			const selector = typeof keyOrSel === 'function' ? keyOrSel : typeof second === 'function' ? second : null;
			const source = key === undefined || key === null ? undefined : hasMember ? resolver(key, second) : resolver(key);
			return makeSourceHook(source)(selector);
		};
	}

	function applyFace(face, defaultKey, target) {
		if (!face || typeof face !== 'object') return;
		if (face.props && typeof face.props === 'object') Object.assign(target, face.props);
		if (face.hooks && typeof face.hooks === 'object') {
			for (const name of Object.keys(face.hooks)) target[hookName(name)] = makeSourceHook(face.hooks[name]);
		}
		if (face.keyedHooks && typeof face.keyedHooks === 'object') {
			for (const name of Object.keys(face.keyedHooks)) {
				target[hookName(name)] = makeKeyedSourceHook(face.keyedHooks[name], defaultKey);
			}
		}
		for (const name of Object.keys(face)) {
			if (name === 'props' || name === 'hooks' || name === 'keyedHooks') continue;
			target[name] = face[name];
		}
	}

	function localeFn(host, ns) {
		if (!ns) return (key) => key;
		const face = (host && host.locale) || (ctx && ctx.locale) || null;
		if (face && typeof face.bind === 'function') {
			try {
				const bound = face.bind(ns);
				if (typeof bound === 'function') return (key, params) => bound(key, params);
			} catch (error) {
				/* fallback below */
			}
		}
		return (key) => key;
	}

	function readOptionEntries(host) {
		if (!host) return [];
		try {
			const list = typeof host.entriesOfSlot === 'function' ? host.entriesOfSlot(SLOT_OPTIONS_KEY) : host.entries;
			if (!Array.isArray(list)) return [];
			return list
				.slice()
				.sort((a, b) => ((a && a.options && a.options.order) || 0) - ((b && b.options && b.options.order) || 0));
		} catch (error) {
			return [];
		}
	}

	function readPaneEntry(host, key) {
		if (!host || typeof key !== 'string' || key === '') return null;
		try {
			const list = typeof host.entriesOfSlot === 'function' ? host.entriesOfSlot(SLOT_PANE_KEY) : host.paneEntries;
			if (!Array.isArray(list)) return null;
			for (let i = 0; i < list.length; i++) {
				const entry = list[i];
				if (entry && entry.options && entry.options.key === key && typeof entry.component === 'function') {
					return entry;
				}
			}
			return null;
		} catch (error) {
			return null;
		}
	}

	const SlotOptionBoundary =
		typeof React.Component === 'function'
			? class extends React.Component {
					constructor(props) {
						super(props);
						this.state = { failed: false };
					}
					static getDerivedStateFromError() {
						return { failed: true };
					}
					componentDidCatch(error) {
						if (typeof this.props.onError === 'function') this.props.onError(error);
						else console.error('dsh-glass-theme: model option extension crashed', error);
					}
					render() {
						if (this.state.failed) return null;
						return this.props.children;
					}
				}
			: null;

	function buildOptionProps(host, entry, scopeBinding, rootBinding, sessionId, ownerProps) {
		const effectiveId = (scopeBinding && scopeBinding.key !== undefined ? scopeBinding.key : sessionId) || null;
		const props = {};
		/* Fallback standard hooks when a minimal host lacks root/scope bindings. */
		try {
			const uiSession = ctx && typeof ctx.get === 'function' ? ctx.get('uiSession') : null;
			if (uiSession && uiSession.current) props.useSession = makeSourceHook(uiSession.current);
		} catch (error) {
			/* absent */
		}
		try {
			const sessions = ctx && typeof ctx.get === 'function' ? ctx.get('sessions') : null;
			if (sessions && sessions.list) props.useSessions = makeSourceHook(sessions.list);
		} catch (error) {
			/* absent */
		}
		if (!props.useSession) props.useSession = (sel) => (typeof sel === 'function' ? sel(null) : null);
		if (!props.useSessions) props.useSessions = (sel) => (typeof sel === 'function' ? sel({ byId: {} }) : { byId: {} });
		if (!props.useProjection) props.useProjection = (sel) => (typeof sel === 'function' ? sel(undefined) : undefined);

		applyFace(rootBinding, effectiveId, props);
		applyFace(scopeBinding, effectiveId, props);
		if (effectiveId !== null && props.sessionId === undefined) props.sessionId = effectiveId;

		let storeActions;
		if (entry && entry.store !== undefined && host && typeof host.storeOf === 'function') {
			const scoped = scopeBinding && scopeBinding.key !== undefined ? scopeBinding : undefined;
			const store = host.storeOf(entry, scoped);
			if (store !== undefined) {
				props.useStore = makeSourceHook(store);
				props.actions = store.actions;
				storeActions = store.actions;
			}
		}
		if (entry && entry.locale !== undefined) props.t = localeFn(host, entry.locale);
		if (entry && typeof entry.inject === 'function') {
			const injected = effectiveId !== null ? entry.inject(effectiveId, storeActions) : entry.inject(undefined, storeActions);
			applyFace(injected, effectiveId, props);
		}
		Object.assign(props, ownerProps);
		return props;
	}

	function Picker() {
		const [sessionId, setSessionId] = useState(sessionIdFor);
		const [optionError, setOptionError] = useState(null);
		const [, setSlotTick] = useState(0);
		const slotHost = resolveSlotsHost();
		const [directory, setDirectory] = useState(() => directoryFor(sessionIdFor()));
		const [snapshot, setSnapshot] = useState(() => {
			const first = directoryFor(sessionIdFor());
			try {
				return first && first.store ? first.store.getSnapshot() : null;
			} catch (error) {
				return null;
			}
		});
		const [open, setOpen] = useState(false);
		const [query, setQuery] = useState('');
		const [tick, setTick] = useState(0);
		const [placement, setPlacement] = useState(null);
		const [quick, setQuick] = useState(() => readQuick());
		const anchor = useRef(null);
		const cardRef = useRef(null);
		/* In-place push/pop view inside the single 360px popover: 'main' shows
		   the quick list (or full list when no quick providers are pinned),
		   'all' slides horizontally in place to browse all providers, and
		   'detail' hosts keyed conversation.input.model.pane views. */
		const [view, setView] = useState('main');
		const [detailPane, setDetailPane] = useState(null);
		const [allQuery, setAllQuery] = useState('');
		const viewRef = useRef('main');
		viewRef.current = view;
		const detailPaneRef = useRef(null);
		detailPaneRef.current = detailPane;
		const navDirRef = useRef(null);
		const pendingFocusRef = useRef(null);
		/* The visually active row of each listbox, as a flat index into
		   the view's filtered options (defaulting to index 0 when available). */
		const [activeMain, setActiveMain] = useState(0);
		const [activeAll, setActiveAll] = useState(0);
		const navScrollRef = useRef(false);

		useEffect(() => {
			if (!navScrollRef.current) return;
			navScrollRef.current = false;
			if (typeof document === 'undefined' || !document.getElementById) return;
			const targetIdx = view === 'all' ? activeAll : activeMain;
			if (targetIdx === null) return;
			const prefix = view === 'all' ? 'lg-picker-aopt-' : 'lg-picker-opt-';
			const node = document.getElementById(prefix + targetIdx);
			if (node && typeof node.scrollIntoView === 'function') {
				try { node.scrollIntoView({ block: 'nearest' }); } catch (e) {}
			}
		}, [activeMain, activeAll, view]);

		/* ---- selection feedback (model-picker-feedback) ---------------------
		   The confirmed indicator is owned by the HOST snapshot alone. What
		   activation owns locally is a notice: pending / failed / acknowledged /
		   unconfirmed, bound to an operation record with everything a late
		   callback needs to prove it still speaks for the card on screen —
		   the directory object identity, the session, a monotonic sequence,
		   and the picker opening generation the card belongs to. */
		const [feedback, setFeedback] = useState(null);
		const openGenRef = useRef(0);
		const sessionIdRef = useRef(sessionId);
		const directoryRef = useRef(directory);
		const snapshotRef = useRef(snapshot);
		const openRef = useRef(open);
		const opsRef = useRef({ seq: 0, live: null });
		/* Focus restore targets inside the main card: the effort control for
		   the level a completed operation chose, and the all-providers opener
		   that started an all-card operation. */
		const effortButtonsRef = useRef({});
		const allOpenerRef = useRef(null);
		/* Focus return for the trigger: Escape on the main card comes back here. */
		const triggerRef = useRef(null);
		sessionIdRef.current = sessionId;
		directoryRef.current = directory;
		snapshotRef.current = snapshot;
		openRef.current = open;

		/* The card is `position: fixed` (a popover must escape the composer's
		   overflow), so it has no anchor of its own: place it above the trigger,
		   right-aligned, then clamp it into the viewport. The composer sits at the
		   bottom of the window, so "above" is the only side with room. */
		useLayoutEffect(() => {
			if (!open) {
				setPlacement(null);
				return;
			}
			const place = () => {
				const trigger = anchor.current;
				const card = cardRef.current;
				if (trigger === null || card === null) return;
				const a = trigger.getBoundingClientRect();
				/* Sizes come from the LAYOUT box (offset*), not the visual one:
				   the open animation starts at scale(.96), and a rect read
				   during those 240ms returns a card ~4% short — placing by it
				   anchored the card 20px too low for its whole lifetime. The
				   trigger is not animated, so its rect is safe for the anchor. */
				const bHeight = card.offsetHeight;
				const bWidth = card.offsetWidth;
				const gap = 8;
				const margin = 12;
				const vw = Math.max(0, Number(window.innerWidth) || 0);
				const vh = Math.max(0, Number(window.innerHeight) || 0);
				const maxWidth = vw > margin * 2 ? vw - margin * 2 : vw;
				const maxHeight = vh > margin * 2 ? vh - margin * 2 : vh;
				const width = maxWidth > 0 ? Math.min(bWidth, maxWidth) : bWidth;
				const height = maxHeight > 0 ? Math.min(bHeight, maxHeight) : bHeight;
				let top = a.top - height - gap;
				if (top < margin) top = Math.min(a.bottom + gap, vh - height - margin);
				let left = a.right - width;
				left = Math.max(margin, Math.min(left, Math.max(margin, vw - width - margin)));
				top = Math.max(margin, Math.min(top, Math.max(margin, vh - height - margin)));

				/* Which corner the card grows out of: the side of the trigger it landed
				   on, and the edge it hangs from. CSS turns this into a
				   transform-origin so the open/close scale reads as emerging FROM the
				   trigger instead of from one fixed corner. */
				const vertical = top + height <= a.top ? 'above' : 'below';
				const horizontal = Math.abs(left - a.left) < Math.abs(left + width - a.right) ? 'start' : 'end';
				const nextTop = Math.round(top);
				const nextLeft = Math.round(left);
				const nextMaxW = Math.round(maxWidth);
				const nextMaxH = Math.round(maxHeight);
				const nextSide = vertical + '-' + horizontal;
				setPlacement((prev) =>
					prev &&
					prev.top === nextTop &&
					prev.left === nextLeft &&
					prev.maxWidth === nextMaxW &&
					prev.maxHeight === nextMaxH &&
					prev.side === nextSide
						? prev
						: { top: nextTop, left: nextLeft, maxWidth: nextMaxW, maxHeight: nextMaxH, side: nextSide }
				);
			};
			place();
			window.addEventListener('resize', place);
			/* Placement follows live card height changes across push/pop views
			   and search filtering via ResizeObserver on the single card. */
			const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(() => place()) : null;
			if (observer !== null && cardRef.current !== null) {
				observer.observe(cardRef.current);
			}
			return () => {
				window.removeEventListener('resize', place);
				if (observer !== null) observer.disconnect();
			};
		}, [open, view]);

		/* Subscribe to host active-session stores so conversation switches
		   re-resolve directory bindings immediately with zero polling. */
		useEffect(() => {
			const sync = () => {
				const next = sessionIdFor();
				setSessionId((prev) => {
					if (next === prev) return prev;
					setDirectory(directoryFor(next));
					return next;
				});
			};
			sync();
			const stops = [];
			try {
				const ui = ctx && typeof ctx.get === 'function' ? ctx.get('uiSession') : null;
				if (ui && ui.current && typeof ui.current.subscribe === 'function') {
					stops.push(ui.current.subscribe(sync));
				}
			} catch (error) {
				/* absent */
			}
			try {
				const sessions = ctx && typeof ctx.get === 'function' ? ctx.get('sessions') : null;
				if (sessions && sessions.list && typeof sessions.list.subscribe === 'function') {
					stops.push(sessions.list.subscribe(sync));
				}
			} catch (error) {
				/* absent */
			}
			/* Minimal test stubs without a subscribable session source still
			   follow session changes via a fallback timer, while real hosts run
			   with zero polling intervals. */
			if (stops.length === 0 && typeof setInterval === 'function') {
				const timer = setInterval(sync, 900);
				stops.push(() => clearInterval(timer));
			}
			return () => {
				for (const stop of stops) {
					try {
						if (typeof stop === 'function') stop();
					} catch (error) {
						/* already disposed */
					}
				}
			};
		}, []);

		useEffect(() => {
			if (!directory || !directory.store) return undefined;
			let live = true;
			const read = () => {
				if (!live) return;
				try {
					setSnapshot(directory.store.getSnapshot());
				} catch (error) {
					/* a torn store read is not fatal */
				}
			};
			read();
			try {
				directory.load && directory.load();
			} catch (error) {
				/* the host may be offline */
			}
			let stop = null;
			try {
				stop = directory.store.subscribe(read);
			} catch (error) {
				stop = null;
			}
			return () => {
				live = false;
				if (typeof stop === 'function') stop();
			};
		}, [directory]);

		/* The badge counts down, so it needs a heartbeat while it is visible. */
		useEffect(() => {
			if (!open) return undefined;
			if (typeof setInterval !== 'function') return undefined;
			const timer = setInterval(() => setTick((value) => value + 1), 20000);
			return () => clearInterval(timer);
		}, [open]);

		useEffect(() => {
			if (!slotHost) return undefined;
			const bump = () => setSlotTick((n) => n + 1);
			const drops = [];
			const sub = (src, fn) => {
				if (!src || typeof src.subscribe !== 'function') return;
				try {
					const d = src.subscribe(fn);
					if (typeof d === 'function') drops.push(d);
				} catch (error) {
					/* ignore */
				}
			};
			if (typeof slotHost.subscribe === 'function') {
				try {
					const d = slotHost.subscribe(SLOT_OPTIONS_KEY, bump);
					if (typeof d === 'function') drops.push(d);
				} catch (error) {
					/* ignore */
				}
				try {
					const dPane = slotHost.subscribe(SLOT_PANE_KEY, bump);
					if (typeof dPane === 'function') drops.push(dPane);
				} catch (error) {
					/* ignore */
				}
			}
			sub(slotHost.root, bump);
			sub(slotHost.locale, bump);
			if (typeof slotHost.scope === 'function') {
				try {
					const adapter = slotHost.scope('session');
					if (adapter) sub(adapter.current, bump);
				} catch (error) {
					/* ignore */
				}
			}
			return () => {
				for (const d of drops) {
					try { d(); } catch (error) {}
				}
			};
		}, [slotHost]);

		/* The quick list is edited on the settings page, which is a different
		   React tree in a different part of the DOM. Without this the picker keeps
		   showing the old list until a reload, which reads as "the setting did not
		   save". */
		useEffect(() => subscribeQuick(() => setQuick(readQuick())), []);

		const pushAll = () => {
			navDirRef.current = 'push';
			pendingFocusRef.current = { kind: 'allSearch' };
			setDetailPane(null);
			setActiveAll(0);
			setView('all');
		};

		const popToMain = () => {
			navDirRef.current = 'pop';
			pendingFocusRef.current = { kind: 'opener' };
			setDetailPane(null);
			setAllQuery('');
			setActiveAll(0);
			setView('main');
		};

		const pushDetailPane = (pane) => {
			if (!pane || typeof pane.key !== 'string' || pane.key === '') return;
			navDirRef.current = 'push';
			pendingFocusRef.current = { kind: 'detail' };
			setDetailPane({
				key: pane.key,
				title: typeof pane.title === 'string' && pane.title.trim() !== '' ? pane.title : pane.key,
			});
			setView('detail');
		};

		const popFromDetail = () => {
			const prevKey = detailPaneRef.current ? detailPaneRef.current.key : null;
			navDirRef.current = 'pop';
			pendingFocusRef.current = { kind: 'detailOpener', key: prevKey };
			setDetailPane(null);
			setView('main');
		};

		/* Dismissal routing (skin-overlay-navigation). With the skin's layer
		   coordinator the single popover registers as a NONMODAL layer: outside
		   gestures dismiss the entire card in one press regardless of which
		   pushed sub-view is visible, while Escape pops from 'all' or 'detail'
		   back to 'main' (restoring focus to the opener) and only closes the
		   card on the second Escape. */
		useEffect(() => {
			if (!open || LAYERS !== null) return undefined;
			const onDown = (event) => {
				const node = anchor.current;
				if (node && event.target instanceof Node && node.contains(event.target)) return;
				if (event.target instanceof Element && event.target.closest('.' + C.card)) return;
				navDirRef.current = null;
				pendingFocusRef.current = null;
				setOpen(false);
				setDetailPane(null);
				setView('main');
				setAllQuery('');
			};
			const onKey = (event) => {
				if (event.key !== 'Escape') return;
				if (typeof event.preventDefault === 'function') event.preventDefault();
				if (typeof event.stopPropagation === 'function') event.stopPropagation();
				if (typeof event.stopImmediatePropagation === 'function') event.stopImmediatePropagation();
				if (viewRef.current === 'all') {
					popToMain();
					return;
				}
				if (viewRef.current === 'detail') {
					popFromDetail();
					return;
				}
				navDirRef.current = null;
				pendingFocusRef.current = null;
				setDetailPane(null);
				setView('main');
				setOpen(false);
				if (triggerRef.current && triggerRef.current.isConnected !== false && typeof triggerRef.current.focus === 'function') {
					triggerRef.current.focus();
				}
			};
			document.addEventListener('pointerdown', onDown, true);
			document.addEventListener('keydown', onKey, true);
			return () => {
				document.removeEventListener('pointerdown', onDown, true);
				document.removeEventListener('keydown', onKey, true);
			};
		}, [open]);

		/* Coordinator path: the single popover card is one nonmodal layer. */
		useEffect(() => {
			if (!open || LAYERS === null) return undefined;
			let done = false;
			const handle = LAYERS.acquire({
				owner: 'picker.main',
				kind: 'nonmodal',
				surface: null,
				contains: (node) => {
					const wrap = anchor.current;
					const card = cardRef.current;
					return Boolean((wrap && wrap.contains(node)) || (card && card.contains(node)));
				},
				onDismiss: (info) => {
					if (done) return;
					if (info.reason === 'escape' && viewRef.current === 'all') {
						popToMain();
						return;
					}
					if (info.reason === 'escape' && viewRef.current === 'detail') {
						popFromDetail();
						return;
					}
					done = true;
					navDirRef.current = null;
					pendingFocusRef.current = null;
					setOpen(false);
					setDetailPane(null);
					setView('main');
					setAllQuery('');
					/* Escape on the root view returns focus to the trigger.
					   An outside press closes everything cleanly without stealing focus. */
					handle.dispose({ focus: info.reason === 'escape' ? triggerRef.current : false });
				},
			});
			return () => {
				if (!done) {
					done = true;
					/* Closed by state (a selection, a completion, the trigger):
					   the component already placed focus where it belongs. */
					handle.dispose({ focus: false });
				}
			};
		}, [open]);

		/* Entering the card or pushing/popping between views places focus on the
		   intended control after the active pane mounts. */
		const enteredRef = useRef(false);
		useEffect(() => {
			if (!open) {
				enteredRef.current = false;
				return;
			}
			if (placement === null) return;
			const card = cardRef.current;
			if (!enteredRef.current) {
				if (card !== null && typeof card.querySelector === 'function') {
					const target = card.querySelector('input');
					if (target !== null && typeof target.focus === 'function') {
						target.focus();
						enteredRef.current = true;
						pendingFocusRef.current = null;
						return;
					}
				}
			}
			const pending = pendingFocusRef.current;
			if (pending === null) return;
			if (pending.kind === 'allSearch' && view === 'all') {
				pendingFocusRef.current = null;
				if (card !== null && typeof card.querySelector === 'function') {
					const target = card.querySelector('input');
					if (target !== null && typeof target.focus === 'function') target.focus();
				}
				return;
			}
			if (pending.kind === 'detail' && view === 'detail') {
				pendingFocusRef.current = null;
				if (card !== null && typeof card.querySelector === 'function') {
					const body = card.querySelector('.lg-picker-detail-body');
					const activeEl = typeof document !== 'undefined' ? document.activeElement : null;
					if (body && activeEl && typeof body.contains === 'function' && body.contains(activeEl)) return;
					const focusable =
						(body && typeof body.querySelector === 'function'
							? body.querySelector('button:not(:disabled), [role="switch"]:not([aria-disabled="true"]), input:not(:disabled), [tabindex]:not([tabindex="-1"])')
							: null) || card.querySelector('.' + C.back);
					if (focusable && typeof focusable.focus === 'function') focusable.focus();
				}
				return;
			}
			if (pending.kind === 'detailOpener' && view === 'main') {
				pendingFocusRef.current = null;
				let target = null;
				if (card !== null && typeof card.querySelectorAll === 'function' && pending.key) {
					const buttons = card.querySelectorAll('[data-model-menu-pane]');
					for (let i = 0; i < buttons.length; i++) {
						const btn = buttons[i];
						if (btn && typeof btn.getAttribute === 'function' && btn.getAttribute('data-model-menu-pane') === pending.key) {
							target = btn;
							break;
						}
					}
				}
				if (target && target.isConnected !== false && target.disabled !== true && typeof target.focus === 'function') {
					target.focus();
					return;
				}
				if (card !== null && typeof card.querySelector === 'function') {
					const fallback = card.querySelector('input');
					if (fallback !== null && typeof fallback.focus === 'function') {
						fallback.focus();
						return;
					}
				}
				if (card !== null && typeof card.focus === 'function') card.focus();
				return;
			}
			if (pending.kind === 'opener' && view === 'main') {
				pendingFocusRef.current = null;
				const target = allOpenerRef.current;
				if (target && target.isConnected !== false && typeof target.focus === 'function') {
					target.focus();
					return;
				}
				if (card !== null && typeof card.querySelector === 'function') {
					const fallback = card.querySelector('input');
					if (fallback !== null && typeof fallback.focus === 'function') fallback.focus();
				}
				return;
			}
			if (pending.kind === 'opEffort' && view === 'main') {
				pendingFocusRef.current = null;
				const order = [];
				if (pending.effort != null && effortButtonsRef.current[pending.effort]) order.push(effortButtonsRef.current[pending.effort]);
				if (allOpenerRef.current) order.push(allOpenerRef.current);
				for (const node of order) {
					if (node && node.isConnected !== false && typeof node.focus === 'function') {
						node.focus();
						return;
					}
				}
			}
		}, [open, view, placement]);

		const current = snapshot && snapshot.current ? snapshot.current : null;
		const groups = snapshot && Array.isArray(snapshot.groups) ? snapshot.groups : [];
		const routable = snapshot && snapshot.routable ? snapshot.routable : null;

		/* A model id is only unique INSIDE its provider. The live catalog has
		   `deepseek-v4.1-flash` under both DeepSeek Account and workbuddy (and
		   two workbuddy rows share the same label with different ratios), so a
		   selection test on the model id alone reports every same-named row as
		   selected. Both halves of the pair are required. */
		const isCurrent = (group, model) =>
			current !== null && current.provider === group.id && current.model === model.id;

		const currentLabel = (() => {
			if (!current) return '选择模型';
			for (const group of groups) {
				if (group.id !== current.provider) continue;
				for (const model of group.models || []) {
					if (model.id === current.model) return model.name || model.id;
				}
			}
			/* The provider may have dropped the model since it was chosen; fall
			   back to any provider so the trigger still names something real. */
			for (const group of groups) {
				for (const model of group.models || []) {
					if (model.id === current.model) return model.name || model.id;
				}
			}
			return current.model || '选择模型';
		})();

		/* The reasoning ladder belongs to the SELECTED MODEL, not the picker:
		   `reasoning` is optional per model and its `efforts` are the only legal
		   values. Read it from the same (provider, model) pair. */
		const currentModel = (() => {
			if (!current) return null;
			for (const group of groups) {
				if (group.id !== current.provider) continue;
				for (const model of group.models || []) if (model.id === current.model) return model;
			}
			return null;
		})();
		const reasoning = currentModel && currentModel.reasoning ? currentModel.reasoning : null;
		const effortChoices = reasoning && Array.isArray(reasoning.efforts) ? reasoning.efforts : [];
		/* The trigger is the narrowest place the ratio appears (the composer
		   dock), so the badge form used inside the card is too heavy here — the
		   name is shown bare and the ratio becomes a quiet suffix. */
		const currentBare = splitMultiplier(currentLabel);
		/* The effort the session is actually running on: an explicit choice when
		   one was made, the model's own default when it was not. A fresh session
		   carries no `reasoningEffort` at all — showing "默认" there would hide
		   the number the host is really using. */
		const activeEffort = current !== null && current.reasoningEffort !== undefined && current.reasoningEffort !== null
			? current.reasoningEffort
			: reasoning && reasoning.defaultEffort !== undefined
			? reasoning.defaultEffort
			: null;
		const isDefaultEffort = activeEffort !== null && (current === null || current.reasoningEffort === undefined || current.reasoningEffort === null);
		const effortLabel = (() => {
			if (activeEffort === null) return '';
			for (const level of effortChoices) if (level.id === activeEffort) return level.name || level.id;
			return activeEffort;
		})();

		/* ================================================================== *
		 * Selection operations (model-picker-feedback).
		 *
		 * A pick is an OPERATION, not a fire-and-forget: the command's own
		 * outcome is a fact about the COMMAND, while the confirmed indicator
		 * only ever moves with the host's published `current`. Locally, an
		 * activation owns pending → (failed | acknowledged → unconfirmed)
		 * → completed, and every transition re-proves ownership against the
		 * operation's directory, session, sequence, and the picker opening
		 * generation, so a late or stale callback can never close a newer
		 * card, reopen a dismissed one, steal focus, replace newer feedback,
		 * or claim a selection for a different session.
		 * ================================================================== */

		/* The PAIR (provider, model) plus the effort axis is the identity.
		   The same model id under two providers is a different selection, and
		   a model change and an effort change are different operations even
		   when they name the same provider+model. */
		const sameTarget = (a, b) =>
			a.kind === b.kind && a.provider === b.provider && a.model === b.model && (a.effort || null) === (b.effort || null);

		/* The default that CONFIRMS is the one the model itself declares. A
		   model with no declared default confirms nothing on the effort axis:
		   `undefined === wanted` is false for every real choice, so a missing
		   projection effort is never read as a default invented on this side. */
		const declaredDefaultEffort = (provider, modelId) => {
			const snap = snapshotRef.current;
			const list = snap && Array.isArray(snap.groups) ? snap.groups : groups;
			for (const group of list) {
				if (group.id !== provider) continue;
				for (const model of group.models || []) {
					if (model.id === modelId && model.reasoning && model.reasoning.defaultEffort !== undefined) return model.reasoning.defaultEffort;
				}
			}
			return undefined;
		};

		const declaredEffortsOf = (provider, modelId) => {
			const snap = snapshotRef.current;
			const list = snap && Array.isArray(snap.groups) ? snap.groups : groups;
			for (const group of list) {
				if (group.id !== provider) continue;
				for (const model of group.models || []) {
					if (model.id === modelId && model.reasoning && Array.isArray(model.reasoning.efforts)) {
						return model.reasoning.efforts;
					}
				}
			}
			return [];
		};

		/* Does the published snapshot confirm `target`? The pair decides;
		   effort confirms on the explicit value, or on the model's declared
		   default when the projection omits it. */
		const confirmsTarget = (target, snap) => {
			if (!snap || !snap.current) return false;
			if (snap.current.provider !== target.provider || snap.current.model !== target.model) return false;
			const wanted = target.effort == null ? null : target.effort;
			if (wanted === null) return true;
			if (snap.current.reasoningEffort === wanted) return true;
			if (snap.current.reasoningEffort === undefined || snap.current.reasoningEffort === null) {
				return declaredDefaultEffort(target.provider, target.model) === wanted;
			}
			return false;
		};

		const opSpeaksForNow = (op) =>
			op !== null &&
			opsRef.current.live === op &&
			op.directory === directoryRef.current &&
			op.sessionId === sessionIdRef.current;

		const clearOpTimer = (op) => {
			if (op && op.timer !== null) {
				clearTimeout(op.timer);
				op.timer = null;
			}
		};

		/* Completion clears the local notice. When selecting a model with no
		   reasoning-effort options, confirmed selection auto-dismisses the
		   popover and returns focus to the trigger. Picks started from the
		   pushed all-providers view wait for both command ack and matching
		   projection; if the model exposes effort options, the picker pops back
		   to 'main' and focuses the effort control. */
		const completeOp = (op) => {
			if (!opSpeaksForNow(op)) return;
			clearOpTimer(op);
			if (op.origin === 'all' && op.acked !== true) {
				op.confirmedEarly = true;
				setFeedback(null);
				return;
			}
			const noEfforts = op.target.kind === 'model' && declaredEffortsOf(op.target.provider, op.target.model).length === 0;
			opsRef.current.live = null;
			setFeedback(null);
			if (noEfforts) {
				if (op.openGen === openGenRef.current && openRef.current) {
					navDirRef.current = null;
					pendingFocusRef.current = null;
					setOpen(false);
					setDetailPane(null);
					setView('main');
					setAllQuery('');
					setActiveMain(0);
					setActiveAll(0);
					if (triggerRef.current && triggerRef.current.isConnected !== false && typeof triggerRef.current.focus === 'function') {
						triggerRef.current.focus();
					}
				}
				return;
			}
			if (op.origin === 'all' && op.openGen === openGenRef.current && openRef.current) {
				navDirRef.current = 'pop';
				pendingFocusRef.current = { kind: 'opEffort', effort: op.target.effort };
				setAllQuery('');
				setActiveAll(0);
				setView('main');
			}
		};

		const settleOp = (op, result) => {
			if (!opSpeaksForNow(op)) return;
			if (result && result.ok === false) {
				/* A failed command is visible and actionable, and it moves
				   NOTHING: the confirmed indicator keeps following the host's
				   current, and the query stays as typed. */
				clearOpTimer(op);
				op.state = 'failed';
				op.error = result.error;
				setFeedback({ ...op });
				return;
			}
			op.acked = true;
			op.state = 'acknowledged';
			if (confirmsTarget(op.target, snapshotRef.current) || op.confirmedEarly === true) {
				completeOp(op);
				return;
			}
			setFeedback({ ...op });
			op.timer = setTimeout(() => {
				op.timer = null;
				if (!opSpeaksForNow(op)) return;
				if (confirmsTarget(op.target, snapshotRef.current)) {
					completeOp(op);
					return;
				}
				/* Eight seconds with an acknowledged command and no matching
				   projection: say exactly that, keep reflecting the host's
				   current, offer a manual retry — never roll back silently. A
				   later matching projection can still resolve it. */
				op.state = 'unconfirmed';
				setFeedback({ ...op });
			}, 8000);
		};

		const beginSelect = (target, origin) => {
			if (!directory || typeof directory.select !== 'function') return;
			/* A duplicate activation of the SAME pending choice submits once;
			   a different target supersedes whatever was pending before it. */
			const live = opsRef.current.live;
			if (live !== null && live.state === 'pending' && sameTarget(live.target, target)) return;
			if (live !== null) {
				clearOpTimer(live);
				opsRef.current.live = null;
			}
			const seq = opsRef.current.seq + 1;
			opsRef.current.seq = seq;
			const op = {
				seq: seq,
				sessionId: sessionId,
				directory: directory,
				target: target,
				origin: origin,
				openGen: openGenRef.current,
				acked: false,
				confirmedEarly: false,
				state: 'pending',
				error: undefined,
				timer: null,
			};
			opsRef.current.live = op;
			setFeedback({ ...op });
			const selection = { provider: target.provider, model: target.model };
			if (target.effort != null) selection.reasoningEffort = target.effort;
			let outcome;
			try {
				outcome = directory.select(selection);
			} catch (error) {
				/* A synchronous throw is a failed operation like any other. */
				op.state = 'failed';
				op.error = error;
				setFeedback({ ...op });
				return;
			}
			if (outcome && typeof outcome.catch === 'function') {
				outcome.then(
					(result) => settleOp(op, result),
					(error) => settleOp(op, { ok: false, error: error })
				);
			} else {
				settleOp(op, outcome);
			}
		};

		const retryFeedback = () => {
			const live = opsRef.current.live;
			if (live === null || (live.state !== 'failed' && live.state !== 'unconfirmed')) return;
			beginSelect(live.target, live.origin);
		};

		/* The published snapshot outranks every local state: a matching
		   projection completes the operation in ANY state — it can resolve a
		   failure notice or an unconfirmed one, because the host is the only
		   authority on what the session runs. */
		useEffect(() => {
			const op = opsRef.current.live;
			if (op === null) return;
			if (confirmsTarget(op.target, snapshot)) completeOp(op);
		}, [snapshot, feedback]);

		/* A session switch retires the old operation's local presentation: its
		   callbacks may still resolve, but they may not claim a selection —
		   or render a notice — for the new session's card. */
		useEffect(() => {
			const op = opsRef.current.live;
			if (op === null) return;
			if (op.directory !== directory || op.sessionId !== sessionId) {
				clearOpTimer(op);
				opsRef.current.live = null;
				setFeedback(null);
			}
		}, [directory, sessionId]);

		useEffect(() => {
			setOptionError(null);
			setDetailPane(null);
			if (viewRef.current === 'detail') setView('main');
		}, [sessionId]);

		/* A dead mount schedules nothing. */
		useEffect(
			() => () => {
				const op = opsRef.current.live;
				opsRef.current.live = null;
				clearOpTimer(op);
			},
			[]
		);

		/* `fromAll` marks a pick made in the second card. The picker stays
		   open either way — the effort ladder that usually follows is one
		   click away in the main card, and closing here would force the
		   two-open dance the inline effort control exists to avoid. The
		   all-card itself closes only when the operation completes (see
		   completeOp): its job (reach beyond the pinned providers) is done
		   once the host confirms the pick, and the main card — with the
		   effort control — stays behind it. */
		const select = (group, model, fromAll) => {
			/* Carry the new model's own default effort through the command:
			   `select` otherwise re-derives it, and a stale ladder id from the
			   previous model is rejected by the host. */
			const declared =
				model && model.reasoning && model.reasoning.defaultEffort !== undefined ? model.reasoning.defaultEffort : null;
			beginSelect({ provider: group.id, model: model.id, effort: declared, kind: 'model' }, fromAll === true ? 'all' : 'main');
		};

		const pickEffort = (level) => {
			if (current === null) return;
			beginSelect({ provider: current.provider, model: current.model, effort: level, kind: 'effort' }, 'main');
		};

		/* ================================================================== *
		 * Selection
		 * ================================================================== */

		const currentBadge = resolveModelBadge(currentModel);

		const trigger = h(
			'button',
			{
				type: 'button',
				className: C.trigger,
				'aria-haspopup': 'dialog',
				'aria-expanded': open ? 'true' : 'false',
				'aria-label': '选择模型',
				ref: triggerRef,
				onClick: () => {
					if (!open) openGenRef.current += 1;
					navDirRef.current = null;
					pendingFocusRef.current = null;
					setOpen((value) => !value);
					setQuery('');
					setActiveMain(0);
					setDetailPane(null);
					setView('main');
					setAllQuery('');
					setActiveAll(0);
					setOptionError(null);
				},
			},
			h('span', { className: C.lockup, 'aria-hidden': 'true' }, markFor({ id: current ? current.provider : '', name: current ? current.provider : '' })),
			h('span', { className: C.label }, currentBare.name),
			currentBadge === null ? null : h('span', { className: 'lg-picker-model-badge', 'data-lg-tone': currentBadge.tone }, currentBadge.text),
			currentBare.mult === '' ? null : h('span', { className: C.effort }, currentBare.mult),
			effortLabel ? h('span', { className: C.effort }, effortLabel) : null,
			h(
				'span',
				{ className: C.chevron, 'aria-hidden': 'true' },
				h(
					'svg',
					{ viewBox: '0 0 12 12', width: 12, height: 12 },
					h('path', {
						d: 'M3 4.5 6 7.5 9 4.5',
						fill: 'none',
						stroke: 'currentColor',
						strokeWidth: '1.4',
						strokeLinecap: 'round',
						strokeLinejoin: 'round',
					})
				)
			)
		);

		if (!open) return h('span', { className: C.root, ref: anchor }, trigger);

		const activePrice = current !== null ? price(current.provider) : null;
		const filtered = query.trim() === '' ? null : normalise(query);

		const sectionFor = (group, models, filterOverride, fromAll, indexMap) => {
			const filter = filterOverride === undefined ? filtered : filterOverride;
			const shown = models.filter((model) => filter === null || normalise(model.name || model.id).indexOf(filter) >= 0);
			if (shown.length === 0) return null;
			return h(
				'section',
				{
					className: C.section,
					key: group.id,
					/* A labelled group inside the listbox: the heading names
					   a slice of the list, it is not a control. */
					role: 'group',
					'aria-label': group.name || group.id,
				},
				/* A provider heading is a LABEL, not a control: the list it names
				   is always open, so a chevron or a collapse state would promise an
				   interaction that does not exist. */
				h(
					'div',
					{ className: C.heading },
					h('span', { className: C.mark, 'aria-hidden': 'true' }, markFor(group)),
					h('span', { className: C.headingName }, group.name || group.id),
					h('span', { className: C.count }, shown.length)
				),
				shown.map((model) => {
					/* Reseller rows embed the price ratio in the label itself
					   ("Fast · x0.34"). Splitting it out keeps the model name and
					   the ratio legible as two different kinds of fact — and the
					   ratio is NOT the peak/off-peak factor, so it must never be
					   merged with the badge above. */
					const bare = splitMultiplier(model.name || model.id);
					const modelBadge = resolveModelBadge(model);
					const chosen = isCurrent(group, model);
					/* Pending marks the row a live operation names; it is NOT a
					   confirmed state, so aria-checked stays on `chosen` alone. */
					const pending =
						feedback !== null &&
						feedback.state !== 'failed' &&
						feedback.target.kind === 'model' &&
						feedback.target.provider === group.id &&
						feedback.target.model === model.id;
					/* The flat position of this row in its card's listbox, for
					   combobox activedescendant + data-lg-active styling. */
					const flatIndex = indexMap === undefined ? undefined : indexMap.get(group.id + '\u0000' + model.id);
					const isActive = flatIndex !== undefined && (fromAll === true ? activeAllIdx : activeMainIdx) === flatIndex;
					return h(
						'button',
						{
							type: 'button',
							/* Two rows can share an id across providers, and two
							   workbuddy rows can share a LABEL, so the key is the pair
							   plus the label. */
							key: group.id + '\u0000' + model.id + '\u0000' + (model.name || ''),
							className: C.option,
							role: 'option',
							'aria-selected': chosen ? 'true' : 'false',
							id: flatIndex === undefined ? undefined : (fromAll === true ? 'lg-picker-aopt-' : 'lg-picker-opt-') + flatIndex,
							'data-lg-active': isActive ? 'true' : undefined,
							'data-lg-provider': group.id,
							'data-lg-model': model.id,
							'data-lg-pending': pending ? 'true' : undefined,
							onMouseEnter: () => {
								if (flatIndex === undefined) return;
								if (fromAll === true) setActiveAll(flatIndex);
								else setActiveMain(flatIndex);
							},
							onClick: () => select(group, model, fromAll === true),
						},
						h(
							'span',
							{ className: C.copy },
							h(
								'span',
								{ className: C.name },
								bare.name,
								modelBadge === null ? null : h('span', { className: 'lg-picker-model-badge', 'data-lg-tone': modelBadge.tone }, modelBadge.text),
								bare.mult === '' ? null : h('span', { className: 'lg-picker-mult' }, bare.mult)
							),
							(() => {
								const text = describe(bare.name, model.description);
								return text ? h('span', { className: C.desc }, text) : null;
							})()
						),
						h('span', { className: C.check, 'aria-hidden': 'true' }, chosen ? '✓' : pending ? '…' : '')
					);
				})
			);
		};

		/* Thinking effort is an INLINE segmented control, not a second pane:
		   the selector and the model list are on screen at the same time, and
		   one pill translates under the labels instead of cross-fading — the
		   selection reads as one object moving. */
		const hasActiveEffort = activeEffort !== null;
		const effortIndex = Math.max(0, effortChoices.findIndex((level) => level.id === activeEffort));
		const effortSeg =
			effortChoices.length === 0
				? null
				: h(
					'div',
					{
						className: C.seg,
						role: 'radiogroup',
						'aria-label': '思考强度',
						'data-lg-count': String(effortChoices.length),
						title: '思考强度：' + (hasActiveEffort ? effortLabel + (isDefaultEffort ? '（模型默认）' : '') : '跟随模型默认（未显式选择）'),
					},
					/* One thumb, translated by whole segments; the percentage is
					   of the thumb's own width, so index*100% lands on each stop.
					   The thumb HIDES when nothing is chosen: many models declare
					   no defaultEffort and the host leaves the choice unset —
					   parking the pill on the first stop would claim a selection
					   that does not exist. */
					h('span', {
						className: C.segThumb,
						'aria-hidden': 'true',
						style: {
							width: 'calc((100% - 4px) / ' + effortChoices.length + ')',
							transform: 'translateX(' + effortIndex * 100 + '%)',
							opacity: hasActiveEffort ? 1 : 0,
						},
					}),
					effortChoices.map((level, segIndex) => {
						const chosen = activeEffort === level.id;
						/* Pending marks the level a live operation names; the thumb
						   and aria-checked keep following the host's current. */
						const pending =
							feedback !== null &&
							feedback.state !== 'failed' &&
							feedback.target.kind === 'effort' &&
							feedback.target.effort === level.id;
						return h(
							'button',
							{
								type: 'button',
								key: level.id,
								className: C.segItem,
								role: 'radio',
								'aria-checked': chosen ? 'true' : 'false',
								'data-lg-effort': level.id,
								'data-lg-pending': pending ? 'true' : undefined,
								title: level.description || level.name || level.id,
								onClick: () => pickEffort(level.id),
								onKeyDown: (event) => {
									const count = effortChoices.length;
									let next = null;
									if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = Math.min(segIndex + 1, count - 1);
									else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = Math.max(segIndex - 1, 0);
									else if (event.key === 'Home') next = 0;
									else if (event.key === 'End') next = count - 1;
									if (next === null) return;
									event.preventDefault();
									if (typeof event.stopPropagation === 'function') event.stopPropagation();
									const target = effortChoices[next];
									pickEffort(target.id);
									const node = effortButtonsRef.current[target.id];
									if (node && typeof node.focus === 'function') {
										try { node.focus(); } catch (e) {}
									}
								},
								/* Kept for the focus restore after an all-card
								   operation completes. */
								ref: (node) => {
									if (node === null) delete effortButtonsRef.current[level.id];
									else effortButtonsRef.current[level.id] = node;
								},
							},
							level.name || level.id
						);
					})
				);

		const effortBar =
			effortSeg === null
				? null
				: h(
					'div',
					{ className: C.effortBar, 'data-lg-count': String(effortChoices.length) },
					h(
						'div',
						{ className: C.effortHead },
						h('span', { className: C.effortTitle }, '思考强度'),
						hasActiveEffort
							? h('span', { className: C.effortState }, isDefaultEffort ? '默认 · ' + effortLabel : effortLabel)
							: null
					),
					effortSeg
				);

		/* Which providers and models the card lists by default. A configured
		   selection narrows both levels; an absent one leaves the picker exactly
		   as it was before the setting existed, and the rest of the catalog
		   stays one click away.

		   The PAIR is the unit. A provider appears when it is pinned, and under
		   it only the models whose id was selected — kept in catalog order, so
		   narrowing never reshuffles the list the user is looking at. */
		const quickProviders = quick === null ? [] : quick.providers;

		/* `models[id]` is the explicit model choice for one pinned provider.
		   NO entry (`undefined`) means the provider was pinned before its models
		   were ever narrowed, so all of them show — including models the catalog
		   gained after the pin, which is why "not configured" must not be
		   materialised into an id list anywhere. An array, even an EMPTY one, is
		   an explicit choice and is honoured as written. The test is an OWN
		   property on purpose: a miss must fall back to "show everything"
		   (harmless), never to a prototype method or a stale key's list. */
		const modelEntryFor = (providerId) => {
			if (quick === null) return undefined;
			const map = quick.models;
			return Object.prototype.hasOwnProperty.call(map, providerId) ? map[providerId] : undefined;
		};

		const pinnedGroups = groups.filter((group) => quickProviders.indexOf(group.id) >= 0);
		const hasQuick = pinnedGroups.length > 0;
		const currentGroupId = (() => {
			if (current === null) return null;
			for (const group of groups) {
				if (group.id === current.provider || slugOf(group.id) === slugOf(current.provider)) return group.id;
			}
			return null;
		})();
		const missingCurrentGroup =
			hasQuick && currentGroupId !== null && !pinnedGroups.some((group) => group.id === currentGroupId)
				? groups.filter((group) => group.id === currentGroupId)
				: [];
		/* The rows one pinned provider contributes. No entry → its whole list.
		   Otherwise exactly the chosen ids, PLUS the running model when it lives
		   under this provider: a provider whose every model was deselected then
		   contributes a single-row section instead of vanishing, so the model
		   the session is actually using can never be filtered out of sight. The
		   same clause re-admits the current model when a non-empty entry simply
		   omits it. */
		const rowsFor = (group) => {
			const all = group.models || [];
			const entry = modelEntryFor(group.id);
			if (entry === undefined) return all;
			const here = current !== null && currentGroupId === group.id;
			return all.filter((model) => entry.indexOf(model.id) >= 0 || (here && model.id === current.model));
		};
		/* The current provider's group leads when it is not pinned: the user
		   opened the picker with that model running, so its row — and the
		   effort ladder under it — should be visible without scrolling past
		   28 pinned rows to reach it. An unpinned group is never narrowed: its
		   models were never configured, so it shows what it always showed. */
		const wholeGroup = (group) => ({ group, models: group.models || [] });
		const pinnedEntries = pinnedGroups.map((group) => ({ group, models: rowsFor(group) }));
		const shownGroups = !hasQuick ? groups.map(wholeGroup) : missingCurrentGroup.map(wholeGroup).concat(pinnedEntries);
		const shownIds = new Set(shownGroups.map((entry) => entry.group.id));
		/* When searching in the primary picker, search spans ALL catalog
		   providers: pinned providers first, remaining unpinned providers under
		   '其他供应商'. */
		const otherGroups = !hasQuick || filtered === null ? [] : groups.filter((group) => !shownIds.has(group.id)).map(wholeGroup);
		const mainRenderEntries = shownGroups.concat(otherGroups);
		const allFilter = allQuery.trim() === '' ? null : normalise(allQuery);

		/* Flat lists and index maps for grouped combobox / listbox keyboard
		   navigation, visible active item tracking, and recovery when results
		   are filtered or removed. */
		const flatOf = (entries, filter) => {
			const flat = [];
			for (const entry of entries) {
				for (const model of entry.models || []) {
					if (filter === null || normalise(model.name || model.id).indexOf(filter) >= 0) {
						flat.push({ group: entry.group, model });
					}
				}
			}
			return flat;
		};
		const mainFlat = flatOf(mainRenderEntries, filtered);
		const allFlat = flatOf(groups.map(wholeGroup), allFilter);
		const mapOf = (flat) => {
			const map = new Map();
			for (let i = 0; i < flat.length; i++) {
				map.set(flat[i].group.id + '\u0000' + flat[i].model.id, i);
			}
			return map;
		};
		const mainIndexMap = mapOf(mainFlat);
		const allIndexMap = mapOf(allFlat);

		const effectiveActive = (value, count) => (count === 0 ? null : value === null ? 0 : Math.min(value, count - 1));
		const activeMainIdx = effectiveActive(activeMain, mainFlat.length);
		const activeAllIdx = effectiveActive(activeAll, allFlat.length);

		const cardKey = (event) => {
			if (event.defaultPrevented) return;
			if (view === 'detail') return;
			const target = event.target;
			const role = target && typeof target.getAttribute === 'function' ? target.getAttribute('role') : null;
			/* Effort radio controls own their arrow and activation keys. */
			if (role === 'radio') return;
			const inAll = view === 'all';
			const flat = inAll ? allFlat : mainFlat;
			const activeIdx = inAll ? activeAllIdx : activeMainIdx;
			const setActive = inAll ? setActiveAll : setActiveMain;
			const count = flat.length;
			if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Home' || event.key === 'End') {
				event.preventDefault();
				if (count === 0) return;
				navScrollRef.current = true;
				if (event.key === 'Home') setActive(0);
				else if (event.key === 'End') setActive(count - 1);
				else if (event.key === 'ArrowDown') setActive(activeIdx === null ? 0 : Math.min(activeIdx + 1, count - 1));
				else setActive(activeIdx === null ? count - 1 : Math.max(activeIdx - 1, 0));
				return;
			}
			if (event.key === 'Enter') {
				const tag = target && target.tagName ? String(target.tagName).toUpperCase() : '';
				if (tag === 'BUTTON' && role !== 'option') return;
				if (activeIdx !== null && flat[activeIdx]) {
					event.preventDefault();
					const pick = flat[activeIdx];
					select(pick.group, pick.model, inAll);
				}
			}
		};

		/* ------------------------------------------------------------------ *
		 * Selection feedback note: failure and unconfirmed states are
		 * visible, actionable, and name their target. Pending and
		 * acknowledged states mark the rows themselves instead — a waiting
		 * state is not a fact worth interrupting the list for.
		 * ------------------------------------------------------------------ */
		const errorText = (error) => {
			if (error == null) return '未知错误';
			if (typeof error === 'string') return error;
			if (error.message !== undefined && error.message !== null) return String(error.message);
			try {
				return JSON.stringify(error);
			} catch (failed) {
				return String(error);
			}
		};
		const modelLabel = (providerId, modelId) => {
			for (const group of groups) {
				if (group.id !== providerId) continue;
				for (const model of group.models || []) if (model.id === modelId) return model.name || model.id;
			}
			return modelId;
		};
		const feedbackNote = (() => {
			if (feedback === null) return null;
			if (feedback.state !== 'failed' && feedback.state !== 'unconfirmed') return null;
			const targetName =
				feedback.target.kind === 'effort'
					? '思考强度「' + (feedback.target.effort == null ? '' : feedback.target.effort) + '」'
					: '「' + modelLabel(feedback.target.provider, feedback.target.model) + '」';
			const whereNow = current === null ? '未选择' : '「' + currentLabel + '」';
			const text =
				feedback.state === 'failed'
					? '未能切换到' + targetName + '：' + errorText(feedback.error) + '。当前仍为' + whereNow + '。'
					: '切换到' + targetName + '的请求已发送，但 8 秒内未得到确认。当前仍为' + whereNow + '。';
			return h(
				'div',
				{ className: 'lg-picker-note', role: 'alert', 'data-lg-note': feedback.state },
				h('span', null, text),
				h('button', { type: 'button', className: 'lg-picker-note-action', onClick: retryFeedback }, '重试')
			);
		})();

		/* ---- catalog states, all read from the public snapshot ------------ *
		 * loading | empty | error | partial | filtered no-match. Partial
		 * failures describe AVAILABILITY of catalog providers: an
		 * explanatory note, never a block — and never a retry affordance,
		 * because the host may serve load() from an already-ready catalog's
		 * cache, so a "refresh" here would promise a re-probe that may not
		 * happen. */
		const catalogEmpty = (() => {
			if (groups.length > 0) return null;
			const loading =
				snapshot === null ||
				snapshot.pending === true ||
				snapshot.status === undefined ||
				snapshot.status === null ||
				snapshot.status === 'loading';
			if (loading) return h('div', { className: C.empty, 'data-lg-note': 'loading' }, '正在读取模型…');
			if (snapshot && snapshot.error) {
				return h(
					'div',
					{ className: C.empty, 'data-lg-note': 'error' },
					h('span', null, '模型列表读取失败：' + errorText(snapshot.error)),
					h(
						'button',
						{
							type: 'button',
							className: 'lg-picker-note-action',
							onClick: () => {
								try {
									if (directory && typeof directory.load === 'function') directory.load();
								} catch (error) {
									/* the store reports its own failures */
								}
							},
						},
						'重试'
					)
				);
			}
			return h('div', { className: C.empty, 'data-lg-note': 'empty' }, '暂无可用模型');
		})();
		const partialNote = (() => {
			if (groups.length === 0) return null;
			const failures = snapshot && snapshot.failures && typeof snapshot.failures === 'object' ? Object.keys(snapshot.failures) : [];
			if (failures.length === 0) return null;
			return h(
				'div',
				{ className: 'lg-picker-note lg-picker-note-catalog', 'data-lg-note': 'partial' },
				'部分供应商暂不可用（' + failures.join('、') + '），以下为当前可用模型。'
			);
		})();
		const matchesAny = (entries, filter) =>
			filter === null ||
			entries.some((entry) => entry.models.some((model) => normalise(model.name || model.id).indexOf(filter) >= 0));
		const noneMatch =
			groups.length > 0 && filtered !== null && !matchesAny(mainRenderEntries, filtered)
				? h(
						'div',
						{ className: C.empty, 'data-lg-note': 'nomatch' },
						h('span', null, '没有匹配“' + query.trim() + '”的模型'),
						h(
							'button',
							{
								type: 'button',
								className: 'lg-picker-note-action',
								onClick: () => {
									setQuery('');
									setActiveMain(0);
								},
							},
							'清除搜索'
						)
					)
				: null;
		const allNoneMatch =
			groups.length > 0 && allFilter !== null && !matchesAny(groups.map(wholeGroup), allFilter)
				? h(
						'div',
						{ className: C.empty, 'data-lg-note': 'nomatch' },
						h('span', null, '没有匹配“' + allQuery.trim() + '”的模型'),
						h(
							'button',
							{
								type: 'button',
								className: 'lg-picker-note-action',
								onClick: () => {
									setAllQuery('');
									setActiveAll(0);
								},
							},
							'清除搜索'
						)
					)
				: null;

		/* The card's footer holds only the catalog door. It lives OUTSIDE the
		   scrolling body: an entry that only appears after scrolling a 28-row
		   list is an entry most users never see. The effort control moved up
		   into the card, next to what it configures. */
		const foot =
			!hasQuick || filtered !== null
				? null
				: h(
					'div',
					{ className: 'lg-picker-foot' },
					h(
						'button',
						{ type: 'button', className: C.more, onClick: pushAll, ref: allOpenerRef },
						h('span', null, '所有供应商'),
						h('span', { className: C.count }, groups.length),
						h('span', { className: C.chevron, 'aria-hidden': 'true' }, h('svg', { viewBox: '0 0 12 12', width: 12, height: 12 }, h('path', { d: 'M4.5 3 7.5 6l-3 3', fill: 'none', stroke: 'currentColor', strokeWidth: '1.4', strokeLinecap: 'round', strokeLinejoin: 'round' })))
					)
				);

		const optionErrorNote =
			optionError === null
				? null
				: h(
						'div',
						{ className: 'lg-picker-note', role: 'alert', 'data-lg-note': 'failed', 'data-lg-option-error': 'true' },
						h('span', null, optionError),
						h(
							'button',
							{ type: 'button', className: 'lg-picker-note-action', onClick: () => setOptionError(null), 'aria-label': '关闭' },
							'关闭'
						)
				  );

		const optionEntries = readOptionEntries(slotHost);
		const isPickerBusy = Boolean((snapshot && snapshot.pending === true) || (feedback !== null && feedback.state === 'pending'));
		const isHostLocked = (() => {
			try {
				const seat = anchor.current;
				const parent = seat && seat.parentElement;
				const hostBtn = parent && parent.querySelector ? parent.querySelector('[data-lg-picker-host] button, [data-lg-picker-host] [aria-disabled="true"]') : null;
				return Boolean(hostBtn && (hostBtn.disabled === true || hostBtn.getAttribute('aria-disabled') === 'true'));
			} catch (error) {
				return false;
			}
		})();
		const paneControls = {
			locked: Boolean(isHostLocked || isPickerBusy),
			dismiss: () => {
				navDirRef.current = null;
				pendingFocusRef.current = null;
				setDetailPane(null);
				setView('main');
				setAllQuery('');
				setOpen(false);
				setOptionError(null);
				if (triggerRef.current && typeof triggerRef.current.focus === 'function') {
					triggerRef.current.focus();
				}
			},
			reportFailure: (message) => {
				if (message == null || String(message) === '') return;
				setOptionError(String(message));
			},
		};

		const rootSlotBinding = slotHost ? readSnapshotSafe(slotHost.root) : undefined;
		const scopeSlotAdapter = slotHost && typeof slotHost.scope === 'function' ? slotHost.scope('session') : null;
		const scopeSlotBinding = slotHost ? readSnapshotSafe(scopeSlotAdapter && scopeSlotAdapter.current) : undefined;

		const slotOptionsNode = (() => {
			if (!slotHost || optionEntries.length === 0) return null;
			const ownerProps = Object.assign({}, paneControls, {
				openPane: pushDetailPane,
			});
			const nodes = [];
			for (let idx = 0; idx < optionEntries.length; idx += 1) {
				const entry = optionEntries[idx];
				if (!entry || typeof entry.component !== 'function') continue;
				const key = (entry.options && entry.options.id) || 'opt-' + idx;
				let entryProps;
				try {
					entryProps = buildOptionProps(slotHost, entry, scopeSlotBinding, rootSlotBinding, sessionId, ownerProps);
				} catch (error) {
					if (slotHost && typeof slotHost.reportEntryError === 'function') {
						try { slotHost.reportEntryError(SLOT_OPTIONS_KEY, entry, error, { abdicate: false }); } catch (ignored) {}
					}
					continue;
				}
				const child = h(entry.component, Object.assign({ key }, entryProps));
				nodes.push(
					SlotOptionBoundary !== null
						? h(
								SlotOptionBoundary,
								{
									key: 'b-' + key,
									onError: (error) => {
										if (slotHost && typeof slotHost.reportEntryError === 'function') {
											try { slotHost.reportEntryError(SLOT_OPTIONS_KEY, entry, error, { abdicate: false }); } catch (ignored) {}
										}
									},
								},
								child
							)
						: child
				);
			}
			if (nodes.length === 0) return null;
			return h(
				'div',
				{ className: 'lg-picker-slot-options', 'data-lg-slot': SLOT_OPTIONS_KEY },
				...nodes
			);
		})();

		const detailPaneNode = (() => {
			if (view !== 'detail' || detailPane === null) return null;
			const paneEntry = readPaneEntry(slotHost, detailPane.key);
			let content = null;
			if (paneEntry !== null) {
				try {
					const entryProps = buildOptionProps(slotHost, paneEntry, scopeSlotBinding, rootSlotBinding, sessionId, paneControls);
					const child = h(paneEntry.component, Object.assign({ key: 'pane-' + detailPane.key }, entryProps));
					content =
						SlotOptionBoundary !== null
							? h(
									SlotOptionBoundary,
									{
										key: 'bp-' + detailPane.key,
										onError: (error) => {
											if (slotHost && typeof slotHost.reportEntryError === 'function') {
												try { slotHost.reportEntryError(SLOT_PANE_KEY, paneEntry, error, { abdicate: false }); } catch (ignored) {}
											}
										},
									},
									child
								)
							: child;
				} catch (error) {
					if (slotHost && typeof slotHost.reportEntryError === 'function') {
						try { slotHost.reportEntryError(SLOT_PANE_KEY, paneEntry, error, { abdicate: false }); } catch (ignored) {}
					}
				}
			}
			return h(
				'div',
				{
					key: 'detail:' + detailPane.key,
					className: C.pane,
					'data-lg-pane': 'detail',
					'data-lg-pane-key': detailPane.key,
					'data-lg-nav': navDirRef.current === 'push' ? 'push' : undefined,
				},
				h(
					'div',
					{ className: C.subhead },
					h(
						'button',
						{
							type: 'button',
							className: C.back,
							'aria-label': '返回',
							onClick: popFromDetail,
						},
						h('span', { className: C.backMark, 'aria-hidden': 'true' }, '‹'),
						' 返回'
					),
					h('span', { className: C.subheadTitle }, detailPane.title)
				),
				feedbackNote,
				optionErrorNote,
				h(
					'div',
					{ className: 'lg-picker-body lg-picker-detail-body', 'data-lg-slot': SLOT_PANE_KEY },
					content
				)
			);
		})();

		const pinnedSections = shownGroups.map((entry) => sectionFor(entry.group, entry.models, undefined, false, mainIndexMap));
		const otherSectionsRaw = otherGroups
			.map((entry) => sectionFor(entry.group, entry.models, undefined, false, mainIndexMap))
			.filter(Boolean);
		const otherSectionGroup =
			otherSectionsRaw.length === 0
				? null
				: h(
						'div',
						{ className: C.otherGroup, 'data-lg-group': 'other', role: 'group', 'aria-label': '其他供应商' },
						h('div', { className: C.otherHeading }, '其他供应商'),
						otherSectionsRaw
				  );

		const mainPane = h(
			'div',
			{
				key: 'main',
				className: C.pane,
				'data-lg-pane': 'main',
				'data-lg-nav': navDirRef.current === 'pop' ? 'pop' : undefined,
			},
			h(
				'div',
				{ className: C.search },
				h('input', {
					type: 'search',
					placeholder: '搜索模型',
					value: query,
					onChange: (event) => {
						setQuery(event.target.value);
						setActiveMain(0);
					},
					'aria-label': '搜索模型',
					role: 'combobox',
					'aria-expanded': 'true',
					'aria-controls': 'lg-picker-list',
					'aria-autocomplete': 'list',
					'aria-activedescendant': activeMainIdx === null ? undefined : 'lg-picker-opt-' + activeMainIdx,
				}),
				/* The rate chip states the SELECTED provider's own clock:
				   DeepSeek prices, 智谱 quota, and nothing at all for a
				   provider we have no schedule for — a wrong chip is worse
				   than no chip. */
				activePrice === null
					? null
					: h(
						'span',
						{ className: C.badge, 'data-lg-tone': activePrice.peak ? 'peak' : 'off', title: activePrice.note },
						h('span', { className: 'lg-picker-badge-dot', 'aria-hidden': 'true' }),
						activePrice.peak ? '高峰' : '空闲',
						h('b', null, factorText(activePrice.factor)),
						activePrice.switchAt === null ? null : h('em', null, humanLeft(activePrice.switchAt - Date.now()) + '后转' + (activePrice.peak ? '空闲' : '高峰'))
					)
			),
			feedbackNote,
			optionErrorNote,
			groups.length === 0
				? catalogEmpty
				: h(
					'div',
					{
						className: 'lg-picker-body',
						role: 'listbox',
						'aria-label': '模型列表',
						id: 'lg-picker-list',
					},
					partialNote,
					noneMatch !== null ? noneMatch : pinnedSections,
					noneMatch !== null ? null : otherSectionGroup
				),
			slotOptionsNode,
			effortBar,
			foot
		);

		const allPane = h(
			'div',
			{
				key: 'all',
				className: C.pane,
				'data-lg-pane': 'all',
				'data-lg-nav': navDirRef.current === 'push' ? 'push' : undefined,
			},
			h(
				'div',
				{ className: C.subhead },
				h(
					'button',
					{
						type: 'button',
						className: C.back,
						'aria-label': '返回快捷供应商',
						onClick: popToMain,
					},
					h('span', { className: C.backMark, 'aria-hidden': 'true' }, '‹'),
					' 快捷供应商'
				),
				h('span', { className: C.subheadTitle }, '所有供应商'),
				h('span', { className: C.count }, groups.length)
			),
			h(
				'div',
				{ className: C.search },
				h('input', {
					type: 'search',
					placeholder: '搜索全部模型',
					value: allQuery,
					onChange: (event) => {
						setAllQuery(event.target.value);
						setActiveAll(0);
					},
					'aria-label': '搜索全部模型',
					role: 'combobox',
					'aria-expanded': 'true',
					'aria-controls': 'lg-picker-alist',
					'aria-autocomplete': 'list',
					'aria-activedescendant': activeAllIdx === null ? undefined : 'lg-picker-aopt-' + activeAllIdx,
				})
			),
			feedbackNote,
			optionErrorNote,
			h(
				'div',
				{
					className: 'lg-picker-body',
					role: 'listbox',
					'aria-label': '全部模型列表',
					id: 'lg-picker-alist',
				},
				/* A pick made here pops back to the main view when the operation
				   completes confirmed — `fromAll` carries that intent into
				   select() and completeOp(). */
				allNoneMatch !== null ? null : groups.map((group) => sectionFor(group, group.models || [], allFilter, true, allIndexMap)),
				partialNote,
				allNoneMatch
			)
		);

		const card = !open
			? null
			: h(
					'div',
					{
						className: C.card,
						role: 'dialog',
						tabIndex: -1,
						'aria-label': view === 'all' ? '所有供应商' : view === 'detail' && detailPane ? detailPane.title : '模型',
						'data-lg-view': view,
						onKeyDown: cardKey,
						ref: cardRef,
						'data-lg-placement': placement === null ? undefined : placement.side,
						style:
							placement === null
								? { visibility: 'hidden' }
								: {
										top: placement.top + 'px',
										left: placement.left + 'px',
										...(placement.maxWidth > 0 ? { maxWidth: placement.maxWidth + 'px' } : {}),
										...(placement.maxHeight > 0 ? { maxHeight: placement.maxHeight + 'px' } : {}),
									},
					},
					view === 'all' ? allPane : view === 'detail' && detailPaneNode !== null ? detailPaneNode : mainPane
				);

		/* The card is portalled to <body>. It must be: several ancestors of the
		   composer carry a backdrop-filter, and a filtered element becomes the
		   CONTAINING BLOCK for its fixed-position descendants — so a card left in
		   the composer's subtree resolves `position:fixed` against the composer
		   instead of the window and lands at the wrong place entirely. */
		return h(
			'span',
			{ className: C.root, ref: anchor },
			trigger,
			ReactDOMShared.createPortal(card, document.body)
		);
	}

	/** Mount the seat into the composer's model slot, hiding the host trigger. */
	function mount() {
		const slot = document.querySelector('[data-slot="conversation.input.model"]');
		if (slot === null) return null;
		const host = slot.firstElementChild;
		if (host !== null) host.setAttribute('data-lg-picker-host', '');
		let seat = slot.querySelector('.' + C.root);
		if (seat === null) {
			seat = document.createElement('span');
			seat.className = C.root;
			slot.appendChild(seat);
		}
		const root = ReactDOM.createRoot(seat);
		root.render(h(Picker));
		return () => {
			try {
				root.unmount();
			} catch (error) {
				/* already gone */
			}
			if (host !== null) host.removeAttribute('data-lg-picker-host');
			if (seat && seat.parentNode) seat.parentNode.removeChild(seat);
		};
	}

	return { mount, price };
}
