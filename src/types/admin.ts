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
  sales: number // 거래액: 접수 이후 주문의 결제 금액 합 (고객이 낸 돈 전체)
  commissionRevenue: number // 수수료 수익: 기간 내 배달 완료 주문의 중개 수수료 합 (플랫폼이 버는 돈)
  settledCount: number // 수수료 수익에 들어간 배달 완료 건수
  deliveryCounts: Record<string, number> // WAITING / ASSIGNED / DELIVERING / DELIVERED
  avgDeliveryMinutes: number | null // 로봇 배정 → 배달 완료 평균
  robotCounts: Record<string, number> // 지금 기준 IDLE / DELIVERING / MAINTENANCE / RETURNING / CHARGING
}

export interface AdminRobot {
  robotId: number
  name: string
  status: 'IDLE' | 'DELIVERING' | 'MAINTENANCE' | 'RETURNING' | 'CHARGING' // 복귀 중·충전 중 (DUDU-128)
  lat: number
  lng: number
  battery: number
}

// 실시간 로봇 위치 (SSE robot-location). 배달 서버가 Redis 로 1초마다 발행하는 RobotLocation 그대로
// 거점 복귀 중(TO_HUB, DUDU-128)이면 주문이 없어서 orderId 가 null, 남은 시간·거리는 거점까지
export interface RobotLocation {
  orderId: number | null
  robotId: number
  robotName: string
  lat: number
  lng: number
  phase: 'TO_STORE' | 'TO_CUSTOMER' | 'TO_HUB' // 가게로 / 고객에게 / 거점으로 가는 중
  remainingSeconds: number // 고객 집 도착까지 남은 시간(초, 시연 배속 기준)
  routeRemainingMeters: number
  straightRemainingMeters: number
  remainingCrosswalks: number
  measuredAt: string
}

// 진행 중 배달 (관제 경로 표시, GET /deliveries/active). 어느 로봇이 어느 가게에서 어느 집으로 + 지금 단계의 길
export interface ActiveDelivery {
  deliveryId: number
  orderId: number
  status: 'WAITING' | 'ASSIGNED' | 'DELIVERING' // 배차 대기 / 가게로 / 고객에게
  robotId: number | null
  robotName: string | null
  storeName: string
  pickupLat: number
  pickupLng: number
  dropoffLat: number
  dropoffLng: number
  routePhase: 'TO_STORE' | 'TO_CUSTOMER' | null
  route: [number, number][] | null // [위도, 경도]. 없으면 직선으로
}

// 모니터링 그래프 하나 (GET /metrics/{key}). 서버마다 선 하나, points = [시각(초), 값]
export interface MetricSeries {
  application: string
  points: [number, number][]
}

export interface Metric {
  key: string
  label: string
  unit: string
  stepSeconds: number
  series: MetricSeries[]
}

// 날씨 (GET/PUT /weather, DUDU-127)
export interface WeatherStatus {
  weather: string // 지금 적용 중 CLEAR / RAIN / SNOW / STORM
  auto: boolean // true: 기상청 실황을 따름 / false: 관리자가 고른 값
  observed: string | null // 마지막으로 받은 실제 날씨 (키가 없거나 못 받았으면 null)
  observedAt: string | null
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
