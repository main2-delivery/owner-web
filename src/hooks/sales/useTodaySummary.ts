import { useEffect, useState } from 'react'
import { orderApi } from '../../api/order/orderApi'
import { MOCK_TODAY_SUMMARY } from '../../mocks/sales'
import { useCurrentStore } from '../store/useCurrentStore'
import type { TodaySummary } from '../../types/sales'

const REFRESH_MS = 60_000

// 오늘 요약 (DUDU-31). owner-server 에서 1분마다 다시 불러온다. 서버가 꺼져 있으면 목업
export function useTodaySummary() {
  const { source, store } = useCurrentStore()
  const [summary, setSummary] = useState<TodaySummary | null>(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    if (source === 'loading') return
    if (source === 'mock') {
      setSummary(MOCK_TODAY_SUMMARY)
      return
    }
    const load = () =>
      orderApi
        .getTodaySummary(store.storeId)
        .then((data) => {
          setSummary(data)
          setError(false)
        })
        .catch(() => setError(true))
    void load()
    const timer = setInterval(load, REFRESH_MS)
    return () => clearInterval(timer)
  }, [source, store.storeId])

  return { source, summary, error }
}
