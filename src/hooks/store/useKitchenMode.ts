import { useCallback, useEffect, useState } from 'react'
import { kitchenApi, type KitchenMode } from '../../api/kitchen/kitchenApi'
import { useCurrentStore } from './useCurrentStore'

// 주방 모드 (DUDU-119). 바꾸면 서버 응답(예약 건수)을 돌려준다
export function useKitchenMode() {
  const { store } = useCurrentStore()
  const storeId = store?.storeId
  const [mode, setMode] = useState<KitchenMode>('MANUAL')
  const [changing, setChanging] = useState(false)

  useEffect(() => {
    if (storeId == null) return
    let stopped = false
    kitchenApi
      .get(storeId)
      .then((k) => !stopped && setMode(k.mode))
      .catch(() => {})
    return () => {
      stopped = true
    }
  }, [storeId])

  const change = useCallback(
    async (next: KitchenMode) => {
      if (storeId == null) return null
      setChanging(true)
      try {
        const res = await kitchenApi.changeMode(storeId, next)
        setMode(res.mode)
        return res
      } finally {
        setChanging(false)
      }
    },
    [storeId],
  )

  return { mode, changing, change }
}
