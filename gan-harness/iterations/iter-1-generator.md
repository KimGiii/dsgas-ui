# Iteration 1 — Generator

브랜드 "강철 장부(Steel Ledger)" 심화 1차 + 브라우저 프리뷰 하네스 구축.

## 1. 프리뷰 하네스 (평가 인프라 — 신규)

`gan-harness/preview/` 에 renderer를 브라우저 단독으로 띄우는 vite 엔트리 구축. 실제
`App`/`AppShell`/페이지 컴포넌트를 그대로 import(복사 없음).

- `mockApi.ts` — `window.api`(RendererApi) 전체를 인메모리 목으로 구현. 봉투는 `{ ok, data }`.
  금일현황은 **실제 계산 엔진**(`@shared/calc/dailyStatus`)으로 산출해 대여(+)·회수(−)·**부족(음수)**·0값이
  자연스럽게 섞이게 함. 품목 22종·차량 5대·매입처 9곳·오늘 판매 7행·잔고(대덕 +3 / 가스켐 −2 / 혼재).
- `main.tsx` — `?page=dashboard|sales|supplier|vehicle|master|settings|gate|guard` 로 초기 화면 선택.
  `gate`는 mock bootstrap을 `needs-setup`으로, `guard`는 `onDiskStatus`로 분리 알림을 발화해 실제 App 흐름을 태움.
- `vite.config.ts` — `root=preview` 전용, `@renderer`/`@shared` alias 해석, 포트 5183 고정.
- 프로덕션 격리: 전용 config로만 빌드, `electron.vite.config.ts`·`tsconfig.web.json`(include: `src/**`)의
  대상이 아님 → 프로덕션 산출물 불포함 확인.
- 실행법·화면표·스크린샷 명령: `gan-harness/preview/README.md`.

프로덕션 동작 불변 조건으로 진입 화면 선택을 위해 `App`/`AppShell`에 **선택적** `initialMenu` prop만 추가
(기본값 `dashboard`, 프로덕션 `main.tsx`는 prop 없이 `<App />` 렌더 → 동작 동일).

## 2. 디자인 심화 1차

### 브랜드 심볼 (신규 `BrandMark.tsx`)
- docs/04 2절의 "원형 게이지 모티프 大" 심볼을 SVG로 구현(단색 currentColor). 사이드바 워드마크(34px)와
  StartupGate 스플래시(76px)의 앱 최상위 지점에만 사용 — 기억에 남는 브랜드 순간.

### 금일현황 위계
- **매입처 잔고 카드 재설계**: 장부의 계정 카드처럼 좌측 강철 스파인 + display 수치 + 의미 문구 병기
  ("매입처 용기 3개 보유" / "우리 용기 2개 맡김" / "대차 없음"). 부호는 색 단독이 아니라 부호·문구 병기.
- **요약 바 지표 격상**: 총 재고를 display 스케일로, 전일 대비와 세로 구분선으로 위계화("하루의 답 3초").

### 표의 장인정신
- **0 값 시각적 소거**(`.is-zero` → text-sub) · **재고 부족(음수) 시맨틱 셀**(`.is-shortage` → danger 텍스트+tint,
  부호(−)·`title="재고 부족"` 병기로 색 단독 금지 충족).
- **고정 구분 열 접힘 그림자**(`--shadow-sticky-col`) — 가로 스크롤 시 sticky 열이 떠 있음을 표현.
- **행 추적 hover** — 읽기 전용 집계 표에서 21열 가로로 한 행을 따라 읽도록 brand-50 hover.

### 사이드바·게이트 마감
- 워드마크/푸터 구분선(`--color-on-dark-divider`), DB 정상 점 은은한 후광(`--color-ok-glow`, 정적),
  버전 우측 정렬.

### 상태·상호작용
- **토스트 모션**: 진입 translateY(8)+fade, 성공 체크 scale 0.6→1(docs/04 5절, transform/opacity만,
  reduced-motion에서 0ms).
- **장부 머리줄**: 페이지 헤더 하단 강철 하네스(border-bottom).
- 탭 active 눌림(scale 0.98) + 선택 상태 700 weight.

## 3. 불변 제약 준수
- 새 값은 전부 `tokens.css`에 토큰으로 추가(`--shadow-sticky-col`, `--spine`, `--color-ok-glow`,
  `--color-on-dark-divider`, `--size-balance-card` 172px로 상향). 하드코딩 없음.
- 라이트 고정 · 모션 transform/opacity·150–300ms · 17px/48px 하한 유지 · 데이터/IPC/계산 불변.

## 4. 검증 (3종 모두 통과)
- `npm test` → **29 passed (5 files)**.
- `npm run typecheck` → node·web 모두 통과.
- `npm run build` → main/preload/renderer 빌드 성공(renderer CSS 37.15kB).
- 프리뷰 스모크: 8개 `?page=` 전부 콘솔 에러 없이 렌더 확인(헤드리스 스크린샷). 금일현황 3표·부족(−4/−2)
  시맨틱 셀·0 소거·게이트 스플래시·DiskGuard 오버레이 정상.

## 5. 프리뷰 실행법
```bash
npx vite --config gan-harness/preview/vite.config.ts --port 5183
# http://localhost:5183/?page=dashboard  (sales|supplier|vehicle|master|settings|gate|guard)
```

## 변경 파일
- 신규: `gan-harness/preview/{index.html,main.tsx,mockApi.ts,vite.config.ts,README.md}`,
  `src/renderer/src/components/layout/BrandMark.tsx`
- 수정(프로덕션): `App.tsx`, `AppShell.tsx`, `Sidebar.tsx`, `gate/StartupGate.tsx`,
  `pages/DashboardPage.tsx`, `styles/{tokens,global,layout,pages}.css`
