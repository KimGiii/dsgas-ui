import { useEffect, useState } from 'react'
import AlertMark from '@renderer/components/layout/AlertMark'

/**
 * 실행 중 SSD 분리 감지 오버레이 (D-007·D-038).
 * 메인이 분리를 감지하면 DB를 이미 닫았다 — 여기서는 전체 화면을 덮어 조작을 막고,
 * 재연결 알림이 오면 새로고침으로 부트스트랩부터 다시 진입한다.
 */
export default function DiskGuard(): React.JSX.Element | null {
  const [lost, setLost] = useState(false)

  useEffect(
    () =>
      window.api.onDiskStatus((connected) => {
        if (!connected) {
          setLost(true)
          return
        }
        setLost((prev) => {
          if (prev) window.location.reload()
          return false
        })
      }),
    []
  )

  if (!lost) return null

  return (
    <div className="dialog-overlay dialog-overlay-guard">
      <div className="dialog dialog-guard" role="alertdialog" aria-modal="true" aria-label="SSD 연결 끊김">
        <div className="dialog-guard-icon" aria-hidden>
          <AlertMark size={36} />
        </div>
        <div className="dialog-guard-body">
          <h2 className="section-heading">SSD 연결이 끊어졌습니다</h2>
          <div className="dialog-message">
            <p className="dialog-message-line">데이터 보호를 위해 저장을 중단했습니다.</p>
            <p className="dialog-message-line">SSD를 다시 연결하면 자동으로 이어서 사용할 수 있습니다.</p>
          </div>
        </div>
      </div>
    </div>
  )
}
