import { z } from 'zod'

/** 판매일지 공유 타입 + 저장 입력 검증 스키마 (D-029) */

/** YYYY-MM-DD 문자열 (D-016: 날짜는 TEXT 저장) */
export const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, '날짜 형식이 올바르지 않습니다 (YYYY-MM-DD)')

/** DB에서 읽어온 판매 전표 한 줄 (거래처명 조인 포함) */
export interface SalesEntryRow {
  id: number
  customerId: number
  customerName: string
  productId: number
  fullOut: number
  emptyIn: number
  memo: string | null
}

const qtySchema = z
  .number('수량을 입력해 주세요')
  .int('수량은 정수여야 합니다')
  .min(0, '수량은 0 이상이어야 합니다')
  .max(100000, '수량이 너무 큽니다')

/** 저장 시 그리드에서 올라오는 한 줄 — id가 있으면 기존 행, 없으면 신규 */
export const salesDraftLineSchema = z.object({
  id: z.number().int().positive().optional(),
  customerId: z.number('거래처를 선택해 주세요').int().positive('거래처를 선택해 주세요'),
  productId: z.number('품목을 선택해 주세요').int().positive('품목을 선택해 주세요'),
  fullOut: qtySchema,
  emptyIn: qtySchema,
  memo: z.string().trim().max(200, '메모는 200자 이내로 입력해 주세요').optional()
})
export type SalesDraftLine = z.input<typeof salesDraftLineSchema>

export const saveSalesSchema = z.object({
  date: dateSchema,
  lines: z.array(salesDraftLineSchema)
})
export type SaveSalesInput = z.input<typeof saveSalesSchema>

export const salesListSchema = z.object({ date: dateSchema })
export type SalesListInput = z.infer<typeof salesListSchema>
