// 재고·발주 (DUDU-36, 42, 52, 65). 재료·추가 항목은 store-server 와 연동, 나머지는 목업
export interface Ingredient {
  id: number
  name: string
  unit: string // 서버: g · ml · 개 (목업: kg, L, 장)
  stock: number
  safetyStock: number
  usedToday: number // 서버에 아직 없음 (주문 차감 이력이 생기면 계산)
  customValues?: CustomValues // 점주가 추가한 항목 값 (서버만)
}

// 추가 항목 값. 키는 항목 번호(JSON 이라 "1" 같은 문자열). 글자 string · 숫자 number · 날짜 "2026-12-20" · 빈칸 null
export type CustomValue = string | number | null
export type CustomValues = Record<string, CustomValue>
// 보낼 때: 숫자도 글자("1200")로 보내도 서버가 받는다. 빈칸은 null 로 지운다. 빠진 항목은 그대로 둔다
export type CustomValuesRequest = Record<string, string | null>

// 재료 단위 (store-server IngredientCreateRequest 규칙)
export type IngredientUnit = 'g' | 'ml' | '개'

// store-server IngredientResponse
export interface IngredientRow {
  ingredientId: number
  name: string
  unit: IngredientUnit
  stock: number // 단위 기준 정수 (1.5kg → 1500)
  safetyStock: number
  customValues: CustomValues
}

// 재료 수정: 이름·안전 재고만 (단위·수량은 바꾸지 않는다. 수량은 입고·조정으로)
export interface IngredientUpdateRequest {
  name: string
  safetyStock: number
  customValues?: CustomValuesRequest
}

// 점주가 추가하는 재료 항목 (store-server CustomColumn). 값은 재료 등록·수정의 customValues 로 넣는다
export type CustomColumnType = 'TEXT' | 'NUMBER' | 'DATE'

export interface CustomColumn {
  customColumnId: number
  label: string // 30자 이하, 가게 안에서 겹치면 409
  type: CustomColumnType
  unit: string | null // 단위 코드 (KG 등). NUMBER 만
  unitLabel: string | null // 화면 표시 (kg)
}

export interface CustomUnit {
  code: string
  label: string
}

export interface CustomColumnCreateRequest {
  label: string
  type: CustomColumnType
  unit: string | null
}

export interface IngredientCreateRequest {
  name: string // 50자 이하, 가게 안에서 겹치면 409
  unit: IngredientUnit
  stock: number // 0 이상 정수
  safetyStock: number
  customValues?: CustomValuesRequest
}

export type StockLevel = 'ENOUGH' | 'LOW' | 'SHORT'

export interface RecipeItem {
  ingredientId: number
  amount: number
  unit: string // g, ml
}

export interface Recipe {
  menuName: string
  items: RecipeItem[]
}

// 재고 원장 (store-server stock_ledger). 추가만 되고 고치거나 지우지 않는다
export type LedgerType = 'INITIAL' | 'ADJUST' | 'INBOUND' | 'DEDUCT' | 'RESTORE'

export interface LedgerItem {
  ledgerId: number
  ingredientId: number
  ingredientName: string
  unit: string
  type: LedgerType
  typeLabel: string // 최초등록 · 조정 · 입고 · 주문 차감 · 주문 취소 복원
  delta: number // + 늘어남 / - 줄어듦 (기준 단위 정수)
  stockAfter: number // 이 기록 직후 수량
  reason: string | null // 조정일 때만
  reasonLabel: string | null
  inboundId: number | null // 입고 줄이면 입고 번호
  orderId: number | null // 주문 차감·복원 줄이면 주문 번호
  createdAt: string // 2026-12-13T14:26:00
}

export interface LedgerPage {
  items: LedgerItem[]
  nextCursor: number | null // 다음 요청의 before. null 이면 끝
}

// 기간 원장 (원장 탭): 기간 안 전부(오래된 순, 최대 500줄). 재료를 골랐을 때만 기초·기말이 온다
export interface LedgerPeriod {
  opening: number | null // 기초: 기간 시작 직전 재고
  closing: number | null // 기말: 기간 끝 시점 재고
  items: LedgerItem[]
  truncated: boolean // 500줄을 넘어 잘렸으면 true
}

export interface LedgerFilter {
  ingredientId?: number
  type?: LedgerType
  from?: string // yyyy-MM-dd (포함)
  to?: string // yyyy-MM-dd (포함)
}

// 조정 사유 (폐기 · 분실·파손 · 실사 오차 · 기타). 서버 목록을 그대로 쓴다
export interface AdjustReason {
  code: string
  label: string
}

// 조정: 실제로 센 수량을 보내면 서버가 차이를 계산한다 (차이 0 도 기록)
export interface AdjustRequest {
  actualStock: number
  reason: string
}

export interface AdjustResult {
  ingredientId: number
  delta: number
  stockAfter: number
  reason: string
}

// 목업 원장 한 줄
export interface LedgerEntry {
  time: string
  kind: 'ORDER' | 'STOCKTAKE' | 'INBOUND'
  label: string
  delta: number
}

export interface PurchaseSuggestion {
  ingredientId: number
  expectedUse: number // 앞으로 3일
  suggested: number // 0 이면 발주 필요 없음
}

export interface DemandForecast {
  day: string
  orders: number
  predicted: boolean
}

// ── 거래처 · 입고 · 발주서 (store-server B2~B4, DUDU-36) ──
// 수량은 재료 기준 단위(g·ml·개) 정수, 금액은 원 정수. 시각은 서버 LocalDateTime ("2026-12-13T15:40:00")

export interface Supplier {
  supplierId: number
  name: string
  phone: string | null
  managerName: string | null
  memo: string | null
  createdAt: string
}

// 등록·수정(전체 교체). 이름만 필수, 빈 글자는 서버가 비움으로 저장
export interface SupplierRequest {
  name: string
  phone: string | null
  managerName: string | null
  memo: string | null
}

// 재료-거래처 연결: 이 재료를 이 거래처에서 포장 1개(packQty 기준 단위)에 packPrice 원으로 산다
export interface IngredientSupplier {
  ingredientSupplierId: number
  ingredientId: number
  ingredientName: string
  unit: string
  supplierId: number
  supplierName: string
  packName: string // 포대 · 박스 · 봉
  packQty: number
  packPrice: number
  isDefault: boolean // 재료당 하나. 첫 연결은 자동으로 기본
}

export interface SupplierDetail {
  supplier: Supplier
  items: IngredientSupplier[]
}

export interface IngredientSupplierRequest {
  packName: string
  packQty: number
  packPrice: number
}

export interface IngredientSupplierCreateRequest extends IngredientSupplierRequest {
  supplierId: number
}

export interface InboundItem {
  inboundItemId: number
  ingredientId: number
  ingredientName: string
  unit: string
  quantity: number
  amount: number
  unitPrice: number // 금액 ÷ 수량 (소수 둘째 자리)
  purchaseOrderItemId: number | null
}

// 입고 1건 = 송장 1장
export interface InboundSummary {
  inboundId: number
  supplierId: number | null // 비어 있으면 등록 안 된 곳 (시장 등)
  supplierName: string | null
  purchaseOrderId: number | null // 발주서로 받았으면 그 번호
  totalAmount: number
  itemCount: number
  memo: string | null
  receivedAt: string
  createdAt: string
}

export interface Inbound extends Omit<InboundSummary, 'itemCount'> {
  items: InboundItem[]
}

export interface InboundPage {
  items: InboundSummary[]
  nextCursor: number | null
}

export interface InboundFilter {
  supplierId?: number
  from?: string // yyyy-MM-dd (포함)
  to?: string
}

export interface InboundLineRequest {
  ingredientId: number
  quantity: number
  amount: number
}

// 직접 입고 (발주서 없이). 같은 재료는 한 줄로 합쳐서 보낸다
export interface InboundCreateRequest {
  supplierId: number | null
  memo: string | null
  items: InboundLineRequest[]
}

// 초안 → 확정 → 부분 입고 → 입고 완료. 초안·확정에서 취소
export type PurchaseOrderStatus = 'DRAFT' | 'CONFIRMED' | 'PARTIALLY_RECEIVED' | 'RECEIVED' | 'CANCELLED'

export interface PurchaseOrderItem {
  purchaseOrderItemId: number
  ingredientId: number
  ingredientName: string
  unit: string
  packName: string // 발주 당시 연결 값 복사
  packQty: number
  packPrice: number
  packCount: number
  lineAmount: number
  orderedQty: number // packQty × packCount
  receivedQty: number
  remainingQty: number // 더 받았으면 0
}

export interface PurchaseOrderSummary {
  purchaseOrderId: number
  supplierId: number
  supplierName: string
  status: PurchaseOrderStatus
  statusLabel: string
  expectedDate: string | null // yyyy-MM-dd
  totalAmount: number // 예상 금액 (포장 가격 × 개수 합)
  itemCount: number
  createdAt: string
  confirmedAt: string | null
}

export interface PurchaseOrder extends Omit<PurchaseOrderSummary, 'itemCount'> {
  memo: string | null
  cancelledAt: string | null
  items: PurchaseOrderItem[]
  inbounds: InboundSummary[]
}

export interface PurchaseOrderPage {
  items: PurchaseOrderSummary[]
  nextCursor: number | null
}

export interface PurchaseOrderFilter {
  status?: PurchaseOrderStatus
  supplierId?: number
}

export interface PurchaseOrderLineRequest {
  ingredientId: number
  packCount: number
}

// 초안 수정은 거래처를 뺀 전체 교체
export interface PurchaseOrderUpdateRequest {
  expectedDate: string | null
  memo: string | null
  items: PurchaseOrderLineRequest[]
}

export interface PurchaseOrderCreateRequest extends PurchaseOrderUpdateRequest {
  supplierId: number
}

// 발주서로 입고: 일부 품목만, 일부 양만 받아도 된다 (더 받아도 됨)
export interface PurchaseOrderReceiveRequest {
  memo: string | null
  items: { purchaseOrderItemId: number; quantity: number; amount: number }[]
}

// 레시피 (store-server). 메뉴는 owner-server 메뉴의 매장별 복사본이라 메뉴 관리에서 바꾸면 따라 바뀐다
export interface StoreMenu {
  menuId: number
  name: string
  price: number | null
  recipeCount: number // 레시피에 넣은 재료 수. 0 이면 팔아도 재고가 안 빠짐
}

// 메뉴 1개를 만들 때 쓰는 재료 양 (기준 단위 g·ml·개 정수)
export interface RecipeLine {
  ingredientId: number
  ingredientName: string
  unit: string
  quantity: number
}

// items 가 비어 있으면 레시피 없음 → 주문이 들어와도 이 메뉴는 재고를 빼지 않는다
export interface MenuRecipe {
  menuId: number
  menuName: string
  items: RecipeLine[]
}

// 통째로 저장: 보낸 목록이 새 레시피 (최대 50줄, 같은 재료 두 줄이면 400)
export interface RecipeUpdateRequest {
  items: { ingredientId: number; quantity: number }[]
}

// 실사 보정 제안 (DUDU-65). 실사를 저장하면 잠시 뒤 서버가 계산해서 만든다
//  예) 카페 라떼 · 우유 220ml → 237ml (+7.7%): 최근 실사들로 보면 레시피보다 약 k 배(±sd) 쓰이고 있음
export interface CorrectionSuggestion {
  suggestionId: number
  ingredientId: number
  ingredientName: string
  unit: string
  menuId: number
  menuName: string | null
  recipeQty: number
  newQty: number
  changePercent: number
  k: number // 지금 레시피 대비 실제 사용 배수
  sd: number // k 의 흔들림
  kCommon: number // 재료 공통값
  wastePerDay: number // 메뉴와 상관없이 하루에 빠지는 양
  intervalCount: number // 계산에 쓴 실사 구간 수
  computedAt: string
  status: 'PENDING' | 'APPLIED' | 'DISMISSED' | 'SUPERSEDED' | 'NONE'
}
