import { z } from 'zod'
import { dateSchema, type SalesEntryRow } from './sales'
import type { DailyStatusResponse } from './dailyStatus'
import { formatKoreanDate } from './date'
import { DAILY_STATUS_TABLES } from './dailyStatusTables'

/**
 * 엑셀 내보내기 (D-036) — IPC 스키마 + 시트 행 구성 순수 함수.
 * exceljs 의존 없음 — 메인 프로세스가 이 행 데이터를 워크북으로 변환한다.
 */

export const exportExcelSchema = z.object({ date: dateSchema })
export type ExportExcelInput = z.infer<typeof exportExcelSchema>

/** 저장 다이얼로그 취소는 오류가 아니다 — canceled=true, filePath=null */
export interface ExportExcelResult {
  canceled: boolean
  filePath: string | null
}

export type SheetCell = string | number

/** 시트 내용 + 강조(굵게) 행 인덱스(0부터) — 제목·헤더·합계 행 */
export interface SheetData {
  rows: SheetCell[][]
  emphasizedRows: number[]
}

/** 금일현황 시트 — 화면(D-032)과 동일하게 표 3블록을 세로로 쌓는다. 열=품목 */
export function buildDailyStatusSheetRows(status: DailyStatusResponse): SheetData {
  const rows: SheetCell[][] = []
  const emphasizedRows: number[] = []
  const pushEmphasized = (row: SheetCell[]): void => {
    emphasizedRows.push(rows.length)
    rows.push(row)
  }

  pushEmphasized([`금일현황 ${formatKoreanDate(status.date)}`])

  const productNames = status.rows.map((r) => r.productName)
  for (const table of DAILY_STATUS_TABLES) {
    rows.push([])
    pushEmphasized([table.title])
    pushEmphasized(['구분', ...productNames, ...(table.rowSumLabel ? [table.rowSumLabel] : [])])
    for (const rowDef of table.rows) {
      const values = status.rows.map((r) => rowDef.value(r))
      const rowSum = table.rowSumLabel ? [values.reduce((sum, v) => sum + v, 0)] : []
      rows.push([rowDef.label, ...values, ...rowSum])
    }
    if (table.sumLabel) {
      pushEmphasized([
        table.sumLabel,
        ...status.rows.map((r) => table.rows.reduce((sum, rowDef) => sum + rowDef.value(r), 0))
      ])
    }
  }

  return { rows, emphasizedRows }
}

/** 판매일지 시트 — 화면 그리드와 동일 열(#·거래처·품목·실병 판매·공병 회수·메모) + 합계 행 */
export function buildSalesSheetRows(
  date: string,
  entries: SalesEntryRow[],
  productNameById: ReadonlyMap<number, string>
): SheetData {
  const rows: SheetCell[][] = []
  const emphasizedRows: number[] = []
  const pushEmphasized = (row: SheetCell[]): void => {
    emphasizedRows.push(rows.length)
    rows.push(row)
  }

  pushEmphasized([`판매일지 ${formatKoreanDate(date)}`])
  rows.push([])
  pushEmphasized(['#', '거래처', '품목', '실병 판매', '공병 회수', '메모'])

  for (const [index, entry] of entries.entries()) {
    rows.push([
      index + 1,
      entry.customerName,
      productNameById.get(entry.productId) ?? '',
      entry.fullOut,
      entry.emptyIn,
      entry.memo ?? ''
    ])
  }

  const totalFull = entries.reduce((sum, e) => sum + e.fullOut, 0)
  const totalEmpty = entries.reduce((sum, e) => sum + e.emptyIn, 0)
  pushEmphasized(['합계', '', '', totalFull, totalEmpty, ''])

  return { rows, emphasizedRows }
}
