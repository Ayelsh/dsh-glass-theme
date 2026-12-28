/**
 * Liquid Glass — merged usage panel (ported).
 *
 * The reference does not restyle the host's three separate readouts; it hides
 * them and renders ONE panel that answers "how much of this conversation is
 * spent, and on what". This is that panel, ported to this skin's glass.
 *
 * WHY MERGED
 * The host splits the same question across three surfaces that each know a
 * third of the answer: the context meter knows the window occupancy and the
 * three-bucket breakdown, the activity pill knows time and speed, the usage
 * pill knows the token ledger. Reading them means opening three popovers and
 * adding the numbers up in your head. The reference's insight — and the reason
 * this port exists — is that they are one panel with three sections.
 *
 * DATA CONTRACT (all read from the shipped app, not guessed):
 *   ctx.get('uiSession').current.value.hooks.session.projections.faceOf(name)
 *     -> { getSnapshot(), subscribe(fn) }
 *   'contextPressure'  { pressureTokens, projectedTokens, contextWindow }
 *   'contextBreakdown' { systemTokens, toolsTokens, messageTokens }
 *   'sessionStats'     { turns, steps, llmMs, toolMs, ttftMs, ttftSteps,
 *                        decodeMs, decodeTokens }
 *   'tokenUsage'       { uncachedInputTokens, outputTokens, cacheReadTokens,
 *                        cacheWriteTokens }
 *
 * Injected by tools/build.mjs over the literal `/*__STATS__*​/null`, so this
 * file is authored as a bare function expression, never as a module.
 */
function createStats(require, ctx, catalog, shared) {
	const React = require('react');
	const h = React.createElement;
	const { useState, useEffect, useLayoutEffect, useRef } = React;
	const ReactDOM = require('react-dom/client');
	const ReactDOMShared = require('react-dom');

	/* The skin's layer coordinator (design D4), handed in through the shared
	   opts. Null when the component is driven directly; then dismissal keeps
	   running on the local listeners below. */
	const LAYERS = (shared && shared.layers) || null;

	const C = {
		root: 'lg-stats',
		trigger: 'lg-stats-trigger',
		panel: 'lg-stats-panel',
		head: 'lg-stats-head',
		headline: 'lg-stats-headline',
		figures: 'lg-stats-figures',
		bar: 'lg-stats-bar',
		segment: 'lg-stats-segment',
		rows: 'lg-stats-rows',
		row: 'lg-stats-row',
		swatch: 'lg-stats-swatch',
		section: 'lg-stats-section',
		grid: 'lg-stats-grid',
		item: 'lg-stats-item',
		label: 'lg-stats-label',
		value: 'lg-stats-value',
	};

	/* The three buckets are the app's own vocabulary (system prompt, tool
	   definitions, messages) and their colours are the ones the shipped meter
	   already uses, so a reader who has seen the host panel recognises them. */
	const BUCKETS = [
		{ key: 'systemTokens', label: '系统提示词', tint: 'var(--dsw-static-neutral-bluish-400)' },
		{ key: 'toolsTokens', label: '工具定义', tint: 'var(--dsw-alias-chart-tools)' },
		{ key: 'messageTokens', label: '对话消息', tint: 'var(--dsw-static-blue-450)' },
	];

	/** 1,234,567 → "1,234,567"; large counts get a compact form. */
	function exact(value) {
		if (typeof value !== 'number' || !isFinite(value)) return '—';
		return Math.round(value).toLocaleString('en-US');
	}

	function compact(value) {
		if (typeof value !== 'number' || !isFinite(value)) return '—';
		if (value >= 1e9) return (value / 1e9).toFixed(value >= 1e10 ? 0 : 1).replace(/\.0$/, '') + 'B';
		if (value >= 1e6) return (value / 1e6).toFixed(value >= 1e7 ? 0 : 1).replace(/\.0$/, '') + 'M';
		if (value >= 1e3) return (value / 1e3).toFixed(value >= 1e4 ? 0 : 1).replace(/\.0$/, '') + 'K';
		return String(Math.round(value));
	}

	/** "4分14秒" style, matching the app's own duration wording. */
	function duration(ms) {
		if (typeof ms !== 'number' || !isFinite(ms) || ms <= 0) return '—';
		const total = Math.round(ms / 1000);
		if (total < 60) return total + ' 秒';
		const minutes = Math.floor(total / 60);
		const seconds = total % 60;
		if (minutes < 60) return minutes + ' 分 ' + seconds + ' 秒';
		const hours = Math.floor(minutes / 60);
		return hours + ' 小时 ' + (minutes % 60) + ' 分';
	}

	/** Active session handle from the host `uiSession` service. */
	function sessionSource() {
		try {
			const ui = ctx && typeof ctx.get === 'function' ? ctx.get('uiSession') : null;
			return ui && ui.current ? ui.current : null;
		} catch (error) {
			return null;
		}
	}

	function liveSession() {
		try {
			const cur = sessionSource();
			const value = cur ? (cur.value !== undefined ? cur.value : typeof cur.getSnapshot === 'function' ? cur.getSnapshot() : null) : null;
			if (value === null || value === undefined) return null;
			return value.hooks && value.hooks.session ? value.hooks.session : null;
		} catch (error) {
			return null;
		}
	}

	function faceOf(session, name) {
		try {
			if (session === null) return null;
			const projections = session.projections;
			if (!projections || typeof projections.faceOf !== 'function') return null;
			return projections.faceOf(name);
		} catch (error) {
			return null;
		}
	}

	const NAMES = ['contextPressure', 'contextBreakdown', 'sessionStats', 'tokenUsage'];
	const THROTTLE_MS = 250;

	/** Scalar-equality key of what is rendered, collapsed or expanded. */
	function valuesEqual(a, b, expanded) {
		if (a === b) return true;
		if (!a || !b) return false;
		const ap = a.contextPressure || null;
		const bp = b.contextPressure || null;
		const aUsed = ap === null ? null : ap.projectedTokens !== undefined ? ap.projectedTokens : ap.pressureTokens;
		const bUsed = bp === null ? null : bp.projectedTokens !== undefined ? bp.projectedTokens : bp.pressureTokens;
		const aWin = ap === null ? null : ap.contextWindow;
		const bWin = bp === null ? null : bp.contextWindow;
		const aPct = aUsed === null || aWin === null || !aWin ? null : Math.min(100, Math.round((aUsed / aWin) * 100));
		const bPct = bUsed === null || bWin === null || !bWin ? null : Math.min(100, Math.round((bUsed / bWin) * 100));
		if (aPct !== bPct) return false;

		const as = a.sessionStats || null;
		const bs = b.sessionStats || null;
		const aTurns = as && as.steps ? as.turns : null;
		const bTurns = bs && bs.steps ? bs.turns : null;
		const aRate = as && as.steps && as.decodeMs > 0 ? Math.round(as.decodeTokens / (as.decodeMs / 1000)) : null;
		const bRate = bs && bs.steps && bs.decodeMs > 0 ? Math.round(bs.decodeTokens / (bs.decodeMs / 1000)) : null;
		if (aTurns !== bTurns || aRate !== bRate) return false;

		const au = a.tokenUsage || null;
		const bu = b.tokenUsage || null;
		const aBilled = au === null ? 0 : (au.uncachedInputTokens || 0) + (au.cacheReadTokens || 0) + (au.cacheWriteTokens || 0);
		const bBilled = bu === null ? 0 : (bu.uncachedInputTokens || 0) + (bu.cacheReadTokens || 0) + (bu.cacheWriteTokens || 0);
		const aHit = au === null || aBilled === 0 ? null : Math.round(((au.cacheReadTokens || 0) / aBilled) * 100);
		const bHit = bu === null || bBilled === 0 ? null : Math.round(((bu.cacheReadTokens || 0) / bBilled) * 100);
		const aTok = au === null ? null : compact(aBilled + (au.outputTokens || 0));
		const bTok = bu === null ? null : compact(bBilled + (bu.outputTokens || 0));
		if (aTok !== bTok || aHit !== bHit) return false;

		if (!expanded) return true;

		if (aUsed !== bUsed || aWin !== bWin) return false;
		const ab = a.contextBreakdown || null;
		const bb = b.contextBreakdown || null;
		if ((ab === null) !== (bb === null)) return false;
		if (ab !== null && (ab.systemTokens !== bb.systemTokens || ab.toolsTokens !== bb.toolsTokens || ab.messageTokens !== bb.messageTokens)) return false;
		if ((as === null) !== (bs === null)) return false;
		if (as !== null && (as.llmMs !== bs.llmMs || as.toolMs !== bs.toolMs || as.ttftMs !== bs.ttftMs || as.ttftSteps !== bs.ttftSteps || as.decodeMs !== bs.decodeMs || as.decodeTokens !== bs.decodeTokens)) return false;
		if ((au === null) !== (bu === null)) return false;
		if (au !== null && (au.uncachedInputTokens !== bu.uncachedInputTokens || au.cacheReadTokens !== bu.cacheReadTokens || au.outputTokens !== bu.outputTokens)) return false;
		return true;
	}

	function Stats() {
		const [values, setValues] = useState({});
		const [open, setOpen] = useState(false);
		const [placement, setPlacement] = useState(null);
		const anchor = useRef(null);
		const panelRef = useRef(null);
		const headingRef = useRef(null);
		const openRef = useRef(false);
		openRef.current = open;
		const readNowRef = useRef(null);

		/* Reactive subscription to `uiSession.current` + current session's
		   projections. Switching sessions releases the previous session's
		   listeners immediately and binds the new session's faces. Streaming
		   updates batch via rAF + 250ms throttle and skip React state commits
		   when rendered scalar values are unchanged. */
		useEffect(() => {
			let live = true;
			let sessionStops = [];
			let boundSession = null;
			let rafId = null;
			let throttleTimer = null;
			let lastCommitAt = -Infinity;

			const cancelScheduled = () => {
				if (rafId !== null && typeof cancelAnimationFrame === 'function') {
					cancelAnimationFrame(rafId);
					rafId = null;
				}
				if (throttleTimer !== null && typeof clearTimeout === 'function') {
					clearTimeout(throttleTimer);
					throttleTimer = null;
				}
			};

			const unbindSession = () => {
				for (const stop of sessionStops) {
					try {
						stop();
					} catch (error) {
						/* already disposed */
					}
				}
				sessionStops = [];
				boundSession = null;
			};

			const commitRead = () => {
				if (!live) return;
				const session = boundSession || liveSession();
				const next = {};
				for (const name of NAMES) {
					const face = faceOf(session, name);
					if (face === null) continue;
					try {
						next[name] = face.getSnapshot();
					} catch (error) {
						/* a torn read is not fatal */
					}
				}
				lastCommitAt = Date.now();
				setValues((prev) => (valuesEqual(prev, next, openRef.current) ? prev : next));
			};
			readNowRef.current = () => {
				cancelScheduled();
				commitRead();
			};

			const scheduleRead = () => {
				if (!live || rafId !== null || throttleTimer !== null) return;
				const elapsed = Date.now() - lastCommitAt;
				const enqueueRaf = () => {
					if (!live) return;
					if (typeof requestAnimationFrame === 'function') {
						rafId = requestAnimationFrame(() => {
							rafId = null;
							commitRead();
						});
					} else {
						throttleTimer = setTimeout(() => {
							throttleTimer = null;
							commitRead();
						}, 0);
					}
				};
				if (elapsed >= THROTTLE_MS || typeof setTimeout !== 'function') {
					enqueueRaf();
				} else {
					throttleTimer = setTimeout(() => {
						throttleTimer = null;
						enqueueRaf();
					}, THROTTLE_MS - elapsed);
				}
			};

			const bindSession = (forceRead) => {
				if (!live) return;
				const session = liveSession();
				if (session === boundSession && !forceRead) return;
				if (session !== boundSession) {
					unbindSession();
					boundSession = session;
					for (const name of NAMES) {
						const face = faceOf(session, name);
						if (face === null || typeof face.subscribe !== 'function') continue;
						try {
							const stop = face.subscribe(scheduleRead);
							if (typeof stop === 'function') sessionStops.push(stop);
						} catch (error) {
							/* the projection may have gone away */
						}
					}
				}
				cancelScheduled();
				commitRead();
			};

			bindSession(true);

			let offSession = null;
			const cur = sessionSource();
			if (cur && typeof cur.subscribe === 'function') {
				try {
					offSession = cur.subscribe(() => bindSession(false));
				} catch (error) {
					offSession = null;
				}
			}

			return () => {
				live = false;
				readNowRef.current = null;
				cancelScheduled();
				if (typeof offSession === 'function') {
					try {
						offSession();
					} catch (error) {
						/* already disposed */
					}
				}
				unbindSession();
			};
		}, []);

		useEffect(() => {
			if (open && typeof readNowRef.current === 'function') readNowRef.current();
		}, [open]);

		const pressure = values.contextPressure || null;
		const breakdown = values.contextBreakdown || null;
		const stats = values.sessionStats || null;
		const usage = values.tokenUsage || null;

		const used = pressure === null ? null : pressure.projectedTokens !== undefined ? pressure.projectedTokens : pressure.pressureTokens;
		const window_ = pressure === null ? null : pressure.contextWindow;
		const percent = used === null || window_ === null || !window_ ? null : Math.min(100, Math.round((used / window_) * 100));

		const billed = usage === null ? 0 : (usage.uncachedInputTokens || 0) + (usage.cacheReadTokens || 0) + (usage.cacheWriteTokens || 0);
		const hitRate = usage === null || billed === 0 ? null : Math.round(((usage.cacheReadTokens || 0) / billed) * 100);

		/* EVERY hook must run before the first conditional return: an early
		   `return null` between hooks makes React report "rendered fewer hooks
		   than expected" and drop the whole tree — which reads as an empty seat
		   and no error anywhere the eye lands. */
		useLayoutEffect(() => {
			if (!open) {
				setPlacement(null);
				return undefined;
			}
			const place = () => {
				const trigger_ = anchor.current;
				const panel = panelRef.current;
				if (trigger_ === null || panel === null) return;
				const a = trigger_.getBoundingClientRect();
				/* The panel opens on a 150ms scale animation; a rect would read
				   the animated box (1% small), swing the anchor, and leave the
				   right edges 3px apart once the scale settles. offsetWidth /
				   offsetHeight are the layout box — the settled truth. */
				const panelWidth = panel.offsetWidth;
				const panelHeight = panel.offsetHeight;
				const gap = 8;
				const margin = 12;
				const vw = Math.max(0, Number(window.innerWidth) || 0);
				const vh = Math.max(0, Number(window.innerHeight) || 0);
				const maxWidth = vw > margin * 2 ? vw - margin * 2 : vw;
				const maxHeight = vh > margin * 2 ? vh - margin * 2 : vh;
				const width = maxWidth > 0 ? Math.min(panelWidth, maxWidth) : panelWidth;
				const height = maxHeight > 0 ? Math.min(panelHeight, maxHeight) : panelHeight;
				let top = a.top - height - gap;
				if (top < margin) top = Math.min(a.bottom + gap, vh - height - margin);
				/* The trigger hangs off the input box's right edge, so the panel
				   hangs off the trigger's right edge — right edges ride together,
				   and the clamps only engage near the window's own margin. */
				let left = a.right - width;
				left = Math.max(margin, Math.min(left, Math.max(margin, vw - width - margin)));
				const finalTop = Math.round(Math.max(margin, Math.min(top, Math.max(margin, vh - height - margin))));

				/* Which corner the card grows out of: the side of the trigger it landed
				   on, and the edge it hangs from. CSS turns this into a
				   transform-origin so the open/close scale reads as emerging FROM the
				   trigger instead of from one fixed corner. */
				const vertical = finalTop + height <= a.top ? 'above' : 'below';
				const horizontal = Math.abs(left - a.left) < Math.abs(left + width - a.right) ? 'start' : 'end';
				const nextLeft = Math.round(left);
				const nextMaxW = Math.round(maxWidth);
				const nextMaxH = Math.round(maxHeight);
				const nextSide = vertical + '-' + horizontal;
				setPlacement((prev) =>
					prev &&
					prev.top === finalTop &&
					prev.left === nextLeft &&
					prev.maxWidth === nextMaxW &&
					prev.maxHeight === nextMaxH &&
					prev.side === nextSide
						? prev
						: { top: finalTop, left: nextLeft, maxWidth: nextMaxW, maxHeight: nextMaxH, side: nextSide }
				);
			};
			place();
			/* The first pass measures while the panel is still materialising —
			   web fonts and the scrollbar can nudge the pill a few pixels after
			   it runs. A second pass one painted frame later reads the settled
			   geometry, so the right edges really touch. */
			let raf1 = null;
			let raf2 = null;
			if (typeof requestAnimationFrame === 'function') {
				raf1 = requestAnimationFrame(() => {
					raf1 = null;
					raf2 = requestAnimationFrame(() => {
						raf2 = null;
						place();
					});
				});
			}
			window.addEventListener('resize', place);
			return () => {
				if (raf1 !== null && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(raf1);
				if (raf2 !== null && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(raf2);
				window.removeEventListener('resize', place);
			};
		}, [open]);

		/* Dismissal routing (skin-overlay-navigation). With the skin's layer
		   coordinator the panel is one NONMODAL layer: Escape returns focus
		   to the trigger, an outside press keeps focus on what the user
		   activated, and Tab order stays natural. Without a coordinator the
		   same rules run on local listeners. */
		useEffect(() => {
			if (!open) return undefined;
			if (LAYERS === null || typeof LAYERS.acquire !== 'function') {
				const onDown = (event) => {
					if (anchor.current && event.target instanceof Node && anchor.current.contains(event.target)) return;
					if (panelRef.current && event.target instanceof Node && panelRef.current.contains(event.target)) return;
					setOpen(false);
				};
				const onKey = (event) => {
					if (event.key === 'Escape') setOpen(false);
				};
				document.addEventListener('pointerdown', onDown, true);
				document.addEventListener('keydown', onKey, true);
				return () => {
					document.removeEventListener('pointerdown', onDown, true);
					document.removeEventListener('keydown', onKey, true);
				};
			}
			let done = false;
			const handle = LAYERS.acquire({
				owner: 'stats.panel',
				kind: 'nonmodal',
				surface: panelRef.current,
				contains: (node) => {
					const wrap = anchor.current;
					const panel = panelRef.current;
					return Boolean((wrap && wrap.contains(node)) || (panel && panel.contains(node)));
				},
				onDismiss: (info) => {
					if (done) return;
					done = true;
					setOpen(false);
					/* Escape is a keyboard act: focus goes back to the trigger.
					   An outside press leaves focus on what the user activated. */
					const wrap = anchor.current;
					const home = wrap && typeof wrap.querySelector === 'function' ? wrap.querySelector('button') : wrap;
					handle.dispose({ focus: info.reason === 'escape' ? home : false });
				},
			});
			return () => {
				if (!done) {
					done = true;
					/* Closed by state (the trigger): the component already
					   placed focus where it belongs. */
					handle.dispose({ focus: false });
				}
			};
		}, [open]);

		/* Entering the panel places focus on a visually hidden heading inside
		   the readout so screen readers announce the panel without drawing
		   a card-wide outline around `.lg-stats-panel`. */
		const enteredRef = useRef(false);
		useEffect(() => {
			if (!open) {
				enteredRef.current = false;
				return;
			}
			if (enteredRef.current || placement === null) return;
			const target = headingRef.current !== null && typeof headingRef.current.focus === 'function' ? headingRef.current : panelRef.current;
			/* Test harnesses hand refs that are not DOM nodes; only a real
			   element can take focus. */
			if (target === null || typeof target.focus !== 'function') return;
			target.focus();
			enteredRef.current = true;
		}, [open, placement]);

		/* Nothing to say until the session has a projection; an empty pill that
		   appears and disappears is worse than no pill. This return is AFTER
		   every hook on purpose — see the note above. */
		if (percent === null && stats === null && usage === null) return null;

		/* The collapsed pill: one reading per question, in the order a reader
		   asks them — how full, how fast, how much. */
		const trigger = h(
			'button',
			{
				type: 'button',
				className: C.trigger,
				'aria-haspopup': 'dialog',
				'aria-expanded': open ? 'true' : 'false',
				'aria-label': '上下文与用量',
				onClick: () => setOpen((value) => !value),
			},
			percent === null
				? null
				: h('span', { className: C.seg }, h('span', { className: 'lg-stats-ring', 'aria-hidden': 'true' }, ring(percent)), percent + '%'),
			stats === null || !stats.steps
				? null
				: h(
						'span',
						{ className: C.seg },
						stats.turns + ' 轮',
						stats.decodeMs > 0 ? h('em', null, Math.round(stats.decodeTokens / (stats.decodeMs / 1000)) + ' tok/s') : null
				  ),
			usage === null
				? null
				: h('span', { className: C.seg }, compact(billed + (usage.outputTokens || 0)), ' tok', hitRate === null ? null : h('em', null, '命中 ' + hitRate + '%'))
		);

		if (!open) return h('span', { className: C.root, ref: anchor }, trigger);

		const total = breakdown === null ? 0 : (breakdown.systemTokens || 0) + (breakdown.toolsTokens || 0) + (breakdown.messageTokens || 0);
		const segments =
			breakdown === null || total === 0 || percent === null
				? [{ key: 'total', tint: 'var(--dsw-alias-label-tertiary)', width: percent === null ? 0 : percent }]
				: BUCKETS.map((bucket) => ({ key: bucket.key, tint: bucket.tint, width: (percent * (breakdown[bucket.key] || 0)) / total }));

		const panel = h(
			'div',
			{
				className: C.panel,
				role: 'dialog',
				'aria-label': '上下文与用量',
				ref: panelRef,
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
			h('h2', { className: 'lg-stats-srHeading', ref: headingRef, tabIndex: -1 }, '上下文与用量'),
			h(
				'div',
				{ className: C.head },
				h('span', { className: C.headline }, '上下文已用', percent === null ? null : h('b', null, percent + '%')),
				h('span', { className: C.figures }, used === null ? '—' : '~' + compact(used), window_ === null ? '' : ' / ' + compact(window_))
			),
			h(
				'div',
				{ className: C.bar, 'aria-hidden': 'true' },
				segments.filter((part) => part.width > 0).map((part) => h('span', { key: part.key, className: C.segment, style: { flexGrow: part.width, background: part.tint } }))
			),
			breakdown === null
				? null
				: h(
						'div',
						{ className: C.rows },
						BUCKETS.map((bucket) =>
							h(
								'div',
								{ className: C.row, key: bucket.key },
								h('span', { className: C.swatch, style: { background: bucket.tint }, 'aria-hidden': 'true' }),
								h('span', { className: C.label }, bucket.label),
								h('span', { className: C.value }, '~' + compact(breakdown[bucket.key] || 0))
							)
						)
				  ),
			stats === null
				? null
				: h(
						'div',
						{ className: C.section },
						h('div', { className: 'lg-stats-section-title' }, '会话统计'),
						h(
							'div',
							{ className: C.grid },
							item('模型用时', duration(stats.llmMs)),
							item('工具调用用时', duration(stats.toolMs)),
							item('首 token 平均', stats.ttftSteps > 0 ? (stats.ttftMs / stats.ttftSteps / 1000).toFixed(1) + ' 秒' : '—'),
							item('输出速度', stats.decodeMs > 0 ? Math.round(stats.decodeTokens / (stats.decodeMs / 1000)) + ' tok/s' : '—')
						)
				  ),
			usage === null
				? null
				: h(
						'div',
						{ className: C.section },
						h('div', { className: 'lg-stats-section-title' }, 'Token 用量'),
						h(
							'div',
							{ className: C.grid },
							item('缓存命中', hitRate === null ? '—' : hitRate + '%'),
							item('未缓存输入', exact(usage.uncachedInputTokens || 0) + ' tok'),
							item('缓存读取', exact(usage.cacheReadTokens || 0) + ' tok'),
							item('输出', exact(usage.outputTokens || 0) + ' tok')
						)
				  )
		);

		return h('span', { className: C.root, ref: anchor }, trigger, ReactDOMShared.createPortal(panel, document.body));
	}

	function item(label, value) {
		return h(
			'div',
			{ className: 'lg-stats-item', key: label },
			h('span', { className: 'lg-stats-label' }, label),
			h('span', { className: 'lg-stats-value' }, value)
		);
	}

	/** The 14px ring the host meter draws, kept so the reading looks familiar. */
	function ring(percent) {
		const r = 5.5;
		const circumference = 2 * Math.PI * r;
		return h(
			'svg',
			{ viewBox: '0 0 14 14', width: 14, height: 14, 'aria-hidden': 'true' },
			h('circle', { cx: 7, cy: 7, r, fill: 'none', stroke: 'currentColor', strokeWidth: 2, opacity: 0.18 }),
			h('circle', {
				cx: 7,
				cy: 7,
				r,
				fill: 'none',
				stroke: 'currentColor',
				strokeWidth: 2,
				strokeLinecap: 'round',
				strokeDasharray: (circumference * percent) / 100 + ' ' + circumference,
				transform: 'rotate(-90 7 7)',
			})
		);
	}

	/**
	 * Mount into the composer dock, beside the host's own readouts.
	 *
	 * The host pills are hidden by CSS once `html[data-lg-stats]` is set, so the
	 * swap is atomic: the attribute and the seat appear together, and a reader
	 * never sees both or neither.
	 */
	function mount() {
		const dock = document.querySelector('[data-composer-dock]');
		if (dock === null) return null;
		let seat = dock.querySelector('.' + C.root);
		if (seat === null) {
			seat = document.createElement('span');
			seat.className = C.root;
			dock.appendChild(seat);
		}
		document.documentElement.setAttribute('data-lg-stats', '');
		/* Right-edge alignment with the INPUT BOX, not the conversation column:
		   the host centres a narrower glass card in the wide column, so the dock
		   (full column width) runs past the card's right edge. The card is the
		   dock's card-shaped sibling that holds the editable; the gap between
		   the column edge and the card edge rides on the seat as an end margin
		   and the pill lands exactly on the card's rim. The card is re-resolved
		   on every pass — switching sessions swaps the node — and a
		   ResizeObserver on the persistent column plus the card itself, with a
		   slow poll as the belt to that brace, keeps the margin honest across
		   window resizes, font swaps, and layout transitions. */
		const findCard = () =>
			dock.parentElement
				? Array.prototype.find.call(
						dock.parentElement.children,
						(el) => el !== dock && el.querySelector('textarea, [contenteditable=true]')
				  )
				: undefined;
		let lastMargin = -1;
		const align = () => {
			const card = findCard();
			if (card === undefined) return;
			/* The gap rides on the seat as a margin, never as dock padding: the
			   dock's own rect must stay independent of the value it is used to
			   measure, or the next pass chases itself and the inset creeps. */
			const dockRect = dock.getBoundingClientRect();
			const cardRect = card.getBoundingClientRect();
			const rawInset = Math.round(dockRect.right - cardRect.right);
			const dockWidth = typeof dockRect.width === 'number' ? dockRect.width : Math.max(0, dockRect.right - (dockRect.left || 0));
			const seatWidth = seat && typeof seat.offsetWidth === 'number' ? seat.offsetWidth : 0;
			const maxInset = dockWidth > 0 && seatWidth > 0 ? Math.max(0, Math.round(dockWidth - seatWidth)) : Infinity;
			const nextMargin = Math.max(0, Math.min(Number.isFinite(rawInset) ? rawInset : 0, maxInset));
			if (nextMargin === lastMargin) return;
			lastMargin = nextMargin;
			seat.style.marginInlineEnd = nextMargin + 'px';
			if (dock.style && typeof dock.style.setProperty === 'function') {
				dock.style.setProperty('--lg-dock-inset', nextMargin + 'px');
			}
		};
		align();
		/* The card is observed directly — a web-font swap changes its width
		   without moving the column, and only an observation of the card itself
		   catches that. Session switches swap the card node, so every rAF-
		   debounced observer pass re-aligns AND re-targets the observation onto
		   the current card (a detached node is observed no longer). */
		let observer = null;
		let observedCard = findCard();
		let alignRaf = null;
		let unmounted = false;
		const alignAndRetarget = () => {
			alignRaf = null;
			if (unmounted) return;
			align();
			if (observer === null) return;
			const card = findCard();
			if (card !== undefined && card !== observedCard) {
				observedCard = card;
				observer.observe(card);
			}
		};
		const scheduleAlign = () => {
			if (unmounted || alignRaf !== null) return;
			if (typeof requestAnimationFrame === 'function') {
				alignRaf = requestAnimationFrame(alignAndRetarget);
			} else {
				alignAndRetarget();
			}
		};
		if (typeof ResizeObserver === 'function') {
			observer = new ResizeObserver(scheduleAlign);
			observer.observe(dock.parentElement);
			if (observedCard !== undefined) observer.observe(observedCard);
		}
		if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
			window.addEventListener('resize', scheduleAlign);
		}
		const root = ReactDOM.createRoot(seat);
		root.render(h(Stats));
		return () => {
			unmounted = true;
			if (alignRaf !== null && typeof cancelAnimationFrame === 'function') {
				cancelAnimationFrame(alignRaf);
				alignRaf = null;
			}
			try {
				root.unmount();
			} catch (error) {
				/* already gone */
			}
			if (observer !== null) observer.disconnect();
			if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
				window.removeEventListener('resize', scheduleAlign);
			}
			document.documentElement.removeAttribute('data-lg-stats');
			if (seat && seat.parentNode) seat.parentNode.removeChild(seat);
		};
	}

	return { mount };
}
