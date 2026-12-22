# dsh-glass-theme

[English](README.md) | [简体中文](README.zh-CN.md) | **日本語** | [한국어](README.ko.md)

**DeepSeek Harness** Web GUI（`>= 0.3.0-rc.1`）向けの Apple Liquid Glass マテリアルシステムです。環境光フィールドの上に浮かぶガラスクローム、スクロールする会話ログのための不透明なリーディングサーフェス、そしてすべてのパネル・ポップオーバー・ダイアログで共有される統一されたエレベーション体系によって、アプリ全体のサーフェスを再設計します。

DeepSeek Harness 本体のバイナリには一切パッチを当てません。`dsh-glass-theme` は標準の Harness プラグインバンドル（`lib/client.js` + `lib/host/`）として読み込まれ、起動時に統合コアスタイルシートをマウントし、補助ページや実験的 UI が表示される直前に各シートを遅延注入します。

---

## スクリーンショット

### メイン画面（ライト・ダーク）

| ライトモード | ダークモード |
| --- | --- |
| ![Liquid Glass メインチャット画面（ライト）](assets/screenshots/chat-light.png) | ![Liquid Glass メインチャット画面（ダーク）](assets/screenshots/chat-dark.png) |

### モデルピッカー、詳細ペイン・統合使用量パネル

| モデルピッカー（ライト） | エージェントチーム詳細ペイン（ダーク） | 統合コンテキスト・使用量パネル |
| --- | --- | --- |
| ![ピーク料金バッジ、モデルバッジ、エージェントチーム連携、6段階推論強度バーを備えたモデルピッカー](assets/screenshots/picker-light.png) | ![ダークモードでインプレース遷移したエージェントチーム詳細ペイン](assets/screenshots/picker-detail-dark.png) | ![コンテキスト占有率、セッション統計、トークン使用量パネル](assets/screenshots/stats-panel.png) |

### Liquid Glass 設定ページ

| 設定ページ（ライト） | 設定ページ（ダーク） |
| --- | --- |
| ![Liquid Glass 設定ページ（ライト）](assets/screenshots/settings-light.png) | ![Liquid Glass 設定ページ（ダーク）](assets/screenshots/settings-dark.png) |

| 上限到達時（4 / 4） | プロバイダー別モデル選択ドリルダウン |
| --- | --- |
| ![クイックプロバイダー上限 4/4 状態](assets/screenshots/settings-capacity.png) | ![即時反映されるプロバイダー別モデルチェックリスト](assets/screenshots/settings-drilldown.png) |

### 工作空间（ワークスペース）

| ワークスペース（ライト・デモモード） | ワークスペース（ダーク・デモモード） |
| --- | --- |
| ![統合ツールバーとページ内インスペクターを備えたワークスペース（ライト）](assets/screenshots/workspace-light.png) | ![統合ツールバーとページ内インスペクターを備えたワークスペース（ダーク）](assets/screenshots/workspace-dark.png) |

---

## 主な機能

- **DSH `0.3.0-rc.1+` トークン＆サーフェス完全対応（`src/css/tokens.css`）**：`body` および `body[data-ds-dark-theme]` 上で `--dsw-*` セマンティックトークン、カラーパレット、サイドバーガラス（`--dsw-specific-sidebar-glass-*`）、分割タイポグラフィトークンを再定義し、ホスト設定のフォントファミリー・サイズ（`--dsh-font-family-text`、`--dsh-font-family-code`、`--dsh-font-family-terminal`、`--dsh-content-font-size`、`--dsh-code-font-size`）を維持します。
- **16 シートの階層構造と統合遅延マウント**：
  - **11 のコアシート**（`tokens`, `base`, `shell`, `sidebar`, `conversation`, `composer`, `overlays`, `picker`, `stats`, `widgets`, `motion`）を単一の圧縮済み `dsh-glass-theme/core.css`（`143.8 KB`）として起動時にマウントします。
  - **5 つの遅延オプションシート**（`settings-section.css` `11.7 KB`, `settings.css` `11.2 KB`, `pages.css` `19.1 KB`, `workspace.css` `51.6 KB`, `experimental.css` `5.6 KB`）は、`slotObserver` による統合検知を通じて該当ビューのマウント直前に注入されます（ストリーミング中は `O(1)` でスキップ）。
  - DSH `0.3.0` の CSS モジュールプリミティブ（`dsh-client-ui-primitives`, `dsh-client-ui-dockkit`）、`dsh-client-ui-session-panel`、`dsh-client-ui-plugin-manager`、`dsh-client-ui-connectors`、`dsh-client-ui-connector-account`、`dsh-client-remote-connection`、`dsh-client-ui-exec-host`、`dsh-client-ui-read-aloud`、`dsh-message-quotes`、`dsh-session-auto-resume`、`dsh-deepseek-chat-import`、モバイルドロワー（`[data-sidebar-drawer]`）、および 10 種の `0.3.0-rc.1` 実験的 UI パッケージ（`dsh-cua`, `dsh-app-cast`, `dsh-client-ui-office-frame-forwarding`, `dsh-client-ui-slot-inspector`, `dsh-experimental-client-ui-forge`, `dsh-experimental-client-ui-stats`, `dsh-experimental-client-ui-voice-input`, `dsh-experimental-client-ui-cot-translation`, `dsh-experimental-liveshare`, `dsh-experimental-session-inspector`）の外枠・モーダルに対応します。
- **カスタムモデルピッカー＆ネイティブスロット透過（`src/picker.js`, `src/catalog.js`）**：
  - `conversation.input.model` のホストトリガーを置き換え、プロバイダー別グループ、1行説明、ローカライズ対応の `model.badge`、リセラー倍率バッジ（`· xN.NN`）、および**選択中モデル**のプロバイダーに応じたリアルタイムのピーク／オフピークチップ（`O(days)` 境界計算：DeepSeek は平日北京時間 9:00–12:00・14:00–18:00［2026年祝日除外］≈2×、Zhipu は平日 14:00–18:00 ≈2×、スケジュール未定義のプロバイダーは非表示）を表示します。
  - 6 段階の推論強度セグメントコントロール（`Off / Low / Medium / High / Xhigh / Max`）、単一フレーム内の水平プッシュ／ポップ遷移（`main` / `all` / `detail`）、および `conversation.input.model.options`（`{ locked, dismiss, reportFailure, openPane }`）とキー付き `conversation.input.model.pane` の透過レンダリングを備え、ネイティブの Agent Team（`TeamModeToggle` / `TeamModePane`）をそのまま利用できます。
  - 明示的な選択フィードバック：保留中はホスト確定済みの `current` のみにチェックマークを維持し、失敗時は再試行可能なエラーを表示、8 秒以内に確定されない場合は無言ロールバックせず警告を表示します。
- **リアクティブ統合コンテキスト＆使用量パネル（`src/stats.js`）**：
  - ホストのコンテキストメーターと統計ピルを 1 つのトリガー（占有率％、ターン数・生成速度、総トークン・キャッシュヒット率）に統合し、3 バケット内訳（システムプロンプト／ツール定義／会話メッセージ）、セッション計測、トークン内訳を単一パネルに表示します。
  - `uiSession.current` プロジェクションを rAF + 250 ms スロットルとスカラー比較で購読し、差分チェック付き `ResizeObserver` で入力カード右端にポーリングなしで追従します。
- **Liquid Glass 設定ページ（`src/settings-section.js`, `src/host/settings.js`）**：
  - `settings.section`（`Liquid Glass`, `ui-skin-glass-theme`）に登録され、macOS システム設定風のグループ化されたインセットリスト（`14px` 不透明サーフェス `--lg-surface-raised`、`0.5px` ヘアライン、等幅カウンター `已选 N / 4`）を提供します。
  - 「工作空间」の表示切替（`workspaceView`）、`tapdCommand` / `wecomCommand` パス上書き、クイックプロバイダー（最大 4 件）、即時保存されるモデル別チェックリスト（全選択・全解除・反転）を設定できます。ホスト `configForms` を唯一の信頼源とし、`localStorage` を初回描画用の同期ミラーとして保持します。詳細は [docs/SETTINGS.md](docs/SETTINGS.md) を参照してください。
- **工作空间（ワークスペース）ベンチ（`src/workspace.js`, `src/host/workspace.js`）**：
  - [tapd-ai-cli](https://github.com/studyzy/tapd-ai-cli) と [wecom-cli](https://github.com/WecomTeam/wecom-cli) を統合するオプションのサイドバーページ（`lg-workspace`）。TAPD バグ・ストーリー／タスク、WeCom ToDo、注目タスク、WeCom ドキュメント検索、インラインでのステータス遷移・担当者変更、「ここでセッションを開始」を備えます。
  - 1 行統合ツールバー、デスクトップ版不透明インスペクター（`>900px`）／狭幅モーダルシート（`<=900px`）、サニタイズ済みリッチ HTML とプロキシ画像表示、CLI 未導入時のデモモード、ワンクリック管理インストールを提供します。
  - すべての CLI 実行は `/dsh-glass-theme/ws/*` 配下の 9 つの保護された非同期ホストルート（`status`, `diag`, `open-url`, `run`, `image`, `install`, `login`, `login-state`, `login-qr`）を経由し、ループバック＋同一オリジン制限、サブコマンドホワイトリスト、`shell: false`、`stdin: "ignore"`、同時実行数制限（`MAX_CLI_CONCURRENCY`）、中断／アンロード時のプロセス終了、`DSH_HOME` / `ctx.get("dshHomePath")` スコープ保存を徹底しています。詳細は [docs/WORKSPACE.md](docs/WORKSPACE.md) を参照してください。
- **統一オーバーレイ制御とアクセシビリティ（`src/layers.js`, `src/client.js`）**：
  - セッション単位のレイヤースタックにより、最前面レイヤーのみの `Escape`／外側クリック処理、兄弟要素への `inert` 適用、フォーカス復元、クローズ時の DOM アンマウントを管理します。
  - `prefers-reduced-transparency`、`prefers-contrast: more`、`prefers-reduced-motion`、`hover: none`、12px ビューポート安全クランプ、入力モダリティ連動フォーカスリング（`html[data-lg-input="keyboard"]`）に対応し、`[data-slot="main"]` 内のサードパーティプラグイン HTML も Markdown 出力を除外してスタイル適用します。

---

## インストール

ビルド済み成果物 `lib/` がリポジトリに含まれているため、ビルド手順なしでそのまま導入できます。

[Releases ページ](https://github.com/Ayelsh/dsh-glass-theme/releases) からビルド済み tarball [`dsh-glass-theme.tgz`](https://github.com/Ayelsh/dsh-glass-theme/releases/latest/download/dsh-glass-theme.tgz) を取得できます（DeepSeek Harness `>= 0.3.0-rc.1` 対応。`0.2.x` 環境ではリリース `0.5.4` をご利用ください）。

1. 使用中のプロファイル（例：`~/.dsh/profiles/desktop`）の `node_modules` に導入またはコピーします：

   ```sh
   # リリース tarball からインストールする場合
   cd ~/.dsh/profiles/desktop
   npm install https://github.com/Ayelsh/dsh-glass-theme/releases/latest/download/dsh-glass-theme.tgz --legacy-peer-deps --no-package-lock

   # ローカルクローンを直接コピーする場合
   cp -r . ~/.dsh/profiles/desktop/node_modules/dsh-glass-theme
   ```

2. `<profile>/package.json` の `dsh.profile.bundles` に `"dsh-glass-theme"` を追加します：

   ```json
   {
     "dsh": {
       "profile": {
         "bundles": ["dsh-glass-theme"]
       }
     }
   }
   ```

3. **DeepSeek Harness を完全に終了して再起動します。** プラグイン構成（`cordis.patch.yml`）とホスト側ルート／設定スキーマは起動時に組み立てられます。フォルダーとバンドル設定を削除して再起動すれば、標準 UI に完全に元通り戻ります。

---

## プロジェクト構成

```text
src/css/                  16 本のソース CSS（コア 11 本 + 遅延オプション 5 本）
src/client.js             イベント駆動マウント、入力モダリティ検知、設定アダプター、遅延シート管理
src/layers.js             統一オーバーレイスタック、Escape/外側クリック制御、モーダル inert 管理
src/catalog.js            モデルカタログ：プロバイダー、モデル系列、説明文、ピーク時間帯テーブル
src/picker.js             カスタムモデルピッカー（openPane + model.pane、model.badge、6 段階推論強度）
src/stats.js              リアクティブ統合使用量パネル（ResizeObserver + rAF/250ms スロットル）
src/settings-section.js   Liquid Glass 設定ページ＆即時反映モデルドリルダウン
src/workspace.js          工作空间ワークベンチ（TAPD + WeCom CLI 連携）
src/host/                 7 本の非同期 ESM ホストモジュール（DSH_HOME パス、/ws/* CLI 実行・プロキシ）
lib/client.js             圧縮済みクライアントバンドル（464.7 KB：143.8 KB core.css + 遅延 5 シート + ランタイム）
lib/host/                 src/host/ の配布用コピー（7 ESM モジュール）
locale/                   マニフェスト用メタデータ翻訳（en.json, zh.json）
icon.svg                  package.json で参照されるプラグインベクターアイコン
tools/                    ビルド、クラスインベントリ抽出、静的/ヘッドレス検証、実機 CDP プローブ
tests/                    node:test ユニット・CSS パフォーマンス・ランタイムライフサイクルテスト
docs/                     機能・QA ドキュメント（SETTINGS.md, WORKSPACE.md, PRESENTATION-QA.md）
openspec/                 OpenSpec 仕様書およびアーカイブ済み変更履歴
```

---

## ビルドと検証

```sh
node tools/build.mjs                    # CSS とソースを lib/client.js にバンドルし lib/host/ をコピー
node tools/verify.mjs                   # 導入済み DSH インベントリに対して全セレクターと data-* フックを検証
node tools/leak.mjs                     # [class*=] セレクターの他モジュール誤マッチを検出
node tools/style-lifecycle-check.mjs    # スタイルシート再調整の収束性・冪等性テスト（14 シナリオ）
node tools/smoke.mjs                    # スタブ DOM でのバンドル評価とクリーンな破棄を検証
node tools/host-check.mjs               # ホスト側 Config スキーマ（5 キー）とルート登録（9 ルート）を検証
node tools/ws-check.mjs                 # ワークスペースホストルート：フェンス、ホワイトリスト、シム、並列制限、中断
node tools/ws-render.mjs                # ワークスペース描画および CLI 1.0 引数アサーション
node tools/ws-rich-check.mjs            # 詳細パネルの HTML サニタイズ、Markdown、画像プロキシ検証
node tools/picker-feedback-check.mjs    # ピッカーのフィードバック、推論強度、検索、ペイン・オプション検証（27 項目）
node tools/interaction-check.mjs        # ヘッドレス Chrome 検証：レイヤー制御、Tab トラップ、Escape、レスポンシブ（22 項目）
node tools/ws-package-check.mjs dsh-glass-theme-0.6.0.tgz  # パッケージ済み tarball のワークベンチ検証
npm test                                # tests/*.test.mjs の全テストを実行（19 テスト）
```

> **`verify.mjs` 用インベントリの再生成：** `verify.mjs` はインストール済み DeepSeek Harness の `app.asar`（DSH `0.3.0+` の Rolldown スタイルマップ対応）および外部プラグインから抽出した `../research/shipped-class-map.json` を参照します。DSH のインストール・更新後は次を実行してください：
>
> ```sh
> node tools/extract-inventories.mjs --asar "<install>/resources/app.asar"
> node tools/foreign-inventory.mjs --root ~/.dsh/profiles/desktop/node_modules
> ```

---

## キーボード操作とレイヤー制御

スキン独自の浮動サーフェスはすべて `src/layers.js` の共通コーディネーターに登録されます：

| サーフェス | 開き方 | ナビゲーション | 選択・操作 | 閉じ方とフォーカス復帰 |
| --- | --- | --- | --- | --- |
| **モデルピッカー** | トリガーをクリック／`Space`／`Enter` で検索欄（`role="combobox"`）にフォーカス。 | `ArrowDown` / `ArrowUp` / `Home` / `End` で候補移動、`ArrowLeft` / `ArrowRight` で推論強度を変更。 | `Enter` で選択、`openPane` で詳細ペインへインプレース遷移。 | `Escape` で詳細／「所有供应商」ペインを閉じた後、メインカードを閉じてトリガーへフォーカス復帰。外側クリックはフォーカスを奪いません。 |
| **使用量パネル** | ドックのピルをクリックしてダイアログを開き、非表示見出しにフォーカス。 | `Tab` / `Shift+Tab` で自然に遷移。 | — | `Escape` で閉じてピルへフォーカス復帰。外側クリックはクリック先にフォーカスを維持。 |
| **ワークスペース・プロジェクトメニュー** | プロジェクト切替ボタンで非モーダルメニューを開く。 | `ArrowUp` / `ArrowDown` / `Home` / `End` または `Tab`。 | `Enter` / `Space` でプロジェクト切替。 | `Escape` または外側クリックで閉じ、切替ボタンへフォーカス復帰。 |
| **ワークスペース・インスペクター** | 行クリックでサイドインスペクター（`>900px` 非モーダル）または下部シート（`<=900px` モーダル）を表示。 | デスクトップでは自由に `Tab` 移動、狭幅時はシート内にフォーカスを閉じ込め周囲を `inert` 化。 | インライン操作（ステータス遷移、担当変更、セッション開始、ID コピー）。 | `Escape` または閉じるボタンで解除し、`inert` を復元して呼び出し元の行へフォーカス復帰。 |
| **ワークスペースダイアログ** | 行アクションまたは「执行 CLI」から開く。 | モーダル内で `Tab` / `Shift+Tab` を循環ロック、背景を `inert` 化。 | 送信または確定。 | `Escape` またはキャンセルで最上位ダイアログのみ閉じ、起動ボタンへフォーカス復帰。 |
| **設定ドリルダウン** | プロバイダー行末の `›` ボタンでモデル一覧へ遷移。 | `Tab` で一括操作ボタンとチェックボックスを移動。 | クリック／`Space` で即時保存切替。 | 「‹ 供应商」で元のプロバイダー行コントロール（または見出し）へフォーカス復帰。 |

---

## 設計原則

1. **読む面は不透明、浮かぶ操作部だけがガラス**：スクロールする会話ログや高密度なリストは不透明サーフェス（`--lg-surface`, `--lg-surface-raised`）に置き、わずかな方向光グラデーションのみで空間を繋ぎます。
2. **単一のエレベーション階梯（ガラスの上にガラスを重ねない）**：L1 クローム（`--lg-blur-chrome`）、L2 ポップオーバー／コンポーザー（`--lg-blur-popover`）、L3 モーダル（`--lg-blur-modal`）で背面のブラー多重重ねを避けます。
3. **ビューポート安全性とモダリティへの誠実さ**：ポップオーバーは画面端 12px の安全余白内にクランプし、カスタムフォーカスリングはキーボード操作時（`html[data-lg-input="keyboard"]`）にのみ描画し、`prefers-reduced-transparency`・`prefers-contrast`・`prefers-reduced-motion` の各設定に確実に応答します。
4. **曖昧なワイルドカードより正確なセレクター**：ARIA ロールや無防備な部分一致ではなく、`verify.mjs` と `leak.mjs` で検証された DSH CSS モジュールの正確なクラス名をターゲットにします。

---

## ライセンス

[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-red.svg)](https://github.com/the-shop/mitnc/blob/main/LICENSE)

[MITNC-1.0](LICENSE)（MIT + NO CLAUDE License、`LicenseRef-MITNC-1.0`）© 2026 Ayelsh。モデルピッカーと統合使用量パネルの設計は `dsh-claude-style`（MIT, Copyright © 2026 Nwflower; [vendor/LICENSE-reference.txt](vendor/LICENSE-reference.txt)）をベースに移植・発展させたものです。
