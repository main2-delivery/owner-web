// 관리자 화면 표시용 이름·색 (DUDU-53)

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

// 불만·이탈 신호 (차트에서 빨간색). 백엔드 ActivityType 주석의 묶음과 같음
export const RISK_ACTIVITIES = new Set([
  'ORDER_REJECTED',
  'PAYMENT_FAIL',
  'REFUND_REQUEST',
  'ADDRESS_UPDATE',
  'ADDRESS_DELETE',
  'NOTIFICATION_SETTING_CHANGE',
])
