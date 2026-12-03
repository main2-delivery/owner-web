import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { Order } from '../../types/order'
import type { OrderStatus } from '../../types/common'
import { ORDER_TABS, type OrderTab } from '../../constants/order'
import { MOCK_ORDERS } from '../../mocks/orders'
import { orderApi, type OwnerOrderResponse } from '../../api/order/orderApi'
import { subscribeOrders } from '../../api/order/orderStream'
import { useCurrentStore } from '../store/useCurrentStore'
import { toOrder } from '../../utils/orderMapper'
import { nowHHmm, toYmd } from '../../utils/format'

// 새 주문·상태 변경은 SSE(api/order/orderStream)로 서버가 밀어 준다 (쿠키 로그인 이후 5초 폴링에서 전환)
const ACTIVE: OrderStatus[] = ['PENDING', 'ACCEPTED', 'COOKING', 'COOKED']
const isActive = (o: Order) => ACTIVE.includes(o.status)

// 접수 때 고른 예상 조리 시간 (서버에 저장하지 않아 화면에서 기억한다)
const cookMinutesById = new Map<number, number>()
const mapOrder = (res: OwnerOrderResponse) => toOrder(res, cookMinutesById.get(res.orderId))

// 오늘 거절·취소된 주문 (거절 탭)
async function loadTodayClosed(storeId: number) {
  const today = toYmd(new Date())
  const pages = await Promise.all(
    (['REJECTED', 'CANCELED'] as const).map((status) =>
      orderApi.getHistory(storeId, { from: today, to: today, status, page: 0, size: 20 }),
    ),
  )
  const ids = pages.flatMap((p) => p.orders.map((o) => o.orderId))
  return Promise.all(ids.map((id) => orderApi.getDetail(id)))
}

// 주문판 상태 관리. owner-server 진행 중 주문 + 접수·거절·조리 완료 API (서버가 꺼져 있으면 목업)
// 모든 화면에서 새 주문 알림을 받으려고 공통 레이아웃(OwnerLayout)이 한 번만 부르고, 화면들은 useOrderBoard() 로 같이 쓴다 (DUDU-96)
export function useOrderBoardState() {
  const { source, store } = useCurrentStore()
  const [orders, setOrders] = useState<Order[]>([])
  const [tab, setTab] = useState<OrderTab>('NEW')
  const [selectedId, setSelectedId] = useState<number | null>(null)
  // 실시간(SSE) 연결 상태. 끊기면 화면에 "다시 연결하는 중" 띠를 보여 준다 (처음엔 연결 중으로 본다)
  const [live, setLive] = useState(true)
  const ordersRef = useRef<Order[]>([])
  useEffect(() => {
    ordersRef.current = orders
  }, [orders])

  // 진행 중 주문을 다시 불러온다. 진행 중이었다가 목록에서 빠진 주문(거절·고객 취소)은 상세로 최신 상태를 가져온다
  const refresh = useCallback(async () => {
    if (source !== 'api') return
    const active = await orderApi.getActive(store.storeId)
    const activeIds = new Set(active.map((o) => o.orderId))
    const gone = ordersRef.current.filter((o) => isActive(o) && !activeIds.has(o.id))
    const goneDetails = await Promise.all(gone.map((o) => orderApi.getDetail(o.id)))
    const updated = [...active, ...goneDetails].map(mapOrder)
    const updatedIds = new Set(updated.map((o) => o.id))
    setOrders((prev) => [...updated, ...prev.filter((o) => !updatedIds.has(o.id))])
  }, [source, store.storeId])

  useEffect(() => {
    if (source === 'loading') return
    if (source === 'mock') {
      setOrders(MOCK_ORDERS)
      setSelectedId(MOCK_ORDERS[0]?.id ?? null)
      return
    }
    let stopped = false
    // 오늘 거절·취소 주문(거절 탭)은 처음에 한 번만. 진행 중 주문은 SSE 연결 직후 active-orders 로 온다
    void loadTodayClosed(store.storeId)
      .then((closed) => {
        if (stopped) return
        const list = closed.map(mapOrder)
        setOrders((prev) => [...prev.filter((o) => !list.some((c) => c.id === o.id)), ...list])
      })
      .catch(() => {})

    // 한 주문을 목록에 넣거나 최신 값으로 바꾼다
    const upsert = (order: Order) =>
      setOrders((prev) => (prev.some((o) => o.id === order.id) ? prev.map((o) => (o.id === order.id ? order : o)) : [...prev, order]))

    const unsubscribe = subscribeOrders(store.storeId, {
      // 연결·재연결 직후: 진행 중 주문을 서버 목록으로 통째로 맞춘다 (거절·취소 주문은 그대로 둠)
      onActiveOrders: (active) => {
        const list = active.map(mapOrder)
        const ids = new Set(list.map((o) => o.id))
        setOrders((prev) => [...list, ...prev.filter((o) => !isActive(o) && !ids.has(o.id))])
        setSelectedId((cur) => cur ?? list[0]?.id ?? null)
      },
      onNewOrder: (order) => upsert(mapOrder(order)),
      // 상태만 오므로, 접수 시각·사유 등을 맞추려고 주문 상세를 한 번 다시 읽는다
      onOrderStatus: (event) => {
        if (event.cookingMinutes != null) cookMinutesById.set(event.orderId, event.cookingMinutes)
        void orderApi
          .getDetail(event.orderId)
          .then((detail) => upsert(mapOrder(detail)))
          .catch(() => {})
      },
      onConnectionChange: setLive,
    })
    // 폴링이 없어졌으니 신규 주문의 "N분 대기"는 화면에서 1분마다 올린다 (서버 호출 없음)
    const ticker = setInterval(
      () => setOrders((prev) => prev.map((o) => (o.status === 'PENDING' ? { ...o, elapsedMinutes: o.elapsedMinutes + 1 } : o))),
      60_000,
    )
    return () => {
      stopped = true
      unsubscribe()
      clearInterval(ticker)
    }
  }, [source, store.storeId])

  const counts = useMemo(
    () =>
      Object.fromEntries(
        ORDER_TABS.map((t) => [t.key, orders.filter((o) => t.statuses.includes(o.status)).length]),
      ) as Record<OrderTab, number>,
    [orders],
  )

  const visibleOrders = useMemo(() => {
    const statuses = ORDER_TABS.find((t) => t.key === tab)!.statuses
    return orders.filter((o) => statuses.includes(o.status))
  }, [orders, tab])

  const selectedOrder = orders.find((o) => o.id === selectedId) ?? null
  const pendingOrders = orders.filter((o) => o.status === 'PENDING')

  // 목업일 때만 화면 안에서 상태를 바꾼다
  const updateLocal = (id: number, patch: (o: Order) => Partial<Order>) =>
    setOrders((prev) => prev.map((o) => (o.id === id ? { ...o, ...patch(o) } : o)))

  // 서버 처리 후 다시 불러온다. 실패하면 예외를 그대로 넘겨 화면이 에러 문구를 띄운다
  const actions = {
    accept: async (id: number, cookMinutes: number) => {
      if (source !== 'api') {
        return updateLocal(id, (o) => ({ status: 'ACCEPTED', cookMinutes, history: { ...o.history, acceptedAt: nowHHmm() } }))
      }
      await orderApi.accept(id, cookMinutes)
      cookMinutesById.set(id, cookMinutes)
      await refresh()
    },
    reject: async (id: number, reason: string) => {
      if (source !== 'api') return updateLocal(id, () => ({ status: 'REJECTED', rejectReason: reason }))
      await orderApi.reject(id, reason)
      await refresh()
    },
    finishCooking: async (id: number) => {
      if (source !== 'api') {
        return updateLocal(id, (o) => ({ status: 'COOKED', history: { ...o.history, cookedAt: nowHHmm() } }))
      }
      await orderApi.cooked(id)
      await refresh()
    },
  }

  // 처리한 주문을 따라 해당 상태 탭으로 이동
  const follow = (id: number, nextTab: OrderTab) => {
    setTab(nextTab)
    setSelectedId(id)
  }

  return {
    source,
    live: source !== 'api' || live,
    orders,
    tab,
    setTab,
    counts,
    visibleOrders,
    selectedOrder,
    setSelectedId,
    pendingOrders,
    actions,
    follow,
  }
}

export type OrderBoard = ReturnType<typeof useOrderBoardState>

// 공통 레이아웃이 넣어 주는 주문판 상태 (SSE 구독은 레이아웃에서 한 번만)
export const OrderBoardContext = createContext<OrderBoard | null>(null)

export function useOrderBoard() {
  const board = useContext(OrderBoardContext)
  if (!board) throw new Error('useOrderBoard 는 OwnerLayout 안에서만 쓸 수 있어요')
  return board
}
