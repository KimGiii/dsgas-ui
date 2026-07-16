/**
 * 프리뷰 하네스 전용 인메모리 목(mock) — Electron/preload 없이 브라우저에서 실제 렌더러를
 * 띄우기 위해 window.api(RendererApi) 전체를 그럴듯한 데이터로 구현한다.
 * 프로덕션 빌드(electron.vite.config.ts)와 완전히 분리 — src/ 를 오염시키지 않는다.
 */
import type { RendererApi, AppBootstrap, Product, GateState } from '@shared/ipc'
import type { MasterKind, MasterRowMap, SupplierRow } from '@shared/master'
import type { SalesEntryRow } from '@shared/sales'
import type { SupplierTxnRow, SupplierBalanceRow } from '@shared/supplier'
import type { VehicleStockResponse } from '@shared/vehicleStock'
import type { SearchableCustomer } from '@shared/search/customerSearch'
import type { DailyStatusResponse } from '@shared/dailyStatus'
import { computeDailyStatus } from '@shared/calc/dailyStatus'
import { addDays, todayISO } from '@shared/date'

const PRODUCT_NAMES = [
  'O2', 'N2', 'Ar', 'Mix', 'Co2 20', 'Co2 40', 'A/C', 'Lo2', 'Ln2', 'LPG20',
  'LPG50', 'B/T', 'N2O', 'Eo', 'Lar', 'He', '수소', 'uAr', 'uN2', 'uHe', 'uAc', 'uO2'
]

const products: Product[] = PRODUCT_NAMES.map((name, i) => ({
  id: i + 1,
  name,
  sortOrder: i,
  isActive: true
}))

// 사용 중지된 품목·차량 각 1건 — 기준정보의 중지 목록 분리(D-064)를 모든 탭에서 눌러볼 수 있게
products.push({ id: PRODUCT_NAMES.length + 1, name: '구품목', sortOrder: PRODUCT_NAMES.length, isActive: false })

// 금일현황 표의 열 — 실제 화면과 같이 사용 중 품목만(중지 품목은 열로 서지 않는다)
const calcProducts = products.filter((p) => p.isActive).map((p) => ({ id: p.id, name: p.name }))

const suppliers: SupplierRow[] = [
  { id: 1, name: '대덕', showOnDashboard: true, isActive: true },
  { id: 2, name: '가스켐', showOnDashboard: true, isActive: true },
  { id: 3, name: '대덕가스텍', showOnDashboard: false, isActive: true },
  { id: 4, name: 'ms', showOnDashboard: false, isActive: true },
  { id: 5, name: '극동', showOnDashboard: false, isActive: true },
  { id: 6, name: '창고', showOnDashboard: false, isActive: true },
  { id: 7, name: '299', showOnDashboard: false, isActive: true },
  { id: 8, name: '가스코', showOnDashboard: false, isActive: true },
  { id: 9, name: '용기구입', showOnDashboard: false, isActive: false }
]

const vehicles: MasterRowMap['vehicle'][] = ['창고', '6916', '8395', '9070', '1196'].map(
  (name, i) => ({ id: i + 1, name, sortOrder: i, isActive: true })
)
vehicles.push({ id: vehicles.length + 1, name: '폐차1234', sortOrder: vehicles.length, isActive: false })

const customers: MasterRowMap['customer'][] = [
  { id: 1, name: '한빛용접', phone: '042-000-0001', memo: '유성구 관평동', isActive: true },
  { id: 2, name: '대전조선', phone: '042-000-0002', memo: null, isActive: true },
  { id: 3, name: '삼성정밀', phone: '010-0000-0003', memo: '월 정기', isActive: true },
  { id: 4, name: '동방스틸', phone: '042-000-0004', memo: null, isActive: true },
  { id: 5, name: '금성기공', phone: '010-0000-0005', memo: null, isActive: true },
  { id: 6, name: '대한특수가스', phone: '042-000-0006', memo: null, isActive: true },
  { id: 7, name: '유성용접', phone: '042-000-0007', memo: null, isActive: true },
  { id: 8, name: '중앙레이저', phone: '010-0000-0008', memo: '세종', isActive: true },
  { id: 9, name: '보람산업', phone: '042-000-0009', memo: null, isActive: true },
  { id: 10, name: '태양절단', phone: '010-0000-0010', memo: null, isActive: true },
  { id: 11, name: '경일기업', phone: '042-000-0011', memo: null, isActive: true },
  { id: 12, name: '신흥공업사', phone: '042-000-0012', memo: '폐업 예정', isActive: false }
]

/** 매입처 누적 잔고 — 대덕 +3(용기 보유), 가스켐 −2(우리 용기 맡김), 나머지 혼재 */
const supplierBalances: SupplierBalanceRow[] = [
  { supplierId: 1, balance: 3 },
  { supplierId: 2, balance: -2 },
  { supplierId: 3, balance: 0 },
  { supplierId: 4, balance: 5 },
  { supplierId: 5, balance: -1 },
  { supplierId: 6, balance: 2 },
  { supplierId: 7, balance: 0 },
  { supplierId: 8, balance: 4 },
  { supplierId: 9, balance: 0 }
]

/** 전일 마감 스냅샷 — 앞 13품목만 재고 보유, 나머지는 0 (0 값 시각적 소거 확인용) */
const prevSnapshots = products.map((p, i) => ({
  productId: p.id,
  fullQty: [40, 22, 10, 6, 20, 14, 8, 5, 3, 12, 9, 4, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0][i],
  emptyQty: [12, 8, 4, 2, 6, 5, 3, 2, 1, 4, 3, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0][i],
  rentalQty: [5, 3, 1, 0, 2, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0][i]
}))

/** 오늘 판매 — 대여(+)·회수(−)·부족(실병재고 음수) 케이스 혼재.
 * 부족 2건을 의도적으로 만든다: Co2 40(전일 14, 판매 18 → −4), Ln2(전일 3, 판매 5 → −2).
 * 대시보드 금일재고 실병재고 행에 is-shortage(danger) 셀 2곳이 실제 노출된다(D-051). */
const salesLines = [
  { customerId: 1, productId: 1, fullOut: 8, emptyIn: 3 },
  { customerId: 2, productId: 1, fullOut: 2, emptyIn: 2 },
  { customerId: 3, productId: 2, fullOut: 1, emptyIn: 6 },
  { customerId: 4, productId: 3, fullOut: 3, emptyIn: 1 },
  { customerId: 1, productId: 6, fullOut: 18, emptyIn: 2 },
  { customerId: 5, productId: 5, fullOut: 4, emptyIn: 4 },
  { customerId: 6, productId: 10, fullOut: 2, emptyIn: 0 },
  { customerId: 4, productId: 9, fullOut: 5, emptyIn: 0 }
]

const supplierLines = [
  { productId: 1, fullIn: 5, emptyOut: 3 },
  { productId: 5, fullIn: 10, emptyOut: 0 },
  { productId: 2, fullIn: 0, emptyOut: 2 }
]

const computed = computeDailyStatus({
  products: calcProducts,
  prevSnapshots,
  salesLines,
  supplierLines
})

function dailyStatusFor(date: string): DailyStatusResponse {
  return { ...computed, date, isClosed: date < todayISO() }
}

const productName = (id: number): string => products.find((p) => p.id === id)?.name ?? ''
const customerName = (id: number): string => customers.find((c) => c.id === id)?.name ?? ''

/** 오늘 판매일지 — 저장된 전표(id 보유). 다른 날짜는 빈 목록(빈 상태 확인용) */
const todaySalesRows: SalesEntryRow[] = salesLines.map((line, i) => ({
  id: i + 1,
  customerId: line.customerId,
  customerName: customerName(line.customerId),
  productId: line.productId,
  fullOut: line.fullOut,
  emptyIn: line.emptyIn,
  memo: i === 0 ? '월말 정산' : i === 4 ? '긴급 추가' : null
}))

/** 매입처(대덕)의 오늘 인수/반납 몇 품목 */
const supplierTxnRows: SupplierTxnRow[] = [
  { productId: 1, fullIn: 5, emptyOut: 3 },
  { productId: 2, fullIn: 3, emptyOut: 2 },
  { productId: 5, fullIn: 10, emptyOut: 0 },
  { productId: 6, fullIn: 2, emptyOut: 4 }
]

/** 차량별 실측 — 앞 6품목만 값 (이월 프리필 안내 노출용 prefilledFrom) */
const vehicleFull: Record<number, number[]> = {
  1: [20, 8, 4, 2, 10, 6],
  2: [6, 4, 2, 1, 3, 2],
  3: [4, 2, 1, 0, 2, 1],
  4: [2, 1, 0, 0, 1, 0],
  5: [0, 1, 1, 0, 0, 0]
}
const vehicleEmpty: Record<number, number[]> = {
  1: [4, 2, 1, 0, 2, 1],
  2: [2, 1, 0, 0, 1, 0],
  3: [1, 0, 0, 0, 0, 0],
  4: [0, 0, 0, 0, 0, 0],
  5: [1, 0, 0, 0, 0, 0]
}

function vehicleStockFor(date: string): VehicleStockResponse {
  // 실제 화면과 같이 사용 중 차량만 행으로 선다
  const rows = vehicles
    .filter((v) => v.isActive)
    .flatMap((v) =>
      [1, 2, 3, 4, 5, 6].map((pid, idx) => ({
        vehicleId: v.id,
        productId: pid,
        fullQty: vehicleFull[v.id]?.[idx] ?? 0,
        emptyQty: vehicleEmpty[v.id]?.[idx] ?? 0
      }))
    )
  return { date, rows, updatedAt: null, prefilledFrom: addDays(date, -1) }
}

const ok = <T>(data: T): { ok: true; data: T } => ({ ok: true, data })

const listByKind: { [K in MasterKind]: MasterRowMap[K][] } = {
  product: products.map((p) => ({ id: p.id, name: p.name, sortOrder: p.sortOrder, isActive: p.isActive })),
  vehicle: vehicles,
  supplier: suppliers,
  customer: customers
}

export interface MockOptions {
  gateState?: GateState
  diskLost?: boolean
}

export function createMockApi(options: MockOptions = {}): RendererApi {
  const gateState: GateState = options.gateState ?? 'ready'

  const bootstrap: AppBootstrap = {
    appVersion: '0.1.0',
    state: gateState,
    dataDir: gateState === 'needs-setup' ? null : 'E:\\대승가스\\data',
    dbPath: 'E:\\대승가스\\data\\dsgas.db',
    productCount: products.length,
    closedDates: []
  }

  return {
    bootstrap: async () => bootstrap,
    listProducts: async () => products,
    listMaster: async (kind) => ok(listByKind[kind]) as never,
    createMaster: async () => ok(listByKind.product),
    updateMaster: async () => ok(listByKind.product),
    // 사용 중지/다시 사용은 프리뷰에서도 실제로 반영한다 — 목록이 나뉘는 화면(D-064)을 눌러볼 수 있게
    setMasterActive: async (input) => {
      const rows = listByKind[input.kind]
      const row = rows.find((r) => r.id === input.id)
      if (row) row.isActive = input.isActive
      return ok(rows) as never
    },
    moveMaster: async (input) => ok(listByKind[input.kind]) as never,
    searchCustomers: async (query: string) => {
      const q = query.trim()
      const active = customers
        .filter((c) => c.isActive)
        .map((c) => ({ id: c.id, name: c.name, phone: c.phone } as SearchableCustomer))
      const matched = q.length === 0 ? active : active.filter((c) => c.name.includes(q) || (c.phone?.includes(q) ?? false))
      return ok(matched.slice(0, 8))
    },
    listSales: async (date: string) => ok(date === todayISO() ? todaySalesRows : []),
    saveSales: async (input) =>
      ok(
        input.lines.map((line, i) => ({
          id: i + 1,
          customerId: line.customerId,
          customerName: customerName(line.customerId),
          productId: line.productId,
          fullOut: line.fullOut,
          emptyIn: line.emptyIn,
          memo: line.memo ?? null
        }))
      ),
    listSupplierTxns: async (_date: string, supplierId: number) =>
      ok(supplierId === 1 ? supplierTxnRows : []),
    saveSupplierTxns: async (input) =>
      ok(
        input.lines
          .filter((l) => l.fullIn > 0 || l.emptyOut > 0)
          .map((l) => ({ productId: l.productId, fullIn: l.fullIn, emptyOut: l.emptyOut }))
      ),
    listSupplierBalances: async () => ok(supplierBalances),
    getDailyStatus: async (date: string) => ok(dailyStatusFor(date)),
    saveDailyStatus: async (date: string) => ok(dailyStatusFor(date)),
    listVehicleStocks: async (date: string) => ok(vehicleStockFor(date)),
    saveVehicleStocks: async (input) =>
      ok({ date: input.date, rows: input.lines, updatedAt: new Date().toISOString(), prefilledFrom: null }),
    exportDailyExcel: async () => ok({ canceled: false, filePath: 'E:\\대승가스\\내보내기\\금일현황.xlsx' }),
    exportSalesExcel: async () => ok({ canceled: false, filePath: 'E:\\대승가스\\내보내기\\판매일지.xlsx' }),
    chooseDataDir: async () => ok({ canceled: false }),
    getSettingsInfo: async () =>
      ok({
        dataDir: 'E:\\대승가스\\data',
        dbPath: 'E:\\대승가스\\data\\dsgas.db',
        lastBackupAt: addDays(todayISO(), -1) + 'T18:02:00'
      }),
    changeDataDir: async () => ok({ canceled: true }),
    runBackup: async () =>
      ok({ ssdPath: 'E:\\대승가스\\백업', localPath: 'C:\\대승가스\\백업', at: new Date().toISOString() }),
    restoreBackup: async () => ok({ canceled: true }),
    onDiskStatus: (listener: (connected: boolean) => void) => {
      if (options.diskLost) {
        // 다음 틱에 분리 알림 — DiskGuard 오버레이 노출
        setTimeout(() => listener(false), 60)
      }
      return () => {}
    }
  }
}
