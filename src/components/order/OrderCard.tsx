import type { Order } from '../../types/order'
import { useState } from 'react'
import { STATUS_LABEL, COOK_MINUTES, toCookMinutesStep } from '../../constants/order'
import CookMinutesSlider from './CookMinutesSlider'
import CookCountdown from './CookCountdown'
import { formatWon } from '../../utils/format'
import { printTicket } from '../../utils/printTicket'
import { useCurrentStore } from '../../hooks/store/useCurrentStore'
import { useAutoAction, usePredictionWait } from '../../hooks/order/useAutoAction'

interface Props {
  order: Order
  expanded: boolean // 누르면 펼쳐서 요청사항·금액·조리 시간 선택을 보여 준다
  recommendation?: { minutes: number; reason: string } | null
  busy?: boolean
  onToggle: () => void
  onAccept: (minutes: number) => void
  onReject: () => void
  onFinishCooking: () => void
}

// 주문판 한 줄 카드 (리디자인): 왼쪽 시각·상태 / 가운데 메뉴·주소 / 오른쪽 버튼
export default function OrderCard({ order, expanded, recommendation, busy, onToggle, ...on }: Props) {
  const pending = order.status === 'PENDING'
  const { countdown } = useAutoAction(order)
  const calculating = usePredictionWait(order)
  const cooking = order.status === 'ACCEPTED' || order.status === 'COOKING'
  const menuCount = order.items.reduce((n, i) => n + i.quantity, 0)
  const hasRequest = Boolean(order.storeRequest || order.deliveryRequest)
  // 조리 시간: 추천 시간(5분 단위로 맞춤)부터 시작, 슬라이더로 바꿀 수 있음
  const recommended = recommendation ? toCookMinutesStep(recommendation.minutes) : undefined
  const [picked, setPicked] = useState<number | null>(null)
  // 매장 학습 적용 주문 (DUDU-116): 시간 선택 없이 AI 안내 시간으로 바로 수락
  const fixed = order.recommend?.learned === true
  const minutes = fixed && order.recommend ? order.recommend.minutes : (picked ?? recommended ?? COOK_MINUTES.default)
  // 주문표 인쇄 (DUDU-97): 거절·취소된 주문은 주방에 보낼 일이 없어 버튼을 숨긴다
  const { store } = useCurrentStore()
  const printable = order.status !== 'REJECTED' && order.status !== 'CANCELED'

  return (
    <article className={`order-card${pending ? ' is-new' : ''}${expanded ? ' is-open' : ''}`}>
      <div className="order-card-main">
        <button className="order-card-body" onClick={onToggle} aria-expanded={expanded}>
          <div className="order-time">
            <strong>{order.history.orderedAt}</strong>
            <span>{pending ? `${order.elapsedMinutes}분째 대기` : STATUS_LABEL[order.status]}</span>
          </div>
          <div className="order-info">
            <div className="order-title">
              <b>#{order.displayNo}</b>
              <span>
                [메뉴 {menuCount}개] {formatWon(order.totalPrice)}
              </span>
              <span className="pill pill-green">{order.paymentMethod}</span>
              {hasRequest && <span className="pill pill-orange">요청 있음</span>}
              {order.autoAccepted && <span className="pill pill-solid-blue">자동 접수</span>}
              {countdown && (
                <span className={`pill ${countdown.kind === 'REJECT' ? 'pill-red' : 'pill-yellow'}`}>
                  {countdown.seconds}초 후 자동 {countdown.kind === 'REJECT' ? '거절' : '접수'}
                </span>
              )}
              {pending && !countdown && order.recommend?.decision === 'REVIEW' && <span className="pill pill-yellow">{(order.cookingOrderCount ?? 0) >= 10 ? '조리 10건 이상' : '60분 초과'} · 직접 확인</span>}
            </div>
            <p className="order-items">{order.items.map((i) => `${i.name} ${i.quantity}`).join(' / ')}</p>
            <p className="order-addr">
              {order.deliveryAddress}
              {order.deliveryRequest ? ` · ${order.deliveryRequest}` : ''}
            </p>
          </div>
        </button>

        <div className="order-card-actions">
          {pending && (
            <>
              <button className="act act-ghost text-danger" disabled={busy} onClick={on.onReject}>
                거절
              </button>
              <button className="act act-primary" disabled={busy || calculating} onClick={fixed ? () => on.onAccept(minutes) : onToggle}>
                {calculating ? '조리시간 계산 중…' : fixed ? `${minutes}분 수락` : expanded ? '시간 선택' : '접수하기'}
              </button>
            </>
          )}
          {cooking && (
            <>
              <div className="act act-info">
                <span>조리 중</span>
                <b>{order.cookMinutes != null ? `${order.cookMinutes}분` : '—'}</b>
                {order.readyAt && <CookCountdown readyAt={order.readyAt} />}
              </div>
              <button className="act act-primary" disabled={busy} onClick={on.onFinishCooking}>
                조리 완료
              </button>
            </>
          )}
          {order.status === 'COOKED' && (
            <div className="act act-info act-wide">
              <b>로봇 픽업 대기</b>
              <span>{order.history.cookedAt ? `${order.history.cookedAt} 조리 완료` : ''}</span>
            </div>
          )}
          {(order.status === 'DELIVERING' || order.status === 'DELIVERED') && (
            <div className="act act-info act-blue act-wide">
              <b>{order.status === 'DELIVERING' ? '로봇 배달 중' : '배달 완료'}</b>
              <span>{order.history.pickedUpAt ? `${order.history.pickedUpAt} 픽업` : ''}</span>
            </div>
          )}
          {(order.status === 'REJECTED' || order.status === 'CANCELED') && (
            <div className="act act-info act-red act-wide">
              <b>{STATUS_LABEL[order.status]}</b>
              <span>{order.rejectReason ?? ''}</span>
            </div>
          )}
        </div>
      </div>

      {expanded && (
        <div className="order-card-detail">
          {(order.storeRequest || order.deliveryRequest) && (
            <div className="order-requests">
              {order.storeRequest && (
                <p>
                  <b>가게 요청</b> {order.storeRequest}
                </p>
              )}
              {order.deliveryRequest && (
                <p>
                  <b>배달 요청</b> {order.deliveryRequest}
                </p>
              )}
            </div>
          )}
          <dl className="order-sum">
            {order.items.map((i) => (
              <div key={i.name}>
                <dt>
                  {i.name} × {i.quantity}
                </dt>
                <dd>{formatWon(i.price)}</dd>
              </div>
            ))}
            <div className="muted-row">
              <dt>배달비</dt>
              <dd>{formatWon(order.deliveryFee)}</dd>
            </div>
            <div className="total-row">
              <dt>결제금액</dt>
              <dd>{formatWon(order.totalPrice)}</dd>
            </div>
          </dl>
          {printable && (
            <div className="ticket-print">
              <button type="button" className="text-link small" onClick={() => printTicket(order, store.name)}>
                주문표 인쇄
              </button>
            </div>
          )}
          {calculating && <div className="cook-fixed is-detail" role="status">AI 조리시간 계산 중…</div>}
          {pending && fixed && (
            <div className="cook-fixed is-detail" role="status">
              <span>AI 예상 조리시간</span>
              <strong>약 {minutes}분</strong>
            </div>
          )}
          {pending && !fixed && !calculating && (
            <div className="minute-pick">
              <p>
                <b>조리 시간을 정하고 접수하세요</b>
                {recommendation && <span className="muted"> · 추천 {recommended}분 ({recommendation.reason})</span>}
              </p>
              <div className="minute-row">
                <CookMinutesSlider compact value={minutes} recommended={recommended} disabled={busy} onChange={setPicked} />
                <button className="act act-primary" disabled={busy} onClick={() => on.onAccept(minutes)}>
                  {minutes}분 접수
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </article>
  )
}
