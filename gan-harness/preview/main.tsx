/**
 * 프리뷰 하네스 엔트리 — 실제 렌더러(App/AppShell/페이지)를 브라우저에서 그대로 띄운다.
 * window.api 를 인메모리 목으로 주입한 뒤, ?page= 쿼리로 초기 화면을 고른다.
 *   ?page=dashboard|sales|supplier|vehicle|master|settings|gate|guard
 * 실행: npx vite --config gan-harness/preview/vite.config.ts --port 5183
 */
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from '@renderer/App'
import type { MenuKey } from '@renderer/components/layout/menu'
import { createMockApi } from './mockApi'

import '@renderer/styles/tokens.css'
import '@renderer/styles/global.css'
import '@renderer/styles/layout.css'
import '@renderer/styles/pages.css'
import '@renderer/styles/print.css'

const PAGE_TO_MENU: Record<string, MenuKey> = {
  dashboard: 'dashboard',
  sales: 'sales-journal',
  supplier: 'supplier',
  vehicle: 'vehicle-stock',
  master: 'master',
  settings: 'settings'
}

const page = new URLSearchParams(window.location.search).get('page') ?? 'dashboard'

if (page === 'gate') {
  window.api = createMockApi({ gateState: 'needs-setup' })
} else if (page === 'guard') {
  window.api = createMockApi({ diskLost: true })
} else {
  window.api = createMockApi()
}

const initialMenu: MenuKey = PAGE_TO_MENU[page] ?? 'dashboard'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App initialMenu={initialMenu} />
  </React.StrictMode>
)
