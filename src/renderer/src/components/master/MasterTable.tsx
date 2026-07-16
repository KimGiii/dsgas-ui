import { useState } from 'react'
import type { CustomerRow, MasterKind, MasterRow } from '@shared/master'

/**
 * 기준정보 목록 표 (04 문서 7.5) — 순서(↑↓)·이름 변경·사용 중지/다시 사용.
 * 순서 열은 품목·차량만, 전화/메모 열은 거래처만, 금일현황 표시 열은 매입처만.
 * 사용 중 목록과 사용 중지 목록은 서로 다른 화면이라(D-064) 상태 열은 두지 않는다 —
 * 중지 목록에서는 순서·금일현황처럼 사용 중에만 의미 있는 열도 함께 빠진다.
 */

interface MasterTableProps {
  kind: MasterKind
  /** 사용 중지 항목만 보여주는 화면인지 — 열 구성과 빈 목록 문구가 달라진다 */
  showingInactive: boolean
  rows: MasterRow[]
  onRename: (id: number, name: string) => Promise<boolean>
  onSetActive: (id: number, isActive: boolean) => void
  onMove: (id: number, direction: 'up' | 'down') => void
  onToggleDashboard: (id: number, value: boolean) => void
}

const isOrderable = (kind: MasterKind): boolean => kind === 'product' || kind === 'vehicle'

export default function MasterTable({
  kind,
  showingInactive,
  rows,
  onRename,
  onSetActive,
  onMove,
  onToggleDashboard
}: MasterTableProps): React.JSX.Element {
  const [editingId, setEditingId] = useState<number | null>(null)
  const [draftName, setDraftName] = useState('')

  const startRename = (row: MasterRow): void => {
    setEditingId(row.id)
    setDraftName(row.name)
  }

  const cancelRename = (): void => setEditingId(null)

  const submitRename = async (id: number): Promise<void> => {
    const succeeded = await onRename(id, draftName)
    if (succeeded) setEditingId(null)
  }

  const showOrder = isOrderable(kind) && !showingInactive
  const showDashboardToggle = kind === 'supplier' && !showingInactive
  const columnCount =
    2 + (showOrder ? 1 : 0) + (showDashboardToggle ? 1 : 0) + (kind === 'customer' ? 2 : 0)

  // 표가 내용 폭만큼만 차지하므로(D-062) 카드도 master-card로 함께 하구 — 넓은 화면에서 빈 카드가 늘어지지 않게
  return (
    <div className="card grid-card master-card">
      <table className={`data-table master-table${kind === 'customer' ? ' has-memo' : ''}`}>
        <thead>
          <tr>
            {showOrder && <th className="col-fit">순서</th>}
            <th className="col-name">이름</th>
            {kind === 'customer' && <th>전화</th>}
            {kind === 'customer' && <th className="col-memo">메모</th>}
            {showDashboardToggle && <th className="col-fit">금일현황 표시</th>}
            <th className="col-fit">작업</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr>
              <td colSpan={columnCount} className="empty-cell">
                {showingInactive ? '사용 중지된 항목이 없습니다' : '등록된 항목이 없습니다'}
              </td>
            </tr>
          )}
          {rows.map((row, index) => (
            <tr key={row.id} className={row.isActive ? undefined : 'row-inactive'}>
              {showOrder && (
                <td className="col-fit">
                  <div className="order-buttons">
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`${row.name} 위로 이동`}
                      disabled={index === 0}
                      onClick={() => onMove(row.id, 'up')}
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`${row.name} 아래로 이동`}
                      disabled={index === rows.length - 1}
                      onClick={() => onMove(row.id, 'down')}
                    >
                      ↓
                    </button>
                  </div>
                </td>
              )}
              <td className="col-name">
                {editingId === row.id ? (
                  <div className="inline-edit">
                    <input
                      className="input"
                      value={draftName}
                      autoFocus
                      aria-label="새 이름"
                      onChange={(e) => setDraftName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.nativeEvent.isComposing) return
                        if (e.key === 'Enter') void submitRename(row.id)
                        if (e.key === 'Escape') cancelRename()
                      }}
                    />
                    <button type="button" className="btn btn-sm" onClick={() => void submitRename(row.id)}>
                      저장
                    </button>
                    <button type="button" className="btn btn-sm" onClick={cancelRename}>
                      취소
                    </button>
                  </div>
                ) : (
                  <strong>{row.name}</strong>
                )}
              </td>
              {kind === 'customer' && (
                <td className="col-fit">{(row as CustomerRow).phone ?? ''}</td>
              )}
              {kind === 'customer' && (
                <td className="col-memo">
                  {((row as CustomerRow).memo ?? '')
                    .split(' · ')
                    .filter(Boolean)
                    .map((line) => (
                      <div key={line} className="memo-line">
                        {line}
                      </div>
                    ))}
                </td>
              )}
              {showDashboardToggle && 'showOnDashboard' in row && (
                <td className="col-fit">
                  <label className="check-label">
                    <input
                      type="checkbox"
                      checked={row.showOnDashboard}
                      onChange={(e) => onToggleDashboard(row.id, e.target.checked)}
                    />
                    잔고 카드
                  </label>
                </td>
              )}
              <td className="col-fit">
                <div className="row-actions">
                  {editingId !== row.id && (
                    <button
                      type="button"
                      className="btn btn-sm btn-ghost"
                      onClick={() => startRename(row)}
                    >
                      이름 변경
                    </button>
                  )}
                  {row.isActive ? (
                    <button
                      type="button"
                      className="btn btn-sm btn-ghost"
                      onClick={() => onSetActive(row.id, false)}
                    >
                      사용 중지
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-sm btn-ghost"
                      onClick={() => onSetActive(row.id, true)}
                    >
                      다시 사용
                    </button>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
