export const SALES_TABS = [
  { to: '/sales', label: '오늘 요약' },
  { to: '/sales/orders', label: '주문 내역' },
  { to: '/sales/report', label: '매출 리포트' },
]

// 서버 결제 수단 값 → 화면 문구 (모르는 값은 그대로)
export const PAYMENT_LABEL: Record<string, string> = {
  CARD: '카드',
  CASH: '현금',
  EASY_PAY: '간편결제',
}
