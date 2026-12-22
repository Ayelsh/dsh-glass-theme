# dsh-glass-theme

[English](README.md) | [简体中文](README.zh-CN.md) | [日本語](README.ja.md) | **한국어**

**DeepSeek Harness** 웹 GUI(`>= 0.3.0-rc.1`)를 위한 Apple Liquid Glass 머티리얼 시스템입니다. 앰비언트 라이트 필드 위에 떠 있는 글래스 크롬, 스크롤되는 대화 로그를 위한 불투명 읽기 표면, 그리고 모든 패널·팝오버·다이얼로그가 공유하는 단일 엘리베이션 체계로 앱 전체의 표면을 재설계합니다.

배포된 DeepSeek Harness 바이너리의 어떤 파일도 패치하지 않습니다. `dsh-glass-theme`은 표준 Harness 플러그인 번들(`lib/client.js` + `lib/host/`)로 로드되어 시작 시 통합 코어 스타일시트를 마운트하고, 보조 및 실험적 뷰가 나타날 때 해당 시트를 지연 주입합니다.

---

## 스크린샷

### 메인 화면 (라이트 & 다크)

| 라이트 모드 | 다크 모드 |
| --- | --- |
| ![Liquid Glass 메인 채팅 화면 (라이트 모드)](assets/screenshots/chat-light.png) | ![Liquid Glass 메인 채팅 화면 (다크 모드)](assets/screenshots/chat-dark.png) |

### 모델 피커, 네이티브 상세 페인 & 통합 사용량 패널

| 모델 피커 (라이트) | 에이전트 팀 상세 페인 (다크) | 통합 컨텍스트 & 사용량 패널 |
| --- | --- | --- |
| ![피크 요금 배지, 모델 배지, 에이전트 팀 연동 및 6단계 사고 강도 바가 적용된 모델 피커](assets/screenshots/picker-light.png) | ![다크 모드에서 인플레이스로 전환된 에이전트 팀 상세 페인](assets/screenshots/picker-detail-dark.png) | ![컨텍스트 점유율, 세션 통계 및 토큰 원장 통합 패널](assets/screenshots/stats-panel.png) |

### Liquid Glass 설정 페이지

| 설정 페이지 (라이트) | 설정 페이지 (다크) |
| --- | --- |
| ![Liquid Glass 설정 페이지 (라이트 모드)](assets/screenshots/settings-light.png) | ![Liquid Glass 설정 페이지 (다크 모드)](assets/screenshots/settings-dark.png) |

| 최대 선택 도달 (4 / 4) | 공급자별 모델 체크리스트 드릴다운 |
| --- | --- |
| ![퀵 프로바이더 최대치 4/4 상태](assets/screenshots/settings-capacity.png) | ![즉시 반영되는 공급자별 모델 체크리스트](assets/screenshots/settings-drilldown.png) |

### 工作空间 (워크스페이스 워크벤치)

| 워크스페이스 (라이트, 데모 모드) | 워크스페이스 (다크, 데모 모드) |
| --- | --- |
| ![통합 툴바와 인페이지 인스펙터가 포함된 워크스페이스 (라이트)](assets/screenshots/workspace-light.png) | ![통합 툴바와 인페이지 인스펙터가 포함된 워크스페이스 (다크)](assets/screenshots/workspace-dark.png) |

---

## 주요 기능

- **DSH `0.3.0-rc.1+` 토큰 및 표면 전면 대응 (`src/css/tokens.css`)**: `body` 및 `body[data-ds-dark-theme]`에 `--dsw-*` 시맨틱 토큰, 팔레트, 사이드바 글래스(`--dsw-specific-sidebar-glass-*`), 분리된 타이포그래피 토큰을 재정의하면서도 호스트의 사용자 글꼴 및 크기 설정(`--dsh-font-family-text`, `--dsh-font-family-code`, `--dsh-font-family-terminal`, `--dsh-content-font-size`, `--dsh-code-font-size`)을 그대로 보존합니다.
- **16개 시트 계층 구조 및 병합 지연 마운트**:
  - **11개 코어 시트**(`tokens`, `base`, `shell`, `sidebar`, `conversation`, `composer`, `overlays`, `picker`, `stats`, `widgets`, `motion`)를 단일 압축 파일인 `dsh-glass-theme/core.css`(`143.8 KB`)로 묶어 시작 시 마운트합니다.
  - **5개 지연 선택 시트**(`settings-section.css` `11.7 KB`, `settings.css` `11.2 KB`, `pages.css` `19.1 KB`, `workspace.css` `51.6 KB`, `experimental.css` `5.6 KB`)는 병합 디바운스된 `slotObserver`를 통해 해당 뷰가 마운트되기 직전에 지연 주입됩니다(스트리밍 중 `O(1)` 빠른 경로 유지).
  - DSH `0.3.0`에서 분리된 CSS 모듈 프리미티브(`dsh-client-ui-primitives`, `dsh-client-ui-dockkit`), `dsh-client-ui-session-panel`, `dsh-client-ui-plugin-manager`, `dsh-client-ui-connectors`, `dsh-client-ui-connector-account`, `dsh-client-remote-connection`, `dsh-client-ui-exec-host`, `dsh-client-ui-read-aloud`, `dsh-message-quotes`, `dsh-session-auto-resume`, `dsh-deepseek-chat-import`, 모바일 사이드바 드로어(`[data-sidebar-drawer]`), 그리고 10개 `0.3.0-rc.1` 실험적 UI 패키지(`dsh-cua`, `dsh-app-cast`, `dsh-client-ui-office-frame-forwarding`, `dsh-client-ui-slot-inspector`, `dsh-experimental-client-ui-forge`, `dsh-experimental-client-ui-stats`, `dsh-experimental-client-ui-voice-input`, `dsh-experimental-client-ui-cot-translation`, `dsh-experimental-liveshare`, `dsh-experimental-session-inspector`)의 외곽 글래스 셸을 모두 지원합니다.
- **커스텀 모델 피커 & 네이티브 슬롯 패스스루 (`src/picker.js`, `src/catalog.js`)**:
  - `conversation.input.model`의 호스트 트리거를 대체하여 공급자별 그룹, 한 줄 설명, 다국어 `model.badge` 태그, 리셀러 배율 배지(`· xN.NN`), 그리고 **선택된 모델**의 공급자에 따라 `O(days)` 경계 연산으로 실시간 계산되는 피크/오프피크 상태 칩(DeepSeek: 평일 베이징 시간 09:00–12:00 및 14:00–18:00, 2026년 중국 공휴일 제외 ≈2×; Zhipu: 평일 14:00–18:00 ≈2×; 시간표가 없는 공급자는 미표시)을 렌더링합니다.
  - 6단계 사고 강도 세그먼트 컨트롤(`Off / Low / Medium / High / Xhigh / Max`), 단일 프레임 내 수평 푸시/팝 전환(`main` / `all` / `detail`), 그리고 `conversation.input.model.options`(`{ locked, dismiss, reportFailure, openPane }`) 및 키 기반 `conversation.input.model.pane` 상세 페인의 반응형 패스스루를 지원해 네이티브 Agent Team(`TeamModeToggle` / `TeamModePane`)이 완벽하게 동작합니다.
  - 명확한 선택 피드백 수명 주기: 대기 상태에서는 호스트가 확정한 `current`만 체크 표시를 유지하고, 실패 시 재시도 가능한 오류를 안내하며, 수락 후 8초 내 투영 확인이 없으면 자동 롤백 대신 명시적 미확인 안내를 띄웁니다.
- **반응형 통합 컨텍스트 & 사용량 패널 (`src/stats.js`)**:
  - 호스트의 컨텍스트 미터와 상태 알약을 단일 컨트롤(컨텍스트 %, 턴·디코딩 속도, 총 토큰·캐시 적중률)로 통합하고, 클릭 시 3단계 버킷 분석(`시스템 프롬프트` / `도구 정의` / `대화 메시지`), 세션 타이밍, 토큰 원장을 한 패널에 보여줍니다.
  - `uiSession.current` 프로젝션을 rAF + 250 ms 스로틀 및 스칼라 비교로 구독하고, 델타 체크 `ResizeObserver`를 통해 폴링 없이 입력 카드 우측 가장자리에 정밀 정렬합니다.
- **Liquid Glass 설정 페이지 (`src/settings-section.js`, `src/host/settings.js`)**:
  - 호스트 `settings.section` 슬롯(`Liquid Glass`, `ui-skin-glass-theme`)에 등록되며 macOS 시스템 설정 스타일의 그룹형 인셋 리스트(`14px` 돌출 불투명 표면 `--lg-surface-raised`, `0.5px` 인셋 헤어라인, 고정폭 카운터 `已选 N / 4`)를 제공합니다.
  - 「工作空间」 토글(`workspaceView`), `tapdCommand` / `wecomCommand` 경로 오버라이드, 퀵 프로바이더(최대 4개), 즉시 저장되는 공급자별 모델 체크리스트(전체 선택 / 해제 / 반전)를 구성할 수 있습니다. 호스트 `configForms`가 단일 진실 공급원이며 `localStorage`는 첫 프레임 동기 미러로 작동합니다. 자세한 내용은 [docs/SETTINGS.md](docs/SETTINGS.md)를 참고하세요.
- **工作空间 워크벤치 (`src/workspace.js`, `src/host/workspace.js`)**:
  - [tapd-ai-cli](https://github.com/studyzy/tapd-ai-cli)와 [wecom-cli](https://github.com/WecomTeam/wecom-cli)를 통합한 선택형 사이드바 페이지(`lg-workspace`)로 TAPD 버그, 스토리/태스크, WeCom 할 일, 주의 항목, WeCom 문서 검색, 인라인 워크플로 상태 전이 및 담당자 재할당, 「여기서 세션 시작」 기능을 제공합니다.
  - 단일 행 통합 툴바, 데스크톱 불투명 인페이지 인스펙터(`>900px`) / 좁은 화면 모달 바텀 시트(`<=900px`), 정제된 리치 HTML 및 프록시 이미지, CLI 미설치 시 데모 모드, 원클릭 관리형 설치를 지원합니다.
  - 모든 CLI 실행은 `/dsh-glass-theme/ws/*` 하위의 9개 보안 펜스 비동기 호스트 라우트(`status`, `diag`, `open-url`, `run`, `image`, `install`, `login`, `login-state`, `login-qr`)를 통해 처리되며, 루프백 + 동일 출처 검증, 서브커맨드 화이트리스트, `shell: false`, `stdin: "ignore"`, 동시성 상한(`MAX_CLI_CONCURRENCY`), 요청 중단/해제 시 자식 프로세스 종료, `DSH_HOME` / `ctx.get("dshHomePath")` 경로 격리를 준수합니다. 자세한 내용은 [docs/WORKSPACE.md](docs/WORKSPACE.md)를 참고하세요.
- **통합 오버레이 조정 및 접근성 (`src/layers.js`, `src/client.js`)**:
  - 세션 범위 레이어 스택이 최상단 `Escape` 및 외부 클릭 라우팅, 형제 요소 전용 `inert` 모달 격리, 포커스 복원, 닫힘 시 DOM 언마운트를 일관되게 제어합니다.
  - `prefers-reduced-transparency`, `prefers-contrast: more`, `prefers-reduced-motion`, `hover: none`, 12px 뷰포트 안전 클램핑, 입력 방식 기반 포커스 링(`html[data-lg-input="keyboard"]`)에 완벽히 대응하며, `[data-slot="main"]` 내부 서드파티 플러그인 HTML도 Markdown 영역을 제외하고 일관되게 스타일링합니다.

---

## 설치 방법

빌드 산출물 `lib/`가 저장소에 포함되어 있어 별도 빌드 없이 바로 설치할 수 있습니다.

[Releases 페이지](https://github.com/Ayelsh/dsh-glass-theme/releases)에서 사전 빌드된 tarball [`dsh-glass-theme.tgz`](https://github.com/Ayelsh/dsh-glass-theme/releases/latest/download/dsh-glass-theme.tgz)를 내려받을 수 있습니다(DeepSeek Harness `>= 0.3.0-rc.1` 지원; `0.2.x` 사용자는 `0.5.4` 릴리스를 사용하세요).

1. 사용 중인 Harness 프로필(예: `~/.dsh/profiles/desktop`)의 `node_modules`에 설치하거나 복사합니다:

   ```sh
   # 릴리스 tarball로 설치
   cd ~/.dsh/profiles/desktop
   npm install https://github.com/Ayelsh/dsh-glass-theme/releases/latest/download/dsh-glass-theme.tgz --legacy-peer-deps --no-package-lock

   # 또는 로컬 저장소를 직접 복사
   cp -r . ~/.dsh/profiles/desktop/node_modules/dsh-glass-theme
   ```

2. `<profile>/package.json`의 `dsh.profile.bundles` 목록에 `"dsh-glass-theme"`을 추가합니다:

   ```json
   {
     "dsh": {
       "profile": {
         "bundles": ["dsh-glass-theme"]
       }
     }
   }
   ```

3. **DeepSeek Harness를 완전히 종료한 뒤 다시 실행합니다.** 플러그인 로스터(`cordis.patch.yml`)와 호스트 모듈(`/dsh-glass-theme/ws/*` 라우트 및 설정 스키마)은 앱 시작 시 조립됩니다. 폴더와 번들 항목을 제거하면 순정 인터페이스로 완전히 복원됩니다.

---

## 프로젝트 구조

```text
src/css/                  16개 소스 스타일시트 (코어 11개 + 지연 선택 5개)
src/client.js             이벤트 기반 마운트, 입력 모달리티 추적, 설정 어댑터, 지연 시트 트리거
src/layers.js             통합 오버레이 스택, Escape/외부 클릭 라우팅, 모달 inert 격리
src/catalog.js            모델 카탈로그: 공급자, 모델 계열, 한 줄 설명, 피크/오프피크 시간표
src/picker.js             커스텀 모델 피커 (openPane + model.pane, model.badge, 6단계 사고 강도)
src/stats.js              반응형 통합 컨텍스트·사용량 패널 (ResizeObserver + rAF/250ms 스로틀)
src/settings-section.js   Liquid Glass 설정 페이지 및 즉시 저장 모델 드릴다운
src/workspace.js          工作空间 워크벤치 (TAPD + WeCom CLI 통합)
src/host/                 7개 비동기 ESM 호스트 모듈 (DSH_HOME 경로, 보안 /ws/* CLI 실행기 및 프록시)
lib/client.js             압축 빌드 번들 (464.7 KB: 143.8 KB core.css + 지연 5개 시트 + 런타임)
lib/host/                 src/host/ 배포 사본 (7개 ESM 모듈)
locale/                   매니페스트 메타데이터 다국어 (en.json, zh.json)
icon.svg                  package.json에서 참조하는 플러그인 벡터 아이콘
tools/                    빌드, 클래스 인벤토리 추출, 정적/헤드리스 검증 및 라이브 CDP 프로브
tests/                    node:test 단위, CSS 성능 및 런타임 수명 주기 테스트 스위트
docs/                     기능 및 QA 문서 (SETTINGS.md, WORKSPACE.md, PRESENTATION-QA.md)
openspec/                 OpenSpec 사양 및 아카이브된 변경 이력
```

---

## 빌드 및 검증

```sh
node tools/build.mjs                    # CSS와 소스를 lib/client.js로 인라인 빌드 및 lib/host/ 복사
node tools/verify.mjs                   # 설치된 DSH 인벤토리 기준으로 모든 셀렉터와 data-* 훅 검증
node tools/leak.mjs                     # [class*=] 셀렉터가 타 모듈을 과매칭하지 않는지 검사
node tools/style-lifecycle-check.mjs    # 14개 시나리오로 스타일시트 마운트 수렴성·멱등성 검증
node tools/smoke.mjs                    # 스텁 DOM에서 번들 로드 및 깔끔한 해제 검증
node tools/host-check.mjs               # 호스트 Config 스키마(5개 키) 및 라우트 등록(9개 라우트) 검증
node tools/ws-check.mjs                 # 워크스페이스 호스트 라우트: 펜스, 화이트리스트, 심, 동시성, 중단
node tools/ws-render.mjs                # 워크스페이스 컴포넌트 렌더링 및 CLI 1.0 인자 검증
node tools/ws-rich-check.mjs            # 상세 패널 리치 HTML 새니타이저, 마크다운 및 이미지 프록시 검증
node tools/picker-feedback-check.mjs    # 피커 수명 주기, 사고 강도, 검색, 페인/옵션 슬롯 27개 항목 검증
node tools/interaction-check.mjs        # 헤드리스 Chrome 검증: 레이어 스택, 모달 Tab 트랩, Escape, 반응형 (22개)
node tools/ws-package-check.mjs dsh-glass-theme-0.6.0.tgz  # 패키징된 tarball 무결성 검증
npm test                                # tests/*.test.mjs 전체 단위 테스트 실행 (19개 테스트)
```

> **`verify.mjs` 인벤토리 안내:** `verify.mjs`는 설치된 DeepSeek Harness `app.asar`(DSH `0.3.0+` Rolldown 스타일시트 맵 포함)와 선택적 서드파티 플러그인에서 추출한 `../research/shipped-class-map.json`을 기준으로 검증합니다. DSH 설치 또는 업그레이드 후 아래 명령으로 재생성하세요:
>
> ```sh
> node tools/extract-inventories.mjs --asar "<install>/resources/app.asar"
> node tools/foreign-inventory.mjs --root ~/.dsh/profiles/desktop/node_modules
> ```

---

## 키보드 내비게이션 및 레이어 조정

스킨이 소유한 모든 플로팅 표면은 `src/layers.js`의 공유 코디네이터에 등록됩니다:

| 표면 | 진입 | 탐색 | 선택 / 동작 | 닫기 및 포커스 복귀 |
| --- | --- | --- | --- | --- |
| **모델 피커** | 트리거 클릭 / `Space` / `Enter` 시 검색창(`role="combobox"`) 포커스. | `ArrowDown` / `ArrowUp` / `Home` / `End`로 행 이동, `ArrowLeft` / `ArrowRight`로 사고 강도 변경. | `Enter`로 선택, `openPane`으로 상세 페인 인플레이스 전환. | `Escape`로 상세 / 「所有供应商」 페인을 먼저 닫은 뒤 메인 카드를 닫고 트리거로 포커스 복귀. 외부 클릭 시 포커스를 훔치지 않음. |
| **사용량 패널** | 도크 알약 클릭 시 다이얼로그 열림 및 숨김 제목 포커스. | `Tab` / `Shift+Tab` 자연 이동. | — | `Escape`로 닫고 사용량 알약으로 포커스 복귀; 외부 클릭 시 활성 포커스 유지. |
| **워크스페이스 프로젝트 메뉴** | 프로젝트 전환 버튼 클릭 시 비모달 메뉴 열림. | `ArrowUp` / `ArrowDown` / `Home` / `End` 또는 `Tab`. | `Enter` / `Space`로 프로젝트 전환. | `Escape` 또는 외부 클릭으로 닫고 전환 버튼으로 포커스 복귀. |
| **워크스페이스 인스펙터** | 행 클릭 시 사이드 인스펙터(`>900px` 비모달) 또는 하단 시트(`<=900px` 모달) 열림. | 데스크톱에서는 자유롭게 `Tab` 이동, 좁은 화면에서는 시트 내부로 제한 및 외부 `inert` 적용. | 인라인 동작(상태 전이, 담당자 변경, 세션 시작, ID 복사). | `Escape` 또는 닫기 버튼으로 닫고 `inert` 해제 후 호출한 행으로 포커스 복귀. |
| **워크스페이스 다이얼로그** | 행 액션 또는 「执行 CLI」로 열림. | 모달 `Tab` / `Shift+Tab` 가둠, 배경 형제 요소 `inert` 처리. | 제출 또는 확인. | `Escape` 또는 취소로 최상단 다이얼로그만 닫고 호출 버튼으로 포커스 복귀. |
| **설정 드릴다운** | 공급자 행 끝 `›` 화살표 클릭 시 모델 체크리스트로 전환. | `Tab`으로 일괄 버튼과 모델 체크박스 이동. | 클릭 / `Space`로 즉시 저장 토글. | 「‹ 供应商」 클릭 시 원래 공급자 행 컨트롤(또는 제목)로 포커스 복귀. |

---

## 설계 원칙

1. **읽기 표면은 불투명하게, 떠 있는 컨트롤만 유리로**: 스크롤되는 대화 로그와 고밀도 목록은 불투명 표면(`--lg-surface`, `--lg-surface-raised`) 위에 배치하고 미세한 방향성 빛 그라디언트로만 앰비언트 필드를 반영합니다.
2. **단일 엘리베이션 사다리, 유리 위 유리 금지**: L1 크롬(`--lg-blur-chrome`), L2 플로팅 팝오버/컴포저(`--lg-blur-popover`), L3 모달 시트(`--lg-blur-modal`)는 배경 블러를 두 겹 이상 중첩하지 않습니다.
3. **뷰포트 안전성과 입력 모달리티 정직성**: 팝오버는 12px 안전 여백 안으로 클램핑되고, 커스텀 포커스 링은 키보드 탐색 시(`html[data-lg-input="keyboard"]`)에만 표시되며, `prefers-reduced-transparency`, `prefers-contrast`, `prefers-reduced-motion`을 각각 충실히 구현합니다.
4. **취약한 와일드카드 대신 정밀 셀렉터 사용**: ARIA 역할이나 무분별한 부분 문자열 대신 `verify.mjs`와 `leak.mjs`가 검증한 DSH CSS 모듈의 정확한 클래스명을 대상으로 스타일링합니다.

---

## 라이선스

[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-red.svg)](https://github.com/the-shop/mitnc/blob/main/LICENSE)

[MITNC-1.0](LICENSE) (MIT + NO CLAUDE License, `LicenseRef-MITNC-1.0`) © 2026 Ayelsh. 모델 피커와 통합 사용량 패널은 `dsh-claude-style`(MIT, Copyright © 2026 Nwflower; [vendor/LICENSE-reference.txt](vendor/LICENSE-reference.txt) 참고)의 아이디어를 기반으로 이식 및 발전되었습니다.
