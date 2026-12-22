import { useCallback, useEffect, useRef, useState } from 'react'
import { inventoryApi } from '../../api/inventory/inventoryApi'
import { useCurrentStore } from '../store/useCurrentStore'
import { apiErrorMessage } from '../../utils/apiError'
import type { CorrectionSuggestion } from '../../types/inventory'

// 실사 보정 제안 (DUDU-65, store-server). enabled 가 false 면(목업·미가입) 부르지 않는다.
// 제안은 실사 저장 뒤 서버가 따로(비동기) 계산하므로, 저장 직후 refreshSoon() 으로 잠시 뒤 몇 번 다시 불러온다
export function useCorrections(enabled: boolean) {
  const { store } = useCurrentStore()
  const [items, setItems] = useState<CorrectionSuggestion[]>([])
  const [error, setError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<number | null>(null)
  const timers = useRef<number[]>([])

  const reload = useCallback(async () => {
    if (!enabled) return
    try {
      setItems(await inventoryApi.getCorrections(store.storeId))
      setError(null)
    } catch (e) {
      setError(apiErrorMessage(e, '보정 제안을 불러오지 못했어요'))
    }
  }, [enabled, store.storeId])

  useEffect(() => {
    void reload()
  }, [reload])

  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), [])

  const refreshSoon = useCallback(() => {
    timers.current.forEach((t) => window.clearTimeout(t))
    timers.current = [1500, 4000].map((ms) => window.setTimeout(() => void reload(), ms))
  }, [reload])

  // 반영·나중에: 처리한 제안은 목록에서 빼고, 실패하면 이유를 돌려준다
  const respond = useCallback(
    async (suggestionId: number, action: 'apply' | 'dismiss'): Promise<string | null> => {
      setBusyId(suggestionId)
      try {
        if (action === 'apply') await inventoryApi.applyCorrection(store.storeId, suggestionId)
        else await inventoryApi.dismissCorrection(store.storeId, suggestionId)
        setItems((prev) => prev.filter((s) => s.suggestionId !== suggestionId))
        return null
      } catch (e) {
        void reload()
        return apiErrorMessage(e, action === 'apply' ? '레시피에 반영하지 못했어요' : '처리하지 못했어요')
      } finally {
        setBusyId(null)
      }
    },
    [store.storeId, reload],
  )

  return { items, error, busyId, reload, refreshSoon, respond }
}
