import { useEffect, useState } from 'react'
import type { AppBootstrap, Product } from '@shared/ipc'
import Sidebar from './Sidebar'
import type { MenuKey } from './menu'
import DashboardPage from '@renderer/pages/DashboardPage'
import SalesJournalPage from '@renderer/pages/SalesJournalPage'
import SupplierPage from '@renderer/pages/SupplierPage'
import VehicleStockPage from '@renderer/pages/VehicleStockPage'
import MasterPage from '@renderer/pages/MasterPage'
import SettingsPage from '@renderer/pages/SettingsPage'
import Toast, { useToast } from '@renderer/components/ui/Toast'

/** 자동 마감된 날짜 목록 → 안내 문구 (04 문서 6.7) */
function formatAutoClosedMessage(dates: readonly string[]): string {
  const label = (iso: string): string => {
    const [, month, day] = iso.split('-')
    return `${Number(month)}월 ${Number(day)}일`
  }
  if (dates.length === 1) return `${label(dates[0])} 현황을 자동 마감했습니다.`
  return `${label(dates[0])}~${label(dates[dates.length - 1])} 현황 ${dates.length}건을 자동 마감했습니다.`
}

/**
 * 앱 셸 — 사이드바 + 콘텐츠 영역.
 * 라우팅 라이브러리 없이 useState 기반 화면 전환 (의존성 추가 금지 제약).
 * 부트스트랩 스모크 테스트(window.api.bootstrap / listProducts)는 여기서 1회 수행해
 * 사이드바(버전·DB 상태)와 금일현황 페이지에 전달한다.
 */
interface AppShellProps {
  /** 진입 메뉴 — 기본은 금일현황(프로덕션 동작 불변). 프리뷰 하네스에서 초기 화면 선택용 */
  initialMenu?: MenuKey
}

export default function AppShell({ initialMenu }: AppShellProps = {}): React.JSX.Element {
  const [active, setActive] = useState<MenuKey>(initialMenu ?? 'dashboard')
  const [bootstrap, setBootstrap] = useState<AppBootstrap | null>(null)
  const [products, setProducts] = useState<Product[]>([])
  const [error, setError] = useState<string | null>(null)
  const { toast, showSuccess, dismiss } = useToast()

  useEffect(() => {
    Promise.all([window.api.bootstrap(), window.api.listProducts()])
      .then(([boot, items]) => {
        setBootstrap(boot)
        setProducts(items)
        // 지난 날짜가 자동 마감됐으면 1회 안내 (04 문서 6.7)
        if (boot.closedDates.length > 0) showSuccess(formatAutoClosedMessage(boot.closedDates))
      })
      .catch(() =>
        setError('데이터를 불러오지 못했습니다. SSD 연결을 확인한 뒤 프로그램을 다시 실행해 주세요.')
      )
  }, [showSuccess])

  return (
    <div className="app-shell">
      <Sidebar
        active={active}
        onNavigate={setActive}
        appVersion={bootstrap?.appVersion ?? null}
        isDbOk={bootstrap !== null && error === null}
      />
      <main className="content">
        {active === 'dashboard' && (
          <DashboardPage bootstrap={bootstrap} products={products} error={error} />
        )}
        {active === 'sales-journal' && <SalesJournalPage />}
        {active === 'supplier' && <SupplierPage />}
        {active === 'vehicle-stock' && <VehicleStockPage />}
        {active === 'master' && <MasterPage />}
        {active === 'settings' && <SettingsPage />}
      </main>
      <Toast toast={toast} onDismiss={dismiss} />
    </div>
  )
}
