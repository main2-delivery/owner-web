// 자동 발주 (DUDU-42, store-server)

// 점검 한 줄. problems: SAFETY_STOCK_ZERO(안전재고 0), NO_DEFAULT_SUPPLIER(기본 거래처 없음) → 자동 발주에서 빠짐
export interface AutoOrderIngredient {
  ingredientId: number
  name: string
  unit: string
  autoOrder: boolean // 지금 자동 발주 대상인지
  autoOrderSet: boolean | null // 점주가 정한 값 (null = 기본: 레시피에 쓰이면 켜짐)
  inRecipe: boolean
  stock: number
  incoming: number // 확정됐지만 아직 안 들어온 양
  safetyStock: number
  belowSafety: boolean
  supplierId: number | null
  supplierName: string | null
  leadTimeDays: number | null
  problems: ('SAFETY_STOCK_ZERO' | 'NO_DEFAULT_SUPPLIER')[]
}

export interface AutoOrderStatus {
  enabled: boolean
  readyCount: number
  problemCount: number
  ingredients: AutoOrderIngredient[]
}

export type AutoOrderAction = 'CREATED' | 'UPDATED' | 'SKIPPED_TODAY' | 'NO_ORDER' | 'FAILED'

export interface AutoOrderRunResult {
  supplierId: number
  supplierName: string
  action: AutoOrderAction
  purchaseOrderId: number | null
  triggeredBy: string[]
  itemCount: number
  modelAction: string | null
  message: string | null
}

export interface AutoOrderRun {
  enabled: boolean
  suppliers: AutoOrderRunResult[]
}

// 자동 발주 초안의 근거. method: model = LightGBM 예측, recent = 쓴 만큼 시키기 (기록 8주 미만)
export interface AutoOrderPlanItem {
  ingredientId: number
  name: string
  unit: string
  method: 'model' | 'recent'
  historyDays: number
  horizonDays: number
  forecastTotal: number
  daily: number[]
  stock: number
  incoming: number
  safetyStock: number
  orderQty: number
  packCount: number
}

export interface AutoOrderPlan {
  purchaseOrderId: number
  modelAction: string
  computedAt: string
  triggerIngredientId: number
  firstDay: string
  items: AutoOrderPlanItem[]
}
