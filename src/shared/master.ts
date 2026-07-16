import { z } from 'zod'

/**
 * 기준정보(품목/차량/매입처/거래처) 공유 타입 + IPC 입력 검증 스키마.
 * 메인(검증)·프리로드(타입)·렌더러(폼)가 함께 사용한다.
 */

export const MASTER_KINDS = ['product', 'vehicle', 'supplier', 'customer'] as const
export type MasterKind = (typeof MASTER_KINDS)[number]

/** 순서 변경(↑↓)을 지원하는 종류 — 매입처는 시드순, 거래처는 이름순 고정 (D-022) */
export const ORDERABLE_KINDS = ['product', 'vehicle'] as const
export type OrderableKind = (typeof ORDERABLE_KINDS)[number]

export interface ProductRow {
  id: number
  name: string
  sortOrder: number
  isActive: boolean
}

export interface VehicleRow {
  id: number
  name: string
  sortOrder: number
  isActive: boolean
}

export interface SupplierRow {
  id: number
  name: string
  /** 금일현황 화면에 누적 잔고 카드 표시 여부 */
  showOnDashboard: boolean
  isActive: boolean
}

export interface CustomerRow {
  id: number
  name: string
  phone: string | null
  memo: string | null
  isActive: boolean
}

export interface MasterRowMap {
  product: ProductRow
  vehicle: VehicleRow
  supplier: SupplierRow
  customer: CustomerRow
}

export type MasterRow = MasterRowMap[MasterKind]

/** IPC 응답 공통 봉투 — 실패 시 사용자에게 보여줄 한글 원인 메시지 */
export type IpcResult<T> = { ok: true; data: T } | { ok: false; error: string }

const idSchema = z.number().int().positive('잘못된 항목입니다')
const nameSchema = z
  .string('이름을 입력해 주세요')
  .trim()
  .min(1, '이름을 입력해 주세요')
  .max(50, '이름은 50자 이내로 입력해 주세요')
const phoneSchema = z.string().trim().max(30, '전화번호는 30자 이내로 입력해 주세요')
const memoSchema = z.string().trim().max(200, '메모는 200자 이내로 입력해 주세요')

export const masterKindSchema = z.enum(MASTER_KINDS, '잘못된 기준정보 종류입니다')

export const masterCreateSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('product'), name: nameSchema }),
  z.object({ kind: z.literal('vehicle'), name: nameSchema }),
  z.object({
    kind: z.literal('supplier'),
    name: nameSchema,
    showOnDashboard: z.boolean().default(false)
  }),
  z.object({
    kind: z.literal('customer'),
    name: nameSchema,
    phone: phoneSchema.optional(),
    memo: memoSchema.optional()
  })
])
export type MasterCreateInput = z.input<typeof masterCreateSchema>

export const masterUpdateSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('product'), id: idSchema, name: nameSchema }),
  z.object({ kind: z.literal('vehicle'), id: idSchema, name: nameSchema }),
  z.object({
    kind: z.literal('supplier'),
    id: idSchema,
    name: nameSchema.optional(),
    showOnDashboard: z.boolean().optional()
  }),
  z.object({
    kind: z.literal('customer'),
    id: idSchema,
    name: nameSchema.optional(),
    phone: phoneSchema.optional(),
    memo: memoSchema.optional()
  })
])
export type MasterUpdateInput = z.input<typeof masterUpdateSchema>

export const masterSetActiveSchema = z.object({
  kind: masterKindSchema,
  id: idSchema,
  isActive: z.boolean()
})
export type MasterSetActiveInput = z.infer<typeof masterSetActiveSchema>

export const masterMoveSchema = z.object({
  kind: z.enum(ORDERABLE_KINDS, '순서 변경은 품목·차량만 가능합니다'),
  id: idSchema,
  direction: z.enum(['up', 'down'])
})
export type MasterMoveInput = z.infer<typeof masterMoveSchema>
