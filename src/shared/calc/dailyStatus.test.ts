import { describe, expect, it } from 'vitest'
import { computeDailyStatus } from './dailyStatus'

describe('computeDailyStatus — 금일 재고 실병', () => {
  it('전일재고실병에 매입처 실병 인수를 더하고 금일판매를 뺀다', () => {
    const result = computeDailyStatus({
      products: [{ id: 1, name: 'O2' }],
      prevSnapshots: [{ productId: 1, fullQty: 40, emptyQty: 12, rentalQty: 5 }],
      salesLines: [],
      supplierLines: [{ productId: 1, fullIn: 5, emptyOut: 0 }]
    })

    const o2 = result.rows[0]
    expect(o2.todayFull).toBe(45) // 40 + 5 − 0
  })
})

describe('computeDailyStatus — 금일 집계(판매·회수공병)', () => {
  it('여러 거래처 판매줄의 실병 판매·공병 회수를 품목별로 합산한다', () => {
    const result = computeDailyStatus({
      products: [{ id: 1, name: 'O2' }],
      prevSnapshots: [{ productId: 1, fullQty: 40, emptyQty: 12, rentalQty: 0 }],
      salesLines: [
        { customerId: 10, productId: 1, fullOut: 3, emptyIn: 2 },
        { customerId: 11, productId: 1, fullOut: 5, emptyIn: 1 }
      ],
      supplierLines: []
    })

    const o2 = result.rows[0]
    expect(o2.soldFull).toBe(8) // 3 + 5
    expect(o2.recoveredEmpty).toBe(3) // 2 + 1
    expect(o2.todayFull).toBe(32) // 40 + 0 − 8
  })
})

describe('computeDailyStatus — 대여/회수 방향 (D-011)', () => {
  it('거래처별로 실병>공병이면 대여, 공병>실병이면 회수로 나눈다', () => {
    const result = computeDailyStatus({
      products: [{ id: 1, name: 'O2' }],
      prevSnapshots: [{ productId: 1, fullQty: 0, emptyQty: 0, rentalQty: 0 }],
      salesLines: [
        { customerId: 10, productId: 1, fullOut: 3, emptyIn: 2 }, // 순 +1 → 대여
        { customerId: 11, productId: 1, fullOut: 1, emptyIn: 4 } //  순 −3 → 회수
      ],
      supplierLines: []
    })

    const o2 = result.rows[0]
    expect(o2.rentedOut).toBe(1) // 대여: (3−2)
    expect(o2.recoveredRental).toBe(3) // 회수: (4−1)
  })

  it('같은 거래처의 같은 품목 여러 줄은 합산한 뒤 방향을 판정한다', () => {
    const result = computeDailyStatus({
      products: [{ id: 1, name: 'O2' }],
      prevSnapshots: [{ productId: 1, fullQty: 0, emptyQty: 0, rentalQty: 0 }],
      salesLines: [
        { customerId: 10, productId: 1, fullOut: 2, emptyIn: 0 },
        { customerId: 10, productId: 1, fullOut: 0, emptyIn: 5 } // 거래처 합계: 실병2 공병5 → 순 −3 회수
      ],
      supplierLines: []
    })

    const o2 = result.rows[0]
    expect(o2.rentedOut).toBe(0)
    expect(o2.recoveredRental).toBe(3)
  })
})

describe('computeDailyStatus — 금일 재고 공병 (D-012)', () => {
  it('전일공병 + 금일회수공병 − 매입처 공병 반납 합', () => {
    const result = computeDailyStatus({
      products: [{ id: 1, name: 'O2' }],
      prevSnapshots: [{ productId: 1, fullQty: 0, emptyQty: 12, rentalQty: 0 }],
      salesLines: [{ customerId: 10, productId: 1, fullOut: 0, emptyIn: 3 }],
      supplierLines: [{ productId: 1, fullIn: 0, emptyOut: 2 }]
    })

    expect(result.rows[0].todayEmpty).toBe(13) // 12 + 3 − 2
  })
})

describe('computeDailyStatus — 총 대여 재고 이월', () => {
  it('전일대여재고 + 금일대여 − 금일회수', () => {
    const result = computeDailyStatus({
      products: [{ id: 1, name: 'O2' }],
      prevSnapshots: [{ productId: 1, fullQty: 0, emptyQty: 0, rentalQty: 5 }],
      salesLines: [
        { customerId: 10, productId: 1, fullOut: 2, emptyIn: 0 }, // 대여 +2
        { customerId: 11, productId: 1, fullOut: 0, emptyIn: 1 } //  회수 1
      ],
      supplierLines: []
    })

    expect(result.rows[0].todayRental).toBe(6) // 5 + 2 − 1
  })
})

describe('computeDailyStatus — 전일/금일 총계 컬럼 (대시보드 그리드)', () => {
  it('전일 실·공·대여를 그대로 노출하고 총계는 세 값의 합', () => {
    const result = computeDailyStatus({
      products: [{ id: 1, name: 'O2' }],
      prevSnapshots: [{ productId: 1, fullQty: 40, emptyQty: 12, rentalQty: 5 }],
      salesLines: [{ customerId: 10, productId: 1, fullOut: 8, emptyIn: 6 }],
      supplierLines: [{ productId: 1, fullIn: 10, emptyOut: 4 }]
    })

    const o2 = result.rows[0]
    expect(o2.prevFull).toBe(40)
    expect(o2.prevEmpty).toBe(12)
    expect(o2.prevRental).toBe(5)
    expect(o2.prevTotal).toBe(57) // 40 + 12 + 5
    // 금일: 실병 40+10−8=42, 공병 12+6−4=14, 대여 5+2−0=7
    expect(o2.todayTotal).toBe(63) // 42 + 14 + 7
  })
})

describe('computeDailyStatus — 합계 행', () => {
  it('모든 품목 행의 각 수치 컬럼을 합산한다', () => {
    const result = computeDailyStatus({
      products: [
        { id: 1, name: 'O2' },
        { id: 2, name: 'N2' }
      ],
      prevSnapshots: [
        { productId: 1, fullQty: 40, emptyQty: 12, rentalQty: 5 },
        { productId: 2, fullQty: 20, emptyQty: 8, rentalQty: 2 }
      ],
      salesLines: [
        { customerId: 10, productId: 1, fullOut: 3, emptyIn: 1 },
        { customerId: 10, productId: 2, fullOut: 1, emptyIn: 0 }
      ],
      supplierLines: [{ productId: 1, fullIn: 5, emptyOut: 0 }]
    })

    // O2 금일실병 42, N2 금일실병 19 → 합계 61
    expect(result.totals.todayFull).toBe(61)
    expect(result.totals.soldFull).toBe(4) // 3 + 1
    expect(result.totals.prevTotal).toBe(87) // (40+12+5) + (20+8+2)
  })
})

describe('computeDailyStatus — 재고 불변식 (D-013)', () => {
  // 거래처 거래는 총재고를 바꾸지 않고(실병↔공병↔대여 이동), 총재고는 매입 유출입으로만 변한다.
  const rand = (max: number): number => Math.floor(Math.random() * max)

  it('임의의 시나리오에서 총재고 변동 = 매입 실병인수 합 − 매입 공병반납 합', () => {
    for (let iteration = 0; iteration < 300; iteration++) {
      const products = [
        { id: 1, name: 'O2' },
        { id: 2, name: 'N2' },
        { id: 3, name: 'Ar' }
      ]
      const prevSnapshots = products.map((p) => ({
        productId: p.id,
        fullQty: rand(50),
        emptyQty: rand(50),
        rentalQty: rand(20)
      }))
      const salesLines = Array.from({ length: rand(8) }, () => ({
        customerId: 10 + rand(4),
        productId: 1 + rand(3),
        fullOut: rand(10),
        emptyIn: rand(10)
      }))
      const supplierLines = Array.from({ length: rand(5) }, () => ({
        productId: 1 + rand(3),
        fullIn: rand(10),
        emptyOut: rand(10)
      }))

      const { totals } = computeDailyStatus({ products, prevSnapshots, salesLines, supplierLines })

      const supplierFullIn = supplierLines.reduce((s, l) => s + l.fullIn, 0)
      const supplierEmptyOut = supplierLines.reduce((s, l) => s + l.emptyOut, 0)

      expect(totals.todayTotal - totals.prevTotal).toBe(supplierFullIn - supplierEmptyOut)
    }
  })
})
