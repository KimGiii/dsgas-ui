import { toISODate } from './date'

/**
 * 백업 경로 규칙 (D-009) — `백업/YYYY-MM/YYYY-MM-DD.db` 년월 폴더에 삭제 없이 누적.
 * 같은 날짜는 덮어써서 하루 1파일을 유지한다. 실제 경로 결합(join)은 메인 프로세스 담당.
 */

export const DB_FILE_NAME = 'dsgas.db'
export const BACKUP_DIR_NAME = '백업'

const ISO_DATE_RE = /^\d{4}-(\d{2})-(\d{2})$/

/** '2026-07-07' → ['백업', '2026-07', '2026-07-07.db'] */
export function backupPathSegments(dateISO: string): string[] {
  if (!ISO_DATE_RE.test(dateISO)) throw new Error(`날짜 형식이 올바르지 않습니다: ${dateISO}`)
  return [BACKUP_DIR_NAME, dateISO.slice(0, 7), `${dateISO}.db`]
}

/** 복원 직전 현재 DB를 보존하는 안전 백업 파일명 — 복원전-YYYY-MM-DD-HHMMSS.db */
export function restoreSafetyFileName(at: Date): string {
  const hms = [at.getHours(), at.getMinutes(), at.getSeconds()]
    .map((n) => String(n).padStart(2, '0'))
    .join('')
  return `복원전-${toISODate(at)}-${hms}.db`
}

/** 백업 실행 결과 — SSD·로컬 PC 양쪽 저장 경로 (D-009 이중화) */
export interface BackupRunResult {
  ssdPath: string
  localPath: string
  /** 백업 완료 시각 (ISO datetime) */
  at: string
}

/** 백업에서 복원 결과 — 파일 선택 취소는 오류가 아니다 */
export interface RestoreResult {
  canceled: boolean
}

/** 데이터 폴더 변경 결과 (D-049) — 취소·같은 폴더 재선택은 오류가 아니다 */
export interface ChangeDataDirResult {
  canceled: boolean
  /** true면 현재 DB를 새 폴더로 복사(이사), false면 새 폴더의 기존 DB 사용 */
  moved?: boolean
  /** 전환된 새 데이터 폴더 */
  dataDir?: string
}

/** 설정 화면 "데이터 보관" 카드 표시용 */
export interface SettingsInfo {
  dataDir: string
  dbPath: string
  /** 마지막 백업 완료 시각 (ISO datetime) — 아직 없으면 null */
  lastBackupAt: string | null
}
