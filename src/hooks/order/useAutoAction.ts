import { useCallback, useEffect, useState } from 'react'
import { orderApi } from '../../api/order/orderApi'
import type { Order } from '../../types/order'

// 자동 접수·자동 거절 카운트다운 (DUDU-118·119). 서버가 준 autoActionAt 기준, 0.2초마다 다시 그림
// 실제 처리는 서버가 함 (화면은 보여 주기만). hold(): 점주가 팝업을 건드림 → 서버 예약 멈춤, 직접 처리
export const AUTO_ACTION_SECONDS = { ACCEPT: 5, REJECT: 10 } as const // 서버 ddip.kitchen.auto-*-delay 와 같은 값 (막대 길이용)

// 최초 SSE에는 매장 모델의 예측이 아직 없을 수 있다. 서버가 알려 준 대기 시간만큼만 수락을 막는다.
export function usePredictionWait(order?: Order & { predictionDeadline?: number }) {
  const deadline = order?.status === 'PENDING' && !order.recommend ? order.predictionDeadline : undefined
  const [expired, setExpired] = useState<number>()
  useEffect(() => {
    if (!deadline) return
    const timer = window.setTimeout(() => setExpired(deadline), Math.max(0, deadline - Date.now()))
    return () => window.clearTimeout(timer)
  }, [deadline])
  return deadline != null && deadline !== expired && deadline > Date.now()
}

// onSimulatedHold: 관리자 시뮬레이터(DUDU-116)의 가짜 주문 → 서버 대신 시뮬레이터에 멈춤을 알림
export function useAutoAction(order?: Order, onSimulatedHold?: (orderId: number) => void) {
  const kind = order?.status === 'PENDING' ? order.autoAction : undefined
  const at = kind ? order?.autoActionAt : undefined
  const [now, setNow] = useState(() => Date.now())
  const [heldId, setHeldId] = useState<number | null>(null)
  const target = at ? new Date(at).getTime() : null

  // 새 예정 시각이 오면 곧바로 현재 시각으로 맞추고(팝업이 미리 떠 있던 경우 now 가 옛 값), 0.2초마다 갱신
  useEffect(() => {
    if (target == null) return
    const tick = () => {
      const t = Date.now()
      setNow(t)
      if (t >= target) window.clearInterval(timer)
    }
    const first = window.setTimeout(tick, 0)
    const timer = window.setInterval(tick, 200)
    return () => {
      window.clearTimeout(first)
      window.clearInterval(timer)
    }
  }, [target])

  const orderId = order?.id
  const held = orderId != null && heldId === orderId
  const active = kind != null && target != null && target > now && !held
  const hold = useCallback(() => {
    if (orderId == null || !active) return
    setHeldId(orderId)
    if (onSimulatedHold) onSimulatedHold(orderId)
    else void orderApi.holdAuto(orderId).catch(() => {})
  }, [orderId, active, onSimulatedHold])

  if (!active || !kind) return { countdown: null, held, hold }
  const total = AUTO_ACTION_SECONDS[kind]
  const leftMs = target - now
  return {
    countdown: {
      kind,
      seconds: Math.min(total, Math.ceil(leftMs / 1000)), // 첫 그림에서 now 가 옛 값이어도 대기 시간을 넘지 않게
      ratio: Math.min(1, leftMs / (total * 1000)), // 1 → 0 으로 줄어듦
    },
    held,
    hold,
  }
}
