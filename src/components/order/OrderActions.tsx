import { useState } from 'react'
import type { Order } from '../../types/order'
import Button from '../common/Button'
import CookMinutesSlider from './CookMinutesSlider'
import { COOK_MINUTES, toCookMinutesStep } from '../../constants/order'

interface Props {
  order: Order | null
  recommendedMinutes?: number
  busy?: boolean // 서버 처리 중에는 버튼을 막아 두 번 누르지 않게 한다
  onAccept: (minutes: number) => void
  onReject: () => void
  onFinishCooking: () => void
}

// 주문서 아래 고정 버튼 영역. 상태마다 버튼이 다르다
// 접수하면 바로 조리중(조리 시작 버튼 없음). 픽업·시간 추가는 서버 API 가 생기면 붙인다
export default function OrderActions({ order, recommendedMinutes, busy, ...on }: Props) {
  // 고른 값은 주문별로 기억 (다른 주문을 고르면 그 주문의 추천 시간부터)
  const [picked, setPicked] = useState<{ orderId: number; minutes: number } | null>(null)
  if (!order) return <footer className="order-actions" />

  switch (order.status) {
    case 'PENDING': {
      const recommended = recommendedMinutes != null ? toCookMinutesStep(recommendedMinutes) : undefined
      const minutes = picked?.orderId === order.id ? picked.minutes : (recommended ?? COOK_MINUTES.default)
      return (
        <footer className="order-actions">
          <CookMinutesSlider
            compact
            value={minutes}
            recommended={recommended}
            disabled={busy}
            onChange={(m) => setPicked({ orderId: order.id, minutes: m })}
          />
          <Button disabled={busy} onClick={() => on.onAccept(minutes)}>
            {minutes}분으로 접수
          </Button>
          <Button variant="secondary" disabled={busy} onClick={on.onReject}>
            거절
          </Button>
        </footer>
      )
    }
    case 'ACCEPTED':
    case 'COOKING':
      return (
        <footer className="order-actions">
          <Button block disabled={busy} onClick={on.onFinishCooking}>
            조리 완료
          </Button>
        </footer>
      )
    default:
      return <footer className="order-actions" />
  }
}
