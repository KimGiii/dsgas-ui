import { useCallback, useEffect, useRef, useState } from 'react'
import type { Product } from '@shared/ipc'
import type { SupplierRow } from '@shared/master'
import type { SupplierTxnLine } from '@shared/supplier'
import { todayISO } from '@shared/date'
import PageHeader from '@renderer/components/layout/PageHeader'
import DatePicker from '@renderer/components/ui/DatePicker'
import Toast, { useToast } from '@renderer/components/ui/Toast'

interface Qty {
  fullIn: number
  emptyOut: number
}

/** 그리드 행(=입력 필드) — 세로 이동의 두 단계 */
type CellRow = 'fullIn' | 'emptyOut'

/** 빠른입력 줄의 칸 — 품목 → 실병 → 공병 순으로 Enter가 흐른다 */
type EntryField = 'product' | 'fullIn' | 'emptyOut'

/** 빠른입력이 표의 어느 칸을 바꿨는지 보여주는 시간 */
const FLASH_MS = 1200

/**
 * 매입처 현황 (D-029) — 매입처 탭 × 품목별 실병 인수/공병 입력 + 누적 잔고(D-042).
 * 저장 시 (날짜×매입처×품목) 단위로 조정: 0이면 soft delete, 아니면 upsert.
 *
 * 입력은 두 갈래(D-065): 품목을 고르고 수량을 넣는 빠른입력 줄(판매일지와 같은 흐름)과, 표 셀 직접 수정.
 * 빠른입력은 표의 해당 칸을 바로 덮어쓰고 자기 자신은 비워진다 — 입력 기록은 표 하나로만 남는다.
 */
export default function SupplierPage(): React.JSX.Element {
  const [date, setDate] = useState(todayISO())
  const [suppliers, setSuppliers] = useState<SupplierRow[]>([])
  const [activeSupplierId, setActiveSupplierId] = useState<number | null>(null)
  const [products, setProducts] = useState<Product[]>([])
  const [qtyByProduct, setQtyByProduct] = useState<Record<number, Qty>>({})
  const [balance, setBalance] = useState<number>(0)
  const [isSaving, setIsSaving] = useState(false)
  const { toast, showSuccess, showError, dismiss } = useToast()

  /** 빠른입력 줄의 값 — 표에 반영하면 비워진다 */
  const [entryProductId, setEntryProductId] = useState<number | null>(null)
  const [entryFullIn, setEntryFullIn] = useState('')
  const [entryEmptyOut, setEntryEmptyOut] = useState('')
  /** 방금 반영한 품목 — 표에서 어느 칸이 바뀌었는지 잠깐 보여준다 */
  const [flashProductId, setFlashProductId] = useState<number | null>(null)

  const entryRefs = useRef(new Map<EntryField, HTMLElement>())
  const setEntryRef =
    (field: EntryField) =>
    (el: HTMLElement | null): void => {
      if (el) entryRefs.current.set(field, el)
      else entryRefs.current.delete(field)
    }
  const focusEntry = (field: EntryField): void => entryRefs.current.get(field)?.focus()

  /** 셀 포커스 이동용 ref 저장소 — `${productId}:${row}` → 입력 요소 (판매일지와 같은 관용구) */
  const cellRefs = useRef(new Map<string, HTMLInputElement>())

  const setCellRef =
    (productId: number, row: CellRow) =>
    (el: HTMLInputElement | null): void => {
      if (el) cellRefs.current.set(`${productId}:${row}`, el)
      else cellRefs.current.delete(`${productId}:${row}`)
    }

  const focusCell = (productId: number | undefined, row: CellRow): void => {
    if (productId === undefined) return
    cellRefs.current.get(`${productId}:${row}`)?.focus()
  }

  useEffect(() => {
    window.api.listProducts().then((items) => setProducts(items.filter((p) => p.isActive)))
    window.api.listMaster('supplier').then((result) => {
      if (!result.ok) return showError(result.error)
      const active = result.data.filter((s) => s.isActive)
      setSuppliers(active)
      if (active.length > 0) setActiveSupplierId((prev) => prev ?? active[0].id)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const loadBalance = useCallback((supplierId: number) => {
    window.api.listSupplierBalances().then((result) => {
      if (!result.ok) return
      setBalance(result.data.find((b) => b.supplierId === supplierId)?.balance ?? 0)
    })
  }, [])

  useEffect(() => {
    if (activeSupplierId === null) return
    window.api.listSupplierTxns(date, activeSupplierId).then((result) => {
      if (!result.ok) return showError(result.error)
      const map: Record<number, Qty> = {}
      for (const row of result.data) map[row.productId] = { fullIn: row.fullIn, emptyOut: row.emptyOut }
      setQtyByProduct(map)
    })
    loadBalance(activeSupplierId)
    resetEntry()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, activeSupplierId, loadBalance])

  /**
   * 엑셀식 셀 이동(04 문서 6.2) — Enter=아래, 방향키=사방. Tab=오른쪽은 DOM 순서가 이미 그렇게 동작한다.
   * 공병 에서 Enter는 다음 품목의 실병 인수로(지그재그) — 매입 입력이 품목별 실병·공병 한 쌍씩 진행되기 때문.
   * ←→는 **캐럿이 끝에 닿았을 때만** 셀을 옮긴다 — 두 자리 수 중간 수정을 방해하지 않으려고.
   */
  const handleCellKeyDown = (
    event: React.KeyboardEvent<HTMLInputElement>,
    index: number,
    row: CellRow
  ): void => {
    const input = event.currentTarget
    const prevProduct = products[index - 1]?.id
    const nextProduct = products[index + 1]?.id
    const thisProduct = products[index].id

    switch (event.key) {
      case 'Enter':
        event.preventDefault()
        if (row === 'fullIn') focusCell(thisProduct, 'emptyOut')
        else focusCell(nextProduct, 'fullIn')
        break
      case 'ArrowDown':
        event.preventDefault()
        if (row === 'fullIn') focusCell(thisProduct, 'emptyOut')
        break
      case 'ArrowUp':
        event.preventDefault()
        if (row === 'emptyOut') focusCell(thisProduct, 'fullIn')
        break
      case 'ArrowRight':
        if (input.selectionStart === input.value.length) {
          event.preventDefault()
          focusCell(nextProduct, row)
        }
        break
      case 'ArrowLeft':
        if (input.selectionStart === 0) {
          event.preventDefault()
          focusCell(prevProduct, row)
        }
        break
    }
  }

  const setQty = (productId: number, patch: Partial<Qty>): void => {
    setQtyByProduct((prev) => {
      const current = prev[productId] ?? { fullIn: 0, emptyOut: 0 }
      return { ...prev, [productId]: { ...current, ...patch } }
    })
  }

  const resetEntry = (): void => {
    setEntryProductId(null)
    setEntryFullIn('')
    setEntryEmptyOut('')
  }

  /** 품목을 고르면 표에 이미 있는 값을 끌어온다 — 빠른입력이 '그 품목 줄 고쳐쓰기'로 읽히도록 */
  const selectEntryProduct = (productId: number | null): void => {
    setEntryProductId(productId)
    const qty = productId !== null ? qtyByProduct[productId] : undefined
    setEntryFullIn(qty && qty.fullIn > 0 ? String(qty.fullIn) : '')
    setEntryEmptyOut(qty && qty.emptyOut > 0 ? String(qty.emptyOut) : '')
  }

  /** 빠른입력을 표에 덮어쓴다. 저장은 하지 않는다 — 저장 버튼이 그대로 하나의 관문이다 */
  const commitEntry = (): void => {
    if (entryProductId === null) {
      focusEntry('product')
      return
    }
    setQtyByProduct((prev) => ({
      ...prev,
      [entryProductId]: { fullIn: parseQty(entryFullIn), emptyOut: parseQty(entryEmptyOut) }
    }))
    setFlashProductId(entryProductId)
    resetEntry()
    focusEntry('product')
  }

  // 반영 표시는 잠깐만 — 다음 반영이 오면 타이머를 다시 건다
  useEffect(() => {
    if (flashProductId === null) return
    const timer = setTimeout(() => setFlashProductId(null), FLASH_MS)
    return () => clearTimeout(timer)
  }, [flashProductId])

  const handleSave = async (): Promise<void> => {
    if (activeSupplierId === null) return
    const lines: SupplierTxnLine[] = products.map((product) => {
      const qty = qtyByProduct[product.id] ?? { fullIn: 0, emptyOut: 0 }
      return { productId: product.id, fullIn: qty.fullIn, emptyOut: qty.emptyOut }
    })

    setIsSaving(true)
    const result = await window.api.saveSupplierTxns({ date, supplierId: activeSupplierId, lines })
    setIsSaving(false)

    if (result.ok) {
      const map: Record<number, Qty> = {}
      for (const row of result.data) map[row.productId] = { fullIn: row.fullIn, emptyOut: row.emptyOut }
      setQtyByProduct(map)
      loadBalance(activeSupplierId)
      showSuccess('매입처 현황을 저장했습니다')
    } else {
      showError(result.error)
    }
  }

  // 진입·매입처 전환 시 빠른입력 품목 칸에 커서 — 바로 입력을 시작할 수 있게(D-059, D-065)
  useEffect(() => {
    if (activeSupplierId === null || products.length === 0) return
    focusEntry('product')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSupplierId, products.length])

  // 키보드 단축키 — Ctrl/Cmd+S 저장 (금일현황·판매일지와 동일 관용구)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if ((event.ctrlKey || event.metaKey) && event.key === 's') {
        event.preventDefault()
        void handleSave()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
    // handleSave는 날짜·매입처·입력값이 바뀔 때 새 클로저가 필요하다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, activeSupplierId, qtyByProduct, products])

  const totalIn = products.reduce((s, p) => s + (qtyByProduct[p.id]?.fullIn ?? 0), 0)
  const totalOut = products.reduce((s, p) => s + (qtyByProduct[p.id]?.emptyOut ?? 0), 0)

  return (
    <>
      <div className="content-scroll">
        <PageHeader
          title="매입처 현황"
          subtitle="매입처별 실병 인수·공병 출고을 입력합니다"
          actions={
            <div className="date-nav">
              <DatePicker value={date} onChange={setDate} />
              <button type="button" className="btn" onClick={() => setDate(todayISO())}>
                오늘
              </button>
            </div>
          }
        />

        <div className="tab-list" role="tablist" aria-label="매입처 선택">
          {suppliers.map((supplier) => (
            <button
              key={supplier.id}
              type="button"
              role="tab"
              className="tab"
              aria-selected={activeSupplierId === supplier.id}
              onClick={() => setActiveSupplierId(supplier.id)}
            >
              {supplier.name}
            </button>
          ))}
        </div>

        {/* 표 위 제목·계정 카드 없음(D-059) — 매입처명은 선택된 탭이, 계정 수치(누적 잔고·오늘 인수/출고/변동)는
            하단 고정 요약 바가 이미 말한다. 화면은 입력 그리드 하나에 집중한다. */}
        <section className="page-section">
          {/* 빠른입력(D-065) — 품목을 고르고 수량만 넣으면 아래 표의 그 칸이 바뀐다. 여기엔 아무것도 쌓이지 않는다 */}
          <div className="card entry-card">
            <div className="quick-entry" role="group" aria-label="품목 빠른입력">
              <label className="quick-entry-field">
                <span className="text-sm text-sub">품목</span>
                <select
                  ref={setEntryRef('product')}
                  className="input"
                  aria-label="빠른입력 품목"
                  value={entryProductId ?? ''}
                  disabled={activeSupplierId === null}
                  onChange={(e) => selectEntryProduct(e.target.value ? Number(e.target.value) : null)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      focusEntry('fullIn')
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
              </label>
              <label className="quick-entry-field">
                <span className="text-sm text-sub">실병 인수</span>
                <input
                  ref={setEntryRef('fullIn')}
                  className="input num-input"
                  inputMode="numeric"
                  aria-label="빠른입력 실병 인수"
                  value={entryFullIn}
                  disabled={entryProductId === null}
                  onChange={(e) => setEntryFullIn(e.target.value.replace(/[^0-9]/g, ''))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      focusEntry('emptyOut')
                    }
                  }}
                />
              </label>
              <label className="quick-entry-field">
                <span className="text-sm text-sub">공병 출고</span>
                <input
                  ref={setEntryRef('emptyOut')}
                  className="input num-input"
                  inputMode="numeric"
                  aria-label="빠른입력 공병 출고"
                  value={entryEmptyOut}
                  disabled={entryProductId === null}
                  onChange={(e) => setEntryEmptyOut(e.target.value.replace(/[^0-9]/g, ''))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      commitEntry()
                    }
                  }}
                />
              </label>
              <button
                type="button"
                className="btn"
                disabled={entryProductId === null}
                onClick={commitEntry}
              >
                추가
              </button>
              <span className="text-sm text-sub quick-entry-hint">
                품목을 선택하고 Enter를 누르면 아래 현황에 업데이트됩니다.
              </span>
            </div>
          </div>

          <div className="card grid-card">
            {/* 금일현황과 동일하게 품목을 가로(열)로, 행=실병 인수/공병 출고 (D-030) */}
            <table className="data-table stock-table supplier-grid-h">
              <thead>
                <tr>
                  <th className="col-label">구분</th>
                  {products.map((product) => (
                    <th key={product.id} className="col-item">
                      {product.name}
                    </th>
                  ))}
                  {/* 전 품목 가로 합계 — 기존 엑셀 관행(D-044) */}
                  <th className="col-item col-rowsum">합계</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="col-label">실병 인수</td>
                  {products.map((product, index) => {
                    const qty = qtyByProduct[product.id] ?? { fullIn: 0, emptyOut: 0 }
                    return (
                      <td
                        key={product.id}
                        className={`col-item${flashProductId === product.id ? ' is-flashed' : ''}`}
                      >
                        <input
                          ref={setCellRef(product.id, 'fullIn')}
                          className="input num-input"
                          inputMode="numeric"
                          aria-label={`${product.name} 실병 인수`}
                          value={qty.fullIn === 0 ? '' : qty.fullIn}
                          onChange={(e) => setQty(product.id, { fullIn: parseQty(e.target.value) })}
                          onKeyDown={(e) => handleCellKeyDown(e, index, 'fullIn')}
                        />
                      </td>
                    )
                  })}
                  <td className="num col-rowsum">{totalIn}</td>
                </tr>
                <tr>
                  <td className="col-label">공병 출고</td>
                  {products.map((product, index) => {
                    const qty = qtyByProduct[product.id] ?? { fullIn: 0, emptyOut: 0 }
                    return (
                      <td
                        key={product.id}
                        className={`col-item${flashProductId === product.id ? ' is-flashed' : ''}`}
                      >
                        <input
                          ref={setCellRef(product.id, 'emptyOut')}
                          className="input num-input"
                          inputMode="numeric"
                          aria-label={`${product.name} 공병 출고`}
                          value={qty.emptyOut === 0 ? '' : qty.emptyOut}
                          onChange={(e) => setQty(product.id, { emptyOut: parseQty(e.target.value) })}
                          onKeyDown={(e) => handleCellKeyDown(e, index, 'emptyOut')}
                        />
                      </td>
                    )
                  })}
                  <td className="num col-rowsum">{totalOut}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <footer className="summary-bar">
        <div className="summary-bar-stats">
          {/* 누적 잔고를 요약 바에도 — 스크롤로 계정 카드가 화면 밖으로 나가도 계정 상태가 항상 보인다(D-059) */}
          <span className="text-sub">누적 잔고</span>
          <BalanceValue balance={balance} />
          <span className="summary-bar-divider" aria-hidden="true" />
          <span className="text-sub">오늘 인수</span>
          <strong className="num">{totalIn}</strong>
          <span className="text-sub">출고</span>
          <strong className="num">{totalOut}</strong>
          <span className="text-sub">잔고 변동</span>
          <strong className="num">{signed(totalIn - totalOut)}</strong>
        </div>
        <div className="summary-bar-actions">
          <button
            type="button"
            className="btn btn-save"
            onClick={() => void handleSave()}
            disabled={isSaving || activeSupplierId === null}
          >
            {isSaving ? '저장 중…' : '저장'}
          </button>
        </div>
      </footer>

      <Toast toast={toast} onDismiss={dismiss} />
    </>
  )
}

/** 잔고 부호와 의미 병기 — 색 단독 의미 전달 금지(D-020) */
function BalanceValue({ balance }: { balance: number }): React.JSX.Element {
  if (balance === 0) return <span className="balance-inline">0 (대차 없음)</span>
  // D-042: 양수 = 매입처 용기를 우리가 보유, 음수 = 우리 용기가 매입처에 (기존 엑셀 부호 방향)
  const meaning = balance > 0 ? `매입처 용기 ${balance}개 보유` : `우리 용기 ${-balance}개 맡김`
  return (
    <span className={`balance-inline ${balance < 0 ? 'is-negative' : ''}`}>
      {signed(balance)} ({meaning})
    </span>
  )
}

const signed = (n: number): string => (n > 0 ? `+${n}` : String(n))

function parseQty(value: string): number {
  const parsed = parseInt(value.replace(/[^0-9]/g, ''), 10)
  return Number.isNaN(parsed) ? 0 : parsed
}
