# 프리뷰 하네스 — 브라우저로 6화면 평가

Electron 없이 실제 렌더러(`src/renderer`의 App/AppShell/페이지 컴포넌트)를 브라우저에서 그대로 띄운다.
`window.api`는 `mockApi.ts`의 인메모리 목으로 주입되며, 컴포넌트는 복사하지 않는다(실화면 = 평가화면).

## 실행

프로젝트 루트에서:

```bash
npx vite --config gan-harness/preview/vite.config.ts --port 5183
```

포트는 config에도 5183으로 고정되어 있다. 브라우저에서 `http://localhost:5183/?page=dashboard`.

## 화면 선택 (`?page=`)

| 쿼리 | 화면 |
|------|------|
| `?page=dashboard` | 금일현황 (기본) |
| `?page=sales` | 판매일지 |
| `?page=supplier` | 매입처 현황 |
| `?page=vehicle` | 차량별 재고 |
| `?page=master` | 기준정보 관리 |
| `?page=settings` | 설정 |
| `?page=gate` | 시작 게이트 (StartupGate — needs-setup 스플래시) |
| `?page=guard` | DiskGuard 오버레이 (SSD 분리) |

## 헤드리스 스크린샷 예시

```bash
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  --headless=new --disable-gpu --screenshot=out.png --window-size=1440,900 \
  "http://localhost:5183/?page=dashboard"
```

## 목 데이터 요약 (`mockApi.ts`)

- 품목 22종(O2·N2·Ar…uAc·uO2), 차량 5대(창고·6916·8395·9070·1196), 매입처 9곳(대덕·가스켐 포함).
- 금일현황은 실제 계산 엔진(`@shared/calc/dailyStatus`)으로 산출 — 대여(+)·회수(−)·**부족(음수, Co2 40)**·0값 혼재.
- 매입처 잔고: 대덕 +3(용기 보유), 가스켐 −2(우리 용기 맡김), 나머지 혼재.
- 판매일지: 오늘 7행(메모 포함), 다른 날짜는 빈 목록(빈 상태).
- 차량 재고: 직전일 이월 프리필(prefilledFrom) 안내 노출.

## 격리

프리뷰 코드(`gan-harness/preview/`)는 전용 vite config로만 빌드되며, 프로덕션 `electron.vite.config.ts`·
`tsconfig.web.json`(include: `src/**`)의 대상이 아니다. 프로덕션 산출물에 포함되지 않는다.
