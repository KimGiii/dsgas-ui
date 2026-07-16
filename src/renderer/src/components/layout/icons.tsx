/**
 * 사이드바 메뉴 아이콘 세트 — 하나의 가족처럼 스타일 통일 (Material 원칙 4)
 * 공통 규격: 24 viewBox · 20px 표시 · stroke 1.75 · round cap/join · currentColor
 */

interface IconProps {
  size?: number
}

function base(size: number): React.SVGProps<SVGSVGElement> {
  return {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.75,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true
  }
}

/** 금일현황 — 계기(게이지) */
export function IconGauge({ size = 20 }: IconProps): React.JSX.Element {
  return (
    <svg {...base(size)}>
      <path d="M4.5 15.5a8 8 0 1 1 15 0" />
      <path d="M12 15.5 15.5 11" />
      <path d="M5.5 19h13" />
    </svg>
  )
}

/** 판매일지 — 장부와 기록 */
export function IconJournal({ size = 20 }: IconProps): React.JSX.Element {
  return (
    <svg {...base(size)}>
      <rect x="5" y="3.5" width="14" height="17" rx="2" />
      <path d="M9 8.5h6" />
      <path d="M9 12h6" />
      <path d="M9 15.5h3.5" />
    </svg>
  )
}

/** 매입처 현황 — 공장 */
export function IconFactory({ size = 20 }: IconProps): React.JSX.Element {
  return (
    <svg {...base(size)}>
      <path d="M3.5 20.5V10l4.5 3.5V10l4.5 3.5V5h8v15.5" />
      <path d="M3.5 20.5h17" />
      <path d="M15.5 9h2" />
    </svg>
  )
}

/** 차량별 재고 — 트럭 */
export function IconTruck({ size = 20 }: IconProps): React.JSX.Element {
  return (
    <svg {...base(size)}>
      <path d="M2.5 6.5h11v10h-11z" />
      <path d="M13.5 10h4.5l3 3v3.5h-7.5" />
      <circle cx="6.5" cy="17.5" r="1.75" />
      <circle cx="17" cy="17.5" r="1.75" />
    </svg>
  )
}

/** 기준정보 — 데이터 원장(실린더) */
export function IconDatabase({ size = 20 }: IconProps): React.JSX.Element {
  return (
    <svg {...base(size)}>
      <ellipse cx="12" cy="5.5" rx="7" ry="2.5" />
      <path d="M5 5.5v13c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5v-13" />
      <path d="M5 12c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5" />
    </svg>
  )
}

/** 설정 — 조절 슬라이더 */
export function IconSliders({ size = 20 }: IconProps): React.JSX.Element {
  return (
    <svg {...base(size)}>
      <path d="M4.5 8h15" />
      <path d="M4.5 16h15" />
      <circle cx="9.5" cy="8" r="2" />
      <circle cx="14.5" cy="16" r="2" />
    </svg>
  )
}

/** 행 삭제 — 휴지통 (판매일지 행 제거) */
export function IconTrash({ size = 20 }: IconProps): React.JSX.Element {
  return (
    <svg {...base(size)}>
      <path d="M4.5 6.5h15" />
      <path d="M9 6.5V5a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 5v1.5" />
      <path d="M6.5 6.5 7.3 19a1.5 1.5 0 0 0 1.5 1.4h6.4a1.5 1.5 0 0 0 1.5-1.4l.8-12.5" />
      <path d="M10.5 10.5v6" />
      <path d="M13.5 10.5v6" />
    </svg>
  )
}
