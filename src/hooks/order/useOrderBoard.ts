import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Order } from '../../types/order'
import type { OrderStatus } from '../../types/common'
import { ORDER_TABS, type OrderTab } from '../../constants/order'
import { MOCK_ORDERS } from '../../mocks/orders'
import { orderApi, type OwnerOrderResponse } from '../../api/order/orderApi'
import { useCurrentStore } from '../store/useCurrentStore'
import { toOrder } from '../../utils/orderMapper'
import { nowHHmm, toYmd } from '../../utils/format'

// 새 주문은 SSE 로 받아야 하지만 브라우저 EventSource 는 테스트 헤더를 못 보내서,
// 쿠키 인증(DUDU-32) 전까지는 진행 중 주문을 몇 초마다 다시 불러온다
const POLL_MS = 5_000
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
export function useOrderBoard() {
  const { source, store } = useCurrentStore()
  const [orders, setOrders] = useState<Order[]>([])
  const [tab, setTab] = useState<OrderTab>('NEW')
  const [selectedId, setSelectedId] = useState<number | null>(null)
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
    void Promise.all([orderApi.getActive(store.storeId), loadTodayClosed(store.storeId)])
      .then(([active, closed]) => {
        if (stopped) return
        const list = [...active, ...closed].map(mapOrder)
        setOrders(list)
        setSelectedId(list[0]?.id ?? null)
      })
      .catch(() => {})
    const timer = setInterval(() => void refresh().catch(() => {}), POLL_MS)
    return () => {
      stopped = true
      clearInterval(timer)
    }
  }, [source, store.storeId, refresh])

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
