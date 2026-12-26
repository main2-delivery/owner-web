import { useState } from 'react'
import type { Order } from '../../types/order'
import Modal from '../common/Modal'
import Button from '../common/Button'
import CookMinutesSlider from './CookMinutesSlider'
import { COOK_MINUTES, toCookMinutesStep } from '../../constants/order'
import { formatWon } from '../../utils/format'
import { useAutoAction, usePredictionWait } from '../../hooks/order/useAutoAction'

interface Props {
  orders: Order[] // 접수 대기 중인 주문 전체. 첫 번째를 보여준다
  onAccept: (id: number, minutes: number) => void
  onReject: (id: number) => void
  onLater: () => void
  onSimulatedHold?: (orderId: number) => void // 관리자 시뮬레이터(DUDU-116)의 가짜 주문: 서버 대신 여기로 멈춤 알림
}

export default function NewOrderPopup({ orders, onAccept, onReject, onLater, onSimulatedHold }: Props) {
  const [order] = orders
  // 슬라이더 값은 "어느 주문에서 고른 값인지"와 같이 기억한다 → 20초 반복 알림으로 다시 그려져도 유지,
  // 다음 주문으로 넘어가면 서버 추천 시간(DUDU-118), 없으면 기본값(20분)부터
  const [picked, setPicked] = useState<{ orderId: number; minutes: number } | null>(null)
  // 자동 접수·거절까지 남은 시간 (DUDU-118·119). 거절을 누르거나 시간을 바꾸면 서버 예약을 멈추고 점주가 직접 처리
  const { countdown, held, hold } = useAutoAction(order, onSimulatedHold)
  const calculating = usePredictionWait(order)
  if (!order) return null
  const review = order.recommend?.decision === 'REVIEW' && order.status === 'PENDING'
  // 매장 모델의 확정 시간은 슬라이더 단위로 바꾸지 않는다.
  const fixed = order.recommend?.learned === true
  const recommended = order.recommend ? toCookMinutesStep(order.recommend.minutes) : undefined
  const minutes = fixed && order.recommend
    ? order.recommend.minutes
    : picked?.orderId === order.id ? picked.minutes : (recommended ?? COOK_MINUTES.default)

  return (
    <Modal width={560}>
      <header className="popup-header">
        <h3>신규 주문{orders.length > 1 && <span className="badge">{orders.length}건</span>}</h3>
        <span className="muted">{order.history.orderedAt}</span>
      </header>
      {countdown?.kind === 'ACCEPT' && (
        <div className="auto-accept-bar" role="status">
          <p>
            <b>{countdown.seconds}초 후</b> {order.recommend?.minutes ?? minutes}분으로 자동 접수돼요
          </p>
          <span className="auto-accept-track">
            <span style={{ transform: `scaleX(${countdown.ratio})` }} />
          </span>
        </div>
      )}
      {countdown?.kind === 'REJECT' && (
        <div className="auto-accept-bar is-reject" role="status">
          <p>
            <b>{countdown.seconds}초 후 자동 거절</b> · 주문 폭주 (
            {(order.cookingOrderCount ?? 0) >= 10 ? `조리 중 ${order.cookingOrderCount}건` : '예측 60분 초과'} · 바쁨 모드)
          </p>
          <span className="auto-accept-track">
            <span style={{ transform: `scaleX(${countdown.ratio})` }} />
          </span>
        </div>
      )}
      {review && !countdown && (
        <div className="auto-accept-bar is-review" role="status">
          <p>
            <b>{(order.cookingOrderCount ?? 0) >= 10 ? `조리 중 ${order.cookingOrderCount}건` : '예측 60분 초과'}</b> · 자동 접수하지 않았어요. 접수하거나 거절해 주세요
          </p>
        </div>
      )}
      {held && <p className="auto-accept-held muted">자동 처리를 멈췄어요 · 직접 처리해 주세요</p>}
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

      {calculating ? (
        <div className="cook-fixed" role="status">AI 조리시간 계산 중…</div>
      ) : fixed ? (
        <div className="cook-fixed" role="status">
          <span>AI 예상 조리시간</span>
          <strong>약 {minutes}분</strong>
        </div>
      ) : (
        <CookMinutesSlider
          value={minutes}
          recommended={recommended}
          onChange={(m) => {
            hold()
            setPicked({ orderId: order.id, minutes: m })
          }}
        />
      )}
      <Button block disabled={calculating} onClick={() => onAccept(order.id, minutes)}>
        {calculating ? '수락 대기 중' : fixed ? (countdown ? '지금 수락' : '수락') : countdown ? `지금 ${minutes}분으로 접수` : `${minutes}분으로 접수`}
      </Button>
      <div className="popup-footer">
        <Button
          variant="secondary"
          onClick={() => {
            hold()
            onReject(order.id)
          }}
        >
          거절
        </Button>
        <Button variant="secondary" onClick={onLater}>
          나중에 보기
        </Button>
      </div>
    </Modal>
  )
}
