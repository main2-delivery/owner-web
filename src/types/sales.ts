import type { OrderStatus } from './common'

// owner-server 오늘 요약 GET /owner/stores/{storeId}/orders/summary/today (DUDU-31)
// 매출은 접수(ACCEPTED 이후) 기준, 어제 값은 어제 같은 시각까지
export interface TodaySummary {
  date: string // 2026-11-29
  orderCount: number
  salesAmount: number
  canceledCount: number
  rejectedCount: number
  yesterdayOrderCount: number
  yesterdaySalesAmount: number
  avgCookMinutes: number | null // 오늘 조리 완료 주문이 없으면 null
  hourly: { hour: number; count: number }[] // 주문이 있는 시간만
  popularMenus: { name: string; count: number; amount: number }[] // 최대 5개
}

// owner-server 주문 내역 GET /owner/stores/{storeId}/orders 의 한 줄
export interface OrderHistoryItem {
  orderId: number
  status: OrderStatus
  orderedAt: string // ISO
  totalPrice: number
  menuSummary: string // "생 대구탕 외 2개"
  itemCount: number
  paymentMethod: string // CARD …
}

// 페이지 응답 (고객 서버 OrderListResponse 와 같은 모양)
export interface OrderHistoryPage {
  orders: OrderHistoryItem[]
  page: number
  size: number
  totalElements: number
  hasNext: boolean
}

export interface OrderHistoryQuery {
  from: string // yyyy-MM-dd
  to: string
  status?: OrderStatus
  page: number
  size: number
}

export type HistoryPeriod = 'TODAY' | 'YESTERDAY' | 'WEEK' | 'MONTH'
