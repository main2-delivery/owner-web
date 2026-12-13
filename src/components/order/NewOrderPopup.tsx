import { useState } from 'react'
import type { Order } from '../../types/order'
import Modal from '../common/Modal'
import Button from '../common/Button'
import CookMinutesSlider from './CookMinutesSlider'
import { COOK_MINUTES } from '../../constants/order'
import { formatWon } from '../../utils/format'

interface Props {
  orders: Order[] // 접수 대기 중인 주문 전체. 첫 번째를 보여준다
  onAccept: (id: number, minutes: number) => void
  onReject: (id: number) => void
  onLater: () => void
}

export default function NewOrderPopup({ orders, onAccept, onReject, onLater }: Props) {
  const [order] = orders
  // 슬라이더 값은 "어느 주문에서 고른 값인지"와 같이 기억한다 → 20초 반복 알림으로 다시 그려져도 유지,
  // 다음 주문으로 넘어가면 기본값(20분)부터
  const [picked, setPicked] = useState<{ orderId: number; minutes: number } | null>(null)
  if (!order) return null
  const minutes = picked?.orderId === order.id ? picked.minutes : COOK_MINUTES.default

  return (
    <Modal width={560}>
      <header className="popup-header">
        <h3>신규 주문{orders.length > 1 && <span className="badge">{orders.length}건</span>}</h3>
        <span className="muted">{order.history.orderedAt}</span>
      </header>
      <p className="popup-no">#{order.displayNo}</p>
      <p className="popup-customer">주문자 <strong>{order.customerName ?? '고객'}</strong></p>

      <ul className="popup-items">
        {order.items.map((item) => (
          <li key={item.name}>
            <span>{item.name}</span>
            <span>x{item.quantity}</span>
            <span>{formatWon(item.price)}</span>
          </li>
        ))}
      </ul>
      <div className="notice">요청사항: {order.storeRequest || '없음'}</div>

      <div className="popup-total">
        <strong>결제금액</strong>
        <strong>{formatWon(order.totalPrice)}</strong>
      </div>

      <CookMinutesSlider value={minutes} onChange={(m) => setPicked({ orderId: order.id, minutes: m })} />
      <Button block onClick={() => onAccept(order.id, minutes)}>
        {minutes}분으로 접수
      </Button>
      <div className="popup-footer">
        <Button variant="secondary" onClick={() => onReject(order.id)}>
          거절
        </Button>
        <Button variant="secondary" onClick={onLater}>
          나중에 보기
        </Button>
      </div>
    </Modal>
  )
}
