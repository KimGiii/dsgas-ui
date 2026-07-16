import { COMPANY_ADDRESS, COMPANY_NAME, COMPANY_PHONE } from '@shared/company'

interface PageHeaderProps {
  title: string
  subtitle?: string
  /** 우측 도구 영역 — 날짜 내비, 잔고 카드, 인쇄 버튼 등 */
  actions?: React.ReactNode
}

/** 페이지 공통 헤더 — 화면당 제목(title 스케일) 1개 규칙. 인쇄 시에만 회사 정보 줄 노출(D-037) */
export default function PageHeader({
  title,
  subtitle,
  actions
}: PageHeaderProps): React.JSX.Element {
  return (
    <header className="page-header">
      <div>
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className="subtitle">{subtitle}</p>}
        <p className="print-company">
          {COMPANY_NAME} · {COMPANY_ADDRESS} · 전화 {COMPANY_PHONE}
        </p>
      </div>
      {actions && <div className="page-header-actions">{actions}</div>}
    </header>
  )
}
