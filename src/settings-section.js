/**
 * Liquid Glass — the skin's settings section.
 *
 * The composer's model card shows only the providers and models the user picked
 * as "quick"; this is where that choice is made. It registers into the host's
 * `settings.section` slot, which is the same seam every other settings page
 * uses — a plugin that needs a configuration surface adds a section, it does not
 * grow a second settings dialog of its own.
 *
 * WHERE THE CHOICE LIVES
 * The host's settings entry (`ui-skin-glass-theme`, declared in
 * src/host/settings.js) is the truth. This page writes through the one adapter
 * src/client.js creates and hands to it, so a choice survives a restart, shows
 * up in a second window, and can be reset to the schema default. The namespaced
 * localStorage key the picker reads is a PROJECTION of that value, written in
 * the same interaction — the picker needs a synchronous first-paint read and
 * cannot wait for the host. See docs/SETTINGS.md.
 *
 * TWO VIEWS, ONE OBJECT
 * The board is the page's one material object. Choosing models for a provider
 * swaps the board's CONTENTS (a view state plus a back affordance) instead of
 * stacking an accordion inside it or opening a popover over it: a 25-model
 * provider would push the board past the viewport and bury every other
 * provider, and the picker already owns the popover idiom.
 *
 * Authored as a bare function expression, spliced by tools/build.mjs.
 */
function createSettingsSection(require, ctx, catalog, prefs, shared) {
	const React = require('react');
	const h = React.createElement;
	const { useState, useEffect, useRef } = React;

	/* The key and the cap come from the adapter, which took them from
	   src/client.js — the same values the picker is built with. A second copy of
	   either number is how the two surfaces drift apart. The literal is only
	   reached if the adapter itself failed to construct, which is already a
	   broken-page situation; the page still has to render something. */
	const QUICK_MAX = prefs ? prefs.max : 4;

	const EMPTY = { providers: [], models: {} };

	const sameList = (a, b) => a.length === b.length && a.every((value, index) => value === b[index]);

	/** The live catalog: providers AND their models. */
	function providers() {
		try {
			/* The `modelSelection` PROJECTION and the model directory's own store
			   are two different snapshots: the projection is a flattened summary
			   and has no `groups` array. Asking the directory directly is the only
			   reading that yields providers, and it is what the picker does. */
			const ui = ctx.get('uiSession');
			const value = ui && ui.current ? ui.current.value : null;
			let sessionId = null;
			if (value !== null && value !== undefined) {
				if (value.key !== undefined && value.key !== null) sessionId = value.key;
				else if (value.sessionId !== undefined && value.sessionId !== null) sessionId = value.sessionId;
			}
			if (sessionId === null || sessionId === '') {
				const sessions = ctx.get('sessions');
				const live = sessions && sessions.list && typeof sessions.list.getSnapshot === 'function' ? sessions.list.getSnapshot() : null;
				if (live && live.current !== undefined && live.current !== null) sessionId = live.current;
			}
			if (sessionId === null || sessionId === '') return [];
			const directories = ctx.get('modelDirectories');
			if (!directories || typeof directories.directoryFor !== 'function') return [];
			const directory = directories.directoryFor(sessionId);
			if (directory === null || directory === undefined) return [];
			if (directory.store === undefined && typeof directory.load === 'function') directory.load();
			const store = directory.store;
			let snap = null;
			if (store && typeof store.getSnapshot === 'function') snap = store.getSnapshot();
			if (snap === null && directory.projected !== undefined && directory.projected !== null) snap = directory.projected;
			if (snap === null || !Array.isArray(snap.groups)) return [];
			/* The model arrays are KEPT, not reduced to a count: the drill-down
			   lists a provider's models by name, and a row that can only say
			   "25 个模型" is a row that cannot be configured. */
			return snap.groups.map((group) => ({
				id: group.id,
				name: group.name || group.id,
				models: (group.models || []).map((model) => ({ id: model.id, name: model.name || model.id })),
			}));
		} catch (error) {
			return [];
		}
	}

	/** The models a provider shows in the quick list: `undefined` means all of them. */
	function chosen(selection, providerId) {
		const entry = selection.models[providerId];
		return Array.isArray(entry) ? entry : undefined;
	}

	/** `undefined` (never configured) and "everything" are the same state. */
	const allChosen = (selection, provider) => {
		const entry = chosen(selection, provider.id);
		if (entry === undefined) return true;
		return entry.length === provider.models.length && provider.models.every((model) => entry.indexOf(model.id) >= 0);
	};

	function Section() {
		if (shared && typeof shared.ensureSheet === 'function') {
			shared.ensureSheet('dsh-glass-theme/settings-section.css');
			shared.ensureSheet('dsh-glass-theme/settings.css');
		}
		const readScalar = (key, fallback) => {
			if (!prefs || typeof prefs.get !== 'function') return fallback;
			const val = prefs.get(key);
			return val === undefined ? fallback : val;
		};
		const [selection, setSelection] = useState(() => (prefs ? prefs.selection() : EMPTY));
		const [list, setList] = useState(() => providers());
		/* null = the provider board; an id = that provider's model list. */
		const [view, setView] = useState(null);
		const [workspace, setWorkspace] = useState(() => readScalar('workspaceView', true) !== false);
		const [tapdCommand, setTapdCommand] = useState(() => String(readScalar('tapdCommand', '') || ''));
		const [wecomCommand, setWecomCommand] = useState(() => String(readScalar('wecomCommand', '') || ''));
		const editingCmdRef = useRef(null);

		/* The adapter is the single source of truth for preferences: the page
		   re-renders from its published state, not from a local copy, so a write
		   refused by the host (and the re-read that follows) shows up here, and a
		   change made in another window does too. */
		useEffect(() => {
			if (!prefs) return undefined;
			const read = () => {
				setSelection(prefs.selection());
				const wsVal = prefs.get('workspaceView');
				setWorkspace(wsVal === undefined ? true : wsVal !== false);
				if (editingCmdRef.current !== 'tapdCommand') {
					const tVal = prefs.get('tapdCommand');
					if (typeof tVal === 'string') setTapdCommand(tVal);
				}
				if (editingCmdRef.current !== 'wecomCommand') {
					const wVal = prefs.get('wecomCommand');
					if (typeof wVal === 'string') setWecomCommand(wVal);
				}
			};
			read();
			return prefs.subscribe(read);
		}, []);

		/* The directory can still be loading when the page opens; a settings page
		   that says "no providers" on a slow start is a settings page that lies.
		   Subscribing to the store (and `uiSession.current` for session switches)
		   updates reactively without polling. */
		useEffect(() => {
			let unsubStore = null;
			let boundDir = null;
			const read = () => setList(providers());
			const bind = () => {
				read();
				let nextDir = null;
				try {
					const ui = ctx.get('uiSession');
					const value = ui && ui.current ? ui.current.value : null;
					let sid = null;
					if (value) sid = value.key !== undefined ? value.key : value.sessionId;
					const directories = ctx.get('modelDirectories');
					nextDir = directories && typeof directories.directoryFor === 'function' ? directories.directoryFor(sid) : null;
				} catch (e) {
					nextDir = null;
				}
				if (nextDir === boundDir) return;
				if (typeof unsubStore === 'function') {
					try {
						unsubStore();
					} catch (e) {}
					unsubStore = null;
				}
				boundDir = nextDir;
				if (nextDir && nextDir.store && typeof nextDir.store.subscribe === 'function') {
					try {
						unsubStore = nextDir.store.subscribe(read);
					} catch (e) {
						unsubStore = null;
					}
				}
			};
			bind();
			let unsubSession = null;
			try {
				const ui = ctx.get('uiSession');
				if (ui && ui.current && typeof ui.current.subscribe === 'function') {
					unsubSession = ui.current.subscribe(bind);
				}
			} catch (e) {}
			return () => {
				if (typeof unsubSession === 'function') {
					try {
						unsubSession();
					} catch (e) {}
				}
				if (typeof unsubStore === 'function') {
					try {
						unsubStore();
					} catch (e) {}
				}
			};
		}, []);

		const commit = (next) => {
			if (!prefs) return;
			/* The live provider ids travel with the write: the model map is keyed
			   by provider and would otherwise grow for the life of the profile. */
			prefs.commit(next, list.map((provider) => provider.id));
		};

		const pinned = selection.providers;
		const full = pinned.length >= QUICK_MAX;

		const toggleProvider = (id) => {
			const on = pinned.indexOf(id) >= 0;
			const providers = on ? pinned.filter((value) => value !== id) : pinned.length < QUICK_MAX ? pinned.concat(id) : pinned;
			/* Unpinning leaves the model choice in place on purpose: re-pinning
			   restores the subset the user configured, and a provider that merely
			   left the quick list should not lose its configuration. */
			commit({ providers, models: selection.models });
		};

		/* Model checklist toggles apply immediately via prefs.commit(), so every
		   checkbox and bulk action persists right away with no separate save step.
		   "全部" is stored as an absent entry so newly added catalog models join
		   automatically. */
		const commitProviderModels = (providerId, nextEntry) => {
			const models = Object.assign({}, selection.models);
			if (nextEntry === undefined) delete models[providerId];
			else models[providerId] = nextEntry.slice();
			commit({ providers: pinned, models });
		};
		const toggleModel = (modelId, entry) => {
			if (current === null) return;
			const ids = current.models.map((model) => model.id);
			const base = entry === undefined ? ids : entry;
			const next = base.indexOf(modelId) >= 0 ? base.filter((value) => value !== modelId) : base.concat(modelId);
			commitProviderModels(current.id, next.length === ids.length ? undefined : next);
		};
		const selectAllModels = () => {
			if (current !== null) commitProviderModels(current.id, undefined);
		};
		const selectNoModels = () => {
			if (current !== null) commitProviderModels(current.id, []);
		};
		const invertModels = (entry) => {
			if (current === null) return;
			const ids = current.models.map((model) => model.id);
			if (ids.length === 0) return;
			const effective = entry === undefined ? ids : entry;
			const inverted = ids.filter((id) => effective.indexOf(id) < 0);
			commitProviderModels(current.id, inverted.length === ids.length ? undefined : inverted);
		};
		const commitCommand = (field, rawValue) => {
			const clean = String(rawValue == null ? '' : rawValue).trim().slice(0, 128);
			if (field === 'tapdCommand') setTapdCommand(clean);
			else setWecomCommand(clean);
			if (prefs && typeof prefs.set === 'function') {
				prefs.set(field, clean);
			}
		};

		const current = view === null ? null : list.filter((provider) => provider.id === view)[0] || null;

		/* Returning from the drill-down puts the keyboard back on the control
		   that opened it, so the back affordance does not strand focus on a row
		   that no longer exists. Storing the provider ID rather than retaining
		   the old DOM node ensures focus is restored to the newly rendered
		   provider control after commit/view change, with safe heading fallback
		   if the provider disappeared. */
		const returnProviderId = useRef(null);
		const boardRef = useRef(null);
		/* Which way the last view change travelled: 'forward' into a provider's
		   model list, 'back' to the provider list. Emitted as data-lg-direction so
		   the incoming view slides in horizontally over 180ms. */
		const directionRef = useRef(null);
		const openModels = (provider) => {
			directionRef.current = 'forward';
			returnProviderId.current = provider ? provider.id : null;
			setView(provider.id);
		};
		const closeModels = () => {
			directionRef.current = 'back';
			setView(null);
		};

		/* View change focus management:
		   - Entering drill-down: focus the back button or view title.
		   - Returning to board: focus the newly rendered provider control for returnProviderId,
		     or fall back to the board heading if the provider disappeared. */
		React.useLayoutEffect(() => {
			const board = boardRef.current;
			if (!board || typeof board.querySelector !== 'function') return;

			if (view !== null) {
				// We entered a provider's drill-down
				const backBtn = board.querySelector('.lg-settings-back');
				if (backBtn && typeof backBtn.focus === 'function') {
					try { backBtn.focus(); } catch (e) {}
				}
			} else if (returnProviderId.current !== null) {
				// We returned to the main provider board
				const targetId = returnProviderId.current;
				returnProviderId.current = null;
				const row = board.querySelector(`li.lg-settings-row[data-provider-id="${targetId}"]`)
					|| Array.from(board.querySelectorAll('li.lg-settings-row')).find((el) => el.getAttribute('data-provider-id') === targetId);
				const targetControl = row
					? (row.querySelector('.lg-settings-modelDoor:not([disabled])')
						|| row.querySelector('.lg-settings-switch')
						|| row.querySelector('.lg-settings-modelDoor')
						|| row)
					: null;
				if (targetControl && typeof targetControl.focus === 'function') {
					try { targetControl.focus(); return; } catch (e) {}
				}
				// Provider disappearance fallback: focus settings heading or first row
				const fallback = board.querySelector('.lg-settings-title')
					|| (board.parentElement && board.parentElement.querySelector('.lg-settings-title'))
					|| document.querySelector('.lg-settings-title')
					|| board.querySelector('.lg-settings-switch');
				if (fallback && typeof fallback.focus === 'function') {
					try { fallback.focus(); } catch (e) {}
				}
			}
		}, [view]);

		/* A view swap keeps the scroller's offset; the new view has to start at
		   its own top, or a 25-model list opens halfway down and reads as a list
		   with no beginning. */
		useEffect(() => {
			const node = boardRef.current;
			if (node && typeof node.scrollIntoView === 'function') {
				try {
					node.scrollIntoView({ block: 'start' });
				} catch (error) {
					/* a shell without scrollIntoView is still usable */
				}
			}
		}, [view]);

		/* Plain right-aligned tabular capacity readout (`已选 N / 4`), replacing
		   decorative glowing pill/pip meters. */
		const counter = h(
			'span',
			{
				className: 'lg-settings-count',
				'data-full': full ? 'true' : 'false',
				'aria-label': '已选 ' + pinned.length + ' 个，最多 ' + QUICK_MAX + ' 个',
			},
			'已选 ' + pinned.length + ' / ' + QUICK_MAX
		);

		/* Grouped macOS System Settings card for Workspace + optional CLI binary
		   path overrides (`tapdCommand`, `wecomCommand`). */
		const commandRow = (id, label, field, value, setValue, placeholder) =>
			h(
				'div',
				{ className: 'lg-settings-groupRow lg-settings-cmdRow' },
				h('label', { className: 'lg-settings-cmdLabel', htmlFor: id }, label),
				h('input', {
					id: id,
					type: 'text',
					className: 'lg-settings-cmdInput',
					value: value,
					maxLength: 128,
					placeholder: placeholder,
					spellCheck: false,
					autoComplete: 'off',
					'data-pref-key': field,
					onFocus: () => {
						editingCmdRef.current = field;
					},
					onChange: (event) => setValue(event.target.value),
					onBlur: (event) => {
						editingCmdRef.current = null;
						commitCommand(field, event.target.value);
					},
					onKeyDown: (event) => {
						if (event.key === 'Enter') {
							event.preventDefault();
							editingCmdRef.current = null;
							commitCommand(field, event.currentTarget.value);
						}
					},
				})
			);

		const workspaceGroup = h(
			'div',
			{ className: 'lg-settings-utility lg-settings-group' },
			h(
				'div',
				{ className: 'lg-settings-utilityRow lg-settings-groupRow' },
				h('span', { className: 'lg-settings-utilityGlyph', 'aria-hidden': 'true' }, '工'),
				h(
					'span',
					{ className: 'lg-settings-copy' },
					h('span', { className: 'lg-settings-name' }, '工作空间'),
					h('span', { className: 'lg-settings-note' }, '侧栏图标与整页工作台，关闭后不占位置')
				),
				h(
					'button',
					{
						type: 'button',
						className: 'lg-settings-switch',
						role: 'switch',
						'aria-checked': workspace ? 'true' : 'false',
						'aria-label': '工作空间',
						'data-on': workspace ? 'true' : 'false',
						onClick: () => {
							const next = !workspace;
							setWorkspace(next);
							if (prefs) prefs.set('workspaceView', next);
						},
					},
					h('span', { className: 'lg-settings-knob' })
				)
			),
			commandRow('lg-settings-tapd-cmd', 'TAPD CLI 命令', 'tapdCommand', tapdCommand, setTapdCommand, 'tapd'),
			commandRow('lg-settings-wecom-cmd', '企微 CLI 命令', 'wecomCommand', wecomCommand, setWecomCommand, 'wecom-cli')
		);

		const modelList = () => {
			if (current === null) {
				return h(
					'div',
					{ className: 'lg-settings-view', 'data-lg-direction': 'forward' },
					h(
						'div',
						{ className: 'lg-settings-viewHead' },
						h(
							'button',
							{ type: 'button', className: 'lg-settings-back', onClick: closeModels, 'aria-label': '返回供应商列表' },
							h('span', { className: 'lg-settings-backMark', 'aria-hidden': 'true' }, '‹'),
							'供应商'
						)
					),
					h('p', { className: 'lg-settings-empty' }, '该供应商已不可用。')
				);
			}
			const entry = chosen(selection, current.id);
			const selectedCount = entry === undefined ? current.models.length : entry.length;
			const rows =
				current.models.length === 0
					? h('p', { className: 'lg-settings-empty' }, '这个供应商还没有可选的模型。')
					: h(
							'ul',
							{ className: 'lg-settings-modelList' },
							current.models.map((model) => {
								const on = entry === undefined || entry.indexOf(model.id) >= 0;
								return h(
									'li',
									{ className: 'lg-settings-model', key: model.id },
									h(
										'button',
										{
											type: 'button',
											className: 'lg-settings-check',
											role: 'checkbox',
											'aria-checked': on ? 'true' : 'false',
											'aria-label': model.name,
											'data-on': on ? 'true' : 'false',
											onClick: () => toggleModel(model.id, entry),
										},
										h('span', { className: 'lg-settings-checkMark', 'aria-hidden': 'true' }, on ? '✓' : ''),
										h('span', { className: 'lg-settings-modelName' }, model.name)
									)
								);
							})
						);
			return h(
				'div',
				{ className: 'lg-settings-view', 'data-lg-direction': 'forward' },
				h(
					'div',
					{ className: 'lg-settings-viewHead' },
					h(
						'button',
						{ type: 'button', className: 'lg-settings-back', onClick: closeModels, 'aria-label': '返回供应商列表' },
						h('span', { className: 'lg-settings-backMark', 'aria-hidden': 'true' }, '‹'),
						'供应商'
					),
					h('span', { className: 'lg-settings-viewCount' }, selectedCount + ' / ' + current.models.length + ' 个模型')
				),
				h(
					'div',
					{ className: 'lg-settings-viewTitle' },
					h('span', { className: 'lg-settings-glyph', 'aria-hidden': 'true' }, (current.name.trim() || '?').slice(0, 1)),
					h('span', { className: 'lg-settings-name' }, current.name)
				),
				h(
					'div',
					{ className: 'lg-settings-viewTools' },
					current.models.length === 0
						? null
						: [
								h(
									'button',
									{
										type: 'button',
										className: 'lg-settings-tool',
										key: 'all',
										disabled: entry === undefined,
										'aria-label': '全选 ' + current.name + ' 的全部模型',
										onClick: selectAllModels,
									},
									'全选'
								),
								h(
									'button',
									{
										type: 'button',
										className: 'lg-settings-tool',
										key: 'none',
										disabled: entry !== undefined && entry.length === 0,
										'aria-label': '全不选 ' + current.name + ' 的模型',
										onClick: selectNoModels,
									},
									'全不选'
								),
								h(
									'button',
									{
										type: 'button',
										className: 'lg-settings-tool',
										key: 'invert',
										'aria-label': '反选 ' + current.name + ' 的模型',
										onClick: () => invertModels(entry),
									},
									'反选'
								),
							]
				),
				rows,
				h(
					'p',
					{ className: 'lg-settings-viewHint' },
					entry === undefined
						? '未单独挑选时，这个供应商的全部模型都会出现在选择器里；改动立即生效。'
						: '只有勾选的模型会出现在选择器里，当前正在使用的模型始终可见；改动立即生效。'
				)
			);
		};

		const board = () => {
			if (view !== null) return modelList();
			if (list.length === 0) return h('p', { className: 'lg-settings-empty' }, '尚未读取到供应商，请先打开一个会话。');
			return [
				h(
					'ul',
					{
						className: 'lg-settings-list',
						key: 'list',
						'data-lg-direction': directionRef.current === 'back' ? 'back' : undefined,
					},
					list.map((provider) => {
						const on = pinned.indexOf(provider.id) >= 0;
						const entry = chosen(selection, provider.id);
						const every = allChosen(selection, provider);
						const blocked = !on && full;
						const note = !on
							? provider.models.length + ' 个模型'
							: every
								? '全部 ' + provider.models.length + ' 个模型'
								: (entry === undefined ? provider.models.length : entry.length) + ' / ' + provider.models.length + ' 个模型';
						return h(
							'li',
							{
								className: 'lg-settings-row',
								key: provider.id,
								'data-provider-id': provider.id,
								'data-on': on ? 'true' : 'false',
								'data-blocked': blocked ? 'true' : 'false',
							},
							h('span', { className: 'lg-settings-glyph', 'aria-hidden': 'true' }, (provider.name.trim() || '?').slice(0, 1)),
							h(
								'span',
								{ className: 'lg-settings-copy' },
								h('span', { className: 'lg-settings-name' }, provider.name),
								h('span', { className: 'lg-settings-note' }, note)
							),
							h(
								'button',
								{
									type: 'button',
									className: 'lg-settings-switch',
									role: 'switch',
									'aria-checked': on ? 'true' : 'false',
									'aria-disabled': blocked ? 'true' : 'false',
									'aria-label': provider.name,
									title: blocked ? '最多可选 ' + QUICK_MAX + ' 个，请先取消一个' : undefined,
									'data-on': on ? 'true' : 'false',
									onClick: () => toggleProvider(provider.id),
								},
								h('span', { className: 'lg-settings-knob' })
							),
							h(
								'button',
								{
									type: 'button',
									className: 'lg-settings-modelDoor',
									'aria-label': provider.name + ' 的模型',
									'aria-disabled': on ? 'false' : 'true',
									disabled: !on,
									'data-on': on ? 'true' : 'false',
									onClick: () => {
										if (on) openModels(provider);
									},
								},
								h('span', { className: 'lg-settings-modelDoorMark', 'aria-hidden': 'true' }, '›')
							)
						);
					})
				),
				h(
					'div',
					{ className: 'lg-settings-foot', key: 'foot' },
					h('span', { className: 'lg-settings-hint' }, full ? '已达上限，取消一个再选' : '勾选的供应商会出现在选择器顶部'),
					pinned.length === 0
						? null
						: h(
								'button',
								{
									type: 'button',
									className: 'lg-settings-reset',
									onClick: () => commit({ providers: [], models: {} }),
								},
								'清除'
							)
				),
			];
		};

		return h(
			'div',
			{ className: 'lg-settings' },
			workspaceGroup,
			view === null
				? h(
						'div',
						{ className: 'lg-settings-head' },
						h('h2', { className: 'lg-settings-title', tabIndex: -1 }, '快捷供应商'),
						counter
					)
				: null,
			view === null
				? h(
						'p',
						{ className: 'lg-settings-intro' },
						'模型选择器默认只列出这里勾选的供应商；其余供应商收在“所有供应商”里。',
						'一个都不勾选时，选择器会列出全部供应商。'
					)
				: null,
			h(
				'div',
				{ className: 'lg-settings-stage' },
				h('div', { className: 'lg-settings-board', ref: boardRef }, board())
			)
		);
	}

	/**
	 * Register into the host's settings section slot.
	 *
	 * `label` is what the settings navigation shows. `inject` must be an injector
	 * FUNCTION: the slot runtime calls it to build the section's props, and an
	 * array registers a section that renders nothing and reports nothing.
	 */
	function register() {
		const slots = ctx.slots;
		if (!slots || typeof slots.register !== 'function') return null;
		let outerStop = null;
		let innerStop = null;
		let cleaned = false;
		const cleanup = () => {
			if (cleaned) return;
			cleaned = true;
			try {
				if (typeof outerStop === 'function') outerStop();
			} catch (error) {
				/* already disposed */
			}
			try {
				if (typeof innerStop === 'function') innerStop();
			} catch (error) {
				/* already disposed */
			}
		};
		const mountSection = () => {
			if (cleaned) return () => {};
			innerStop = slots.register(
				{
					name: 'settings.section',
					id: 'liquid-glass',
					order: 40,
					label: () => 'Liquid Glass',
					/* An INJECTOR, not a list: the slot runtime calls this to build
					   the props the section receives. An array here registers
					   nothing and reports no error, so it fails silently. */
					inject: () => ({}),
				},
				Section
			);
			return () => {
				if (cleaned) return;
				cleaned = true;
				try {
					if (typeof innerStop === 'function') innerStop();
				} catch (error) {
					/* already disposed */
				}
			};
		};
		try {
			outerStop = typeof slots.inject === 'function' ? slots.inject('settings.section', mountSection) : mountSection();
			return cleanup;
		} catch (error) {
			console.error('dsh-glass-theme: could not register the settings section', error);
			return null;
		}
	}

	return { register, Section };
}
