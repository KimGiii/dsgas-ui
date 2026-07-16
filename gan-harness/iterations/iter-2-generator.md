# Iteration 2 — Generator

iter-1 평가 6.90 FAIL 반영. 평가자 지시 8건을 우선순위순으로 전부 처리했다. 아래는 지시별 1:1 대응.

## 평가자 지시 처리 내역 (1:1)

### 1. 금일현황 위계 통합 (`DashboardPage.tsx` + `pages.css`) — D-051
- 헤더 직하에 `.today-band` 신설: **좌측** 총 재고(display)·전일 대비, **가운데** 재고 부족 danger 알림, **우측** 매입처 잔고 카드 — "하루의 답"을 한 수평 밴드로 통합.
- 잔고 카드를 PageHeader actions에서 today-band로 이동 → 헤더가 제목/날짜만 남아 **헤더~표 사이 빈 띠 제거**.
- 요약 바에서 총 재고·전일 대비 지표 제거(중복 정리), **안내 문구 + 행동(인쇄·내보내기·저장)만** 유지. (`layout.css`의 미사용 `.summary-metric*` 규칙 삭제, `.summary-bar-note` 추가)
- 부수 개선: 잔고 카드 값 색을 스파인 톤과 일치(양수 brand-700·음수 warning·0 sub) — iter-1이 지적한 "+3 뉴트럴 / −2 warning" 불일치 해소.

### 2. DiskGuard "설계된 경고" (`gate/DiskGuard.tsx` + `global.css`)
- 신규 `AlertMark.tsx`(원형 danger 느낌표, docs/04 6.7 "적 느낌표") 좌측 배치.
- `.dialog-guard`: 상단 danger 하네스(`border-top: var(--spine) solid danger`) + 층위 3 강조 그림자(`--shadow-guard`) + danger-bg 아이콘 배지.
- `.dialog-overlay-guard`: 딤을 `--color-dim-strong`(0.62)으로 강화. **문구는 그대로 유지.**

### 3. 설정 2열 복원 (`SettingsPage.tsx` + `pages.css`) — D-050
- docs/06 2026-07-13 로그의 "세로 배치(단일 열)" 사용자 지시와 docs/04 7.6 "2열"이 **충돌** 확인 → 지시대로 **반응형**으로 절충: `repeat(auto-fit, minmax(--size-settings-grid-col 420px, 1fr))` + `max-width: --size-settings-grid 864px`. 넓으면 2열, 좁으면 1열 자동 접힘.
- 카드 폭 상한으로 **라벨↔값 과다 공백 제거**(근인 해소). 엑셀 카드는 단일 행이라 `.settings-card-wide`로 2열 전체 폭.
- 근거는 D-050에 기록(두 지시 동시 충족).

### 4. 부족 시맨틱 실증 (`gan-harness/preview/mockApi.ts`)
- 판매 라인에 부족 2건 추가: Co2 40(전일 14, 판매 18 → **−4**), Ln2(전일 3, 판매 5 → **−2**).
- 금일재고 실병재고 행에 `.is-shortage`(danger 텍스트+tint) 셀 2곳이 실제 노출 + today-band 부족 알림("재고 부족 2품목 · Co2 40 −4 · Ln2 −2")에도 반영. 부호·아이콘·문구 병기로 색 단독 금지 충족.

### 5. 브랜드 심볼 강화 (`Sidebar.tsx` / `layout.css`)
- 사이드바 `BrandMark` 34 → **40px**, 48px 강철 배지(`.sidebar-mark`, `--color-on-dark-selected` 배경)에 담아 브랜드를 더 확실히 각인. brand-900 위 **단색 규율 유지**(다색 변형 없음).

### 6. 매입처 여백 처리 (`SupplierPage.tsx` + `pages.css`)
- 표 아래 **"계정 요약" 카드**(좌측 강철 스파인 + 누적 잔고 heading 스케일 + 오늘 인수·반납·변동) 배치 — 억지 카드 나열이 아니라 장부의 계정 은유로 하단 여백을 의미로 채움. 헤딩의 중복 잔고 표기는 카드로 이전.

### 7. 반복 버튼 열 정제 (`SalesJournalPage.tsx` / `MasterTable.tsx` + `global.css`)
- 판매일지 행 삭제: `삭제` 텍스트 버튼 → **휴지통 아이콘 버튼**(`.row-delete`, 신규 `IconTrash`) — 상시 옅게, hover 시 danger. `aria-label`·`title` 유지.
- 기준정보 이름 변경/사용 중지: **고스트 버튼**(`.btn-ghost`, 투명 테두리·hover에서만 강조)으로 시각 무게 하향. **라벨은 상시 노출**(완전 숨김 지양 — 40–60대 도달성).

### 8. 가로 스크롤 어포던스 (`pages.css` + 3개 페이지)
- 21종 표(금일현황·차량·매입처)를 `.grid-scroll` 래퍼로 감싸 `::after` **우측 페이드**(정적 그라디언트 surface→transparent, 폭 32px). 층위/방향 표현 전용 — 애니메이션·장식 아님(모션 규칙 무관).

## 불변 제약 준수
- 새 값은 전부 tokens.css 토큰화: `--shadow-guard`·`--color-dim-strong`·`--size-settings-grid-col`·`--size-settings-grid`. 하드코딩 hex/px 없음.
- 라이트 고정 · 모션 transform/opacity·150–300ms·reduced-motion · 17px/48px 하한 · 대비 4.5:1+ · 데이터 로직·IPC·계산 불변 · 존댓말 한국어.
- docs/04·05·06 동기화 완료(D-050·D-051, 토큰 3.2절).

## 검증 3종 (모두 통과)
- `npm test` → **29 passed (5 files)**.
- `npm run typecheck` → node·web 모두 통과.
- `npm run build` → main/preload/renderer 빌드 성공(renderer CSS 43.91kB).
- 프리뷰 스모크(헤드리스 Chrome 1440×900, 금일현황 1024×768 추가): 8개 `?page=` 전부 콘솔 에러 없이 렌더 — today-band(총 재고·부족 알림·잔고)·설정 2열·DiskGuard 경고·부족 셀·고스트 버튼·트럭 표 우측 페이드 육안 확인.

## 프리뷰 실행법
```bash
npx vite --config gan-harness/preview/vite.config.ts --port 5183
# http://localhost:5183/?page=dashboard  (sales|supplier|vehicle|master|settings|gate|guard)
```

## 변경 파일
- 신규: `src/renderer/src/components/layout/AlertMark.tsx`
- 수정(프로덕션): `pages/DashboardPage.tsx`·`SettingsPage.tsx`·`SupplierPage.tsx`·`SalesJournalPage.tsx`·`VehicleStockPage.tsx`,
  `components/layout/Sidebar.tsx`·`icons.tsx`(IconTrash), `components/master/MasterTable.tsx`, `components/gate/DiskGuard.tsx`,
  `styles/{tokens,global,layout,pages}.css`
- 수정(프리뷰): `gan-harness/preview/mockApi.ts`
- 문서: `docs/04-UIUX-디자인.md`(3.2 토큰)·`docs/05-의사결정기록.md`(D-050·D-051)·`docs/06-작업현황.md`(로그·상태)
