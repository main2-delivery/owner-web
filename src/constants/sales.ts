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

export const INVENTORY_TABS = [
  { to: '/inventory', label: '재고 현황' },
  { to: '/inventory/recipes', label: '레시피' },
  { to: '/inventory/stocktake', label: '실사 보정' },
  { to: '/inventory/ledger', label: '재고 원장' },
  { to: '/inventory/purchase', label: '발주 제안' },
  { to: '/inventory/orders', label: '발주서' },
  { to: '/inventory/inbounds', label: '입고 내역' },
  { to: '/inventory/suppliers', label: '거래처' },
]
