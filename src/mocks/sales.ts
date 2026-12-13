import type { OrderHistoryItem, TodaySummary } from '../types/sales'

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
