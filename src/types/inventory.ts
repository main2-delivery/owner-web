// 재고·발주 (DUDU-36, 42, 52, 65). 재료 목록·등록만 store-server 와 연동, 나머지는 목업
export interface Ingredient {
  id: number
  name: string
  unit: string // 서버: g · ml · 개 (목업: kg, L, 장)
  stock: number
  safetyStock: number
  usedToday: number // 서버에 아직 없음 (주문 차감 이력이 생기면 계산)
}

// 재료 단위 (store-server IngredientCreateRequest 규칙)
export type IngredientUnit = 'g' | 'ml' | '개'

// store-server IngredientResponse
export interface IngredientRow {
  ingredientId: number
  name: string
  unit: IngredientUnit
  stock: number // 단위 기준 정수 (1.5kg → 1500)
  safetyStock: number
}

export interface IngredientCreateRequest {
  name: string // 50자 이하, 가게 안에서 겹치면 409
  unit: IngredientUnit
  stock: number // 0 이상 정수
  safetyStock: number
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
