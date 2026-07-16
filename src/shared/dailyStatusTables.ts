import type { DailyStatusRow } from './calc/dailyStatus'

/**
 * 금일현황 표 3개의 행 구성 단일 원천 (D-032·D-036).
 * 대시보드 화면·엑셀 내보내기·인쇄가 이 정의를 공유해 구성 불일치를 차단한다.
 */

export interface StatusRowDef {
  label: string
  value: (row: DailyStatusRow) => number
}

export interface StatusTableDef {
  title: string
  rows: StatusRowDef[]
  /** 지정하면 품목별 세로 합계 행을 이 라벨로 렌더한다(전일재고=합계, 금일재고=총 재고, D-032) */
  sumLabel?: string
  /** 지정하면 각 행 우측에 전 품목 가로 합계 열을 이 라벨로 렌더한다(기존 엑셀 관행, D-044) */
  rowSumLabel?: string
}

export const DAILY_STATUS_TABLES: StatusTableDef[] = [
  {
    // 전일재고(D-026) — 세 값의 세로 합이 곧 계산식의 "총"(전일총재고, D-027)
    title: '전일재고',
    rows: [
      { label: '실병', value: (r) => r.prevFull },
      { label: '공병', value: (r) => r.prevEmpty },
      { label: '대여', value: (r) => r.prevRental }
    ],
    sumLabel: '합계'
  },
  {
    // 금일 판매·회수 — 당일 활동(파생 대여/회수 포함). 서로 다른 항목이라 세로 합계는 생략,
    // 대신 "오늘 총 몇 병"을 보는 가로 합계 열을 둔다(기존 엑셀 관행, D-044)
    title: '금일 판매·회수',
    rows: [
      { label: '판매', value: (r) => r.soldFull },
      { label: '대여', value: (r) => r.rentedOut },
      { label: '회수', value: (r) => r.recoveredRental }
    ],
    rowSumLabel: '합계'
  },
  {
    // 금일재고 — 오늘 결과 재고(D-032). 세로 합(실+공+대여)이 곧 총 재고(todayTotal)
    title: '금일재고',
    rows: [
      { label: '실병재고', value: (r) => r.todayFull },
      { label: '공병재고', value: (r) => r.todayEmpty },
      { label: '대여재고', value: (r) => r.todayRental }
    ],
    sumLabel: '총 재고'
  }
]
