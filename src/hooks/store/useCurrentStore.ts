import { useEffect } from 'react'
import { createMockStore, useMockStore } from '../../utils/mockStore'
import { storeApi } from '../../api/store/storeApi'
import type { StoreDetail } from '../../types/store'

// loading: 불러오는 중 · ready: 관리할 가게 있음 · none: 아직 가게가 없음(입점 신청 필요) · error: 서버 오류
export type StoreState = 'loading' | 'ready' | 'none' | 'error'

interface CurrentStore {
  state: StoreState
  store: StoreDetail | null
}

// 모든 화면이 같이 보는 "지금 관리 중인 가게": 로그인한 업주의 가게 중 첫 번째.
// (가게가 여러 개인 업주의 가게 고르기는 아직 없음)
const current = createMockStore<CurrentStore>({ state: 'loading', store: null })
let started = false

async function load() {
  current.set({ state: 'loading', store: null })
  try {
    const [first] = await storeApi.getMyStores()
    if (!first) return current.set({ state: 'none', store: null })
    current.set({ state: 'ready', store: await storeApi.getStore(first.storeId) })
  } catch {
    current.set({ state: 'error', store: null })
  }
}

// 로그아웃하면 다음 로그인 때 그 업주의 가게를 새로 불러오게 한다
export function resetCurrentStore() {
  started = false
  current.set({ state: 'loading', store: null })
}

export function useCurrentStore() {
  useEffect(() => {
    if (started) return
    started = true
    void load()
  }, [])
  const state = useMockStore(current)
  return {
    ...state,
    reload: load,
    setStore: (store: StoreDetail) => current.set({ state: 'ready', store }),
  }
}

// OwnerLayout 이 가게가 준비된 뒤에만 화면을 그리므로, 그 안의 화면은 이걸로 가게를 바로 쓴다
export function useStore() {
  const { store, setStore } = useCurrentStore()
  if (!store) throw new Error('useStore 는 가게가 준비된 화면에서만 쓸 수 있어요')
  return { store, setStore }
}
