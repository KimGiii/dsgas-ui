import {
  IconGauge,
  IconJournal,
  IconFactory,
  IconTruck,
  IconDatabase,
  IconSliders
} from './icons'

/** 사이드바 6개 메뉴 — docs/02-기초설계.md 6절 화면 구성과 1:1 */
export type MenuKey =
  | 'dashboard'
  | 'sales-journal'
  | 'supplier'
  | 'vehicle-stock'
  | 'master'
  | 'settings'

export interface MenuItem {
  key: MenuKey
  label: string
  Icon: (props: { size?: number }) => React.JSX.Element
}

export const MENU_ITEMS: readonly MenuItem[] = [
  { key: 'dashboard', label: '금일현황', Icon: IconGauge },
  { key: 'sales-journal', label: '판매일지', Icon: IconJournal },
  { key: 'supplier', label: '매입처 현황', Icon: IconFactory },
  { key: 'vehicle-stock', label: '차량별 재고', Icon: IconTruck },
  { key: 'master', label: '기준정보', Icon: IconDatabase },
  { key: 'settings', label: '설정', Icon: IconSliders }
] as const
