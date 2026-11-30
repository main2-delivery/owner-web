import { useEffect, useState } from 'react'
import { orderApi } from '../../api/order/orderApi'
import { MOCK_ORDER_HISTORY } from '../../mocks/sales'
import { useCurrentStore } from '../store/useCurrentStore'
import { toYmd } from '../../utils/format'
import type { OrderStatus } from '../../types/common'
import type { HistoryPeriod, OrderHistoryPage } from '../../types/sales'

// 기간 버튼 → 시작일·종료일 (오늘 포함). 서버는 최대 31일까지 받는다
function periodRange(period: HistoryPeriod) {
  const today = new Date()
  const daysAgo = (n: number) => toYmd(new Date(today.getFullYear(), today.getMonth(), today.getDate() - n))
  switch (period) {
    case 'TODAY':
      return { from: daysAgo(0), to: daysAgo(0) }
    case 'YESTERDAY':
      return { from: daysAgo(1), to: daysAgo(1) }
    case 'WEEK':
      return { from: daysAgo(6), to: daysAgo(0) }
    case 'MONTH':
      return { from: daysAgo(29), to: daysAgo(0) }
  }
}

const EMPTY: OrderHistoryPage = { orders: [], page: 0, size: 0, totalElements: 0, hasNext: false }

// 주문 내역 (DUDU-31). 기간·상태·페이지(0부터)를 서버에 넘긴다. 서버가 꺼져 있으면 목업
export function useOrderHistory(period: HistoryPeriod, status: OrderStatus | undefined, page: number, size: number) {
  const { source, store } = useCurrentStore()
  const [result, setResult] = useState<OrderHistoryPage>(EMPTY)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  useEffect(() => {
    if (source === 'loading') return
    if (source === 'mock') {
      const rows = MOCK_ORDER_HISTORY.filter((r) => !status || r.status === status)
      setResult({ orders: rows.slice(page * size, (page + 1) * size), page, size, totalElements: rows.length, hasNext: (page + 1) * size < rows.length })
      setLoading(false)
      return
    }
    setLoading(true)
    orderApi
      .getHistory(store.storeId, { ...periodRange(period), status, page, size })
      .then((data) => {
        setResult(data)
        setError(false)
      })
      .catch(() => setError(true))
      .finally(() => setLoading(false))
  }, [source, store.storeId, period, status, page, size])

  return { source, result, loading, error }
}
