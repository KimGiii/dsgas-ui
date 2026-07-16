import { useCallback, useEffect, useState } from 'react'

/** 토스트 규칙(04 문서 6.7): 우하단 층위 3, 성공 2.5초 자동 소멸, 실패는 수동 닫기 */

export interface ToastState {
  type: 'success' | 'error'
  message: string
}

interface UseToastResult {
  toast: ToastState | null
  showSuccess: (message: string) => void
  showError: (message: string) => void
  dismiss: () => void
}

export function useToast(): UseToastResult {
  const [toast, setToast] = useState<ToastState | null>(null)
  const showSuccess = useCallback((message: string) => setToast({ type: 'success', message }), [])
  const showError = useCallback((message: string) => setToast({ type: 'error', message }), [])
  const dismiss = useCallback(() => setToast(null), [])
  return { toast, showSuccess, showError, dismiss }
}

const SUCCESS_DISMISS_MS = 2500

interface ToastProps {
  toast: ToastState | null
  onDismiss: () => void
}

export default function Toast({ toast, onDismiss }: ToastProps): React.JSX.Element | null {
  useEffect(() => {
    if (toast?.type !== 'success') return
    const timer = setTimeout(onDismiss, SUCCESS_DISMISS_MS)
    return () => clearTimeout(timer)
  }, [toast, onDismiss])

  if (!toast) return null

  return (
    <div className="toast-region">
      <div
        className={`toast toast-${toast.type}`}
        role={toast.type === 'error' ? 'alert' : 'status'}
      >
        <span className="toast-icon" aria-hidden="true">
          {toast.type === 'success' ? '✓' : '!'}
        </span>
        <span className="toast-message">{toast.message}</span>
        {toast.type === 'error' && (
          <button type="button" className="toast-close" onClick={onDismiss} aria-label="알림 닫기">
            ✕
          </button>
        )}
      </div>
    </div>
  )
}
