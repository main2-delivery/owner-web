import { useCallback, useState } from 'react'
import Banner from '../../components/layout/Banner'
import StatusTabs from '../../components/order/StatusTabs'
import OrderList from '../../components/order/OrderList'
import OrderDetail from '../../components/order/OrderDetail'
import OrderActions from '../../components/order/OrderActions'
import NewOrderPopup from '../../components/order/NewOrderPopup'
import RejectReasonModal from '../../components/order/RejectReasonModal'
import Toast from '../../components/common/Toast'
import { useOrderBoard } from '../../hooks/order/useOrderBoard'
import { useStoreOpen } from '../../hooks/store/useStoreOpen'
import { ACCEPT_DELAY_MINUTES, BUSY_PENDING_COUNT, ORDERS_PER_MINUTE_LIMIT } from '../../constants/order'
import { recommendCookMinutes } from '../../utils/cookTime'
import { apiErrorMessage } from '../../utils/apiError'

// OWN-02 ~ OWN-11, OWN-24: 주문판 한 화면에서 접수 → 조리 완료까지 처리한다 (DUDU-34·51)
// 상단 바·내비 바·로그아웃은 OwnerLayout 이 그린다
export default function OrderBoardPage() {
  const board = useOrderBoard()
  const { actions, selectedOrder } = board
  const { isOpen, setIsOpen } = useStoreOpen()

  const [popupHidden, setPopupHidden] = useState(false)
  // 나중에 보기를 눌러도, 그 뒤에 새 주문이 들어오면 팝업을 다시 띄운다
  const latestPendingId = Math.max(0, ...board.pendingOrders.map((o) => o.id))
  const [seenPendingId, setSeenPendingId] = useState(latestPendingId)
  if (latestPendingId > seenPendingId) {
    setSeenPendingId(latestPendingId)
    setPopupHidden(false)
  }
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
  const recommendation = selectedOrder?.status === 'PENDING' ? recommendCookMinutes(selectedOrder, queued) : null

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
  const finishCooking = (id: number) =>
    run(async () => {
      await actions.finishCooking(id)
      board.follow(id, 'COOKED')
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
        <aside className="board-left">
          <StatusTabs active={board.tab} counts={board.counts} onChange={board.setTab} />
          <OrderList
            orders={board.visibleOrders}
            selectedId={selectedOrder?.id ?? null}
            onSelect={board.setSelectedId}
          />
          {board.pendingOrders.length >= BUSY_PENDING_COUNT && (
            <p className="busy-note">
              <span className="pill pill-yellow">주문 몰림 보호 · 1분에 {ORDERS_PER_MINUTE_LIMIT}건까지 접수</span>
            </p>
          )}
        </aside>
        <main className="board-right">
          <OrderDetail order={selectedOrder} recommendation={recommendation} />
          <OrderActions
            order={selectedOrder}
            recommendedMinutes={recommendation?.minutes}
            busy={busy}
            onAccept={(m) => selectedOrder && void accept(selectedOrder.id, m)}
            onReject={() => selectedOrder && setRejectTargetId(selectedOrder.id)}
            onFinishCooking={() => selectedOrder && void finishCooking(selectedOrder.id)}
          />
        </main>
      </div>

      {isOpen && !popupHidden && rejectTargetId == null && (
        <NewOrderPopup
          orders={board.pendingOrders}
          onAccept={(id, m) => void accept(id, m)}
          onReject={setRejectTargetId}
          onLater={() => setPopupHidden(true)}
        />
      )}
      {rejectTargetId != null && <RejectReasonModal onCancel={() => setRejectTargetId(null)} onConfirm={reject} />}
      {toast && <Toast message={toast} onClose={closeToast} />}
    </div>
  )
}
