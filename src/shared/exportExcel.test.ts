import { describe, expect, it } from 'vitest'
import type { DailyStatusResponse } from './dailyStatus'
import type { SalesEntryRow } from './sales'
import { buildDailyStatusSheetRows, buildSalesSheetRows } from './exportExcel'

/** 두 품목·수치가 전부 다른 상태 응답 — 시트 셀이 올바른 원천 값을 집는지 구분 가능하게 */
const STATUS: DailyStatusResponse = {
  date: '2026-07-07',
  isClosed: false,
  rows: [
    {
      productId: 1,
      productName: 'O2',
      prevFull: 40,
      prevEmpty: 12,
      prevRental: 5,
      prevTotal: 57,
      soldFull: 8,
      recoveredEmpty: 2,
      rentedOut: 2,
      recoveredRental: 1,
      todayFull: 32,
      todayEmpty: 14,
      todayRental: 6,
      todayTotal: 52
    },
    {
      productId: 2,
      productName: 'N2',
      prevFull: 22,
      prevEmpty: 8,
      prevRental: 3,
      prevTotal: 33,
      soldFull: 2,
      recoveredEmpty: 1,
      rentedOut: 0,
      recoveredRental: 1,
      todayFull: 20,
      todayEmpty: 9,
      todayRental: 2,
      todayTotal: 31
    }
  ],
  totals: {
    prevFull: 62,
    prevEmpty: 20,
    prevRental: 8,
    prevTotal: 90,
    soldFull: 10,
    recoveredEmpty: 3,
    rentedOut: 2,
    recoveredRental: 2,
    todayFull: 52,
    todayEmpty: 23,
    todayRental: 8,
    todayTotal: 83
  }
}

describe('buildDailyStatusSheetRows — 금일현황 시트 (D-036, 화면 표 3개와 동일 구성)', () => {
  it('제목 → 전일재고·금일 판매·회수·금일재고 3블록을 화면(D-032)과 같은 행 구성으로 만든다', () => {
    const sheet = buildDailyStatusSheetRows(STATUS)

    expect(sheet.rows).toEqual([
      ['금일현황 2026-07-07 (화)'],
      [],
      ['전일재고'],
      ['구분', 'O2', 'N2'],
      ['실병', 40, 22],
      ['공병', 12, 8],
      ['대여', 5, 3],
      ['합계', 57, 33],
      [],
      ['금일 판매·회수'],
      ['구분', 'O2', 'N2', '합계'],
      ['판매', 8, 2, 10],
      ['대여', 2, 0, 2],
      ['회수', 1, 1, 2],
      [],
      ['금일재고'],
      ['구분', 'O2', 'N2'],
      ['실병재고', 32, 20],
      ['공병재고', 14, 9],
      ['대여재고', 6, 2],
      ['총 재고', 52, 31]
    ])
  })

  it('강조 행 = 제목·블록 제목·헤더·합계 행 (금일 판매·회수 블록은 세로 합계 없이 가로 합계 열만, D-032·D-044)', () => {
    const sheet = buildDailyStatusSheetRows(STATUS)

    const emphasized = sheet.emphasizedRows.map((i) => sheet.rows[i][0])
    expect(emphasized).toEqual([
      '금일현황 2026-07-07 (화)',
      '전일재고',
      '구분',
      '합계',
      '금일 판매·회수',
      '구분',
      '금일재고',
      '구분',
      '총 재고'
    ])
  })
})

describe('buildSalesSheetRows — 판매일지 시트 (D-036, 화면 그리드와 동일 열)', () => {
  const entries: SalesEntryRow[] = [
    {
      id: 10,
      customerId: 1,
      customerName: '한빛용접',
      productId: 1,
      fullOut: 3,
      emptyIn: 2,
      memo: '오전 배송'
    },
    { id: 11, customerId: 2, customerName: '대전조선', productId: 2, fullOut: 1, emptyIn: 0, memo: null }
  ]
  const productNames = new Map([
    [1, 'O2'],
    [2, 'Ar']
  ])

  it('제목·헤더·행 번호·품목명 매핑·합계(실병/공병 세로 합)를 만든다', () => {
    const sheet = buildSalesSheetRows('2026-07-07', entries, productNames)

    expect(sheet.rows).toEqual([
      ['판매일지 2026-07-07 (화)'],
      [],
      ['#', '거래처', '품목', '실병 판매', '공병 회수', '메모'],
      [1, '한빛용접', 'O2', 3, 2, '오전 배송'],
      [2, '대전조선', 'Ar', 1, 0, ''],
      ['합계', '', '', 4, 2, '']
    ])
    expect(sheet.emphasizedRows.map((i) => sheet.rows[i][0])).toEqual([
      '판매일지 2026-07-07 (화)',
      '#',
      '합계'
    ])
  })

  it('기록이 없는 날짜도 제목·헤더·합계 0 구조를 유지한다 (빈 시트 방지)', () => {
    const sheet = buildSalesSheetRows('2026-07-07', [], productNames)

    expect(sheet.rows).toEqual([
      ['판매일지 2026-07-07 (화)'],
      [],
      ['#', '거래처', '품목', '실병 판매', '공병 회수', '메모'],
      ['합계', '', '', 0, 0, '']
    ])
  })
})
