import { useEffect, useState } from 'react'
import type { IpcResult, MasterCreateInput, MasterKind, MasterRow } from '@shared/master'
import PageHeader from '@renderer/components/layout/PageHeader'
import MasterTable from '@renderer/components/master/MasterTable'
import MasterAddForm from '@renderer/components/master/MasterAddForm'
import Toast, { useToast } from '@renderer/components/ui/Toast'

const MASTER_TABS: { kind: MasterKind; label: string }[] = [
  { kind: 'product', label: '품목' },
  { kind: 'vehicle', label: '차량' },
  { kind: 'supplier', label: '매입처' },
  { kind: 'customer', label: '거래처' }
]

/** 한 페이지에 보여줄 행 수 — 거래처 1,000건+ 대응 */
const PAGE_SIZE = 50

/**
 * 기준정보 관리 — 품목/차량/매입처/거래처 추가·이름 변경·사용 중지·순서 변경.
 * 삭제 대신 비활성화(D-016). 변경 API는 성공 시 최신 목록을 돌려주므로 그대로 반영한다.
 */
export default function MasterPage(): React.JSX.Element {
  const [kind, setKind] = useState<MasterKind>('product')
  const [rows, setRows] = useState<MasterRow[]>([])
  const [loadError, setLoadError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [isAdding, setIsAdding] = useState(false)
  /** 사용 중지 목록만 보는 모드(D-064) — 평소 목록에는 사용 중인 항목만 남긴다 */
  const [showInactive, setShowInactive] = useState(false)
  const { toast, showSuccess, showError, dismiss } = useToast()

  const activeLabel = MASTER_TABS.find((tab) => tab.kind === kind)?.label ?? ''

  const selectKind = (next: MasterKind): void => {
    setKind(next)
    setIsAdding(false)
    setSearch('')
    setPage(1)
    setShowInactive(false)
  }

  useEffect(() => {
    let cancelled = false
    setIsLoading(true)
    window.api.listMaster(kind).then((result) => {
      if (cancelled) return
      if (result.ok) {
        setRows(result.data)
        setLoadError(null)
      } else {
        setLoadError(result.error)
      }
      setIsLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [kind])

  /** 변경 IPC 공통 처리 — 성공 시 목록 갱신 + 토스트, 실패 시 원인 토스트. 성공 시 최신 목록을 돌려준다 */
  const applyMutation = async (
    request: Promise<IpcResult<MasterRow[]>>,
    successMessage: string
  ): Promise<MasterRow[] | null> => {
    const result = await request
    if (result.ok) {
      setRows(result.data)
      showSuccess(successMessage)
      return result.data
    }
    showError(result.error)
    return null
  }

  const handleCreate = async (input: MasterCreateInput): Promise<boolean> =>
    (await applyMutation(window.api.createMaster(input), '추가했습니다')) !== null

  const handleRename = async (id: number, name: string): Promise<boolean> =>
    (await applyMutation(window.api.updateMaster({ kind, id, name }), '이름을 변경했습니다')) !==
    null

  const handleSetActive = async (id: number, isActive: boolean): Promise<void> => {
    const next = await applyMutation(
      window.api.setMasterActive({ kind, id, isActive }),
      isActive ? '다시 사용합니다' : '사용 중지했습니다 (과거 기록은 유지됩니다)'
    )
    // 되살릴 것이 더 없으면 사용 중 목록으로 — 빈 화면에 머무르지 않게(D-064)
    if (next && showInactive && next.every((row) => row.isActive)) setShowInactive(false)
    setPage(1)
  }

  const handleMove = (id: number, direction: 'up' | 'down'): void => {
    if (kind !== 'product' && kind !== 'vehicle') return
    void applyMutation(window.api.moveMaster({ kind, id, direction }), '순서를 변경했습니다')
  }

  const handleToggleDashboard = (id: number, value: boolean): void => {
    void applyMutation(
      window.api.updateMaster({ kind: 'supplier', id, showOnDashboard: value }),
      value ? '금일현황에 잔고 카드를 표시합니다' : '금일현황 잔고 카드에서 제외했습니다'
    )
  }

  const query = search.trim()
  const matchesSearch = (row: MasterRow): boolean =>
    kind !== 'customer' ||
    query.length === 0 ||
    row.name.includes(query) ||
    ('phone' in row && row.phone !== null && row.phone.includes(query))

  // 사용 중지 항목은 평소 목록에서 빠지고, 토글을 켜면 그것만 남는다(D-064)
  const visibleRows = rows.filter((row) => row.isActive !== showInactive && matchesSearch(row))
  const activeCount = rows.filter((row) => row.isActive).length
  const inactiveCount = rows.length - activeCount

  // 페이징 — 검색·탭 전환으로 목록이 줄어도 현재 페이지가 범위를 벗어나지 않게 보정
  const totalPages = Math.max(1, Math.ceil(visibleRows.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const pagedRows = visibleRows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)

  return (
    <div className="content-scroll">
      <PageHeader
        title="기준정보 관리"
        subtitle="품목·차량·매입처·거래처를 추가하거나 사용 중지할 수 있습니다."
      />

      <div className="tab-list" role="tablist" aria-label="기준정보 종류">
        {MASTER_TABS.map((tab) => (
          <button
            key={tab.kind}
            type="button"
            role="tab"
            className="tab"
            aria-selected={kind === tab.kind}
            onClick={() => selectKind(tab.kind)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* 도구 줄·표·페이징을 한 폭 컨테이너에 묶는다 — 표는 내용 폭(D-062), 도구 줄은 화면 폭이라
          그대로 두면 오른쪽 끝이 어긋난다. 컨테이너가 둘 중 넓은 쪽에 맞고 안쪽은 그 폭을 채운다(D-067) */}
      <section className="page-section master-layout">
        <div className="master-toolbar">
          <span className="text-sm text-sub">
            {showInactive
              ? `사용 중지 ${inactiveCount}개 — 다시 사용할 항목을 고르세요`
              : `사용 중 ${activeCount}개`}
          </span>
          <div className="master-toolbar-tools">
            {kind === 'customer' && (
              <input
                className="input"
                type="search"
                value={search}
                placeholder="거래처 이름·전화 검색"
                aria-label="거래처 검색"
                onChange={(e) => {
                  setSearch(e.target.value)
                  setPage(1)
                }}
              />
            )}
            {/* 탭마다 도구 줄이 달라지지 않게 항상 자리를 지킨다 — 중지 항목이 없으면
                비활성 상태로 "없음"을 말해준다(눌러서 빈 목록을 확인하는 헛걸음 방지).
                거래처에서는 검색 뒤(옛 [엑셀에서 가져오기] 자리)에 선다 — D-066 */}
            <button
              type="button"
              className="btn"
              aria-pressed={showInactive}
              disabled={inactiveCount === 0}
              onClick={() => {
                setShowInactive((prev) => !prev)
                setIsAdding(false)
                setPage(1)
              }}
            >
              {showInactive
                ? `← 사용 중 ${activeCount}개 보기`
                : inactiveCount === 0
                  ? '사용 중지 없음'
                  : `사용 중지 ${inactiveCount}개 보기`}
            </button>
            {!showInactive && (
              <button
                type="button"
                className="btn"
                disabled={isAdding}
                onClick={() => setIsAdding(true)}
              >
                + {activeLabel} 추가
              </button>
            )}
          </div>
        </div>

        {isAdding && (
          <div className="master-add">
            <MasterAddForm
              key={kind}
              kind={kind}
              onCreate={handleCreate}
              onClose={() => setIsAdding(false)}
            />
          </div>
        )}

        {isLoading && <p className="text-sub">불러오는 중…</p>}
        {loadError && <p className="error-text">{loadError}</p>}
        {!isLoading && !loadError && (
          <>
            <MasterTable
              key={`${kind}:${showInactive}`}
              kind={kind}
              showingInactive={showInactive}
              rows={pagedRows}
              onRename={handleRename}
              onSetActive={handleSetActive}
              onMove={handleMove}
              onToggleDashboard={handleToggleDashboard}
            />
            {totalPages > 1 && (
              <nav className="pagination" aria-label="페이지 이동">
                <button
                  type="button"
                  className="btn"
                  disabled={currentPage === 1}
                  onClick={() => setPage(currentPage - 1)}
                >
                  ◀ 이전
                </button>
                <span className="pagination-status">
                  {currentPage} / {totalPages} 페이지
                  <span className="text-sub">
                    {' '}
                    ({(currentPage - 1) * PAGE_SIZE + 1}–
                    {Math.min(currentPage * PAGE_SIZE, visibleRows.length)} /{' '}
                    {visibleRows.length}개)
                  </span>
                </span>
                <button
                  type="button"
                  className="btn"
                  disabled={currentPage === totalPages}
                  onClick={() => setPage(currentPage + 1)}
                >
                  다음 ▶
                </button>
              </nav>
            )}
          </>
        )}
      </section>

      <Toast toast={toast} onDismiss={dismiss} />
    </div>
  )
}
