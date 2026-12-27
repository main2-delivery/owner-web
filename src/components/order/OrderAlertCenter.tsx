import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import NewOrderPopup from './NewOrderPopup'
import StoreLearningNotice from './StoreLearningNotice'
import RejectReasonModal from './RejectReasonModal'
import Toast from '../common/Toast'
import { useOrderBoard } from '../../hooks/order/useOrderBoard'
import { useStoreOpen } from '../../hooks/store/useStoreOpen'
import { playSound, unlockSound } from '../../utils/orderSound'
import { showBrowserNotification } from '../../utils/browserNotify'
import { isAlertLeader, startAlertLeader } from '../../utils/alertLeader'
import { apiErrorMessage } from '../../utils/apiError'
import { formatWon } from '../../utils/format'
import type { OrderTab } from '../../constants/order'
import type { OrderStatus } from '../../types/common'
import type { Order } from '../../types/order'

// 서버 자동 거절 사유 (owner-server OwnerOrderService.AUTO_REJECT_REASON 과 같은 문구)
const AUTO_REJECT_REASON = '주문이 많아 지금은 접수할 수 없어요'

const REPEAT_MS = 20_000 // 접수 안 한 신규 주문이 있으면 20초마다 다시 알림
const ACTIVE: OrderStatus[] = ['PENDING', 'ACCEPTED', 'COOKING', 'COOKED']

// "떡볶이 x1 외 1개"
const menuSummary = (o: Order) => {
  const [first] = o.items
  if (!first) return ''
  return `${first.name} x${first.quantity}${o.items.length > 1 ? ` 외 ${o.items.length - 1}개` : ''}`
}

// 모든 화면 공통 주문 알림 (DUDU-96): 새 주문 팝업·음성·브라우저 알림, 고객 취소 음성
// 공통 레이아웃(OwnerLayout)에 한 번만 둔다. 음성·브라우저 알림은 대표 탭 한 곳에서만 (utils/alertLeader)
export default function OrderAlertCenter() {
  const board = useOrderBoard()
  const { isOpen } = useStoreOpen()
  const navigate = useNavigate()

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
  const closeToast = useCallback(() => setToast(null), [])

  // 알림 클릭 등 effect 안에서 최신 주문판·이동 함수를 쓰려고 ref 로 들고 있는다
  const boardRef = useRef(board)
  useEffect(() => {
    boardRef.current = board
  })
  const openOrder = useCallback(
    (id: number, tab: OrderTab) => {
      boardRef.current.follow(id, tab)
      navigate('/orders')
    },
    [navigate],
  )

  // 대표 탭 정하기 + 페이지를 처음 누르는 순간 소리 잠금 해제 (자동 재생 정책)
  useEffect(() => {
    startAlertLeader()
    const unlock = () => void unlockSound()
    window.addEventListener('pointerdown', unlock, { once: true })
    return () => window.removeEventListener('pointerdown', unlock)
  }, [])

  // 새 주문·고객 취소 감지: 직전 상태와 비교
  const prevStatus = useRef<Map<number, OrderStatus> | null>(null)
  useEffect(() => {
    const prev = prevStatus.current
    prevStatus.current = new Map(board.orders.map((o) => [o.id, o.status]))
    if (prev == null || !isAlertLeader()) return

    const arrived = board.orders.filter((o) => o.status === 'PENDING' && !prev.has(o.id))
    if (isOpen && arrived.length > 0) {
      void playSound('new-order')
      arrived.forEach((o) =>
        showBrowserNotification({
          title: `띱 · 새 주문 #${o.displayNo}`,
          body: [o.customerName ?? '고객', menuSummary(o), formatWon(o.totalPrice), o.storeRequest && `"${o.storeRequest}"`]
            .filter(Boolean)
            .join(' · '),
          tag: `order-${o.id}`,
          onClick: () => openOrder(o.id, 'NEW'),
        }),
      )
    }

    // 바쁨 모드 자동 거절(서버): 신규 → 거절로 넘어간 걸 바로 보이게 토스트 + 신규 탭이 비면 거절 탭으로 이동
    const autoRejected = board.orders.filter(
      (o) => o.status === 'REJECTED' && prev.get(o.id) === 'PENDING' && o.rejectReason === AUTO_REJECT_REASON,
    )
    if (autoRejected.length > 0) {
      void playSound('order-canceled')
      setToast(`주문 ${autoRejected.length}건을 자동 거절했어요 · 주문 폭주 (거절 탭)`)
      const current = boardRef.current
      if (current.tab === 'NEW' && current.pendingOrders.length === 0) current.follow(autoRejected[0].id, 'REJECTED')
    }

    const canceled = board.orders.filter((o) => {
      const before = prev.get(o.id)
      return o.status === 'CANCELED' && before != null && ACTIVE.includes(before)
    })
    if (canceled.length > 0) {
      void playSound('order-canceled')
      canceled.forEach((o) =>
        showBrowserNotification({
          title: `띱 · 주문 취소 #${o.displayNo}`,
          body: [o.customerName ?? '고객', menuSummary(o), o.rejectReason].filter(Boolean).join(' · '),
          tag: `cancel-${o.id}`,
          onClick: () => openOrder(o.id, 'REJECTED'),
        }),
      )
    }
  }, [board.orders, isOpen, openOrder])

  // 접수 안 한 신규 주문이 남아 있으면 20초마다 다시 "띱! 주문 왔어요"
  const pendingCount = board.pendingOrders.length
  useEffect(() => {
    if (!isOpen || pendingCount === 0) return
    const timer = setInterval(() => {
      if (isAlertLeader()) void playSound('new-order')
    }, REPEAT_MS)
    return () => clearInterval(timer)
  }, [isOpen, pendingCount])

  // 팝업에서 접수·거절 (서버 실패 문구는 그대로 보여 준다)
  const run = async (task: () => Promise<void>, done: string) => {
    try {
      await task()
      setToast(done)
    } catch (e) {
      setToast(apiErrorMessage(e, '처리하지 못했어요. 잠시 후 다시 시도해 주세요'))
    }
  }
  // 수락하면 지금 보던 화면 대신 주문판으로 바로 이동 (그 주문을 조리중 칸에서 선택)
  const accept = (id: number, minutes: number) =>
    run(async () => {
      await board.actions.accept(id, minutes)
      openOrder(id, 'COOKING')
    }, `주문을 접수했어요 · 예상 ${minutes}분`)
  const reject = (reason: string) => {
    if (rejectTargetId == null) return
    const id = rejectTargetId
    setRejectTargetId(null)
    void run(async () => {
      await board.actions.reject(id, reason)
      boardRef.current.follow(id, 'REJECTED')
    }, '주문을 거절했어요')
  }

  return (
    <>
      {/* 매장 학습 적용 안내 (DUDU-116): 신규 주문·거절 창이 떠 있으면 미뤘다가 비었을 때 1번 */}
      <StoreLearningNotice hidden={pendingCount > 0 || rejectTargetId != null} />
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
    </>
  )
}
