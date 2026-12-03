import { client } from '../client'
import type { ApiResponse, OrderStatus } from '../../types/common'
import type { OrderHistoryPage, OrderHistoryQuery, TodaySummary } from '../../types/sales'

// owner-server 주문서 (OwnerOrderResponseDto) — 주소·요청사항만, 고객 전화번호 없음
export interface OwnerOrderResponse {
  orderId: number
  storeId: number
  status: OrderStatus
  customerName?: string | null // 주문자 표시명 (닉네임, 없으면 김*수). DUDU-96
  orderedAt: string
  acceptedAt: string | null
  cookingMinutes: number | null // 접수 때 고른 조리 예상 시간(분). 서버에 저장돼 새로고침해도 유지 (DUDU-86)
  estimatedReadyAt: string | null // 접수 시각 + 조리 예상 시간
  cookedAt: string | null
  completedAt: string | null
  canceledAt: string | null
  cancelReason: string | null
  menuAmount: number
  deliveryFee: number
  totalPrice: number
  deliveryAddress: string
  deliveryAddressDetail: string | null
  requestNote: string | null
  paymentMethod: string
  items: { menuName: string; unitPrice: number; quantity: number }[]
}

// 접수·거절·조리 완료 응답 (OrderStatusResponseDto)
export interface OrderStatusResponse {
  orderId: number
  status: OrderStatus
  cookingMinutes: number | null
  estimatedReadyAt: string | null
  reason: string | null
}

// owner-server OwnerOrderController (/api/owner) — 주문 접수·처리(DUDU-34), 주문 내역·오늘 요약(DUDU-31)
export const orderApi = {
  getActive: (storeId: number) =>
    client.get<ApiResponse<OwnerOrderResponse[]>>(`/owner/stores/${storeId}/orders/active`).then((r) => r.data.data),
  getDetail: (orderId: number) =>
    client.get<ApiResponse<OwnerOrderResponse>>(`/owner/orders/${orderId}`).then((r) => r.data.data),
  accept: (orderId: number, cookingMinutes: number) =>
    client
      .post<ApiResponse<OrderStatusResponse>>(`/owner/orders/${orderId}/accept`, { cookingMinutes })
      .then((r) => r.data.data),
  reject: (orderId: number, reason: string) =>
    client.post<ApiResponse<OrderStatusResponse>>(`/owner/orders/${orderId}/reject`, { reason }).then((r) => r.data.data),
  cooked: (orderId: number) =>
    client.post<ApiResponse<OrderStatusResponse>>(`/owner/orders/${orderId}/cooked`).then((r) => r.data.data),
  getHistory: (storeId: number, query: OrderHistoryQuery) =>
    client
      .get<ApiResponse<OrderHistoryPage>>(`/owner/stores/${storeId}/orders`, { params: query })
      .then((r) => r.data.data),
  getTodaySummary: (storeId: number) =>
    client
      .get<ApiResponse<TodaySummary>>(`/owner/stores/${storeId}/orders/summary/today`)
      .then((r) => r.data.data),
}
