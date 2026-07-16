import { useCallback, useEffect, useState } from 'react'
import type { SettingsInfo } from '@shared/backup'
import { COMPANY_ADDRESS, COMPANY_NAME, COMPANY_PHONE } from '@shared/company'
import { formatKoreanDate, toISODate } from '@shared/date'
import PageHeader from '@renderer/components/layout/PageHeader'
import ConfirmDialog from '@renderer/components/ui/ConfirmDialog'
import Toast, { useToast } from '@renderer/components/ui/Toast'

/** "2026-07-07 (화) 18:30" — 마지막 백업 시각 표시용 */
function formatDateTime(iso: string): string {
  const at = new Date(iso)
  const hm = `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`
  return `${formatKoreanDate(toISODate(at))} ${hm}`
}

const RELOAD_AFTER_RESTORE_MS = 1500
const RELOAD_AFTER_DIR_CHANGE_MS = 1500

/** 설정 — 데이터 보관(백업/복원)은 실동작(D-009·D-039), 회사 정보는 읽기 전용 표시.
 *  엑셀 가져오기 카드는 제거(D-066) — 일괄 이관은 시드로 끝났고 이후 거래처는 기준정보에서 추가한다. */
export default function SettingsPage(): React.JSX.Element {
  const [info, setInfo] = useState<SettingsInfo | null>(null)
  const [isBackingUp, setIsBackingUp] = useState(false)
  const [isRestoring, setIsRestoring] = useState(false)
  const [isChangingDir, setIsChangingDir] = useState(false)
  const [showRestoreConfirm, setShowRestoreConfirm] = useState(false)
  const [showDirChangeConfirm, setShowDirChangeConfirm] = useState(false)
  const { toast, showSuccess, showError, dismiss } = useToast()

  const loadInfo = useCallback(async () => {
    const result = await window.api.getSettingsInfo()
    if (result.ok) setInfo(result.data)
  }, [])

  useEffect(() => {
    loadInfo()
  }, [loadInfo])

  const handleBackup = async (): Promise<void> => {
    setIsBackingUp(true)
    try {
      const result = await window.api.runBackup()
      if (!result.ok) {
        showError(result.error)
        return
      }
      showSuccess('백업했습니다 — SSD와 이 컴퓨터 양쪽에 저장')
      await loadInfo()
    } finally {
      setIsBackingUp(false)
    }
  }

  const handleRestore = async (): Promise<void> => {
    setShowRestoreConfirm(false)
    setIsRestoring(true)
    try {
      const result = await window.api.restoreBackup()
      if (!result.ok) {
        showError(result.error)
        return
      }
      if (result.data.canceled) return
      showSuccess('백업에서 복원했습니다. 화면을 다시 불러옵니다…')
      window.setTimeout(() => window.location.reload(), RELOAD_AFTER_RESTORE_MS)
    } finally {
      setIsRestoring(false)
    }
  }

  const handleChangeDataDir = async (): Promise<void> => {
    setShowDirChangeConfirm(false)
    setIsChangingDir(true)
    try {
      const result = await window.api.changeDataDir()
      if (!result.ok) {
        showError(result.error)
        return
      }
      if (result.data.canceled) return
      showSuccess(
        result.data.moved
          ? '장부를 새 폴더로 복사해 옮겼습니다. 화면을 다시 불러옵니다…'
          : '선택한 폴더의 장부로 전환했습니다. 화면을 다시 불러옵니다…'
      )
      window.setTimeout(() => window.location.reload(), RELOAD_AFTER_DIR_CHANGE_MS)
    } finally {
      setIsChangingDir(false)
    }
  }

  return (
    <div className="content-scroll">
      <PageHeader title="설정" subtitle="데이터 보관과 프로그램 정보를 관리합니다" />

      <div className="settings-grid">
        <section className="card settings-card">
          <h2 className="section-heading">데이터 보관</h2>
          <div className="settings-row">
            <span className="text-sub">데이터 위치</span>
            <strong className="settings-path">{info?.dataDir || '—'}</strong>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setShowDirChangeConfirm(true)}
              disabled={isChangingDir}
            >
              {isChangingDir ? '변경 중…' : '폴더 변경…'}
            </button>
          </div>
          <div className="settings-row">
            <span className="text-sub">마지막 백업</span>
            <strong>{info?.lastBackupAt ? formatDateTime(info.lastBackupAt) : '아직 없음'}</strong>
          </div>
          <div className="settings-row">
            <button type="button" className="btn" onClick={handleBackup} disabled={isBackingUp}>
              {isBackingUp ? '백업 중…' : '지금 백업'}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => setShowRestoreConfirm(true)}
              disabled={isRestoring}
            >
              {isRestoring ? '복원 중…' : '백업에서 복원…'}
            </button>
          </div>
        </section>

        <section className="card settings-card">
          <h2 className="section-heading">회사 정보</h2>
          <div className="settings-row">
            <span className="text-sub">상호</span>
            <strong>{COMPANY_NAME}</strong>
          </div>
          <div className="settings-row">
            <span className="text-sub">주소</span>
            <strong>{COMPANY_ADDRESS}</strong>
          </div>
          <div className="settings-row">
            <span className="text-sub">전화</span>
            <strong>{COMPANY_PHONE}</strong>
          </div>
        </section>

      </div>

      {showDirChangeConfirm && (
        <ConfirmDialog
          title="데이터 폴더 변경"
          message={[
            '데이터를 보관할 새 폴더를 선택합니다.',
            '새 폴더가 비어 있으면 현재 장부를 복사해 옮기고, 이미 장부가 있으면 그 장부를 사용합니다.',
            '지금 폴더의 장부는 그대로 남아 있으니 잘못 옮겨도 되돌릴 수 있습니다.'
          ]}
          confirmLabel="폴더 선택"
          onConfirm={handleChangeDataDir}
          onCancel={() => setShowDirChangeConfirm(false)}
        />
      )}

      {showRestoreConfirm && (
        <ConfirmDialog
          title="백업에서 복원"
          message={[
            '선택한 백업 파일로 현재 장부 데이터를 교체합니다.',
            '복원 직전 상태는 백업 폴더에 "복원전-…" 파일로 자동 보관됩니다.'
          ]}
          confirmLabel="복원"
          onConfirm={handleRestore}
          onCancel={() => setShowRestoreConfirm(false)}
        />
      )}

      <Toast toast={toast} onDismiss={dismiss} />
    </div>
  )
}
