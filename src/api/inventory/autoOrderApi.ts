import { client } from '../client'
import type { ApiResponse } from '../../types/common'
import type { AutoOrderPlan, AutoOrderRun, AutoOrderStatus } from '../../types/autoOrder'

// 자동 발주 (DUDU-42, store-server). 재고가 안전재고 밑으로 내려가면 서버가 따로(비동기) 예측해서 발주서 초안을 만든다.
// 확정은 발주서 화면에서 점주가 한다
const base = (storeId: number) => `/owner/saas/stores/${storeId}/auto-order`
const data = <T>(r: { data: ApiResponse<T> }) => r.data.data

export const autoOrderApi = {
  getStatus: (storeId: number) => client.get<ApiResponse<AutoOrderStatus>>(base(storeId)).then(data),
  setEnabled: (storeId: number, enabled: boolean) =>
    client.put<ApiResponse<AutoOrderStatus>>(`${base(storeId)}/setting`, { enabled }).then(data),
  // enabled = null 이면 기본으로 (레시피에 쓰이면 켜짐)
  setIngredient: (storeId: number, ingredientId: number, enabled: boolean | null) =>
    client.put<ApiResponse<AutoOrderStatus>>(`${base(storeId)}/ingredients/${ingredientId}`, { enabled }).then(data),
  setLeadTime: (storeId: number, supplierId: number, leadTimeDays: number | null) =>
    client.put<ApiResponse<AutoOrderStatus>>(`${base(storeId)}/suppliers/${supplierId}/lead-time`, { leadTimeDays }).then(data),
  // 지금 확인 (오늘 이미 계산했어도 다시)
  run: (storeId: number) => client.post<ApiResponse<AutoOrderRun>>(`${base(storeId)}/run`).then(data),
  getAutoPurchaseOrderIds: (storeId: number) =>
    client.get<ApiResponse<number[]>>(`${base(storeId)}/purchase-orders`).then(data),
  getPlan: (storeId: number, purchaseOrderId: number) =>
    client.get<ApiResponse<AutoOrderPlan>>(`${base(storeId)}/purchase-orders/${purchaseOrderId}/plan`).then(data),
}
