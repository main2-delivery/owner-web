import type { Order } from '../../types/order'
import StatusChip from '../common/StatusChip'
import StatusHistoryBar from './StatusHistoryBar'
import { formatWon } from '../../utils/format'

interface Props {
  order: Order | null
  recommendation?: { minutes: number; reason: string } | null
}

export default function OrderDetail({ order, recommendation }: Props) {
  if (!order) {
    return (
      <section className="order-detail empty">
        <strong>왼쪽에서 주문을 선택하세요</strong>
      </section>
    )
  }

  return (
    <section className="order-detail">
      <header className="detail-header">
        <div>
          <h2>주문번호 {order.orderNo}</h2>
          <p className="muted">
            {order.history.orderedAt} 주문 · {order.paymentMethod}
          </p>
        </div>
        <StatusChip status={order.status} />
      </header>

      {(order.status === 'ACCEPTED' || order.status === 'COOKING') && order.cookMinutes != null && (
        <div className="cook-timer">예상 조리 시간 {order.cookMinutes}분</div>
      )}
      {order.status === 'COOKED' && (
        <div className="notice notice-strong">조리가 끝났어요. 배달 로봇이 오면 음식을 건네주세요</div>
      )}
      {(order.status === 'REJECTED' || order.status === 'CANCELED') && order.rejectReason && (
        <div className="notice">
          {order.status === 'REJECTED' ? '거절 사유' : '취소 사유'}: {order.rejectReason}
        </div>
      )}

      {(order.storeRequest || order.deliveryRequest) && (
        <div className="notice">
          {order.storeRequest && <p>가게 요청: {order.storeRequest}</p>}
          {order.deliveryRequest && <p>배달 요청: {order.deliveryRequest}</p>}
        </div>
      )}

      <table className="menu-table">
        <thead>
          <tr>
            <th>메뉴명</th>
            <th>수량</th>
            <th>금액</th>
          </tr>
        </thead>
        <tbody>
          {order.items.map((item) => (
            <tr key={item.name}>
              <td>{item.name}</td>
              <td>x{item.quantity}</td>
              <td>{formatWon(item.price)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <dl className="price-summary">
        <div>
          <dt>메뉴 합계</dt>
          <dd>{formatWon(order.menuTotal)}</dd>
        </div>
        <div>
          <dt>배달비</dt>
          <dd>{formatWon(order.deliveryFee)}</dd>
        </div>
        <div className="total">
          <dt>결제금액</dt>
          <dd>{formatWon(order.totalPrice)}</dd>
        </div>
      </dl>

      <p className="address">
        <span className="muted">배달 주소</span> {order.deliveryAddress}
      </p>

      {/* 접수 전에는 이력이 '주문' 하나뿐이라, 그 자리에 조리 시간 추천을 보여 준다 (OWN-24) */}
      {order.status === 'PENDING' && recommendation ? (
        <p className="recommend">
          <span className="pill pill-solid-blue">추천 {recommendation.minutes}분</span>
          {recommendation.reason}
        </p>
      ) : (
        <StatusHistoryBar history={order.history} />
      )}
    </section>
  )
}
