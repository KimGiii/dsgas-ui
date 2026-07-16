/**
 * 브랜드 심볼 — 원형 게이지(압력계) 모티프 안에 이니셜 "大" (docs/04 2절 로고 규칙).
 * 항상 currentColor 단색 — brand-900 배경 위 흰색으로만 쓰인다(다색 변형 금지).
 * 사이드바 워드마크·스플래시(StartupGate)의 앱 최상위 지점에만 사용.
 */

interface BrandMarkProps {
  size?: number
}

export default function BrandMark({ size = 32 }: BrandMarkProps): React.JSX.Element {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {/* 게이지 다이얼 — 하단에 틈을 둔 원(압력계 눈금창) */}
      <path d="M10.5 27.8 A13 13 0 1 1 21.5 27.8" strokeWidth="1.6" opacity="0.55" />
      {/* 게이지 눈금 3점 (상단 호) */}
      <path d="M16 3.4 v2.2" strokeWidth="1.6" />
      <path d="M6.6 8.9 l1.7 1.4" strokeWidth="1.6" />
      <path d="M25.4 8.9 l-1.7 1.4" strokeWidth="1.6" />
      {/* 이니셜 大 */}
      <path d="M9.8 15 H22.2" strokeWidth="2.1" />
      <path d="M16 11 L10.4 23.2" strokeWidth="2.1" />
      <path d="M16.4 15.4 L21.8 23.2" strokeWidth="2.1" />
    </svg>
  )
}
