import { useCallback, useState } from 'react'
import Banner from '../../components/layout/Banner'
import StatusTabs from '../../components/order/StatusTabs'
import OrderCard from '../../components/order/OrderCard'
import NewOrderPopup from '../../components/order/NewOrderPopup'
import RejectReasonModal from '../../components/order/RejectReasonModal'
import Toast from '../../components/common/Toast'
import { useOrderBoard } from '../../hooks/order/useOrderBoard'
import { useStoreOpen } from '../../hooks/store/useStoreOpen'
import { ACCEPT_DELAY_MINUTES, BUSY_PENDING_COUNT, ORDERS_PER_MINUTE_LIMIT, ORDER_TABS } from '../../constants/order'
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
        {/* 주문 카드 목록. 위쪽 상태 탭(개수)으로 거르고, 카드를 누르면 펼쳐서 요청사항·금액·조리 시간 선택 */}
        <main className="board-main">
          <header className="board-head">
            <h1>주문 접수</h1>
            <span className="muted">
              {today} · {activeTab.label} {board.visibleOrders.length}건
            </span>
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
                recommendation={o.status === 'PENDING' ? recommendCookMinutes(o, queued) : null}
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
