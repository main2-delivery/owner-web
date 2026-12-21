// owner-server 관리자 API (/api/owner/admin, DUDU-53) 응답 모양

// 조회 기간 (YYYY-MM-DD). 하루만 보려면 from = to
export interface DateRange {
  from: string
  to: string
}

export interface DashboardSummary {
  from: string
  to: string
  orderCounts: Record<string, number> // 주문 상태별 건수
  sales: number // 접수 이후 주문의 결제 금액 합
  deliveryCounts: Record<string, number> // WAITING / ASSIGNED / DELIVERING / DELIVERED
  avgDeliveryMinutes: number | null // 로봇 배정 → 배달 완료 평균
  robotCounts: Record<string, number> // 지금 기준 IDLE / DELIVERING / MAINTENANCE
}

export interface AdminRobot {
  robotId: number
  name: string
  type: 'SIDEWALK' | 'ROAD'
  status: 'IDLE' | 'DELIVERING' | 'MAINTENANCE'
  lat: number
  lng: number
  battery: number
}

export interface DispatchMethodStat {
  method: string // NEAREST / HUNGARIAN
  orders: number
  attempts: number
  avgAttempts: number
  rejectRate: number // 0~1
  avgDistanceM: number | null
  avgWaitSeconds: number | null
}

export interface ActivityLog {
  logId: number
  userId: number
  activityType: string
  targetId: number | null
  detail: string | null
  occurredAt: string
}

// 커서 방식: 다음 페이지는 nextCursorTime·nextCursorId 를 cursorTime·cursorId 로
export interface ActivityLogPage {
  logs: ActivityLog[]
  nextCursorTime: string | null
  nextCursorId: number | null
  hasNext: boolean
}

export interface ActivityLogQuery extends DateRange {
  userId?: number
  type?: string
  cursorTime?: string
  cursorId?: number
  limit?: number
}
