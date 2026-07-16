import { useEffect, useRef, useState } from 'react'
import type { Product } from '@shared/ipc'
import type { VehicleRow } from '@shared/master'
import type { VehicleStockLine, VehicleStockResponse } from '@shared/vehicleStock'
import { formatKoreanDate, todayISO } from '@shared/date'
import PageHeader from '@renderer/components/layout/PageHeader'
import DatePicker from '@renderer/components/ui/DatePicker'
import Toast, { useToast } from '@renderer/components/ui/Toast'

interface Qty {
  fullQty: number
  emptyQty: number
}

const EMPTY_QTY: Qty = { fullQty: 0, emptyQty: 0 }

type Field = 'fullQty' | 'emptyQty'

const FIELD_LABELS: Record<Field, string> = { fullQty: '실병', emptyQty: '공병' }

const cellKey = (vehicleId: number, productId: number): string => `${vehicleId}:${productId}`

/**
 * 차량별 재고 (D-034 저장 모델, 전치 D-035, 일자별 기록 D-045) — 행=차량×(실병/공병)+합계, 열=품목.
 * 금일현황·매입처와 동일한 "품목=가로" 방향(.stock-table 패턴, 라벨 열 sticky).
 * 자동 계산이 아닌 사용자 직접 실측 입력 데이터 (기초설계 3.2절) — 금일현황 계산과 독립.
 * 날짜 이동으로 과거 실측 조회, 기록 없는 날짜는 직전 기록일 값 이월(저장 전 프리필).
 * Enter=아래 행(같은 품목), Tab=오른쪽 셀. 저장은 해당 날짜 셀 단위 조정(0/0이면 행 삭제).
 */
export default function VehicleStockPage(): React.JSX.Element {
  const [date, setDate] = useState(todayISO())
  const [products, setProducts] = useState<Product[]>([])
  const [vehicles, setVehicles] = useState<VehicleRow[]>([])
  const [qtyByCell, setQtyByCell] = useState<Record<string, Qty>>({})
  const [updatedAt, setUpdatedAt] = useState<string | null>(null)
  const [prefilledFrom, setPrefilledFrom] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const { toast, showSuccess, showError, dismiss } = useToast()
  const inputRefs = useRef(new Map<string, HTMLInputElement>())

  const applyResponse = (data: VehicleStockResponse): void => {
    const map: Record<string, Qty> = {}
    for (const row of data.rows)
      map[cellKey(row.vehicleId, row.productId)] = { fullQty: row.fullQty, emptyQty: row.emptyQty }
    setQtyByCell(map)
    setUpdatedAt(data.updatedAt)
    setPrefilledFrom(data.prefilledFrom)
  }

  useEffect(() => {
    window.api.listProducts().then((items) => setProducts(items.filter((p) => p.isActive)))
    window.api.listMaster('vehicle').then((result) => {
      if (!result.ok) return showError(result.error)
      setVehicles(result.data.filter((v) => v.isActive))
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    window.api.listVehicleStocks(date).then((result) => {
      if (!result.ok) return showError(result.error)
      applyResponse(result.data)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date])

  const setQty = (vehicleId: number, productId: number, field: Field, value: number): void => {
    setQtyByCell((prev) => {
      const key = cellKey(vehicleId, productId)
      const current = prev[key] ?? EMPTY_QTY
      return { ...prev, [key]: { ...current, [field]: value } }
    })
  }

  /** 입력 행 순서: 차량1 실병 → 차량1 공병 → 차량2 실병 → … (Enter 세로 이동 기준) */
  const inputRows: { vehicleId: number; field: Field }[] = vehicles.flatMap((vehicle) => [
    { vehicleId: vehicle.id, field: 'fullQty' as const },
    { vehicleId: vehicle.id, field: 'emptyQty' as const }
  ])

  const focusCell = (rowIndex: number, productId: number | undefined): void => {
    const row = inputRows[rowIndex]
    if (!row || productId === undefined) return
    inputRefs.current.get(`${row.vehicleId}:${row.field}:${productId}`)?.focus()
  }

  /**
   * 엑셀식 셀 이동(04 문서 6.2 · 매입처 현황 D-059와 같은 규약).
   * Enter=아래(차량1 실병→차량1 공병→차량2 실병…), 마지막 행이면 **다음 품목의 첫 행**으로(지그재그) —
   * 실측은 품목 한 종을 들고 차량을 훑는 흐름이라 열을 끝까지 내려간 뒤 옆 품목으로 넘어간다.
   * ←→는 캐럿이 셀 끝에 닿았을 때만 이동(두 자리 수 중간 수정 보호).
   */
  const handleCellKeyDown = (
    event: React.KeyboardEvent<HTMLInputElement>,
    rowIndex: number,
    productIndex: number
  ): void => {
    if (event.nativeEvent.isComposing) return
    const input = event.currentTarget
    const productId = products[productIndex]?.id

    switch (event.key) {
      case 'Enter':
        event.preventDefault()
        if (rowIndex + 1 < inputRows.length) focusCell(rowIndex + 1, productId)
        else focusCell(0, products[productIndex + 1]?.id) // 열 끝 → 다음 품목 첫 행
        break
      case 'ArrowDown':
        event.preventDefault()
        focusCell(rowIndex + 1, productId)
        break
      case 'ArrowUp':
        event.preventDefault()
        focusCell(rowIndex - 1, productId)
        break
      case 'ArrowRight':
        if (input.selectionStart === input.value.length) {
          event.preventDefault()
          focusCell(rowIndex, products[productIndex + 1]?.id)
        }
        break
      case 'ArrowLeft':
        if (input.selectionStart === 0) {
          event.preventDefault()
          focusCell(rowIndex, products[productIndex - 1]?.id)
        }
        break
    }
  }

  const handleSave = async (): Promise<void> => {
    const lines: VehicleStockLine[] = []
    for (const vehicle of vehicles) {
      for (const product of products) {
        const qty = qtyByCell[cellKey(vehicle.id, product.id)] ?? EMPTY_QTY
        lines.push({
          vehicleId: vehicle.id,
          productId: product.id,
          fullQty: qty.fullQty,
          emptyQty: qty.emptyQty
        })
      }
    }

    setIsSaving(true)
    const result = await window.api.saveVehicleStocks({ date, lines })
    setIsSaving(false)

    if (result.ok) {
      applyResponse(result.data)
      showSuccess('차량별 재고를 저장했습니다')
    } else {
      showError(result.error)
    }
  }

  // 진입 시 첫 칸(첫 차량 실병 × 첫 품목)에 커서 — 바로 실측값을 칠 수 있게(D-059)
  useEffect(() => {
    if (vehicles.length === 0 || products.length === 0) return
    focusCell(0, products[0].id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vehicles.length, products.length])

  // 키보드 단축키 — Ctrl/Cmd+S 저장 (다른 입력 화면과 동일 관용구)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if ((event.ctrlKey || event.metaKey) && event.key === 's') {
        event.preventDefault()
        void handleSave()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
    // handleSave는 날짜·입력값이 바뀔 때 새 클로저가 필요하다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, qtyByCell, vehicles, products])

  /** 품목별 세로 합계 (전체 차량) */
  const columnTotal = (productId: number, field: Field): number =>
    vehicles.reduce((sum, vehicle) => sum + (qtyByCell[cellKey(vehicle.id, productId)] ?? EMPTY_QTY)[field], 0)

  return (
    <>
      <div className="content-scroll">
        <PageHeader
          title="차량별 재고"
          subtitle="차량·창고별 실병/공병 수량을 직접 실측한 값을 입력하세요."
          actions={
            <div className="date-nav">
              <DatePicker value={date} onChange={setDate} />
              <button type="button" className="btn" onClick={() => setDate(todayISO())}>
                오늘
              </button>
            </div>
          }
        />

        {/* 이월 프리필 안내(D-045) — 아직 이 날짜로 저장되지 않은 직전 실측값 */}
        {prefilledFrom && (
          <p className="text-sm text-sub page-section" role="status">
            {formatKoreanDate(prefilledFrom)}에 입력한 내용을 불러왔습니다 — [저장]을 눌러야 이 날짜의
            기록으로 남습니다.
          </p>
        )}

        <section className="page-section">
          <div className="card grid-card">
            <table className="data-table stock-table vehicle-grid">
              <thead>
                <tr>
                  <th className="col-vehicle">차량</th>
                  <th className="col-label">구분</th>
                  {products.map((product) => (
                    <th key={product.id} className="col-item">
                      {product.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {inputRows.map((row, rowIndex) => {
                  const vehicle = vehicles.find((v) => v.id === row.vehicleId)
                  if (!vehicle) return null
                  return (
                    <tr key={`${row.vehicleId}:${row.field}`}>
                      {row.field === 'fullQty' && (
                        <td className="col-vehicle" rowSpan={2}>
                          {vehicle.name}
                        </td>
                      )}
                      <td className="col-label">{FIELD_LABELS[row.field]}</td>
                      {products.map((product, productIndex) => {
                        const qty = qtyByCell[cellKey(row.vehicleId, product.id)] ?? EMPTY_QTY
                        return (
                          <td key={product.id} className="col-item">
                            <input
                              ref={(el) => {
                                const key = `${row.vehicleId}:${row.field}:${product.id}`
                                if (el) inputRefs.current.set(key, el)
                                else inputRefs.current.delete(key)
                              }}
                              className="input num-input"
                              inputMode="numeric"
                              aria-label={`${vehicle.name} ${product.name} ${FIELD_LABELS[row.field]}`}
                              value={qty[row.field] === 0 ? '' : qty[row.field]}
                              onChange={(e) =>
                                setQty(row.vehicleId, product.id, row.field, parseQty(e.target.value))
                              }
                              onKeyDown={(e) => handleCellKeyDown(e, rowIndex, productIndex)}
                            />
                          </td>
                        )
                      })}
                    </tr>
                  )
                })}
                {(['fullQty', 'emptyQty'] as const).map((field) => (
                  <tr key={field} className="total-row">
                    {field === 'fullQty' && (
                      <td className="col-vehicle" rowSpan={2}>
                        합계
                      </td>
                    )}
                    <td className="col-label">{FIELD_LABELS[field]}</td>
                    {products.map((product) => (
                      <td key={product.id} className="col-item num">
                        {columnTotal(product.id, field)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <footer className="summary-bar">
        <div className="summary-bar-stats">
          <span className="text-sub">최근 실측 저장</span>
          <strong>{updatedAt ? formatTimestamp(updatedAt) : '—'}</strong>
        </div>
        <div className="summary-bar-actions">
          <button
            type="button"
            className="btn btn-save"
            onClick={() => void handleSave()}
            disabled={isSaving || vehicles.length === 0}
          >
            {isSaving ? '저장 중…' : '저장'}
          </button>
        </div>
      </footer>

      <Toast toast={toast} onDismiss={dismiss} />
    </>
  )
}

/** ISO 저장 시각 → "2026-07-06 14:32" 로컬 표시 */
function formatTimestamp(iso: string): string {
  const date = new Date(iso)
  const pad = (n: number): string => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function parseQty(value: string): number {
  const parsed = parseInt(value.replace(/[^0-9]/g, ''), 10)
  return Number.isNaN(parsed) ? 0 : parsed
}
