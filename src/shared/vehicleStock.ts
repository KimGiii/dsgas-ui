import { z } from 'zod'
import { dateSchema } from './sales'

/** 차량별 실측 재고 공유 타입 + 저장 입력 검증 스키마 (D-034 저장 모델, D-045 일자별 기록) */

/** (차량 × 품목) 셀 하나의 실측 수량 */
export interface VehicleStockCell {
  vehicleId: number
  productId: number
  fullQty: number
  emptyQty: number
}

/**
 * 해당 날짜의 실측 재고.
 * 그 날짜에 기록이 없으면 직전 기록일 값을 이월해 돌려준다(미저장) —
 * prefilledFrom = 이월 원본 날짜, updatedAt = 해당 날짜의 실측 저장 시각(이월 상태면 null).
 */
export interface VehicleStockResponse {
  date: string
  rows: VehicleStockCell[]
  updatedAt: string | null
  prefilledFrom: string | null
}

const qtySchema = z
  .number('수량을 입력해 주세요')
  .int('수량은 정수여야 합니다')
  .min(0, '수량은 0 이상이어야 합니다')
  .max(100000, '수량이 너무 큽니다')

export const vehicleStockLineSchema = z.object({
  vehicleId: z.number().int().positive(),
  productId: z.number().int().positive(),
  fullQty: qtySchema,
  emptyQty: qtySchema
})
export type VehicleStockLine = z.input<typeof vehicleStockLineSchema>

export const vehicleStockListSchema = z.object({ date: dateSchema })

export const saveVehicleStockSchema = z.object({
  date: dateSchema,
  lines: z.array(vehicleStockLineSchema)
})
export type SaveVehicleStockInput = z.input<typeof saveVehicleStockSchema>
