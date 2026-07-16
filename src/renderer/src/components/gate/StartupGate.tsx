import type { GateState } from '@shared/ipc'
import BrandMark from '@renderer/components/layout/BrandMark'

/**
 * 시작 게이트 화면 (D-007·D-038, 04 문서: 스플래시는 풀 로고 중앙·brand-900)
 * - needs-setup: 최초 실행 — 데이터 폴더(외장 SSD) 선택 안내
 * - waiting-disk: SSD 미연결 — 연결 대기 (연결되면 부트스트랩 폴링이 자동 진입)
 */

interface StartupGateProps {
  state: GateState | 'loading'
  dataDir: string | null
  error: string | null
  onChooseDataDir: () => void
}

export default function StartupGate({
  state,
  dataDir,
  error,
  onChooseDataDir
}: StartupGateProps): React.JSX.Element {
  return (
    <div className="gate-screen">
      <div className="gate-brand">
        <BrandMark size={76} />
        <strong>대승산업가스</strong>
        <span>관리 프로그램</span>
      </div>

      {state === 'needs-setup' && (
        <div className="gate-panel">
          <p className="gate-message">데이터를 보관할 외장 SSD의 폴더를 선택해 주세요.</p>
          <p className="gate-sub">선택한 폴더에 장부 데이터와 백업이 저장됩니다.</p>
          <button type="button" className="btn btn-save" onClick={onChooseDataDir}>
            데이터 폴더 선택…
          </button>
          {error && (
            <p className="gate-error" role="alert">
              {error}
            </p>
          )}
        </div>
      )}

      {state === 'waiting-disk' && (
        <div className="gate-panel" role="status">
          <p className="gate-message">외장 SSD를 연결해 주세요</p>
          <p className="gate-sub">연결되면 자동으로 시작합니다.</p>
          {dataDir && <p className="gate-path">{dataDir}</p>}
        </div>
      )}
    </div>
  )
}
