import type {
  IpcResult,
  MasterCreateInput,
  MasterKind,
  MasterMoveInput,
  MasterRow,
  MasterRowMap,
  MasterSetActiveInput,
  MasterUpdateInput
} from './master'
import type { SalesEntryRow, SaveSalesInput } from './sales'
import type { SaveSupplierInput, SupplierBalanceRow, SupplierTxnRow } from './supplier'
import type { SearchableCustomer } from './search/customerSearch'
import type { DailyStatusResponse } from './dailyStatus'
import type { SaveVehicleStockInput, VehicleStockResponse } from './vehicleStock'
import type { ExportExcelResult } from './exportExcel'
import type { BackupRunResult, ChangeDataDirResult, RestoreResult, SettingsInfo } from './backup'

/** IPC 채널 이름과 요청/응답 타입 정의 — 메인/프리로드/렌더러 공유 */

export const IPC = {
  /** 앱 부트스트랩 정보 (DB 연결 확인용 스모크 테스트 포함) */
  APP_BOOTSTRAP: 'app:bootstrap',
  /** 품목 목록 조회 */
  PRODUCT_LIST: 'product:list',
  /** 기준정보 — 목록/추가/수정/사용여부/순서변경 */
  MASTER_LIST: 'master:list',
  MASTER_CREATE: 'master:create',
  MASTER_UPDATE: 'master:update',
  MASTER_SET_ACTIVE: 'master:set-active',
  MASTER_MOVE: 'master:move',
  /** 거래처 검색 (초성/부분 일치, 상위 N건) */
  CUSTOMER_SEARCH: 'customer:search',
  /** 판매일지 — 일자별 조회/저장 */
  SALES_LIST: 'sales:list',
  SALES_SAVE: 'sales:save',
  /** 매입처 현황 — 일자·매입처별 조회/저장, 누적 잔고 */
  SUPPLIER_TXN_LIST: 'supplier:txn-list',
  SUPPLIER_TXN_SAVE: 'supplier:txn-save',
  SUPPLIER_BALANCE: 'supplier:balance',
  /** 금일현황 — 조회(항상 실시간 재계산)/저장(스냅샷 upsert + 이후 날짜 연쇄 재계산, D-031) */
  DAILY_STATUS: 'daily:status',
  DAILY_SAVE: 'daily:save',
  /** 차량별 실측 재고 — 일자별 조회/셀 단위 저장 (D-034 저장 모델, D-045 일자별) */
  VEHICLE_STOCK_LIST: 'vehicle-stock:list',
  VEHICLE_STOCK_SAVE: 'vehicle-stock:save',
  /** 엑셀 내보내기 — 금일현황/판매일지 (D-036) */
  EXPORT_DAILY_EXCEL: 'export:daily-excel',
  EXPORT_SALES_EXCEL: 'export:sales-excel',
  /** 데이터 폴더(SSD) 게이트 — 최초 폴더 지정 (D-007·D-038) */
  SETUP_CHOOSE_DATA_DIR: 'setup:choose-data-dir',
  /** 설정 화면 "데이터 보관" 정보 */
  SETTINGS_INFO: 'settings:info',
  /** 데이터 폴더 변경 — 이사(복사) 방식 (D-049) */
  SETTINGS_CHANGE_DATA_DIR: 'settings:change-data-dir',
  /** 백업 실행/복원 (D-009·D-039) */
  BACKUP_RUN: 'backup:run',
  BACKUP_RESTORE: 'backup:restore',
  /** 메인 → 렌더러 푸시: SSD 분리/재연결 알림 (payload: connected boolean) */
  DISK_STATUS: 'disk:status'
} as const

/**
 * 데이터 폴더 게이트 상태 (D-038)
 * - needs-setup: 데이터 폴더 미지정 (최초 실행)
 * - waiting-disk: 폴더 지정됐지만 SSD 미연결 — 렌더러가 부트스트랩을 폴링하며 대기
 * - ready: DB 열림 — 본 화면 진입 가능
 */
export type GateState = 'ready' | 'needs-setup' | 'waiting-disk'

export interface AppBootstrap {
  appVersion: string
  state: GateState
  /** 지정된 데이터 폴더 — 미지정이면 null */
  dataDir: string | null
  /** state가 ready일 때만 유효 (아니면 빈 문자열/0) */
  dbPath: string
  productCount: number
  /** 이번 실행에서 자동 마감된 과거 날짜(YYYY-MM-DD, 오름차순) — AppShell이 1회 안내 토스트로 노출(D-015) */
  closedDates: string[]
}

export interface Product {
  id: number
  name: string
  sortOrder: number
  isActive: boolean
}

/** preload가 렌더러에 노출하는 API 형태 */
export interface RendererApi {
  bootstrap: () => Promise<AppBootstrap>
  listProducts: () => Promise<Product[]>
  /** 기준정보 목록 — 종류별 행 타입으로 좁혀짐 */
  listMaster: <K extends MasterKind>(kind: K) => Promise<IpcResult<MasterRowMap[K][]>>
  /** 기준정보 변경 계열 — 성공 시 해당 종류의 최신 목록을 돌려준다 */
  createMaster: (input: MasterCreateInput) => Promise<IpcResult<MasterRow[]>>
  updateMaster: (input: MasterUpdateInput) => Promise<IpcResult<MasterRow[]>>
  setMasterActive: (input: MasterSetActiveInput) => Promise<IpcResult<MasterRow[]>>
  moveMaster: (input: MasterMoveInput) => Promise<IpcResult<MasterRow[]>>
  /** 거래처 검색 — 활성 거래처 중 초성/부분 일치 상위 N건 */
  searchCustomers: (query: string) => Promise<IpcResult<SearchableCustomer[]>>
  /** 판매일지 — 일자별 조회/저장 (저장 성공 시 저장 후 최신 목록 반환) */
  listSales: (date: string) => Promise<IpcResult<SalesEntryRow[]>>
  saveSales: (input: SaveSalesInput) => Promise<IpcResult<SalesEntryRow[]>>
  /** 매입처 현황 — 일자·매입처별 품목 수량 조회/저장 */
  listSupplierTxns: (date: string, supplierId: number) => Promise<IpcResult<SupplierTxnRow[]>>
  saveSupplierTxns: (input: SaveSupplierInput) => Promise<IpcResult<SupplierTxnRow[]>>
  /** 매입처 누적 잔고 — 전체 매입처 */
  listSupplierBalances: () => Promise<IpcResult<SupplierBalanceRow[]>>
  /** 금일현황 — 일자별 실시간 조회 */
  getDailyStatus: (date: string) => Promise<IpcResult<DailyStatusResponse>>
  /** 금일현황 저장 — 스냅샷 upsert + 이후 저장된 날짜 연쇄 재계산 */
  saveDailyStatus: (date: string) => Promise<IpcResult<DailyStatusResponse>>
  /** 차량별 실측 재고 — 해당 날짜 조회(기록 없으면 직전 기록일 이월 프리필, D-045) */
  listVehicleStocks: (date: string) => Promise<IpcResult<VehicleStockResponse>>
  /** 차량별 실측 재고 저장 — 셀 단위 조정(0/0이면 행 삭제, 아니면 upsert) */
  saveVehicleStocks: (input: SaveVehicleStockInput) => Promise<IpcResult<VehicleStockResponse>>
  /** 엑셀 내보내기 — 저장 다이얼로그 취소는 canceled=true (오류 아님, D-036) */
  exportDailyExcel: (date: string) => Promise<IpcResult<ExportExcelResult>>
  exportSalesExcel: (date: string) => Promise<IpcResult<ExportExcelResult>>
  /** 최초 설정 — 데이터 폴더 선택 다이얼로그 (취소는 canceled=true, 오류 아님) */
  chooseDataDir: () => Promise<IpcResult<{ canceled: boolean }>>
  /** 설정 화면 "데이터 보관" 카드 정보 */
  getSettingsInfo: () => Promise<IpcResult<SettingsInfo>>
  /** 데이터 폴더 변경 — 새 폴더가 비어 있으면 현재 DB 복사, 있으면 그 DB 사용 (취소는 canceled=true) */
  changeDataDir: () => Promise<IpcResult<ChangeDataDirResult>>
  /** 수동 백업 — SSD·로컬 양쪽 저장 (D-009) */
  runBackup: () => Promise<IpcResult<BackupRunResult>>
  /** 백업에서 복원 — 파일 선택 취소는 canceled=true (오류 아님) */
  restoreBackup: () => Promise<IpcResult<RestoreResult>>
  /** SSD 분리/재연결 푸시 구독 — 반환 함수로 구독 해제 */
  onDiskStatus: (listener: (connected: boolean) => void) => () => void
}
