import { MENU_ITEMS } from './menu'
import type { MenuKey } from './menu'
import BrandMark from './BrandMark'

interface SidebarProps {
  active: MenuKey
  onNavigate: (key: MenuKey) => void
  appVersion: string | null
  isDbOk: boolean
}

/**
 * 좌측 사이드바 — brand-900 표면(층위 2), 워드마크 + 메뉴 6개 + DB 상태
 * 메뉴는 button 요소로 키보드 접근 보장 (Tab 이동 + Enter/Space 활성)
 */
export default function Sidebar({
  active,
  onNavigate,
  appVersion,
  isDbOk
}: SidebarProps): React.JSX.Element {
  return (
    <aside className="sidebar">
      <div className="sidebar-wordmark">
        <span className="sidebar-mark">
          <BrandMark size={40} />
        </span>
        <div className="sidebar-wordmark-text">
          <strong>대승산업가스</strong>
          <span>관리 프로그램</span>
        </div>
      </div>

      <nav className="sidebar-nav" aria-label="주 메뉴">
        {MENU_ITEMS.map(({ key, label, Icon }) => (
          <button
            key={key}
            type="button"
            className="sidebar-item"
            aria-current={active === key ? 'page' : undefined}
            onClick={() => onNavigate(key)}
          >
            <Icon />
            {label}
          </button>
        ))}
      </nav>

      <div className="sidebar-footer">
        <span className="sidebar-db">
          <span className={`status-dot ${isDbOk ? 'is-ok' : 'is-error'}`} aria-hidden />
          {isDbOk ? '데이터베이스 정상' : '데이터베이스 확인 필요'}
        </span>
        {appVersion && <span className="sidebar-version">v{appVersion}</span>}
      </div>
    </aside>
  )
}
