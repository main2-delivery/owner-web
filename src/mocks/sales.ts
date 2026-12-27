import type { OrderHistoryItem, SalesHour, SalesMenu, SalesReport, SalesUnit, TodaySummary } from '../types/sales'

// 서버가 꺼져 있거나 내 가게가 없을 때 보여 주는 목업 (모양은 owner-server 응답과 같다)
export const MOCK_TODAY_SUMMARY: TodaySummary = {
  date: '2026-11-26',
  orderCount: 27,
  deliveredCount: 21,
  salesAmount: 412500,
  inProgressCount: 5,
  inProgressAmount: 96000,
  settlement: { commissionFee: 28050, paymentFee: 12375, vat: 4043, ownerDiscount: 0, expectedPayout: 368032 },
  canceledCount: 0,
  rejectedCount: 1,
  canceledAmount: 0,
  yesterdayOrderCount: 23,
  yesterdaySalesAmount: 374500,
  avgCookMinutes: 17,
  hourly: [
    { hour: 10, count: 1 },
    { hour: 11, count: 4 },
    { hour: 12, count: 9 },
    { hour: 13, count: 6 },
    { hour: 14, count: 2 },
  ],
  popularMenus: [
    { name: '떡볶이', count: 14, amount: 70000 },
    { name: '로제 떡볶이', count: 13, amount: 84500 },
    { name: '모둠튀김', count: 9, amount: 45000 },
    { name: '참치김밥', count: 8, amount: 32000 },
    { name: '모둠순대', count: 6, amount: 27000 },
  ],
}

export const MOCK_ORDER_HISTORY: OrderHistoryItem[] = [
  { orderId: 127, orderedAt: '2026-11-26T14:26:00', menuSummary: '떡볶이 외 1개', totalPrice: 17500, paymentMethod: 'CARD', status: 'PENDING', itemCount: 2 },
  { orderId: 126, orderedAt: '2026-11-26T14:10:00', menuSummary: '로제 떡볶이 외 2개', totalPrice: 22000, paymentMethod: 'CARD', status: 'ACCEPTED', itemCount: 3 },
  { orderId: 125, orderedAt: '2026-11-26T13:58:00', menuSummary: '참치김밥', totalPrice: 11000, paymentMethod: 'EASY_PAY', status: 'COOKED', itemCount: 1 },
  { orderId: 124, orderedAt: '2026-11-26T13:41:00', menuSummary: '모둠순대 외 1개', totalPrice: 12500, paymentMethod: 'CARD', status: 'DELIVERED', itemCount: 2 },
  { orderId: 123, orderedAt: '2026-11-26T13:20:00', menuSummary: '떡볶이', totalPrice: 13000, paymentMethod: 'EASY_PAY', status: 'DELIVERED', itemCount: 1 },
  { orderId: 122, orderedAt: '2026-11-26T13:05:00', menuSummary: '모둠튀김 외 1개', totalPrice: 15000, paymentMethod: 'CARD', status: 'REJECTED', itemCount: 2 },
  { orderId: 121, orderedAt: '2026-11-26T12:52:00', menuSummary: '로제 떡볶이', totalPrice: 9500, paymentMethod: 'CARD', status: 'DELIVERED', itemCount: 1 },
]

// 매출 리포트 목업 (DUDU-94). 단위별로 칸 수만 다르게 만든다
export function mockSalesReport(unit: SalesUnit, from: string, to: string): SalesReport {
  const size = unit === 'day' ? 14 : unit === 'week' ? 8 : 3
  const step = unit === 'day' ? 1 : unit === 'week' ? 7 : 30
  const end = new Date(to)
  const ymd = (d: Date) => d.toISOString().slice(0, 10)
  const rows = Array.from({ length: size }, (_, i) => {
    const start = new Date(end)
    start.setDate(end.getDate() - step * (size - i) + 1)
    const last = new Date(start)
    last.setDate(start.getDate() + step - 1)
    const orderCount = (unit === 'day' ? 18 : unit === 'week' ? 130 : 560) + ((i * 7) % 11) * (unit === 'day' ? 1 : 6)
    const salesAmount = orderCount * (19500 + ((i * 3) % 5) * 400)
    return { periodStart: ymd(start), periodEnd: ymd(last), orderCount, salesAmount, averageOrderAmount: Math.round(salesAmount / orderCount) }
  })
  const totalOrderCount = rows.reduce((sum, r) => sum + r.orderCount, 0)
  const totalSalesAmount = rows.reduce((sum, r) => sum + r.salesAmount, 0)
  const commissionFee = Math.round(totalSalesAmount * 0.068)
  const paymentFee = Math.round(totalSalesAmount * 0.03)
  const vat = Math.round((commissionFee + paymentFee) * 0.1)
  return {
    unit,
    from,
    to,
    totalOrderCount,
    totalSalesAmount,
    averageOrderAmount: Math.round(totalSalesAmount / totalOrderCount),
    settlement: { commissionFee, paymentFee, vat, ownerDiscount: 0, expectedPayout: totalSalesAmount - commissionFee - paymentFee - vat },
    rows,
  }
}

export const MOCK_SALES_MENUS: SalesMenu[] = [
  { rank: 1, name: '떡볶이', quantity: 214, salesAmount: 1070000 },
  { rank: 2, name: '로제 떡볶이', quantity: 187, salesAmount: 1215500 },
  { rank: 3, name: '모둠튀김', quantity: 141, salesAmount: 705000 },
  { rank: 4, name: '참치김밥', quantity: 120, salesAmount: 480000 },
  { rank: 5, name: '모둠순대', quantity: 96, salesAmount: 432000 },
]

const MOCK_HOUR_COUNTS = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 6, 28, 64, 41, 17, 9, 12, 38, 71, 55, 30, 12, 3, 0]
export const MOCK_SALES_HOURS: SalesHour[] = MOCK_HOUR_COUNTS.map((orderCount, hour) => ({
  hour,
  orderCount,
  salesAmount: orderCount * 20500,
}))
