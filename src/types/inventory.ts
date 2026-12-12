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
  createdAt: string // 2026-12-13T14:26:00
}

export interface LedgerPage {
  items: LedgerItem[]
  nextCursor: number | null // 다음 요청의 before. null 이면 끝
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
