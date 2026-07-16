import { useEffect, useId, useRef } from 'react'

/**
 * 확인 다이얼로그 (04 문서 6.7) — 파괴적 행동(삭제·복원)에만 사용.
 * 제목(heading) + 결과 설명 1문장 + [행동 버튼(danger)] [취소]. 포커스는 기본으로 "취소"에.
 * 층위 3: 배경 딤(--color-dim) + shadow-dialog + radius-lg.
 */

interface ConfirmDialogProps {
  title: string
  /** 문장 단위 배열 — 각 문장이 줄바꿈 없이 한 줄로 표시된다 */
  message: string[]
  /** 행동 버튼 문구 (예: "삭제") */
  confirmLabel: string
  onConfirm: () => void
  onCancel: () => void
}

export default function ConfirmDialog({
  title,
  message,
  confirmLabel,
  onConfirm,
  onCancel
}: ConfirmDialogProps): React.JSX.Element {
  const titleId = useId()
  const messageId = useId()
  const confirmRef = useRef<HTMLButtonElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    cancelRef.current?.focus()
  }, [])

  return (
    <div
      className="dialog-overlay"
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation()
          onCancel()
        } else if (e.key === 'Tab') {
          // 버튼 2개 사이 포커스 순환 — 배경으로 포커스가 빠지지 않게
          e.preventDefault()
          const next = document.activeElement === cancelRef.current ? confirmRef : cancelRef
          next.current?.focus()
        }
      }}
    >
      <div
        className="dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={messageId}
      >
        <h2 id={titleId} className="section-heading">
          {title}
        </h2>
        <div id={messageId} className="dialog-message">
          {message.map((line, index) => (
            <p key={index} className="dialog-message-line">
              {line}
            </p>
          ))}
        </div>
        <div className="dialog-actions">
          <button ref={confirmRef} type="button" className="btn btn-danger" onClick={onConfirm}>
            {confirmLabel}
          </button>
          <button ref={cancelRef} type="button" className="btn" onClick={onCancel}>
            취소
          </button>
        </div>
      </div>
    </div>
  )
}
