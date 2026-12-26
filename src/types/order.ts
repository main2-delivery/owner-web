import type { OrderStatus } from './common'

export interface OrderItem {
  name: string
  quantity: number
  price: number // 수량 반영 금액
}

// 상태 이력 바(주문 → 접수 → 조리 시작 → 조리 완료 → 픽업) 시각. 아직이면 비워 둔다
export interface OrderHistory {
  orderedAt: string
  acceptedAt?: string
  cookingAt?: string
  cookedAt?: string
  pickedUpAt?: string
}

export interface Order {
  id: number
  orderNo: string // 20261125-253
  displayNo: number // #253
  status: OrderStatus
  customerName?: string // 주문자 표시명 (새 주문 알림·주문 상세)
  paymentMethod: string
  items: OrderItem[]
  menuTotal: number
  deliveryFee: number
  totalPrice: number
  storeRequest?: string
  deliveryRequest?: string
  deliveryAddress: string
  history: OrderHistory
  elapsedMinutes: number // 주문 후 지난 시간 (목록 오른쪽 표시용)
  cookMinutes?: number // 접수 때 고른 예상 조리 시간
  readyAt?: string // 조리 완료 예정 시각 (시연 배속 모드면 배율만큼 당겨짐)
  rejectReason?: string
  recommend?: CookRecommend // 서버 조리 시간 추천 (DUDU-118). 없으면 화면 규칙으로 계산
  autoAccepted?: boolean // 서버가 자동 접수 (자동 접수·바쁨 모드, DUDU-119)
  cookingOrderCount?: number // 예측 때 조리 중이던 주문 수
  autoAction?: 'ACCEPT' | 'REJECT' // 예약된 자동 처리 (접수 대기 중). autoActionAt 이 지나면 서버가 처리
  autoActionAt?: string
}

export interface CookRecommend {
  minutes: number
  decision: 'MANUAL' | 'AUTO_ELIGIBLE' | 'REVIEW' | 'RESTRICTED'
  source: 'MODEL' | 'STATS' | 'NONE'
  // 매장 학습 적용 주문 (DUDU-116 매장별 학습): 점주가 시간을 바꿀 수 없고 minutes(= predicted + buffer)로만 접수
  learned?: boolean
  predicted?: number // 여유를 더하기 전 AI 예상 조리 시간
  buffer?: number // 안내 여유 (자동 접수·바쁨 3분)
}
