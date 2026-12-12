import { client } from '../client'
import type { ApiResponse } from '../../types/common'
import type { IngredientCreateRequest, IngredientRow } from '../../types/inventory'

// store-server (매장 관리 시스템, 8084). vite 프록시가 /api/owner/saas 를 store-server 로 넘긴다.
// 가게가 매장 관리에 가입해야 쓸 수 있다. 미가입이면 매장 API 가 404 TENANT_NOT_FOUND
export const inventoryApi = {
  // 매장 관리 가입: 매장 전용 DB 스키마를 만든다 (DUDU-56)
  subscribe: (storeId: number) =>
    client
      .post<ApiResponse<{ storeId: number; schemaName: string; status: string }>>('/owner/saas/tenants', { storeId })
      .then((r) => r.data.data),
  // 재료 목록(이름순)·등록 (DUDU-36). 수량은 단위(g·ml·개) 기준 정수
  getIngredients: (storeId: number) =>
    client.get<ApiResponse<IngredientRow[]>>(`/owner/saas/stores/${storeId}/ingredients`).then((r) => r.data.data),
  createIngredient: (storeId: number, req: IngredientCreateRequest) =>
    client
      .post<ApiResponse<IngredientRow>>(`/owner/saas/stores/${storeId}/ingredients`, req)
      .then((r) => r.data.data),
}
