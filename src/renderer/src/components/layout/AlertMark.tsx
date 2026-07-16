/**
 * 경고 심볼 — 원 안의 느낌표(docs/04 6.7 "실패 = 적 느낌표").
 * 항상 currentColor 단색 — danger 색 위에서만 쓰인다(DiskGuard 경고·금일현황 부족 알림).
 */

interface AlertMarkProps {
  size?: number
}

export default function AlertMark({ size = 24 }: AlertMarkProps): React.JSX.Element {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9.25" />
      <path d="M12 7.2 V13" />
      <path d="M12 16.6 h0.01" />
    </svg>
  )
}
