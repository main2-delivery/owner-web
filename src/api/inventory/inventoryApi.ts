import { client } from '../client'
import { idempotencyHeader } from '../../utils/requestId'
import type { ApiResponse } from '../../types/common'
import type {
  AdjustReason,
  AdjustRequest,
  AdjustResult,
  CorrectionSuggestion,
  CustomColumn,
  CustomColumnCreateRequest,
  CustomUnit,
  IngredientCreateRequest,
  IngredientRow,
  IngredientUpdateRequest,
  LedgerFilter,
  LedgerPage,
  LedgerPeriod,
} from '../../types/inventory'

// store-server (매장 관리 시스템, 8084). vite 프록시가 /api/owner/saas 를 store-server 로 넘긴다.
// 가게가 매장 관리에 가입해야 쓸 수 있다. 미가입이면 매장 API 가 404 TENANT_NOT_FOUND
const base = (storeId: number) => `/owner/saas/stores/${storeId}`

export const inventoryApi = {
  // 매장 관리 가입: 매장 전용 DB 스키마를 만든다 (DUDU-56)
  subscribe: (storeId: number) =>
    client
      .post<ApiResponse<{ storeId: number; schemaName: string; status: string }>>('/owner/saas/tenants', { storeId })
      .then((r) => r.data.data),

  // 재료 (DUDU-36). 수량은 단위(g·ml·개) 기준 정수. 삭제는 "삭제 표시"라 목록에서만 빠지고 같은 이름으로 다시 등록할 수 있다
  getIngredients: (storeId: number) =>
    client.get<ApiResponse<IngredientRow[]>>(`${base(storeId)}/ingredients`).then((r) => r.data.data),
  createIngredient: (storeId: number, req: IngredientCreateRequest) =>
    client.post<ApiResponse<IngredientRow>>(`${base(storeId)}/ingredients`, req).then((r) => r.data.data),
  updateIngredient: (storeId: number, ingredientId: number, req: IngredientUpdateRequest) =>
    client
      .put<ApiResponse<IngredientRow>>(`${base(storeId)}/ingredients/${ingredientId}`, req)
      .then((r) => r.data.data),
  deleteIngredient: (storeId: number, ingredientId: number) =>
    client.delete<ApiResponse<null>>(`${base(storeId)}/ingredients/${ingredientId}`).then(() => undefined),
  // 안전 재고 미만 (stock < safetyStock), 모자란 비율이 큰 순
  getLowStock: (storeId: number) =>
    client.get<ApiResponse<IngredientRow[]>>(`${base(storeId)}/ingredients/low-stock`).then((r) => r.data.data),

  // 점주가 추가하는 재료 항목 (최대 20개)
  getCustomColumns: (storeId: number) =>
    client.get<ApiResponse<CustomColumn[]>>(`${base(storeId)}/custom-columns`).then((r) => r.data.data),
  getCustomUnits: (storeId: number) =>
    client.get<ApiResponse<CustomUnit[]>>(`${base(storeId)}/custom-columns/units`).then((r) => r.data.data),
  createCustomColumn: (storeId: number, req: CustomColumnCreateRequest) =>
    client.post<ApiResponse<CustomColumn>>(`${base(storeId)}/custom-columns`, req).then((r) => r.data.data),
  // 재고 조정 (실사 보정 · 폐기 · 분실): 실제 수량 + 사유. 수량은 원장을 거쳐서만 바뀐다
  // requestId: 멱등 키. 같은 번호로 다시 보내면 서버가 다시 조정하지 않고 첫 결과를 돌려준다
  adjust: (storeId: number, ingredientId: number, req: AdjustRequest, requestId?: string) =>
    client
      .post<ApiResponse<AdjustResult>>(`${base(storeId)}/ingredients/${ingredientId}/adjust`, req, idempotencyHeader(requestId))
      .then((r) => r.data.data),
  getAdjustReasons: (storeId: number) =>
    client.get<ApiResponse<AdjustReason[]>>(`${base(storeId)}/adjust-reasons`).then((r) => r.data.data),
  // 원장 이력: 최신순, 커서(before = 이전 응답의 nextCursor) 페이징. 기간은 날짜 포함
  getLedger: (storeId: number, filter: LedgerFilter, before?: number, size = 20) =>
    client
      .get<ApiResponse<LedgerPage>>(`${base(storeId)}/ledger`, { params: { ...filter, before, size } })
      .then((r) => r.data.data),

  // 기간 원장 (원장 탭): from·to 필수. 더 보기 없이 기간 안 전부(최대 500줄)
  getLedgerPeriod: (storeId: number, filter: LedgerFilter & { from: string; to: string }) =>
    client
      .get<ApiResponse<LedgerPeriod>>(`${base(storeId)}/ledger/period`, { params: filter })
      .then((r) => r.data.data),

  // 실사 보정 제안 (DUDU-65): 답 안 한 제안 목록, 레시피에 반영, 나중에
  getCorrections: (storeId: number) =>
    client.get<ApiResponse<CorrectionSuggestion[]>>(`${base(storeId)}/corrections`).then((r) => r.data.data),
  applyCorrection: (storeId: number, suggestionId: number) =>
    client
      .post<ApiResponse<CorrectionSuggestion>>(`${base(storeId)}/corrections/${suggestionId}/apply`)
      .then((r) => r.data.data),
  dismissCorrection: (storeId: number, suggestionId: number) =>
    client
      .post<ApiResponse<CorrectionSuggestion>>(`${base(storeId)}/corrections/${suggestionId}/dismiss`)
      .then((r) => r.data.data),

  // 항목 삭제: 재료 표의 칸과 그 안의 값이 모두 지워진다 (되돌릴 수 없음)
  deleteCustomColumn: (storeId: number, customColumnId: number) =>
    client.delete<ApiResponse<null>>(`${base(storeId)}/custom-columns/${customColumnId}`).then(() => undefined),

  // 오늘 주문 차감 요약: 재료가 빠진 주문 수, 재료 번호 → 오늘 쓴 양 (차감 − 되돌림)
  getTodayUsage: (storeId: number) =>
    client
      .get<ApiResponse<{ orderCount: number; used: Record<string, number> }>>(`${base(storeId)}/ledger/today`)
      .then((r) => r.data.data),
}
