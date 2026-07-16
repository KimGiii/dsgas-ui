/**
 * 금일현황 계산 엔진 — 요구사항 5절(02-기초설계.md)의 수식을 순수 함수로 구현.
 * 메인/렌더러/테스트가 공유한다. 부작용·DB 접근 없음.
 */

export interface CalcProduct {
  id: number
  name: string
}

/** 전일 마감 스냅샷 — 금일 계산의 기준값 */
export interface PrevSnapshot {
  productId: number
  fullQty: number
  emptyQty: number
  rentalQty: number
}

/** 판매일지 한 줄 — 거래처·품목별 실병 판매/공병 회수 */
export interface SalesLine {
  customerId: number
  productId: number
  fullOut: number
  emptyIn: number
}

/** 매입처 현황 한 줄 — 품목별 실병 인수/공병 반납 (잔고 계산엔 매입처 구분이 필요하나 재고 집계엔 불필요) */
export interface SupplierLine {
  productId: number
  fullIn: number
  emptyOut: number
}

export interface DailyStatusInput {
  products: CalcProduct[]
  prevSnapshots: PrevSnapshot[]
  salesLines: SalesLine[]
  supplierLines: SupplierLine[]
}

export interface DailyStatusRow {
  productId: number
  productName: string
  prevFull: number // 전일 재고 실병
  prevEmpty: number // 전일 재고 공병
  prevRental: number // 전일 대여 재고
  prevTotal: number // 전일 총 재고 = 전일 실+공+대여
  soldFull: number // 금일판매 = Σ 실병 판매
  recoveredEmpty: number // 금일회수공병 = Σ 공병 회수
  rentedOut: number // 금일대여 = Σ 거래처별 max(0, 실병−공병)
  recoveredRental: number // 금일회수 = Σ 거래처별 max(0, 공병−실병)
  todayFull: number
  todayEmpty: number // 금일 재고 공병 = 전일공병 + 금일회수공병 − 매입 공병 반납
  todayRental: number // 총 대여 재고 = 전일대여 + 금일대여 − 금일회수
  todayTotal: number // 총 재고 = 금일 실+공+대여
}

/** 합계 행 — 품목 식별자를 뺀 모든 수치 컬럼 */
export type DailyStatusTotals = Omit<DailyStatusRow, 'productId' | 'productName'>

export interface DailyStatusResult {
  rows: DailyStatusRow[]
  totals: DailyStatusTotals
}

const TOTAL_COLUMNS = [
  'prevFull',
  'prevEmpty',
  'prevRental',
  'prevTotal',
  'soldFull',
  'recoveredEmpty',
  'rentedOut',
  'recoveredRental',
  'todayFull',
  'todayEmpty',
  'todayRental',
  'todayTotal'
] as const satisfies readonly (keyof DailyStatusTotals)[]

export function computeDailyStatus(input: DailyStatusInput): DailyStatusResult {
  const rows = input.products.map((product) => {
    const prev = input.prevSnapshots.find((s) => s.productId === product.id)
    const prevFull = prev?.fullQty ?? 0
    const prevEmpty = prev?.emptyQty ?? 0
    const prevRental = prev?.rentalQty ?? 0

    const soldFull = sum(input.salesLines, product.id, (l) => l.fullOut)
    const recoveredEmpty = sum(input.salesLines, product.id, (l) => l.emptyIn)
    const supplierFullIn = sum(input.supplierLines, product.id, (l) => l.fullIn)
    const supplierEmptyOut = sum(input.supplierLines, product.id, (l) => l.emptyOut)
    const { rentedOut, recoveredRental } = rentalDirection(input.salesLines, product.id)

    const todayFull = prevFull + supplierFullIn - soldFull
    const todayEmpty = prevEmpty + recoveredEmpty - supplierEmptyOut
    const todayRental = prevRental + rentedOut - recoveredRental

    return {
      productId: product.id,
      productName: product.name,
      prevFull,
      prevEmpty,
      prevRental,
      prevTotal: prevFull + prevEmpty + prevRental,
      soldFull,
      recoveredEmpty,
      rentedOut,
      recoveredRental,
      todayFull,
      todayEmpty,
      todayRental,
      todayTotal: todayFull + todayEmpty + todayRental
    }
  })

  const totals = TOTAL_COLUMNS.reduce((acc, column) => {
    acc[column] = rows.reduce((s, row) => s + row[column], 0)
    return acc
  }, {} as DailyStatusTotals)

  return { rows, totals }
}

/**
 * 대여/회수 방향(D-011) — 거래처별로 당일 실병/공병을 합산한 뒤 방향을 판정한다.
 * 실병 > 공병이면 차이만큼 대여(우리 용기가 나감), 공병 > 실병이면 차이만큼 회수.
 */
function rentalDirection(
  salesLines: SalesLine[],
  productId: number
): { rentedOut: number; recoveredRental: number } {
  const byCustomer = new Map<number, { fullOut: number; emptyIn: number }>()
  for (const line of salesLines) {
    if (line.productId !== productId) continue
    const acc = byCustomer.get(line.customerId) ?? { fullOut: 0, emptyIn: 0 }
    acc.fullOut += line.fullOut
    acc.emptyIn += line.emptyIn
    byCustomer.set(line.customerId, acc)
  }

  let rentedOut = 0
  let recoveredRental = 0
  for (const { fullOut, emptyIn } of byCustomer.values()) {
    const net = fullOut - emptyIn
    if (net > 0) rentedOut += net
    else recoveredRental += -net
  }
  return { rentedOut, recoveredRental }
}

function sum<T extends { productId: number }>(
  lines: T[],
  productId: number,
  pick: (line: T) => number
): number {
  return lines.reduce((acc, line) => (line.productId === productId ? acc + pick(line) : acc), 0)
}
