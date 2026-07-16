import { useEffect, useState } from 'react'
import type { AppBootstrap } from '@shared/ipc'
import AppShell from '@renderer/components/layout/AppShell'
import type { MenuKey } from '@renderer/components/layout/menu'
import StartupGate from '@renderer/components/gate/StartupGate'
import DiskGuard from '@renderer/components/gate/DiskGuard'

const GATE_POLL_MS = 2000

interface AppProps {
  /** 진입 화면 — 지정하지 않으면 금일현황(프로덕션 기본). 프리뷰/테스트 하네스 전용 진입점 */
  initialMenu?: MenuKey
}

/**
 * 앱 루트 — 데이터 폴더 게이트(D-038)를 통과해야 본 화면(AppShell)을 렌더링한다.
 * ready가 아닐 동안 부트스트랩을 폴링 — SSD가 연결되는 순간 메인이 DB를 열고 ready가 된다.
 */
export default function App({ initialMenu }: AppProps = {}): React.JSX.Element {
  const [boot, setBoot] = useState<AppBootstrap | null>(null)
  const [gateError, setGateError] = useState<string | null>(null)

  useEffect(() => {
    if (boot?.state === 'ready') return
    let disposed = false
    let timer: number | undefined
    const poll = (): void => {
      window.api
        .bootstrap()
        .then((next) => {
          if (disposed) return
          setBoot(next)
          if (next.state !== 'ready') timer = window.setTimeout(poll, GATE_POLL_MS)
        })
        .catch(() => {
          if (!disposed) timer = window.setTimeout(poll, GATE_POLL_MS)
        })
    }
    poll()
    return () => {
      disposed = true
      window.clearTimeout(timer)
    }
  }, [boot?.state])

  const handleChooseDataDir = async (): Promise<void> => {
    setGateError(null)
    const result = await window.api.chooseDataDir()
    if (!result.ok) {
      setGateError(result.error)
      return
    }
    if (result.data.canceled) return
    setBoot(await window.api.bootstrap())
  }

  if (boot?.state === 'ready') {
    return (
      <>
        <AppShell initialMenu={initialMenu} />
        <DiskGuard />
      </>
    )
  }

  return (
    <StartupGate
      state={boot?.state ?? 'loading'}
      dataDir={boot?.dataDir ?? null}
      error={gateError}
      onChooseDataDir={handleChooseDataDir}
    />
  )
}
