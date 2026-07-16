import { useEffect, useRef, useState } from 'react'
import { formatKoreanDate, todayISO, toISODate } from '@shared/date'

/**
 * 날짜 선택 달력 (D-055) — 이전/다음 버튼 대신 달력 팝오버로 날짜를 고른다.
 * 층위 2 팝오버(shadow-dialog·radius-lg), 날짜 셀은 40px 클릭 타깃(40-60대 사용자).
 * 선택일은 배경+굵기, 오늘은 테두리+굵기로 색 단독 없이 구분(docs/04 8절, D-020).
 * 이웃 달 날짜는 렌더하지 않는다 — 오클릭 방지, 이번 달 데이터가 주인공.
 */

interface DatePickerProps {
  value: string // YYYY-MM-DD
  onChange: (iso: string) => void
}

const WEEKDAY_LABELS = ['일', '월', '화', '수', '목', '금', '토']

function IconCalendar({ size = 20 }: { size?: number }): React.JSX.Element {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
      <path d="M3.5 9.5h17M8 3v3.5M16 3v3.5" />
    </svg>
  )
}

/** 팝오버 폭 근사값 — 셀 7×40 + 간격 6×4 + 패딩 2×16 + 테두리. 우측 잘림 판정용 */
const POPOVER_WIDTH = 340
const VIEWPORT_MARGIN = 8

export default function DatePicker({ value, onChange }: DatePickerProps): React.JSX.Element {
  const [isOpen, setIsOpen] = useState(false)
  const [viewYear, setViewYear] = useState(0)
  const [viewMonth, setViewMonth] = useState(0) // 1~12
  const [alignRight, setAlignRight] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)

  const openAtValue = (): void => {
    const [year, month] = value.split('-').map(Number)
    setViewYear(year)
    setViewMonth(month)
    // 화면 우측(헤더 액션 등)에서는 팝오버를 트리거 오른쪽 끝에 맞춰 창 밖 잘림 방지
    const rect = triggerRef.current?.getBoundingClientRect()
    setAlignRight(rect ? rect.left + POPOVER_WIDTH > window.innerWidth - VIEWPORT_MARGIN : false)
    setIsOpen(true)
  }

  // 바깥 클릭으로 닫기 — 팝오버가 열려 있는 동안에만 리스너 유지
  useEffect(() => {
    if (!isOpen) return
    const handleMouseDown = (event: MouseEvent): void => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setIsOpen(false)
    }
    document.addEventListener('mousedown', handleMouseDown)
    return () => document.removeEventListener('mousedown', handleMouseDown)
  }, [isOpen])

  const moveMonth = (delta: number): void => {
    const moved = new Date(viewYear, viewMonth - 1 + delta, 1)
    setViewYear(moved.getFullYear())
    setViewMonth(moved.getMonth() + 1)
  }

  const selectDay = (iso: string): void => {
    onChange(iso)
    setIsOpen(false)
    triggerRef.current?.focus()
  }

  // 이번 달 날짜만 — 첫 주는 요일 위치만큼 빈 칸으로 시작
  const leadingBlanks = new Date(viewYear, viewMonth - 1, 1).getDay()
  const daysInMonth = new Date(viewYear, viewMonth, 0).getDate()
  const today = todayISO()

  return (
    <div
      className="date-picker"
      ref={rootRef}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && isOpen) {
          event.stopPropagation()
          setIsOpen(false)
          triggerRef.current?.focus()
        }
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        className="btn date-picker-trigger"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        onClick={() => (isOpen ? setIsOpen(false) : openAtValue())}
      >
        <IconCalendar />
        <span className="num">{formatKoreanDate(value)}</span>
      </button>

      {isOpen && (
        <div
          className={alignRight ? 'date-picker-pop is-align-right' : 'date-picker-pop'}
          role="dialog"
          aria-label="날짜 선택 달력"
        >
          <div className="date-picker-head">
            <button
              type="button"
              className="btn btn-sm"
              aria-label="이전 달"
              onClick={() => moveMonth(-1)}
            >
              ◀
            </button>
            <strong className="date-picker-title">
              {viewYear}년 {viewMonth}월
            </strong>
            <button
              type="button"
              className="btn btn-sm"
              aria-label="다음 달"
              onClick={() => moveMonth(1)}
            >
              ▶
            </button>
          </div>

          <div className="date-picker-week" aria-hidden>
            {WEEKDAY_LABELS.map((label, index) => (
              <span key={label} className={index === 0 ? 'is-sunday' : undefined}>
                {label}
              </span>
            ))}
          </div>

          <div className="date-picker-days">
            {Array.from({ length: leadingBlanks }, (_, i) => (
              <span key={`blank-${i}`} />
            ))}
            {Array.from({ length: daysInMonth }, (_, i) => {
              const day = i + 1
              const iso = toISODate(new Date(viewYear, viewMonth - 1, day))
              const weekday = (leadingBlanks + i) % 7
              const classes = ['date-cell']
              if (iso === value) classes.push('is-selected')
              if (iso === today) classes.push('is-today')
              if (weekday === 0) classes.push('is-sunday')
              return (
                <button
                  key={iso}
                  type="button"
                  className={classes.join(' ')}
                  aria-label={formatKoreanDate(iso)}
                  aria-current={iso === value ? 'date' : undefined}
                  onClick={() => selectDay(iso)}
                >
                  {day}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
