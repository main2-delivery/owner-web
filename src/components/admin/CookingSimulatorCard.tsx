import { useCallback, useEffect, useRef, useState } from 'react'
import {
  cookingModelApi,
  type CookingSimulation,
  type CookingSimulationStore,
  type KitchenModeName,
} from '../../api/admin/cookingModelApi'
import { apiErrorMessage } from '../../utils/apiError'
import { AUTO_ACTION_SECONDS } from '../../hooks/order/useAutoAction'
import NewOrderPopup from '../order/NewOrderPopup'
import type { Order } from '../../types/order'

const MODES: { value: KitchenModeName; label: string; help: string }[] = [
  { value: 'MANUAL', label: '기본', help: '추천 시간만 보여 주고, 관리자가 직접 접수·거절해요' },
  { value: 'AUTO', label: '자동 접수', help: '조리 중 10건까지 5초 뒤 자동 접수, 그 뒤(또는 60분 초과)는 관리자가 직접 접수·거절해요' },
  { value: 'BUSY', label: '바쁨', help: '조리 중 10건까지 5초 뒤 자동 접수, 그 뒤(또는 60분 초과)는 10초 뒤 자동 거절해요' },
]

const ARRIVE_MS = 2500 // 2.5초마다 새 주문
const MAX_COUNT = 20 // 서버가 계산해 준 조리 중 건수 (넘으면 20건 값)

type Outcome = 'AUTO_ACCEPT' | 'ACCEPT' | 'AUTO_REJECT' | 'REJECT'

interface SimOrder extends Order {
  outcome?: Outcome
}

const OUTCOME_LABEL: Record<Outcome, string> = {
  AUTO_ACCEPT: '자동 접수',
  ACCEPT: '직접 접수',
  AUTO_REJECT: '자동 거절',
  REJECT: '직접 거절',
}

const clock = () => new Date().toTimeString().slice(0, 5)

// 서버가 계산한 "조리 중 N건일 때의 예측·판정"으로 가짜 주문 하나를 만듦. id 는 음수 (실제 주문과 겹치지 않게)
function makeOrder(no: number, cooking: number, sim: CookingSimulation): SimOrder {
  const point = sim.points[Math.min(cooking, MAX_COUNT)]
  const autoAction = point.decision === 'AUTO_ELIGIBLE' ? 'ACCEPT' : point.decision === 'RESTRICTED' ? 'REJECT' : undefined
  const at = autoAction ? new Date(Date.now() + AUTO_ACTION_SECONDS[autoAction] * 1000).toISOString() : undefined
  const items = Array.from({ length: sim.menuCount }, (_, i) => ({
    name: i === 0 ? '대표 메뉴' : `추가 메뉴 ${i}`,
    quantity: 1,
    price: i === 0 ? 15000 : 6000,
  }))
  const menuTotal = items.reduce((sum, item) => sum + item.price, 0)
  return {
    id: -no,
    orderNo: `SIM-${no}`,
    displayNo: no,
    status: 'PENDING',
    customerName: '시뮬레이션 고객',
    paymentMethod: 'CARD',
    items,
    menuTotal,
    deliveryFee: 2000,
    totalPrice: menuTotal + 2000,
    deliveryAddress: '시뮬레이션',
    history: { orderedAt: clock() },
    elapsedMinutes: 0,
    recommend: { minutes: point.displayMinutes, decision: point.decision, source: point.source },
    cookingOrderCount: cooking,
    autoAction,
    autoActionAt: at,
  }
}

// 접수·거절 처리된 주문
function finish(o: SimOrder, outcome: Outcome, minutes?: number): SimOrder {
  return {
    ...o,
    status: outcome.endsWith('ACCEPT') ? 'COOKING' : 'REJECTED',
    outcome,
    cookMinutes: minutes ?? o.recommend?.minutes,
    rejectReason: outcome === 'AUTO_REJECT' ? '주문 폭주' : outcome === 'REJECT' ? '관리자 거절' : undefined,
  }
}

// 관리자 조리 시간 시뮬레이터 (DUDU-116): [시작]을 누르면 2.5초마다 가짜 주문이 들어오고
// 실제 점주 화면과 같은 팝업에서 접수·거절하거나, 모드 규칙대로 자동 접수·자동 거절되는 걸 확인
// 예측·판정은 서버가 실제 규칙(AI 예측 → CookingPolicy)으로 계산. 주문·DB는 만들지 않음
export default function CookingSimulatorCard() {
  const [stores, setStores] = useState<CookingSimulationStore[]>([])
  const [storeId, setStoreId] = useState<number | null>(null)
  const [mode, setMode] = useState<KitchenModeName>('BUSY')
  const [sim, setSim] = useState<CookingSimulation | null>(null)
  const [running, setRunning] = useState(false)
  const [orders, setOrders] = useState<SimOrder[]>([])
  const [held, setHeld] = useState<Set<number>>(new Set())
  const [popupHidden, setPopupHidden] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const no = useRef(0)

  useEffect(() => {
    cookingModelApi
      .simulationStores()
      .then((list) => {
        setStores(list)
        if (list.length > 0) setStoreId(list[0].storeId)
      })
      .catch((e) => setError(apiErrorMessage(e, '가게 목록을 불러오지 못했어요')))
  }, [])

  const settle = useCallback((id: number, outcome: Outcome, minutes?: number) => {
    setOrders((list) => list.map((o) => (o.id === id && o.status === 'PENDING' ? finish(o, outcome, minutes) : o)))
  }, [])

  // 2.5초마다 주문 1건. 조리 중 건수는 그 순간 접수된 주문 수
  useEffect(() => {
    if (!running || !sim) return
    const timer = window.setInterval(() => {
      no.current += 1
      setOrders((list) => {
        const cooking = list.filter((o) => o.status === 'COOKING').length
        return [...list, makeOrder(no.current, cooking, sim)]
      })
      setPopupHidden(false)
    }, ARRIVE_MS)
    return () => window.clearInterval(timer)
  }, [running, sim])

  // 자동 처리: 예정 시각이 지났고 관리자가 멈추지 않은 주문 (실제 서버가 하는 일을 화면에서 그대로)
  useEffect(() => {
    if (!running || !sim) return
    const timer = window.setInterval(() => {
      const now = Date.now()
      setOrders((list) => {
        // 접수 직전에 지금 조리 중 건수를 다시 셈 (서버 NewOrderCookingFlow.run 과 같음). 같은 순간 여러 건이면 차례로 셈
        let cooking = list.filter((o) => o.status === 'COOKING').length
        let changed = false
        const next = list.map((o): SimOrder => {
          const due = o.status === 'PENDING' && o.autoAction && o.autoActionAt && !held.has(o.id) && new Date(o.autoActionAt).getTime() <= now
          if (!due) return o
          changed = true
          if (o.autoAction === 'REJECT') return finish(o, 'AUTO_REJECT')
          if (cooking >= sim.concurrentLimit) {
            // 판정 뒤 5초 사이 10건이 참: 바쁨 → 자동 거절, 자동 접수 → 관리자가 선택 (카운트다운 없어짐)
            if (sim.mode === 'BUSY') return finish({ ...o, cookingOrderCount: cooking }, 'AUTO_REJECT')
            return { ...o, autoAction: undefined, autoActionAt: undefined, cookingOrderCount: cooking,
              recommend: o.recommend && { ...o.recommend, decision: 'REVIEW' } }
          }
          cooking += 1
          return finish(o, 'AUTO_ACCEPT')
        })
        return changed ? next : list
      })
    }, 200)
    return () => window.clearInterval(timer)
  }, [running, sim, held])

  const start = () => {
    if (storeId === null) return
    setError(null)
    cookingModelApi
      .simulate(storeId, mode, 2)
      .then((r) => {
        setSim(r)
        no.current = 0
        setOrders([])
        setHeld(new Set())
        setPopupHidden(false)
        setRunning(true)
      })
      .catch((e) => setError(apiErrorMessage(e, '시뮬레이터를 시작하지 못했어요')))
  }

  // 멈추기만 하고 결과는 남겨 둠 (다음 [시작]에서 비움)
  const stop = () => setRunning(false)

  const onHold = useCallback((id: number) => setHeld((s) => new Set(s).add(id)), [])

  const pending = orders.filter((o) => o.status === 'PENDING')
  const cooking = orders.filter((o) => o.status === 'COOKING')
  const rejected = orders.filter((o) => o.status === 'REJECTED')
  const count = (outcome: Outcome) => orders.filter((o) => o.outcome === outcome).length
  const help = MODES.find((m) => m.value === mode)?.help

  return (
    <section className="card cooking-sim">
      <div className="between">
        <h3>조리 시간 시뮬레이터</h3>
        <span className="muted">가짜 주문으로 실제 규칙을 확인해요 · 실제 주문은 만들지 않아요</span>
      </div>

      <div className="cooking-sim-controls">
        <select value={storeId ?? ''} disabled={running} onChange={(e) => setStoreId(Number(e.target.value))} aria-label="가게">
          {stores.map((s) => (
            <option key={s.storeId} value={s.storeId}>
              {s.storeName} · {s.category}
            </option>
          ))}
        </select>
        <div className="cooking-sim-modes" role="group" aria-label="주방 모드">
          {MODES.map((m) => (
            <button
              key={m.value}
              type="button"
              disabled={running}
              className={`btn btn-sm ${mode === m.value ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => setMode(m.value)}
            >
              {m.label}
            </button>
          ))}
        </div>
        {running ? (
          <button type="button" className="btn btn-sm btn-outline" onClick={stop}>
            ■ 종료
          </button>
        ) : (
          <button type="button" className="btn btn-sm btn-primary" onClick={start} disabled={storeId === null}>
            ▶ 시작
          </button>
        )}
      </div>
      <p className="muted">{help}</p>
      {error && <p className="notice">{error}</p>}

      {sim && (
        <>
          <div className="cooking-sim-counts">
            <span>들어온 주문 <b>{orders.length}</b></span>
            <span className="is-accept">자동 접수 <b>{count('AUTO_ACCEPT')}</b></span>
            <span>직접 접수 <b>{count('ACCEPT')}</b></span>
            <span className="is-reject">자동 거절 <b>{count('AUTO_REJECT')}</b></span>
            <span>직접 거절 <b>{count('REJECT')}</b></span>
            <span className="muted">
              {sim.points.some((p) => p.source === 'STATS') ? '예측 서버 응답 없음 → 가게 통계로 계산' : `AI 모델 ${sim.modelVersion}`}
            </span>
          </div>

          <div className="cooking-sim-stage">
            <div className="cooking-sim-lane">
              <h4>접수 대기 {pending.length}건</h4>
              {pending.map((o) => (
                <button key={o.id} type="button" className="cooking-sim-ticket" onClick={() => setPopupHidden(false)}>
                  <b>#{o.displayNo}</b> 추천 {o.recommend?.minutes}분
                  <span className="muted">
                    {o.autoAction === 'ACCEPT' ? ' · 자동 접수 대기' : o.autoAction === 'REJECT' ? ' · 자동 거절 대기' : ' · 직접 처리'}
                  </span>
                </button>
              ))}
            </div>
            <div className="cooking-sim-lane">
              <h4>조리 중 {cooking.length}건</h4>
              {cooking.map((o) => (
                <div key={o.id} className="cooking-sim-ticket is-accept">
                  <b>#{o.displayNo}</b> {o.cookMinutes}분 <span className="muted">· {OUTCOME_LABEL[o.outcome!]}</span>
                </div>
              ))}
            </div>
            <div className="cooking-sim-lane">
              <h4>거절 {rejected.length}건</h4>
              {rejected.map((o) => (
                <div key={o.id} className="cooking-sim-ticket is-reject">
                  <b>#{o.displayNo}</b> {o.rejectReason}{' '}
                  <span className="muted">
                    · {OUTCOME_LABEL[o.outcome!]} (조리 중 {o.cookingOrderCount}건)
                  </span>
                </div>
              ))}
            </div>

            {running && !popupHidden && pending.length > 0 && (
              <NewOrderPopup
                orders={pending}
                onAccept={(id, minutes) => settle(id, 'ACCEPT', minutes)}
                onReject={(id) => settle(id, 'REJECT')}
                onLater={() => setPopupHidden(true)}
                onSimulatedHold={onHold}
              />
            )}
          </div>
        </>
      )}
    </section>
  )
}
