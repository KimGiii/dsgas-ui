import { useEffect, useRef, useState } from 'react'
import type { SearchableCustomer } from '@shared/search/customerSearch'

/**
 * 거래처 검색 선택 (04 문서 6.5) — 이름/초성/전화 입력으로 검색 → 방향키·Enter로 선택.
 * 선택 시 onSelect 호출, 선택 완료 후 다음 셀로 이동하도록 onCommit(선택 후 포커스 이동)을 부모가 처리.
 */

interface CustomerSearchSelectProps {
  value: { customerId: number; customerName: string } | null
  onSelect: (customer: SearchableCustomer) => void
  /** 항목을 확정(Enter/클릭)했을 때 — 다음 셀로 포커스 이동 */
  onCommit?: () => void
  /** 검색 입력 요소를 부모에 노출 — 그리드 셀 포커스 이동용 */
  inputRef?: (el: HTMLInputElement | null) => void
  autoFocus?: boolean
}

export default function CustomerSearchSelect({
  value,
  onSelect,
  onCommit,
  inputRef: externalInputRef,
  autoFocus
}: CustomerSearchSelectProps): React.JSX.Element {
  const [query, setQuery] = useState('')
  const [isEditing, setIsEditing] = useState(false)
  const [results, setResults] = useState<SearchableCustomer[]>([])
  const [activeIndex, setActiveIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!isEditing) return
    let cancelled = false
    window.api.searchCustomers(query).then((result) => {
      if (cancelled) return
      setResults(result.ok ? result.data : [])
      setActiveIndex(0)
    })
    return () => {
      cancelled = true
    }
  }, [query, isEditing])

  const commit = (customer: SearchableCustomer): void => {
    onSelect(customer)
    setIsEditing(false)
    setQuery('')
    onCommit?.()
  }

  const displayValue = isEditing ? query : (value?.customerName ?? '')

  return (
    <div className="customer-select">
      <input
        ref={(el) => {
          inputRef.current = el
          externalInputRef?.(el)
        }}
        className="input customer-select-input"
        value={displayValue}
        autoFocus={autoFocus}
        placeholder="거래처 검색"
        aria-label="거래처 검색"
        role="combobox"
        aria-expanded={isEditing}
        onFocus={() => {
          setIsEditing(true)
          setQuery('')
        }}
        onBlur={() => {
          // 드롭다운 항목 클릭이 먼저 처리되도록 약간 지연
          setTimeout(() => setIsEditing(false), 120)
        }}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return
          if (e.key === 'ArrowDown') {
            e.preventDefault()
            setActiveIndex((i) => Math.min(i + 1, results.length - 1))
          } else if (e.key === 'ArrowUp') {
            e.preventDefault()
            setActiveIndex((i) => Math.max(i - 1, 0))
          } else if (e.key === 'Enter') {
            e.preventDefault()
            const picked = results[activeIndex]
            if (picked) commit(picked)
          } else if (e.key === 'Escape') {
            setIsEditing(false)
            setQuery('')
          }
        }}
      />
      {isEditing && results.length > 0 && (
        <ul className="customer-select-menu card" role="listbox">
          {results.map((customer, index) => (
            <li
              key={customer.id}
              role="option"
              aria-selected={index === activeIndex}
              className={index === activeIndex ? 'is-active' : undefined}
              onMouseDown={(e) => {
                e.preventDefault()
                commit(customer)
              }}
            >
              <span className="customer-name">{customer.name}</span>
              {customer.phone && <span className="customer-phone text-sm">{customer.phone}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
