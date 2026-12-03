import { useEffect } from 'react'
import { orderApi } from '../../api/order/orderApi'
import { MOCK_TODAY_SUMMARY } from '../../mocks/sales'
import { createMockStore, useMockStore } from '../../utils/mockStore'
import { useCurrentStore } from '../store/useCurrentStore'
import type { TodaySummary } from '../../types/sales'

const REFRESH_MS = 60_000
// 화면에 다시 들어오거나 StrictMode 가 붙였다 뗐을 때, 이 시간 안에 받은 값이 있으면 다시 부르지 않는다
const FRESH_MS = 10_000

interface TodaySummaryState {
  storeId: number | null
  summary: TodaySummary | null
  error: boolean
}

// 오늘 요약 (DUDU-31). 상단 바·오늘 요약 화면이 따로 부르지 않도록 한 곳에서 불러와 나눠 쓴다
// (useCurrentStore 와 같은 방식). 보는 화면이 있는 동안 1분마다 다시 불러온다
const shared = createMockStore<TodaySummaryState>({ storeId: null, summary: null, error: false })
let users = 0
let timer: ReturnType<typeof setInterval> | null = null
let lastRequestedAt = 0

function load(storeId: number) {
  lastRequestedAt = Date.now()
  orderApi
    .getTodaySummary(storeId)
    .then((summary) => {
      if (shared.get().storeId === storeId) shared.set({ storeId, summary, error: false })
    })
    .catch(() => {
      if (shared.get().storeId === storeId) shared.set((prev) => ({ ...prev, error: true }))
    })
}

function attach(storeId: number) {
  users += 1
  if (shared.get().storeId !== storeId) {
    // 가게가 바뀌면(다른 계정 로그인 등) 이전 가게 값을 지우고 새로 부른다
    if (timer) clearInterval(timer)
    timer = null
    lastRequestedAt = 0
    shared.set({ storeId, summary: null, error: false })
  }
  if (!timer) timer = setInterval(() => load(storeId), REFRESH_MS)
  if (Date.now() - lastRequestedAt >= FRESH_MS) load(storeId)
}

function detach() {
  users -= 1
  if (users === 0 && timer) {
    clearInterval(timer)
    timer = null
  }
}

export function useTodaySummary() {
  const { source, store } = useCurrentStore()
  const state = useMockStore(shared)

  useEffect(() => {
    if (source !== 'api') return
    attach(store.storeId)
    return detach
  }, [source, store.storeId])

  if (source === 'mock') return { source, summary: MOCK_TODAY_SUMMARY, error: false }
  const mine = source === 'api' && state.storeId === store.storeId
  return { source, summary: mine ? state.summary : null, error: mine ? state.error : false }
}
