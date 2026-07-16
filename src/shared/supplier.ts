import { z } from 'zod'
import { dateSchema } from './sales'

/** 매입처 현황 공유 타입 + 저장 입력 검증 스키마 (D-029) */

/** 특정 날짜·매입처의 품목별 인수/반납 수량 (없으면 0) */
export interface SupplierTxnRow {
  productId: number
  fullIn: number
  emptyOut: number
}

/** 매입처 누적 잔고 (D-042: Σ실병인수 − Σ공병반납, 양수=매입처 용기 보유) */
export interface SupplierBalanceRow {
  supplierId: number
  balance: number
}

const qtySchema = z
  .number('수량을 입력해 주세요')
  .int('수량은 정수여야 합니다')
  .min(0, '수량은 0 이상이어야 합니다')
  .max(100000, '수량이 너무 큽니다')

export const supplierTxnLineSchema = z.object({
  productId: z.number().int().positive(),
  fullIn: qtySchema,
  emptyOut: qtySchema
})
export type SupplierTxnLine = z.input<typeof supplierTxnLineSchema>

export const saveSupplierSchema = z.object({
  date: dateSchema,
  supplierId: z.number('매입처를 선택해 주세요').int().positive('매입처를 선택해 주세요'),
  lines: z.array(supplierTxnLineSchema)
})
export type SaveSupplierInput = z.input<typeof saveSupplierSchema>

export const supplierTxnListSchema = z.object({
  date: dateSchema,
  supplierId: z.number().int().positive()
})
export type SupplierTxnListInput = z.infer<typeof supplierTxnListSchema>
