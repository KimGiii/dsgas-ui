import { useCallback, useEffect, useRef, useState } from 'react'
import type { Product } from '@shared/ipc'
import type { SalesDraftLine, SalesEntryRow } from '@shared/sales'
import type { SearchableCustomer } from '@shared/search/customerSearch'
import { formatKoreanDate, todayISO } from '@shared/date'
import PageHeader from '@renderer/components/layout/PageHeader'
import CustomerSearchSelect from '@renderer/components/customer/CustomerSearchSelect'
import { IconTrash } from '@renderer/components/layout/icons'
import DatePicker from '@renderer/components/ui/DatePicker'
import Toast, { useToast } from '@renderer/components/ui/Toast'
import ConfirmDialog from '@renderer/components/ui/ConfirmDialog'

/** 그리드 셀 열 식별자 — 포커스 이동(04 문서 7.2 입력 흐름)용 */
type CellCol = 'customer' | 'product' | 'fullOut' | 'emptyIn'

/** 그리드 행 — 저장 전에는 id가 없다. key는 렌더 안정용 클라이언트 식별자 */
interface SalesRow {
  key: string
  id?: number
  customerId: number | null
  customerName: string
  productId: number | null
  fullOut: number
  emptyIn: number
  memo: string
}

let rowSeq = 0
const newRow = (): SalesRow => ({
  key: `r${rowSeq++}`,
  customerId: null,
  customerName: '',
  productId: null,
  fullOut: 0,
  emptyIn: 0,
  memo: ''
})

const fromEntry = (entry: SalesEntryRow): SalesRow => ({
  key: `r${rowSeq++}`,
  id: entry.id,
  customerId: entry.customerId,
  customerName: entry.customerName,
  productId: entry.productId,
  fullOut: entry.fullOut,
  emptyIn: entry.emptyIn,
  memo: entry.memo ?? ''
})

/**
 * 판매일지 (D-029) — 자체 편집 그리드. 거래처 검색 → 품목 → 실병 판매 → 공병 회수 → 메모.
 * Enter=마지막 행에서 새 행, 저장 시 원장과 조정(신규 insert·삭제행 soft delete).
 */
export default function SalesJournalPage(): React.JSX.Element {
  const [date, setDate] = useState(todayISO())
  const [products, setProducts] = useState<Product[]>([])
  const [rows, setRows] = useState<SalesRow[]>([newRow()])
  const [isSaving, setIsSaving] = useState(false)
  const [isExporting, setIsExporting] = useState(false)
  const [focusKey, setFocusKey] = useState<string | null>(null)
  const [pendingDelete, setPendingDelete] = useState<SalesRow | null>(null)
  const { toast, showSuccess, showError, dismiss } = useToast()

  /** 셀 포커스 이동용 ref 저장소 — `${rowKey}:${col}` → 입력 요소 */
  const cellRefs = useRef(new Map<string, HTMLElement>())

  const setCellRef =
    (key: string, col: CellCol) =>
    (el: HTMLElement | null): void => {
      if (el) cellRefs.current.set(`${key}:${col}`, el)
      else cellRefs.current.delete(`${key}:${col}`)
    }

  const focusCell = (key: string, col: CellCol): void => {
    cellRefs.current.get(`${key}:${col}`)?.focus()
  }

  useEffect(() => {
    window.api.listProducts().then((items) => setProducts(items.filter((p) => p.isActive)))
  }, [])

  const loadDate = useCallback((target: string) => {
    window.api.listSales(target).then((result) => {
      if (result.ok) {
        setRows(result.data.length > 0 ? result.data.map(fromEntry) : [newRow()])
      } else {
        showError(result.error)
      }
    })
    // showError는 안정적이지 않지만 date 변경 시에만 재실행되면 충분
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    loadDate(date)
  }, [date, loadDate])

  const updateRow = (key: string, patch: Partial<SalesRow>): void => {
    setRows((prev) => prev.map((row) => (row.key === key ? { ...row, ...patch } : row)))
  }

  const removeRow = (key: string): void => {
    setRows((prev) => {
      const next = prev.filter((row) => row.key !== key)
      return next.length > 0 ? next : [newRow()]
    })
  }

  const addRow = (): void => {
    const row = newRow()
    setRows((prev) => [...prev, row])
    setFocusKey(row.key)
  }

  /** 공병/메모 셀 Enter — 다음 행 거래처로, 마지막 행이면 새 행 생성(04 문서 7.2) */
  const focusNextRow = (index: number): void => {
    const next = rows[index + 1]
    if (next) focusCell(next.key, 'customer')
    else addRow()
  }

  /** 저장된 행(id 보유)은 확인 다이얼로그 후 제거, 미저장 행은 즉시 제거(04 문서 6.7/7.2) */
  const requestRemove = (row: SalesRow): void => {
    if (row.id !== undefined) setPendingDelete(row)
    else removeRow(row.key)
  }

  const handleSave = async (): Promise<void> => {
    const lines: SalesDraftLine[] = rows
      .filter((row) => row.customerId !== null && row.productId !== null)
      .map((row) => ({
        id: row.id,
        customerId: row.customerId as number,
        productId: row.productId as number,
        fullOut: row.fullOut,
        emptyIn: row.emptyIn,
        memo: row.memo || undefined
      }))

    setIsSaving(true)
    const result = await window.api.saveSales({ date, lines })
    setIsSaving(false)

    if (result.ok) {
      setRows(result.data.length > 0 ? result.data.map(fromEntry) : [newRow()])
      showSuccess('판매일지를 저장했습니다')
    } else {
      showError(result.error)
    }
  }

  /** 엑셀 내보내기(D-036) — 저장 다이얼로그 취소는 조용히 지나간다(오류 아님) */
  const handleExport = async (): Promise<void> => {
    setIsExporting(true)
    const result = await window.api.exportSalesExcel(date)
    setIsExporting(false)

    if (!result.ok) showError(result.error)
    else if (!result.data.canceled) showSuccess(`엑셀 파일을 저장했습니다 — ${result.data.filePath}`)
  }

  // 키보드 단축키(D-037): Ctrl/Cmd+P 인쇄
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if ((event.ctrlKey || event.metaKey) && event.key === 'p') {
        event.preventDefault()
        window.print()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const totalFull = rows.reduce((s, r) => s + r.fullOut, 0)
  const totalEmpty = rows.reduce((s, r) => s + r.emptyIn, 0)

  return (
    <>
      <div className="content-scroll">
        <PageHeader
          title="판매일지"
          subtitle="거래처별 실병 판매·공병 회수를 입력합니다"
          actions={
            <>
              <div className="date-nav">
                <DatePicker value={date} onChange={setDate} />
                <button type="button" className="btn" onClick={() => setDate(todayISO())}>
                  오늘
                </button>
              </div>
              <button type="button" className="btn" onClick={() => window.print()}>
                인쇄
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => void handleExport()}
                disabled={isExporting}
              >
                {isExporting ? '내보내는 중…' : '내보내기'}
              </button>
            </>
          }
        />

        {/* 인쇄 전용 날짜 줄 — 화면의 날짜는 인쇄 시 숨겨지는 날짜 이동 도구에만 있다(D-037) */}
        <p className="print-date">{formatKoreanDate(date)}</p>

        <section className="page-section">
          <div className="card grid-card sales-grid-card">
            <table className="data-table sales-grid">
              <thead>
                <tr>
                  <th className="col-fit">#</th>
                  <th className="col-customer">거래처</th>
                  <th className="col-product">품목</th>
                  <th className="col-qty">실병 판매</th>
                  <th className="col-qty">공병 회수</th>
                  <th className="col-memo">메모</th>
                  <th className="col-fit col-action" aria-label="삭제" />
                </tr>
              </thead>
              <tbody>
                {rows.map((row, index) => (
                  <tr key={row.key}>
                    <td className="col-fit num">{index + 1}</td>
                    <td className="col-customer">
                      <CustomerSearchSelect
                        value={
                          row.customerId !== null
                            ? { customerId: row.customerId, customerName: row.customerName }
                            : null
                        }
                        autoFocus={row.key === focusKey}
                        inputRef={setCellRef(row.key, 'customer')}
                        onSelect={(customer: SearchableCustomer) =>
                          updateRow(row.key, {
                            customerId: customer.id,
                            customerName: customer.name
                          })
                        }
                        onCommit={() => focusCell(row.key, 'product')}
                      />
                    </td>
                    <td className="col-product">
                      <select
                        ref={setCellRef(row.key, 'product')}
                        className="input"
                        value={row.productId ?? ''}
                        aria-label="품목"
                        onChange={(e) =>
                          updateRow(row.key, {
                            productId: e.target.value ? Number(e.target.value) : null
                          })
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault()
                            focusCell(row.key, 'fullOut')
                          }
                        }}
                      >
                        <option value="">품목 선택</option>
                        {products.map((product) => (
                          <option key={product.id} value={product.id}>
                            {product.name}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="col-qty">
                      <input
                        ref={setCellRef(row.key, 'fullOut')}
                        className="input num-input"
                        inputMode="numeric"
                        aria-label="실병 판매"
                        value={row.fullOut === 0 ? '' : row.fullOut}
                        onChange={(e) =>
                          updateRow(row.key, { fullOut: parseQty(e.target.value) })
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') focusCell(row.key, 'emptyIn')
                        }}
                      />
                    </td>
                    <td className="col-qty">
                      <input
                        ref={setCellRef(row.key, 'emptyIn')}
                        className="input num-input"
                        inputMode="numeric"
                        aria-label="공병 회수"
                        value={row.emptyIn === 0 ? '' : row.emptyIn}
                        onChange={(e) =>
                          updateRow(row.key, { emptyIn: parseQty(e.target.value) })
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') focusNextRow(index)
                        }}
                      />
                    </td>
                    <td className="col-memo">
                      <input
                        className="input"
                        aria-label="메모"
                        value={row.memo}
                        onChange={(e) => updateRow(row.key, { memo: e.target.value })}
                        onKeyDown={(e) => {
                          if (e.nativeEvent.isComposing) return
                          if (e.key === 'Enter') focusNextRow(index)
                        }}
                      />
                    </td>
                    <td className="col-fit col-action">
                      <button
                        type="button"
                        className="row-delete"
                        aria-label={`${index + 1}행 삭제`}
                        title="이 행 삭제"
                        onClick={() => requestRemove(row)}
                      >
                        <IconTrash size={20} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="grid-add-row">
              <button type="button" className="btn" onClick={addRow}>
                추가
              </button>
            </div>
          </div>
        </section>
      </div>

      <footer className="summary-bar">
        <div className="summary-bar-stats">
          <span className="text-sub">오늘 판매 실병</span>
          <strong className="num">{totalFull}</strong>
          <span className="text-sub">회수 공병</span>
          <strong className="num">{totalEmpty}</strong>
        </div>
        <div className="summary-bar-actions">
          <button
            type="button"
            className="btn btn-save"
            onClick={() => void handleSave()}
            disabled={isSaving}
          >
            {isSaving ? '저장 중…' : '저장'}
          </button>
        </div>
      </footer>

      {pendingDelete && (
        <ConfirmDialog
          title="판매 기록 삭제"
          message={[
            `'${pendingDelete.customerName}' 판매 기록을 삭제할까요?`,
            '저장을 누르면 장부에서 삭제됩니다.'
          ]}
          confirmLabel="삭제"
          onConfirm={() => {
            removeRow(pendingDelete.key)
            setPendingDelete(null)
          }}
          onCancel={() => setPendingDelete(null)}
        />
      )}

      <Toast toast={toast} onDismiss={dismiss} />
    </>
  )
}

/** 입력 문자열을 0 이상 정수로 — 빈칸·비수치는 0 */
function parseQty(value: string): number {
  const parsed = parseInt(value.replace(/[^0-9]/g, ''), 10)
  return Number.isNaN(parsed) ? 0 : parsed
}
