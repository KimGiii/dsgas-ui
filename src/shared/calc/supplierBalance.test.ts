import { describe, expect, it } from 'vitest'
import { computeSupplierBalance } from './supplierBalance'

describe('computeSupplierBalance — 매입처 누적 잔고 (D-042)', () => {
  it('잔고 = Σ실병인수 − Σ공병반납 (기존 엑셀 검증 사례: 잔고 10 + 인수 11·반납 2 → 19와 동일 방향)', () => {
    const balances = computeSupplierBalance([
      { supplierId: 1, productId: 1, fullIn: 11, emptyOut: 2 }
    ])

    expect(balances.find((b) => b.supplierId === 1)?.balance).toBe(9)
  })

  it('매입처별로 여러 품목·일자 줄을 누적하고, 실병 인수가 많으면 양수(매입처 용기를 우리가 보유)가 된다', () => {
    const balances = computeSupplierBalance([
      // 대덕(1): 실병 14 인수 · 공병 11 반납 → 14 − 11 = +3 (대덕 용기 3개 보유)
      { supplierId: 1, productId: 1, fullIn: 10, emptyOut: 8 },
      { supplierId: 1, productId: 2, fullIn: 4, emptyOut: 3 },
      // 가스켐(2): 실병 2 · 공병 8 → −6 (우리 용기 6개가 가스켐에)
      { supplierId: 2, productId: 1, fullIn: 2, emptyOut: 8 }
    ])

    expect(balances.find((b) => b.supplierId === 1)?.balance).toBe(3)
    expect(balances.find((b) => b.supplierId === 2)?.balance).toBe(-6)
  })

  it('거래 원장이 비면 빈 배열', () => {
    expect(computeSupplierBalance([])).toEqual([])
  })
})
