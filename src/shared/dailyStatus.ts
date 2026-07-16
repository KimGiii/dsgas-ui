import { z } from 'zod'
import { dateSchema } from './sales'
import type { DailyStatusResult } from './calc/dailyStatus'

/** 금일현황 IPC 스키마 + 응답 타입 (D-031) — 계산은 src/shared/calc/dailyStatus.ts 순수 함수가 담당 */

export const dailyStatusQuerySchema = z.object({ date: dateSchema })
export type DailyStatusQuery = z.infer<typeof dailyStatusQuerySchema>

export interface DailyStatusResponse extends DailyStatusResult {
  date: string
  /** true = 날짜 경과로 확정된 마감, false = 당일 수시 저장 상태 또는 저장 이력 없음 */
  isClosed: boolean
}
