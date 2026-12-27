import type { OrderStatus } from './common'

// owner-server 오늘 요약 GET /owner/stores/{storeId}/orders/summary/today (DUDU-31)
// 매출은 배달 완료 주문의 메뉴 금액 (DUDU-87), "오늘"은 주문 시각 기준, 어제 값은 어제 같은 시각까지
export interface SettlementEstimate {
  commissionFee: number // 중개수수료 6.8%
  paymentFee: number // 결제수수료 3.0%
  vat: number // 두 수수료의 부가세 10%
  ownerDiscount: number // 점주 부담 할인 (지금은 0)
  expectedPayout: number // 예상 입금액
}

export interface TodaySummary {
  date: string // 2026-11-29
  orderCount: number // 결제 대기·결제 만료 제외
  deliveredCount: number // 배달 완료 = 매출로 잡힌 주문 수
  salesAmount: number // 접수 이후(접수~배달 완료) 주문의 메뉴 금액 합계
  inProgressCount: number // 진행 중 (아직 매출 아님)
  inProgressAmount: number
  settlement: SettlementEstimate
  canceledCount: number
  rejectedCount: number
  canceledAmount: number // 취소·거절 주문 금액 = 매출에서 빠진 금액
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

// owner-server 매출 리포트 (DUDU-94). 기준은 오늘 요약과 같다
export type SalesUnit = 'day' | 'week' | 'month'

export interface SalesPeriodRow {
  periodStart: string // yyyy-MM-dd (주 = 월요일, 월 = 1일. 조회 시작일보다 앞이면 조회 시작일)
  periodEnd: string
  orderCount: number
  salesAmount: number
  averageOrderAmount: number // 객단가
}

// GET /owner/stores/{storeId}/sales?unit=&from=&to=
export interface SalesReport {
  unit: SalesUnit
  from: string
  to: string
  totalOrderCount: number
  totalSalesAmount: number
  averageOrderAmount: number
  settlement: SettlementEstimate
  rows: SalesPeriodRow[]
}

// GET /owner/stores/{storeId}/sales/menus?from=&to=&limit=
export interface SalesMenu {
  rank: number
  name: string
  quantity: number
  salesAmount: number
}

// GET /owner/stores/{storeId}/sales/hours?from=&to= (0~23시 24칸)
export interface SalesHour {
  hour: number
  orderCount: number
  salesAmount: number
}
