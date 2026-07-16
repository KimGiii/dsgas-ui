import { useState } from 'react'
import type { MasterCreateInput, MasterKind } from '@shared/master'

/** 기준정보 추가 폼 — 열림/닫힘은 부모(MasterPage)가 관리, 여기는 펼쳐진 입력 폼만 담당 */

const KIND_LABELS: Record<MasterKind, string> = {
  product: '품목',
  vehicle: '차량',
  supplier: '매입처',
  customer: '거래처'
}

interface MasterAddFormProps {
  kind: MasterKind
  /** 성공 시 true — 폼을 닫는다 */
  onCreate: (input: MasterCreateInput) => Promise<boolean>
  onClose: () => void
}

export default function MasterAddForm({
  kind,
  onCreate,
  onClose
}: MasterAddFormProps): React.JSX.Element {
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [memo, setMemo] = useState('')
  const label = KIND_LABELS[kind]

  const submit = async (): Promise<void> => {
    const input: MasterCreateInput =
      kind === 'customer'
        ? { kind, name, phone: phone || undefined, memo: memo || undefined }
        : kind === 'supplier'
          ? { kind, name }
          : { kind, name }
    const succeeded = await onCreate(input)
    if (succeeded) onClose()
  }

  return (
    <div className="card master-add-form">
      <div className="master-add-fields">
        <input
          className="input"
          value={name}
          autoFocus
          placeholder={`${label} 이름`}
          aria-label={`${label} 이름`}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return
            if (e.key === 'Enter') void submit()
            if (e.key === 'Escape') onClose()
          }}
        />
        {kind === 'customer' && (
          <>
            <input
              className="input"
              value={phone}
              placeholder="전화 (선택)"
              aria-label="전화"
              onChange={(e) => setPhone(e.target.value)}
            />
            <input
              className="input"
              value={memo}
              placeholder="메모 (선택)"
              aria-label="메모"
              onChange={(e) => setMemo(e.target.value)}
            />
          </>
        )}
      </div>
      <div className="master-add-actions">
        <button type="button" className="btn" onClick={() => void submit()}>
          추가
        </button>
        <button type="button" className="btn" onClick={onClose}>
          취소
        </button>
      </div>
    </div>
  )
}
