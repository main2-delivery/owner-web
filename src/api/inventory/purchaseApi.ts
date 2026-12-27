import { client } from '../client'
import { idempotencyHeader } from '../../utils/requestId'
import type { ApiResponse } from '../../types/common'
import type {
  Inbound,
  InboundCreateRequest,
  InboundFilter,
  InboundPage,
  IngredientSupplier,
  IngredientSupplierCreateRequest,
  IngredientSupplierRequest,
  PurchaseOrder,
  PurchaseOrderCreateRequest,
  PurchaseOrderFilter,
  PurchaseOrderPage,
  PurchaseOrderReceiveRequest,
  PurchaseOrderUpdateRequest,
  Supplier,
  SupplierDetail,
  SupplierRequest,
} from '../../types/inventory'

// store-server 거래처 · 입고 · 발주서 (DUDU-36). 입고는 재고를 늘리고 원장에 INBOUND 로 남는다
const base = (storeId: number) => `/owner/saas/stores/${storeId}`
const data = <T>(r: { data: ApiResponse<T> }) => r.data.data

export const purchaseApi = {
  // 거래처. 삭제는 "삭제 표시"라 지난 발주서·입고에는 이름이 남고, 재료 연결은 함께 지워진다
  getSuppliers: (storeId: number) => client.get<ApiResponse<Supplier[]>>(`${base(storeId)}/suppliers`).then(data),
  getSupplier: (storeId: number, supplierId: number) =>
    client.get<ApiResponse<SupplierDetail>>(`${base(storeId)}/suppliers/${supplierId}`).then(data),
  createSupplier: (storeId: number, req: SupplierRequest) =>
    client.post<ApiResponse<Supplier>>(`${base(storeId)}/suppliers`, req).then(data),
  updateSupplier: (storeId: number, supplierId: number, req: SupplierRequest) =>
    client.put<ApiResponse<Supplier>>(`${base(storeId)}/suppliers/${supplierId}`, req).then(data),
  deleteSupplier: (storeId: number, supplierId: number) =>
    client.delete<ApiResponse<null>>(`${base(storeId)}/suppliers/${supplierId}`).then(() => undefined),

  // 재료-거래처 연결 (포장·가격·기본 거래처)
  getIngredientSuppliers: (storeId: number, ingredientId: number) =>
    client.get<ApiResponse<IngredientSupplier[]>>(`${base(storeId)}/ingredients/${ingredientId}/suppliers`).then(data),
  linkSupplier: (storeId: number, ingredientId: number, req: IngredientSupplierCreateRequest) =>
    client.post<ApiResponse<IngredientSupplier>>(`${base(storeId)}/ingredients/${ingredientId}/suppliers`, req).then(data),
  updateLink: (storeId: number, ingredientSupplierId: number, req: IngredientSupplierRequest) =>
    client.put<ApiResponse<IngredientSupplier>>(`${base(storeId)}/ingredient-suppliers/${ingredientSupplierId}`, req).then(data),
  setDefaultLink: (storeId: number, ingredientSupplierId: number) =>
    client.put<ApiResponse<IngredientSupplier>>(`${base(storeId)}/ingredient-suppliers/${ingredientSupplierId}/default`).then(data),
  deleteLink: (storeId: number, ingredientSupplierId: number) =>
    client.delete<ApiResponse<null>>(`${base(storeId)}/ingredient-suppliers/${ingredientSupplierId}`).then(() => undefined),

  // 입고 (송장 단위). 목록은 최신순, 커서 페이징
  // requestId: 멱등 키. 같은 번호로 다시 보내면 서버가 새로 입고하지 않고 첫 결과를 돌려준다
  createInbound: (storeId: number, req: InboundCreateRequest, requestId?: string) =>
    client.post<ApiResponse<Inbound>>(`${base(storeId)}/inbounds`, req, idempotencyHeader(requestId)).then(data),
  getInbounds: (storeId: number, filter: InboundFilter, before?: number, size = 20) =>
    client.get<ApiResponse<InboundPage>>(`${base(storeId)}/inbounds`, { params: { ...filter, before, size } }).then(data),
  getInbound: (storeId: number, inboundId: number) =>
    client.get<ApiResponse<Inbound>>(`${base(storeId)}/inbounds/${inboundId}`).then(data),

  // 발주서. 초안만 수정, 확정 후 입고, 받기 전까지만 취소
  createPurchaseOrder: (storeId: number, req: PurchaseOrderCreateRequest) =>
    client.post<ApiResponse<PurchaseOrder>>(`${base(storeId)}/purchase-orders`, req).then(data),
  getPurchaseOrders: (storeId: number, filter: PurchaseOrderFilter, before?: number, size = 20) =>
    client
      .get<ApiResponse<PurchaseOrderPage>>(`${base(storeId)}/purchase-orders`, { params: { ...filter, before, size } })
      .then(data),
  getPurchaseOrder: (storeId: number, id: number) =>
    client.get<ApiResponse<PurchaseOrder>>(`${base(storeId)}/purchase-orders/${id}`).then(data),
  updatePurchaseOrder: (storeId: number, id: number, req: PurchaseOrderUpdateRequest) =>
    client.put<ApiResponse<PurchaseOrder>>(`${base(storeId)}/purchase-orders/${id}`, req).then(data),
  confirmPurchaseOrder: (storeId: number, id: number) =>
    client.post<ApiResponse<PurchaseOrder>>(`${base(storeId)}/purchase-orders/${id}/confirm`).then(data),
  cancelPurchaseOrder: (storeId: number, id: number) =>
    client.post<ApiResponse<PurchaseOrder>>(`${base(storeId)}/purchase-orders/${id}/cancel`).then(data),
  receivePurchaseOrder: (storeId: number, id: number, req: PurchaseOrderReceiveRequest, requestId?: string) =>
    client.post<ApiResponse<PurchaseOrder>>(`${base(storeId)}/purchase-orders/${id}/receive`, req, idempotencyHeader(requestId)).then(data),
}
