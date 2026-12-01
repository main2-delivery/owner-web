import type { Order } from '../../types/order'
import Button from '../common/Button'
import { COOK_MINUTE_OPTIONS } from '../../constants/order'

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
  if (!order) return <footer className="order-actions" />

  switch (order.status) {
    case 'PENDING':
      return (
        <footer className="order-actions">
          {COOK_MINUTE_OPTIONS.map((m) => (
            <Button key={m} className="has-badge" disabled={busy} onClick={() => on.onAccept(m)}>
              {m === recommendedMinutes && <span className="btn-badge">추천</span>}
              {m}분
            </Button>
          ))}
          <Button variant="secondary" disabled={busy} onClick={on.onReject}>
            거절
          </Button>
        </footer>
      )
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
