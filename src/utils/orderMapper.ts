import type { OwnerOrderResponse } from '../api/order/orderApi'
import type { Order } from '../types/order'
import { PAYMENT_LABEL } from '../constants/sales'

// ISO 시각 → "14:26"
const hhmm = (iso: string | null) => {
  if (!iso) return undefined
  const d = new Date(iso)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

// owner-server 주문서 → 주문판 화면 Order. 조리 예상 시간은 서버에 저장된 값 (DUDU-86)
export function toOrder(res: OwnerOrderResponse): Order & { predictionDeadline?: number } {
  const ordered = new Date(res.orderedAt)
  const ymd = `${ordered.getFullYear()}${String(ordered.getMonth() + 1).padStart(2, '0')}${String(ordered.getDate()).padStart(2, '0')}`
  return {
    id: res.orderId,
    orderNo: `${ymd}-${res.orderId}`,
    displayNo: res.orderId,
    status: res.status,
    customerName: res.customerName ?? undefined,
    paymentMethod: PAYMENT_LABEL[res.paymentMethod] ?? res.paymentMethod,
    items: res.items.map((i) => ({ name: i.menuName, quantity: i.quantity, price: i.unitPrice * i.quantity })),
    menuTotal: res.menuAmount,
    deliveryFee: res.deliveryFee,
    totalPrice: res.totalPrice,
    storeRequest: res.requestNote ?? undefined,
    deliveryAddress: [res.deliveryAddress, res.deliveryAddressDetail].filter(Boolean).join(' '),
    history: {
      orderedAt: hhmm(res.orderedAt)!,
      acceptedAt: hhmm(res.acceptedAt),
      cookedAt: hhmm(res.cookedAt),
      pickedUpAt: hhmm(res.completedAt),
    },
    elapsedMinutes: Math.max(0, Math.floor((Date.now() - ordered.getTime()) / 60_000)),
    cookMinutes: res.cookingMinutes ?? undefined,
    readyAt: res.estimatedReadyAt ?? undefined,
    rejectReason: res.cancelReason ?? undefined,
    predictionDeadline: res.predictionWaitMillis && res.predictionWaitMillis > 0
      ? Date.now() + res.predictionWaitMillis
      : undefined,
    recommend:
      res.recommendedMinutes != null && res.recommendDecision && res.recommendSource
        ? {
            minutes: res.recommendedMinutes,
            decision: res.recommendDecision,
            source: res.recommendSource,
            learned: res.storeLearned === true,
          }
        : undefined,
    autoAccepted: res.acceptedKind === 'AUTO',
    cookingOrderCount: res.cookingOrderCount ?? undefined,
    autoAction: res.autoAction ?? undefined,
    autoActionAt: res.autoActionAt ?? undefined,
  }
}
