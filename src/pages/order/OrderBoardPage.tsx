import { useCallback, useState } from 'react'
import Banner from '../../components/layout/Banner'
import StatusTabs from '../../components/order/StatusTabs'
import OrderCard from '../../components/order/OrderCard'
import RejectReasonModal from '../../components/order/RejectReasonModal'
import Toast from '../../components/common/Toast'
import { useOrderBoard } from '../../hooks/order/useOrderBoard'
import { useStoreOpen } from '../../hooks/store/useStoreOpen'
import { ACCEPT_DELAY_MINUTES, BUSY_PENDING_COUNT, ORDERS_PER_MINUTE_LIMIT, ORDER_TABS } from '../../constants/order'
import { cookRecommendation } from '../../utils/cookTime'
import { useKitchenMode } from '../../hooks/store/useKitchenMode'
import type { KitchenMode } from '../../api/kitchen/kitchenApi'
import { apiErrorMessage } from '../../utils/apiError'

// OWN-02 ~ OWN-11, OWN-24: 주문판 한 화면에서 접수 → 조리 완료까지 처리한다 (DUDU-34·51)
// 상단 바·내비 바·로그아웃은 OwnerLayout 이 그린다
// 주방 모드 선택 (DUDU-119)
const KITCHEN_MODES: { mode: KitchenMode; label: string; help: string }[] = [
  { mode: 'MANUAL', label: '기본', help: '추천 시간만 보여 주고 직접 접수해요' },
  { mode: 'AUTO', label: '자동 접수', help: '조리 중 10건까지 5초 뒤 자동 접수, 그 뒤(또는 60분 초과)는 직접 접수·거절해요' },
  { mode: 'BUSY', label: '바쁨', help: '조리 중 10건까지 5초 뒤 자동 접수, 그 뒤(또는 60분 초과)는 10초 뒤 자동 거절해요' },
]
const MODE_DONE: Record<KitchenMode, string> = {
  MANUAL: '기본 모드 · 직접 접수해요',
  AUTO: '자동 접수 모드 · 조리 중 10건까지 5초 뒤 자동 접수해요',
  BUSY: '바쁨 모드 · 조리 중 10건이 넘으면 10초 뒤 자동 거절해요',
}

export default function OrderBoardPage() {
  const board = useOrderBoard()
  const { actions, selectedOrder } = board
  const { isOpen, setIsOpen } = useStoreOpen()
  const kitchen = useKitchenMode()

  // 새 주문 팝업·알림음은 모든 화면 공통(components/order/OrderAlertCenter, DUDU-96)
  const [rejectTargetId, setRejectTargetId] = useState<number | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const closeToast = useCallback(() => setToast(null), [])

  // 가장 오래 기다린 신규 주문. 접수 대기가 길어지면 띠 배너로 알린다 (자동 취소는 서버 기능이 생기면 붙인다, DUDU-67)
  const oldest = board.pendingOrders.reduce<(typeof board.pendingOrders)[number] | null>(
    (a, o) => (a == null || o.elapsedMinutes > a.elapsedMinutes ? o : a),
    null,
  )
  const delayed = oldest != null && oldest.elapsedMinutes >= ACCEPT_DELAY_MINUTES

  const queued = board.orders.filter((o) => o.status === 'ACCEPTED' || o.status === 'COOKING').length
  // 오늘 날짜 "12월 11일 (금)"
  const now = new Date()
  const today = `${now.getMonth() + 1}월 ${now.getDate()}일 (${'일월화수목금토'[now.getDay()]})`
  const activeTab = ORDER_TABS.find((t) => t.key === board.tab)!

  // 서버 처리 중에는 버튼을 막고, 실패하면 서버 에러 문구(예: 이미 취소된 주문)를 띄운다
  const run = async (task: () => Promise<void>, done: string) => {
    setBusy(true)
    try {
      await task()
      setToast(done)
    } catch (e) {
      setToast(apiErrorMessage(e, '처리하지 못했어요. 잠시 후 다시 시도해 주세요'))
    } finally {
      setBusy(false)
    }
  }

  const accept = (id: number, minutes: number) =>
    run(async () => {
      await actions.accept(id, minutes)
      board.follow(id, 'COOKING')
    }, `주문을 접수했어요 · 예상 ${minutes}분`)
  const reject = (reason: string) => {
    if (rejectTargetId == null) return
    const id = rejectTargetId
    setRejectTargetId(null)
    void run(async () => {
      await actions.reject(id, reason)
      board.follow(id, 'REJECTED')
    }, '주문을 거절했어요')
  }
  // 주방 모드 (DUDU-119): 기본 / 자동 접수 / 바쁨
  const changeMode = (next: KitchenMode) => {
    if (next === kitchen.mode) return
    void run(async () => {
      const res = await kitchen.change(next)
      if (res && res.scheduledCount > 0) setTimeout(() => setToast(`대기 주문 ${res.scheduledCount}건을 자동 처리해요`), 0)
    }, MODE_DONE[next])
  }
  const finishCooking = (id: number) =>
    run(async () => {
      await actions.finishCooking(id)   // 조리중 탭에 그대로 머묾 (남은 조리 주문을 이어서 처리)
    }, '조리 완료! 고객에게 알렸어요')

  return (
    <div className="board">
      {!isOpen && (
        <Banner
          tone="muted"
          message="지금은 준비중이라 새 주문을 받지 않아요"
          actionLabel="영업 시작"
          onAction={() => setIsOpen(true)}
        />
      )}
      {!board.live && <Banner tone="warning" message="실시간 주문 연결이 끊겨 다시 연결하는 중이에요. 잠시만 기다려 주세요" />}
      {isOpen && delayed && oldest && (
        <Banner tone="warning" message={`#${oldest.displayNo} 주문이 ${oldest.elapsedMinutes}분째 접수를 기다리고 있어요`} />
      )}

      <div className="board-body">
        {/* 주문 카드 목록. 위쪽 상태 탭(개수)으로 거르고, 카드를 누르면 펼쳐서 요청사항·금액·조리 시간 선택 */}
        <main className="board-main">
          <header className="board-head">
            <h1>주문 접수</h1>
            <span className="muted">
              {today} · {activeTab.label} {board.visibleOrders.length}건
            </span>
            <div className="kitchen-mode" role="radiogroup" aria-label="주방 모드">
              {KITCHEN_MODES.map((m) => (
                <button
                  key={m.mode}
                  type="button"
                  role="radio"
                  aria-checked={kitchen.mode === m.mode}
                  className={kitchen.mode === m.mode ? 'is-on' : undefined}
                  title={m.help}
                  disabled={busy || kitchen.changing}
                  onClick={() => changeMode(m.mode)}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </header>
          <StatusTabs active={board.tab} counts={board.counts} onChange={board.setTab} />
          {board.pendingOrders.length >= BUSY_PENDING_COUNT && (
            <p className="busy-note">
              <span className="pill pill-yellow">주문 몰림 보호 · 1분에 {ORDERS_PER_MINUTE_LIMIT}건까지 접수</span>
            </p>
          )}
          {board.visibleOrders.length === 0 ? (
            <div className="empty card">
              <strong>{activeTab.label} 주문이 없어요</strong>
              <p className="muted">새 주문이 들어오면 알림음과 함께 팝업이 떠요</p>
            </div>
          ) : (
            board.visibleOrders.map((o) => (
              <OrderCard
                key={o.id}
                order={o}
                expanded={selectedOrder?.id === o.id}
                recommendation={o.status === 'PENDING' ? cookRecommendation(o, queued) : null}
                busy={busy}
                onToggle={() => board.setSelectedId(selectedOrder?.id === o.id ? null : o.id)}
                onAccept={(m) => void accept(o.id, m)}
                onReject={() => setRejectTargetId(o.id)}
                onFinishCooking={() => void finishCooking(o.id)}
              />
            ))
          )}
        </main>
      </div>

      {rejectTargetId != null && <RejectReasonModal onCancel={() => setRejectTargetId(null)} onConfirm={reject} />}
      {toast && <Toast message={toast} onClose={closeToast} />}
    </div>
  )
}
