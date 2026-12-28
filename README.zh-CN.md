# dsh-glass-theme

[English](README.md) | **简体中文** | [日本語](README.ja.md) | [한국어](README.ko.md)

为 **DeepSeek Harness** Web 界面（`>= 0.3.0-rc.1`）打造的 Apple 液态玻璃（Liquid Glass）材质皮肤体系。应用内所有界面均围绕统一的材质层级重绘：环境光场之上的悬浮玻璃外壳、面向滚动阅读的纯实底对话区，以及所有面板、浮层与弹窗共享的统一高光与层级规范。

不会修改或修补 DeepSeek Harness 原版安装包中的任何文件。`dsh-glass-theme` 作为标准 Harness 插件包（`lib/client.js` + `lib/host/`）加载，启动时挂载合并的核心样式表，并在对应界面出现前按需惰性注入扩展与实验性样式表。

---

## 视觉预览

### 主界面（浅色与深色模式）

| 浅色模式 | 深色模式 |
| --- | --- |
| ![液态玻璃主对话界面（浅色模式）](assets/screenshots/chat-light.png) | ![液态玻璃主对话界面（深色模式）](assets/screenshots/chat-dark.png) |

### 模型选择器、原生详情子面板与合并用量面板

| 模型选择器（浅色） | 智能体团队协作子面板（深色） | 上下文与用量合并面板 |
| --- | --- | --- |
| ![含高峰计费徽标、模型徽章、团队协作透传及六档思考强度的模型选择器](assets/screenshots/picker-light.png) | ![深色模式下原位推入的智能体团队协作子面板](assets/screenshots/picker-detail-dark.png) | ![上下文占用、会话统计与 Token 用量合并面板](assets/screenshots/stats-panel.png) |

### Liquid Glass 设置页

| 设置页（浅色） | 设置页（深色） |
| --- | --- |
| ![Liquid Glass 设置页（浅色模式）](assets/screenshots/settings-light.png) | ![Liquid Glass 设置页（深色模式）](assets/screenshots/settings-dark.png) |

| 已达上限（4 / 4） | 供应商模型勾选下钻页 |
| --- | --- |
| ![快捷供应商达上限 4/4 状态](assets/screenshots/settings-capacity.png) | ![即时持久化的供应商模型清单下钻视图](assets/screenshots/settings-drilldown.png) |

### 工作空间（Workspace Workbench）

| 工作空间（浅色，演示模式） | 工作空间（深色，演示模式） |
| --- | --- |
| ![浅色模式下的工作空间与页内检查器](assets/screenshots/workspace-light.png) | ![深色模式下的工作空间与页内检查器](assets/screenshots/workspace-dark.png) |

---

## 核心特性

- **全面适配 DSH `0.3.0-rc.1+` 令牌与界面（`src/css/tokens.css`）**：在 `body` 与 `body[data-ds-dark-theme]` 上重新定义 `--dsw-*` 语义、调色板、侧栏玻璃（`--dsw-specific-sidebar-glass-*`）与拆分排版令牌，同时完整保留宿主用户的字体族与字号覆盖（`--dsh-font-family-text`、`--dsh-font-family-code`、`--dsh-font-family-terminal`、`--dsh-content-font-size`、`--dsh-code-font-size`）。
- **16 张样式表的分层架构与合并惰性挂载**：
  - **11 张核心样式表**（`tokens`、`base`、`shell`、`sidebar`、`conversation`、`composer`、`overlays`、`picker`、`stats`、`widgets`、`motion`）在构建时合并压缩为单一 `dsh-glass-theme/core.css`（`149.9 KB`），冷启动即挂载。
  - **5 张惰性可选样式表**（`settings-section.css` `11.7 KB`、`settings.css` `11.6 KB`、`pages.css` `19.6 KB`、`workspace.css` `52.3 KB`、`experimental.css` `5.6 KB`）通过合并防抖的 `slotObserver` 在目标视图挂载前按需注入（流式输出期间保持 `O(1)` 快速跳过）。
  - 全面覆盖 DSH `0.3.0` 提取的 CSS-Module 原语（`dsh-client-ui-primitives`、`dsh-client-ui-dockkit`）、`dsh-client-ui-session-panel`、`dsh-client-ui-plugin-manager`、`dsh-client-ui-connectors`、`dsh-client-ui-connector-account`、`dsh-client-remote-connection`、`dsh-client-ui-exec-host`、`dsh-client-ui-read-aloud`、`dsh-message-quotes`、`dsh-session-auto-resume`、`dsh-deepseek-chat-import`、移动端抽屉侧栏（`[data-sidebar-drawer]`），以及全部 10 个 `0.3.0-rc.1` 实验性 UI 包的外层容器与浮层（`dsh-cua`、`dsh-app-cast`、`dsh-client-ui-office-frame-forwarding`、`dsh-client-ui-slot-inspector`、`dsh-experimental-client-ui-forge`、`dsh-experimental-client-ui-stats`、`dsh-experimental-client-ui-voice-input`、`dsh-experimental-client-ui-cot-translation`、`dsh-experimental-liveshare`、`dsh-experimental-session-inspector`）。
- **定制模型选择器与原生插槽透传（`src/picker.js`、`src/catalog.js`）**：
  - 接管 `conversation.input.model` 触发席位，提供分组供应商列表、单行模型说明、多语言 `model.badge` 徽章、渠道倍率标记（`· xN.NN`），以及基于 `O(days)` 边界算法实时计算的**当前选中模型所属供应商**高峰/空闲状态徽标（DeepSeek：工作日北京时间 9:00–12:00 与 14:00–18:00 扣除 2026 年中国法定节假日，≈2×；智谱：工作日 14:00–18:00，≈2×；无公布时段规则的供应商不显示）。
  - 内置 6 档思考强度分段控制器（`Off / Low / Medium / High / Xhigh / Max`）、单框内水平推拉导航（`main` / `all` / `detail`），并响应式透传 `conversation.input.model.options`（`{ locked, dismiss, reportFailure, openPane }`）与 keyed `conversation.input.model.pane` 子面板，确保原生智能体团队协作（`TeamModeToggle` / `TeamModePane`）等扩展完全可用。
  - 明确的选择反馈生命周期：切换中仅在目标行显示待定状态而保持宿主 `current` 为唯一勾选；失败时给出可重试提示；已受理但 8 秒内未获投影确认时显式提醒而不悄悄回滚。
- **响应式合并上下文与用量面板（`src/stats.js`）**：
  - 将宿主上下文环形指示器与状态胶囊合并为单一入口（上下文占比、轮次与输出速率、总 Token 与缓存命中率），点击展开包含三段式上下文分布（系统提示词 / 工具定义 / 对话消息）、会话统计与 Token 明细的单一浮层。
  - 订阅 `uiSession.current` 投影（rAF + 250 ms 节流与标量比对），并通过带差值校验的 `ResizeObserver` 紧贴输入卡片右缘对齐，无任何轮询定时器。
- **Liquid Glass 设置页（`src/settings-section.js`、`src/host/settings.js`）**：
  - 注册到宿主 `settings.section` 插槽（`Liquid Glass` / `ui-skin-glass-theme`），采用 macOS 系统设置风格的分组内嵌列表（`14px` 抬升不透明表面 `--lg-surface-raised`、`0.5px` 内嵌细线、右对齐等宽计数器 `已选 N / 4`）。
  - 支持开启/关闭「工作空间」（`workspaceView`）、覆盖 `tapdCommand` / `wecomCommand` 路径、固定最多 4 个快捷供应商，以及即时生效的单模型勾选清单（全选 / 全不选 / 反选）。宿主 `configForms` 为事实源，`localStorage` 作为首帧同步镜像。详见 [docs/SETTINGS.md](docs/SETTINGS.md)。
- **工作空间面板（`src/workspace.js`、`src/host/workspace.js`）**：
  - 侧边栏可选整页工作台（`lg-workspace`），集成 [tapd-ai-cli](https://github.com/studyzy/tapd-ai-cli) 与 [wecom-cli](https://github.com/WecomTeam/wecom-cli)：展示 TAPD 待处理缺陷、需求与任务、企微待办、重点关注事项、企微文档搜索、行内状态流转与转派处理人，以及「在此开会话」。
  - 单行统一工具栏、桌面端不透明页内检查器（`>900px`）与窄屏模态底部抽屉（`<=900px`）、经清洗的富文本与代理图片渲染、缺少 CLI 时的演示模式，以及一键托管安装。
  - 所有 CLI 调用均经过 `/dsh-glass-theme/ws/*` 下的 9 条受围栏保护的异步宿主路由（`status`、`diag`、`open-url`、`run`、`image`、`install`、`login`、`login-state`、`login-qr`），强制回环与同源校验、子命令白名单、`shell: false`、`stdin: "ignore"`、并发上限控制（`MAX_CLI_CONCURRENCY`）、请求中止/卸载时终止子进程树，并严格遵循 `DSH_HOME` / `ctx.get("dshHomePath")` 路径隔离。详见 [docs/WORKSPACE.md](docs/WORKSPACE.md)。
- **统一浮层协调与无障碍支持（`src/layers.js`、`src/client.js`）**：
  - 会话级浮层栈统一处理最顶层 `Escape` 与外部点击路由、仅限同级节点的 `inert` 模态隔离、焦点恢复及关闭即卸载机制。
  - 完整响应 `prefers-reduced-transparency`、`prefers-contrast: more`、`prefers-reduced-motion`、`hover: none`、窄屏 12px 安全视口钳位，以及区分指针/键盘输入模态的焦点环（`html[data-lg-input="keyboard"]`）。
  - 同步美化挂载在 `[data-slot="main"]` 内的第三方插件页面，同时避开 Markdown 内容区。

---

## 安装指南

仓库内已提交构建产物 `lib/`，因此安装无需手动编译。

[Releases 页面](https://github.com/Ayelsh/dsh-glass-theme/releases) 提供预打包的 [`dsh-glass-theme.tgz`](https://github.com/Ayelsh/dsh-glass-theme/releases/latest/download/dsh-glass-theme.tgz)（适配 DeepSeek Harness `>= 0.3.0-rc.1`；`0.2.x` 用户请使用 `0.5.4` 版本）。

1. 将插件安装或复制到 Harness Profile 的 `node_modules`（例如 `~/.dsh/profiles/desktop`）：

   ```sh
   # 方式一：通过 Release 压缩包安装
   cd ~/.dsh/profiles/desktop
   npm install https://github.com/Ayelsh/dsh-glass-theme/releases/latest/download/dsh-glass-theme.tgz --legacy-peer-deps --no-package-lock

   # 方式二：直接复制本地仓库
   cp -r . ~/.dsh/profiles/desktop/node_modules/dsh-glass-theme
   ```

2. 在 `<profile>/package.json` 的 `dsh.profile.bundles` 列表中加入 `"dsh-glass-theme"`：

   ```json
   {
     "dsh": {
       "profile": {
         "bundles": ["dsh-glass-theme"]
       }
     }
   }
   ```

3. **完全退出并重启 DeepSeek Harness。** 插件列表（`cordis.patch.yml`）与宿主端路由/设置模型均在应用启动时完成装配。移除对应目录与配置项即可完全恢复原版界面。

---

## 目录结构

```text
src/css/                  16 个源样式表（11 个核心表 + 5 个惰性可选表）
src/client.js             事件驱动挂载、输入模态追踪、偏好适配器与合并惰性样式检测
src/layers.js             统一浮层栈、Escape/外部点击路由与模态 inert 隔离
src/catalog.js            模型目录：供应商标识、模型家族、单行描述与峰谷时段表
src/picker.js             定制模型选择器（openPane + model.pane、model.badge、6 档思考强度）
src/stats.js              响应式合并上下文与用量面板（ResizeObserver + rAF/250ms 节流）
src/settings-section.js   Liquid Glass 设置页与即时生效模型清单下钻
src/workspace.js          工作空间工作台（TAPD + 企微 CLI 集成）
src/host/                 7 个异步 ESM 宿主模块（DSH_HOME 路径解析、受围栏 /ws/* 执行器与代理）
lib/client.js             压缩构建产物（472.3 KB：149.9 KB core.css + 5 个惰性表 + 运行时）
lib/host/                 src/host/ 的分发副本（7 个 ESM 模块）
locale/                   清单元数据多语言（en.json、zh.json）
icon.svg                  package.json 引用的插件矢量图标
tools/                    构建、宿主类名清单提取、静态/无头校验与实机 CDP 探针工具
tests/                    node:test 单元测试、CSS 性能与运行时生命周期测试套件
docs/                     专题与 QA 文档（SETTINGS.md、WORKSPACE.md、PRESENTATION-QA.md）
openspec/                 OpenSpec 规范与历史变更归档
```

---

## 构建与校验

```sh
node tools/build.mjs                    # 将 CSS 与源码内联压缩为 lib/client.js 并同步 lib/host/
node tools/verify.mjs                   # 针对已安装 DSH 清单校验全部类名选择器与 data-* 属性钩子
node tools/leak.mjs                     # 检查 [class*=] 选择器是否存在跨模块子串误匹配
node tools/style-lifecycle-check.mjs    # 14 项样式表挂载收敛与幂等性验证
node tools/smoke.mjs                    # 在模拟 DOM 中验证构建包加载与干净卸载
node tools/host-check.mjs               # 验证宿主 Config Schema（5 项配置）与路由注册（9 条路由）
node tools/ws-check.mjs                 # 工作空间宿主路由：围栏、白名单、垫片解析、并发上限与中止
node tools/ws-render.mjs                # 工作空间组件渲染与 CLI 1.0 参数回归检查
node tools/ws-rich-check.mjs            # 详情面板富文本消毒、Markdown 解析与图片代理校验
node tools/picker-feedback-check.mjs    # 27 项模型选择器生命周期、思考强度、搜索与扩展槽位检查
node tools/interaction-check.mjs        # 22 项无头浏览器交互测试：浮层栈、Tab 限制、Escape 与响应式布局
node tools/ws-package-check.mjs dsh-glass-theme-0.7.1.tgz  # 校验发布 tarball 完整性
npm test                                # 运行 tests/*.test.mjs 下全部单元测试（23 项）
```

> **关于 `verify.mjs` 宿主清单：** `verify.mjs` 依赖从本地已安装的 DeepSeek Harness `app.asar` 提取的 `../research/shipped-class-map.json`（兼容 DSH `0.3.0+` 的 Rolldown 样式映射）以及可选第三方插件清单。安装或升级 DSH 后请执行：
>
> ```sh
> node tools/extract-inventories.mjs --asar "<install>/resources/app.asar"
> node tools/foreign-inventory.mjs --root ~/.dsh/profiles/desktop/node_modules
> ```

---

## 键盘导航与浮层协调

所有由本皮肤渲染的浮层、菜单与对话框均接入 `src/layers.js` 协调器：

| 界面 | 呼出方式 | 导航方式 | 选择 / 操作 | 关闭与焦点返回 |
| --- | --- | --- | --- | --- |
| **模型选择器** | 点击 / `Space` / `Enter` 触发器并聚焦搜索框（`role="combobox"`）。 | `ArrowDown` / `ArrowUp` / `Home` / `End` 切换高亮项；`ArrowLeft` / `ArrowRight` 切换思考强度。 | `Enter` 选中模型；`openPane` 原位切入详情子面板。 | `Escape` 先退回子面板 / 「所有供应商」，再关闭主卡片（焦点回到触发器）；外部点击关闭时不抢夺焦点。 |
| **用量面板** | 点击输入栏下方用量胶囊打开浮层并聚焦隐藏标题。 | `Tab` / `Shift+Tab` 自然流转。 | — | `Escape` 关闭并将焦点返回至用量胶囊；外部点击保留用户当前激活焦点。 |
| **工作空间项目菜单** | 点击项目切换按钮打开非模态菜单。 | `ArrowUp` / `ArrowDown` / `Home` / `End` 或 `Tab`。 | `Enter` / `Space` 切换项目。 | `Escape` 或外部点击关闭并将焦点返回项目按钮。 |
| **工作空间详情检查器** | 点击列表行打开侧边检查器（`>900px` 非模态）或底部抽屉（`<=900px` 模态）。 | 桌面端可自由 `Tab`；窄屏严格限制在抽屉内循环并对其余区域施加 `inert`。 | 行内执行「流转状态」、「转派」、「在此开会话」、「复制 ID」。 | `Escape` 或关闭按钮收起检查器，解除 `inert` 并将焦点返回原列表行。 |
| **工作空间对话框** | 由行内操作或「执行 CLI」按钮打开。 | 模态 `Tab` / `Shift+Tab` 循环锁定，背景节点设为 `inert`。 | 提交或确认操作。 | `Escape` 或取消按钮仅关闭顶层对话框并恢复触发按钮焦点。 |
| **设置模型下钻页** | 点击供应商行末 `›` 按钮进入该供应商的模型清单。 | `Tab` 遍历全选/全不选/反选按钮与模型复选框。 | 点击 / `Space` 勾选模型并即时持久化。 | 点击「‹ 供应商」返回列表并恢复至原供应商行控件（或标题兜底）。 |

---

## 设计准则

1. **阅读表面保持不透明，悬浮控件才用玻璃**：滚动的对话记录与高密度列表始终位于不透明阅读层（`--lg-surface`、`--lg-surface-raised`）之上，仅通过极低透明度的方向光渐变呼应环境光场。
2. **统一高光层级，杜绝玻璃叠玻璃**：L1 外壳（`--lg-blur-chrome`）、L2 悬浮面板与输入框（`--lg-blur-popover`）和 L3 模态层（`--lg-blur-modal`）绝不出现多层背景模糊叠加。
3. **视口安全与输入模态诚实**：浮层自动按 12px 视口安全边距钳位；仅在键盘操作下显示自定义焦点环（`html[data-lg-input="keyboard"]`）；全面响应 `prefers-reduced-transparency`、`prefers-contrast` 与 `prefers-reduced-motion`。
4. **精准类名选择，拒绝脆弱通配**：样式规则直接绑定经 `verify.mjs` 与 `leak.mjs` 校验的 DSH CSS-Module 精确类名，避免凭 ARIA 角色或宽泛子串匹配造成样式污染。

---

## 开源协议

[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-red.svg)](https://github.com/the-shop/mitnc/blob/main/LICENSE)

[MITNC-1.0](LICENSE)（MIT + NO CLAUDE License，`LicenseRef-MITNC-1.0`）© 2026 Ayelsh。模型选择器与合并用量面板的设计与移植思路基于 `dsh-claude-style`（MIT, Copyright © 2026 Nwflower；参见 [vendor/LICENSE-reference.txt](vendor/LICENSE-reference.txt)）。
