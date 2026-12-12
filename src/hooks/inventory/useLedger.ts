import { useCallback, useEffect, useState } from 'react'
import { inventoryApi } from '../../api/inventory/inventoryApi'
import { useCurrentStore } from '../store/useCurrentStore'
import { apiErrorMessage } from '../../utils/apiError'
import type { LedgerFilter, LedgerItem } from '../../types/inventory'

const PAGE_SIZE = 20

// 재고 원장 이력 (store-server). 조건이 바뀌면 처음부터, "더 보기"는 nextCursor 로 이어 받는다.
// enabled 가 false 면(목업·미가입) 부르지 않는다. version 을 올리면 같은 조건으로 다시 불러온다
export function useLedger(filter: LedgerFilter, enabled: boolean, version = 0) {
  const { store } = useCurrentStore()
  const [items, setItems] = useState<LedgerItem[]>([])
  const [cursor, setCursor] = useState<number | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { ingredientId, type, from, to } = filter

  useEffect(() => {
    if (!enabled) return
    let alive = true
    setLoading(true)
    setError(null)
    inventoryApi
      .getLedger(store.storeId, { ingredientId, type, from, to }, undefined, PAGE_SIZE)
      .then((page) => {
        if (!alive) return
        setItems(page.items)
        setCursor(page.nextCursor)
      })
      .catch((e) => alive && setError(apiErrorMessage(e, '원장을 불러오지 못했어요')))
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
  }, [enabled, store.storeId, ingredientId, type, from, to, version])

  const loadMore = useCallback(async () => {
    if (cursor == null || loading) return
    setLoading(true)
    try {
      const page = await inventoryApi.getLedger(store.storeId, { ingredientId, type, from, to }, cursor, PAGE_SIZE)
      setItems((prev) => [...prev, ...page.items])
      setCursor(page.nextCursor)
    } catch (e) {
      setError(apiErrorMessage(e, '원장을 더 불러오지 못했어요'))
    } finally {
      setLoading(false)
    }
  }, [cursor, loading, store.storeId, ingredientId, type, from, to])

  return { items, hasMore: cursor != null, loading, error, loadMore }
}
