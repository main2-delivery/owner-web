import { useEffect, useState } from 'react'
import { inventoryApi } from '../../api/inventory/inventoryApi'
import { useCurrentStore } from '../store/useCurrentStore'
import { apiErrorMessage } from '../../utils/apiError'
import type { LedgerFilter, LedgerPeriod } from '../../types/inventory'

const EMPTY: LedgerPeriod = { opening: null, closing: null, items: [], truncated: false }

// 기간 원장 (원장 탭). 조건이 바뀌면 다시 불러온다. enabled 가 false 면(목업·미가입·잘못된 기간) 부르지 않는다
export function useLedgerPeriod(filter: LedgerFilter & { from: string; to: string }, enabled: boolean) {
  const { store } = useCurrentStore()
  const [data, setData] = useState<LedgerPeriod>(EMPTY)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { ingredientId, type, from, to } = filter

  useEffect(() => {
    if (!enabled) return
    let alive = true
    setLoading(true)
    setError(null)
    inventoryApi
      .getLedgerPeriod(store.storeId, { ingredientId, type, from, to })
      .then((d) => alive && setData(d))
      .catch((e) => {
        if (!alive) return
        setData(EMPTY)
        setError(apiErrorMessage(e, '원장을 불러오지 못했어요'))
      })
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
  }, [enabled, store.storeId, ingredientId, type, from, to])

  return { ...data, loading, error }
}
