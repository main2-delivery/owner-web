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
  // 조리 시간 추천 (DUDU-118). 예측이 없으면 null
  recommendedMinutes?: number | null
  // 매장 학습 적용 주문 (DUDU-116 매장별 학습)
  storeLearned?: boolean
  predictionWaitMillis?: number | null
  recommendDecision?: 'MANUAL' | 'AUTO_ELIGIBLE' | 'REVIEW' | 'RESTRICTED' | null
  recommendSource?: 'MODEL' | 'STATS' | 'NONE' | null
  acceptedKind?: 'MANUAL' | 'AUTO' | null // AUTO: 서버 자동 접수 (DUDU-119)
  cookingOrderCount?: number | null // 예측 때 조리 중이던 주문 수 (10건 이상이면 주문 폭주)
  autoAction?: 'ACCEPT' | 'REJECT' | null // 예약된 자동 처리 (접수 대기 중일 때만, DUDU-119)
  autoActionAt?: string | null // 자동 처리 예정 시각. 그 전에 팝업을 건드리면(holdAuto) 점주가 직접 처리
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
  // 자동 접수·거절 멈춤 (DUDU-119): 팝업에서 거절을 누르거나 시간을 바꾸면
  holdAuto: (orderId: number) => client.post<ApiResponse<null>>(`/owner/orders/${orderId}/auto-hold`),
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
