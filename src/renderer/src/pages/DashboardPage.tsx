import { useCallback, useEffect, useState } from 'react'
import type { AppBootstrap, Product } from '@shared/ipc'
import type { DailyStatusResponse } from '@shared/dailyStatus'
import type { SupplierRow } from '@shared/master'
import { DAILY_STATUS_TABLES, type StatusRowDef } from '@shared/dailyStatusTables'
import { formatKoreanDate, todayISO } from '@shared/date'
import PageHeader from '@renderer/components/layout/PageHeader'
import AlertMark from '@renderer/components/layout/AlertMark'
import DatePicker from '@renderer/components/ui/DatePicker'
import Toast, { useToast } from '@renderer/components/ui/Toast'

interface DashboardPageProps {
  bootstrap: AppBootstrap | null
  products: Product[]
  error: string | null
}

/** 실값 없음(로딩 중·데이터 없음) 자리표시자 */
const EMPTY_VALUE = '—'

type DailyStatusRow = DailyStatusResponse['rows'][number]

/**
 * 수량 셀 시각 규칙(docs/04 6.2) — 0은 옅게(시각적 소거), 음수(재고 부족)는 danger.
 * 색 단독 의미 전달 금지 규칙은 음수 부호(−)·title 병기로 충족한다.
 */
function numCellClass(value: number | null, extra = ''): string {
  const base = extra ? `num ${extra}` : 'num'
  if (value === null) return `${base} pending`
  if (value < 0) return `${base} is-shortage`
  if (value === 0) return `${base} is-zero`
  return base
}

interface StockTableProps {
  title: string
  rows: StatusRowDef[]
  sumLabel?: string
  rowSumLabel?: string
  products: Product[]
  rowByProduct: Map<number, DailyStatusRow> | null
}

function StockTable({
  title,
  rows,
  sumLabel,
  rowSumLabel,
  products,
  rowByProduct
}: StockTableProps): React.JSX.Element {
  return (
    <section className="stock-table-block">
      <h2 className="section-heading">{title}</h2>
        <div className="card grid-card">
          <table className="data-table stock-table">
          <thead>
            <tr>
              <th className="col-label">구분</th>
              {products.map((product) => (
                <th key={product.id} className="col-item">
                  {product.name}
                </th>
              ))}
              {rowSumLabel && <th className="col-item col-rowsum">{rowSumLabel}</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((rowDef) => (
              <tr key={rowDef.label}>
                <td className="col-label">{rowDef.label}</td>
                {products.map((product) => {
                  const dataRow = rowByProduct?.get(product.id)
                  const value = dataRow ? rowDef.value(dataRow) : null
                  return (
                    <td
                      key={product.id}
                      className={numCellClass(value)}
                      title={value !== null && value < 0 ? '재고 부족' : undefined}
                    >
                      {value === null ? EMPTY_VALUE : value}
                    </td>
                  )
                })}
                {/* 전 품목 가로 합계 — "오늘 총 몇 병" (기존 엑셀 관행, D-044) */}
                {rowSumLabel && (
                  <td
                    className={numCellClass(
                      rowByProduct
                        ? products.reduce((sum, product) => {
                            const dataRow = rowByProduct.get(product.id)
                            return sum + (dataRow ? rowDef.value(dataRow) : 0)
                          }, 0)
                        : null,
                      'col-rowsum'
                    )}
                  >
                    {rowByProduct
                      ? products.reduce((sum, product) => {
                          const dataRow = rowByProduct.get(product.id)
                          return sum + (dataRow ? rowDef.value(dataRow) : 0)
                        }, 0)
                      : EMPTY_VALUE}
                  </td>
                )}
              </tr>
            ))}
            {/* 품목별 세로 합계 — 각 품목 열의 위 항목들 합 (전일재고=합계, 금일재고=총 재고, D-032) */}
            {sumLabel && (
              <tr className="total-row">
                <td className="col-label">{sumLabel}</td>
                {products.map((product) => {
                  const dataRow = rowByProduct?.get(product.id)
                  const total = dataRow
                    ? rows.reduce((sum, rowDef) => sum + rowDef.value(dataRow), 0)
                    : null
                  return (
                    <td
                      key={product.id}
                      className={numCellClass(total)}
                      title={total !== null && total < 0 ? '재고 부족' : undefined}
                    >
                      {total === null ? EMPTY_VALUE : total}
                    </td>
                  )
                })}
              </tr>
            )}
            </tbody>
          </table>
        </div>
    </section>
  )
}

/**
 * 금일현황 (홈) — 품목별 집계 그리드(전일재고 → 금일) + 매입처 잔고 카드(D-014, D-031).
 * 그리드는 읽기 전용(자동 집계) — 수정은 판매일지/매입처 화면에서 한다. 조회는 항상 실시간 재계산.
 */
export default function DashboardPage({
  bootstrap,
  products,
  error
}: DashboardPageProps): React.JSX.Element {
  const [date, setDate] = useState(todayISO())
  const [status, setStatus] = useState<DailyStatusResponse | null>(null)
  const [statusError, setStatusError] = useState<string | null>(null)
  const [dashboardSuppliers, setDashboardSuppliers] = useState<SupplierRow[]>([])
  const [deltaBySupplier, setDeltaBySupplier] = useState<
    Map<number, { fullIn: number; emptyOut: number }>
  >(new Map())
  const [isSaving, setIsSaving] = useState(false)
  const [isExporting, setIsExporting] = useState(false)
  const { toast, showSuccess, showError, dismiss } = useToast()

  const activeProducts = products.filter((p) => p.isActive)

  useEffect(() => {
    window.api.listMaster('supplier').then((result) => {
      if (result.ok) setDashboardSuppliers(result.data.filter((s) => s.isActive && s.showOnDashboard))
    })
  }, [])

  /** 카드용 금일 변동(D-054) — 선택 날짜의 인수/반납 합. 누적 잔고는 매입처 현황 화면에서 확인 */
  const loadSupplierDeltas = useCallback(async (target: string, suppliers: SupplierRow[]) => {
    const entries = await Promise.all(
      suppliers.map(async (supplier) => {
        const result = await window.api.listSupplierTxns(target, supplier.id)
        const lines = result.ok ? result.data : []
        return [
          supplier.id,
          {
            fullIn: lines.reduce((acc, line) => acc + line.fullIn, 0),
            emptyOut: lines.reduce((acc, line) => acc + line.emptyOut, 0)
          }
        ] as const
      })
    )
    setDeltaBySupplier(new Map(entries))
  }, [])

  useEffect(() => {
    if (dashboardSuppliers.length > 0) void loadSupplierDeltas(date, dashboardSuppliers)
  }, [date, dashboardSuppliers, loadSupplierDeltas])

  const loadStatus = useCallback((target: string) => {
    window.api.getDailyStatus(target).then((result) => {
      if (result.ok) {
        setStatus(result.data)
        setStatusError(null)
      } else {
        setStatus(null)
        setStatusError(result.error)
      }
    })
  }, [])

  useEffect(() => {
    loadStatus(date)
  }, [date, loadStatus])

  const handleSave = async (): Promise<void> => {
    setIsSaving(true)
    const result = await window.api.saveDailyStatus(date)
    setIsSaving(false)

    if (result.ok) {
      setStatus(result.data)
      setStatusError(null)
      showSuccess('금일현황을 저장했습니다')
    } else {
      showError(result.error)
    }
  }

  /** 엑셀 내보내기(D-036) — 저장 다이얼로그 취소는 조용히 지나간다(오류 아님) */
  const handleExport = async (): Promise<void> => {
    setIsExporting(true)
    const result = await window.api.exportDailyExcel(date)
    setIsExporting(false)

    if (!result.ok) showError(result.error)
    else if (!result.data.canceled) showSuccess(`엑셀 파일을 저장했습니다 — ${result.data.filePath}`)
  }

  // 키보드 단축키(04 문서 7.1): Ctrl/Cmd+S 저장, Ctrl/Cmd+P 인쇄
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (!(event.ctrlKey || event.metaKey)) return
      if (event.key === 's') {
        event.preventDefault()
        void handleSave()
      } else if (event.key === 'p') {
        event.preventDefault()
        window.print()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
    // handleSave는 date가 바뀔 때만 새 클로저가 필요하다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date])

  const rowByProduct = status ? new Map(status.rows.map((r) => [r.productId, r])) : null
  // 재고 부족(실병재고 음수) 품목 — "하루의 답" 밴드에서 즉시 보여야 할 danger 신호
  const shortages = status ? status.rows.filter((r) => r.todayFull < 0) : []

  return (
    <>
      <div className="content-scroll">
        <PageHeader title="금일현황" subtitle={formatKoreanDate(date)} />

        {/* 하루의 답 밴드 — 총 재고·전일 대비·부족·매입처 잔고를 헤더 직하 한 시선에(D-014·D-031) */}
        <section className="today-band" aria-label="오늘 요약">
          <div className="today-band-lead">
            <div className="today-metric today-metric-primary">
              <span className="today-metric-label">총 재고</span>
              <strong className="today-metric-value num">
                {status ? status.totals.todayTotal.toLocaleString() : EMPTY_VALUE}
              </strong>
            </div>
            <div className="today-metric">
              <span className="today-metric-label">전일 대비</span>
              <strong className="today-metric-delta num">
                {status ? signed(status.totals.todayTotal - status.totals.prevTotal) : EMPTY_VALUE}
              </strong>
            </div>
            {shortages.length > 0 && (
              <div className="today-shortage" role="status">
                <AlertMark size={22} />
                <div className="today-shortage-text">
                  <strong>재고 부족 {shortages.length}품목</strong>
                  <span className="today-shortage-items">
                    {shortages
                      .slice(0, 4)
                      .map((r) => `${r.productName} ${r.todayFull}`)
                      .join(' · ')}
                    {shortages.length > 4 ? ' 외' : ''}
                  </span>
                </div>
              </div>
            )}
          </div>
          <div className="balance-cards">
            {/* 매입처 금일 변동 — show_on_dashboard 매입처 (기본: 대덕·가스켐). 누적 잔고는 매입처 현황에서(D-054) */}
            {dashboardSuppliers.map((supplier) => (
              <BalanceCard
                key={supplier.id}
                name={supplier.name}
                fullIn={deltaBySupplier.get(supplier.id)?.fullIn ?? 0}
                emptyOut={deltaBySupplier.get(supplier.id)?.emptyOut ?? 0}
              />
            ))}
          </div>
        </section>

        {(error || statusError) && <p className="error-text page-section">{error ?? statusError}</p>}

        <section className="page-section">
          <div className="dashboard-toolbar">
            <div className="date-nav">
              <DatePicker value={date} onChange={setDate} />
              <button type="button" className="btn" onClick={() => setDate(todayISO())}>
                오늘
              </button>
            </div>
          </div>

          {activeProducts.length > 0 ? (
            <div className="stock-tables">
              {DAILY_STATUS_TABLES.map((table) => (
                <StockTable
                  key={table.title}
                  title={table.title}
                  rows={table.rows}
                  sumLabel={table.sumLabel}
                  rowSumLabel={table.rowSumLabel}
                  products={activeProducts}
                  rowByProduct={rowByProduct}
                />
              ))}
            </div>
          ) : (
            <div className="card placeholder-zone">
              <strong>품목이 없습니다</strong>
              <span className="text-sm">기준정보 화면에서 품목을 등록해 주세요.</span>
            </div>
          )}
        </section>

        {bootstrap && (
          <p className="dashboard-meta text-sm text-sub">
            <span>버전 {bootstrap.appVersion}</span>
            <span className="ok">데이터베이스 정상 연결</span>
            <span>등록 품목 {bootstrap.productCount}종</span>
          </p>
        )}
      </div>

      <footer className="summary-bar">
        <p className="summary-bar-note text-sm text-sub">
          자동 집계 화면입니다 — 수정은 판매일지·매입처 현황에서 합니다
          {status?.isClosed ? ' · 마감 확정' : ''}
        </p>
        <div className="summary-bar-actions">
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

      <Toast toast={toast} onDismiss={dismiss} />
    </>
  )
}

const signed = (n: number): string => (n > 0 ? `+${n}` : String(n))

/**
 * 매입처 금일 변동 카드(D-054) — 선택 날짜의 인수 − 반납. 누적 잔고는 매입처 현황 화면에서 확인.
 * 부호는 색 단독이 아니라 부호(+/−)와 설명 문구로 함께 전달한다(docs/04 접근성 8절, D-020).
 */
function BalanceCard({
  name,
  fullIn,
  emptyOut
}: {
  name: string
  fullIn: number
  emptyOut: number
}): React.JSX.Element {
  const net = fullIn - emptyOut
  const tone = net < 0 ? 'is-negative' : net > 0 ? 'is-positive' : 'is-zero'
  const meaning =
    fullIn === 0 && emptyOut === 0 ? '금일 거래 없음' : `금일 인수 ${fullIn} · 반납 ${emptyOut}`
  return (
    <div className={`card balance-card ${tone}`}>
      <div className="balance-card-label">{name}</div>
      <div className="balance-card-value num">{signed(net)}</div>
      <div className="balance-card-meaning">{meaning}</div>
    </div>
  )
}
