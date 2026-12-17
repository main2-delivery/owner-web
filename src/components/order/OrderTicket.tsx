import type { Order } from '../../types/order'
import './order-ticket.css'

interface Props {
  order: Order
  storeName: string
}

const won = (value: number) => value.toLocaleString('ko-KR')

// "20261217-99373" → "12-17"
const monthDay = (orderNo: string) => `${orderNo.slice(4, 6)}-${orderNo.slice(6, 8)}`

// 주방에 붙이는 주문표 (DUDU-97). 폭 80mm 영수증 기준, 인쇄할 때만 보인다 (utils/printTicket)
// 고객 이름·전화번호 같은 개인정보는 넣지 않는다
export default function OrderTicket({ order, storeName }: Props) {
  const menuCount = order.items.reduce((n, i) => n + i.quantity, 0)
  return (
    <div className="ticket">
      <header className="ticket-head">
        <strong className="ticket-store">{storeName}</strong>
        <span className="ticket-title">주 문 표</span>
      </header>

      <dl className="ticket-meta">
        <div>
          <dt>주문번호</dt>
          <dd className="ticket-no">#{order.displayNo}</dd>
        </div>
        <div>
          <dt>주문시각</dt>
          <dd>
            {monthDay(order.orderNo)} {order.history.orderedAt}
          </dd>
        </div>
        {order.cookMinutes != null && (
          <div>
            <dt>조리시간</dt>
            <dd>{order.cookMinutes}분</dd>
          </div>
        )}
      </dl>

      <table className="ticket-items">
        <thead>
          <tr>
            <th>메뉴 ({menuCount}개)</th>
            <th>수량</th>
            <th>금액</th>
          </tr>
        </thead>
        <tbody>
          {order.items.map((item, index) => (
            <tr key={`${item.name}-${index}`}>
              <td className="ticket-menu">{item.name}</td>
              <td className="ticket-qty">{item.quantity}</td>
              <td className="ticket-price">{won(item.price)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* 요청 사항은 주방에서 놓치지 않게 크게. 없으면 칸 자체를 그리지 않는다 */}
      {order.storeRequest && (
        <section className="ticket-request">
          <span>요청 사항</span>
          <p>{order.storeRequest}</p>
        </section>
      )}

      <section className="ticket-address">
        <span>배달 주소</span>
        <p>{order.deliveryAddress}</p>
        {order.deliveryRequest && <p className="ticket-sub">배달 요청: {order.deliveryRequest}</p>}
      </section>

      <dl className="ticket-sum">
        <div>
          <dt>메뉴 합계</dt>
          <dd>{won(order.menuTotal)}</dd>
        </div>
        <div>
          <dt>배달비</dt>
          <dd>{won(order.deliveryFee)}</dd>
        </div>
        <div className="ticket-total">
          <dt>결제 금액</dt>
          <dd>{won(order.totalPrice)}원</dd>
        </div>
        <div>
          <dt>결제 수단</dt>
          <dd>{order.paymentMethod} (결제 완료)</dd>
        </div>
      </dl>

      <footer className="ticket-foot">띱 · 로봇 배달</footer>
    </div>
  )
}
