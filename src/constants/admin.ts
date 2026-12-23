// 관리자 화면 표시용 이름·색 (DUDU-53)

import type { PillTone } from '../components/common/Pill'
import type { AdminRobot } from '../types/admin'

// 차트 색: global.css :root 와 같은 값 (SVG 그래프 속성엔 CSS 변수가 안 먹어서 값으로 둠)
export const CHART_COLOR = {
  primary: '#ea7f52',
  blue: '#7b8fe8',
  green: '#3fb98c',
  danger: '#e5616b',
  muted: '#ddd6d2',
} as const

export const ORDER_STATUS_LABEL: Record<string, string> = {
  PAYMENT_PENDING: '결제 대기',
  PAYMENT_EXPIRED: '결제 만료',
  PENDING: '접수 대기',
  ACCEPTED: '접수',
  COOKING: '조리 중',
  COOKED: '조리 완료',
  DELIVERING: '배달 중',
  DELIVERED: '배달 완료',
  REJECTED: '거절',
  CANCELED: '취소',
}

// 차트에 그리는 순서. 결제 대기·만료는 업주 화면에도 안 보이는 주문이라 뺌
export const ORDER_STATUS_ORDER = ['PENDING', 'ACCEPTED', 'COOKING', 'COOKED', 'DELIVERING', 'DELIVERED', 'REJECTED', 'CANCELED']

export const ACTIVITY_LABEL: Record<string, string> = {
  APP_OPEN: '앱 진입',
  STORE_LIST_VIEW: '가게 목록',
  STORE_VIEW: '가게 상세',
  REVIEW_LIST_VIEW: '리뷰 보기',
  SEARCH: '검색',
  CART_ADD: '장바구니 담기',
  CART_CLEAR: '장바구니 비우기',
  ORDER_CREATE: '주문',
  ORDER_CANCEL: '주문 취소',
  REORDER: '재주문',
  REVIEW_WRITE: '리뷰 작성',
  FAVORITE_ADD: '찜',
  FAVORITE_REMOVE: '찜 해제',
  COUPON_ISSUE: '쿠폰 받기',
  TRACKING_VIEW: '배달 추적',
  ORDER_REJECTED: '주문 거절당함',
  PAYMENT_FAIL: '결제 실패',
  REFUND_REQUEST: '환불 요청',
  ADDRESS_UPDATE: '주소 변경',
  ADDRESS_DELETE: '주소 삭제',
  NOTIFICATION_SETTING_CHANGE: '알림 설정 변경',
}

// 불만·이탈 신호 (백엔드 ActivityType 주석의 묶음과 같음). 건수가 둘러보기보다 수백 배 적어서 따로 모아 자기 눈금으로 그림
export const RISK_ACTIVITY_ORDER = [
  'ORDER_REJECTED',
  'PAYMENT_FAIL',
  'REFUND_REQUEST',
  'ADDRESS_UPDATE',
  'ADDRESS_DELETE',
  'NOTIFICATION_SETTING_CHANGE',
]
export const RISK_ACTIVITIES = new Set(RISK_ACTIVITY_ORDER)

export const ROBOT_STATUS: Record<AdminRobot['status'], { label: string; tone: PillTone }> = {
  IDLE: { label: '대기', tone: 'green' },
  DELIVERING: { label: '배달 중', tone: 'orange' },
  MAINTENANCE: { label: '정비', tone: 'gray' },
  RETURNING: { label: '거점 복귀', tone: 'blue' },
  CHARGING: { label: '충전 중', tone: 'yellow' },
}

// 로봇마다 색 (관제 지도): 배달 중인 핀·그 로봇의 가게·집 핀·선이 같은 색 → 여러 대가 동시에 움직여도 누가 누구 건지 구분
const ROBOT_PALETTE = ['#ea7f52', '#7b8fe8', '#3fb98c', '#d39a1b', '#c264c8', '#2fa3c9', '#e5616b', '#6b8e23', '#8b5cf6', '#f08a24']
export const robotColor = (robotId: number) => ROBOT_PALETTE[(robotId - 1) % ROBOT_PALETTE.length]

// 모니터링 그래프 순서 (서버 MetricQuery 의 key)
export const METRIC_KEYS = ['requests', 'latency', 'errors', 'cpu', 'heap', 'db-pool']

// 서버별 선 색·이름 (application 라벨 = spring.application.name)
export const SERVER_LINE: Record<string, { label: string; color: string }> = {
  'customer-server': { label: '고객', color: '#7b8fe8' },
  'owner-server': { label: '업주', color: '#ea7f52' },
  'delivery-server': { label: '배달', color: '#3fb98c' },
  'store-server': { label: '매장 관리', color: '#c264c8' },
}

// 배차 방식 (배달 서버 DispatchMethod 와 같은 값)
export const DISPATCH_METHODS = [
  { value: 'NEAREST', label: '가까운 로봇', desc: '주문이 들어온 순서대로 가장 가까운 대기 로봇을 붙여요' },
  { value: 'HUNGARIAN', label: '헝가리안', desc: '기다리는 주문 전체를 한 번에 짝지어 총 이동 거리를 줄여요' },
]

// 날씨 (DUDU-127): 배달 서버 Weather enum 과 같은 값·배수
export const WEATHERS = [
  { value: 'CLEAR', label: '맑음', desc: '평소 속도·배터리 소모예요' },
  { value: 'RAIN', label: '비', desc: '속도 0.8배 · 배터리 소모 1.2배' },
  { value: 'SNOW', label: '눈', desc: '속도 0.6배 · 배터리 소모 1.4배' },
  { value: 'STORM', label: '폭우·폭설', desc: '새 배차를 멈춰요 (이미 가는 로봇은 끝까지 가요)' },
]

export const DISPATCH_METHOD_LABEL: Record<string, string> = {
  NEAREST: '가까운 로봇',
  HUNGARIAN: '헝가리안',
}
