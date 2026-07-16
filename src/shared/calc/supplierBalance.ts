/**
 * 매입처 누적 잔고 계산 (D-042, D-014 부호 대체) — 원장(supplier_txns)에서 항상 재계산.
 * 잔고 = Σ실병인수 − Σ공병반납. 양수(+)=매입처 용기를 우리가 보유, 음수(−)=우리 용기가 매입처에.
 * 부호 방향은 고객이 쓰던 엑셀의 "대덕가스 재고" 행과 동일(수십 년 관행).
 * 별도 잔고 테이블 없이 파생 계산해 캐시-원장 불일치를 원천 차단한다.
 */

export interface SupplierBalanceTxn {
  supplierId: number
  productId: number
  fullIn: number
  emptyOut: number
}

export interface SupplierBalance {
  supplierId: number
  balance: number
}

export function computeSupplierBalance(txns: SupplierBalanceTxn[]): SupplierBalance[] {
  const balanceBySupplier = new Map<number, number>()
  for (const txn of txns) {
    const prev = balanceBySupplier.get(txn.supplierId) ?? 0
    balanceBySupplier.set(txn.supplierId, prev + txn.fullIn - txn.emptyOut)
  }

  return [...balanceBySupplier.entries()].map(([supplierId, balance]) => ({ supplierId, balance }))
}
