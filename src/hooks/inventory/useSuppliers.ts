import { useEffect } from 'react'
import { createMockStore, useMockStore } from '../../utils/mockStore'
import { purchaseApi } from '../../api/inventory/purchaseApi'
import { useCurrentStore } from '../store/useCurrentStore'
import { apiErrorMessage } from '../../utils/apiError'
import type { Supplier, SupplierRequest } from '../../types/inventory'

// 거래처 목록 (store-server). 거래처·발주서·입고 화면이 같은 목록을 쓴다
const suppliers = createMockStore<Supplier[]>([])
const state = createMockStore<{ loading: boolean; error: string | null }>({ loading: false, error: null })
let loadedStoreId: number | null = null

async function load(storeId: number) {
  state.set({ loading: true, error: null })
  try {
    suppliers.set(await purchaseApi.getSuppliers(storeId))
    state.set({ loading: false, error: null })
  } catch (e) {
    state.set({ loading: false, error: apiErrorMessage(e, '거래처를 불러오지 못했어요') })
  }
}

const byName = (a: Supplier, b: Supplier) => a.name.localeCompare(b.name, 'ko')

// enabled: 재고가 store-server 에서 왔을 때만 (목업·미가입이면 부르지 않는다)
export function useSuppliers(enabled: boolean) {
  const { store } = useCurrentStore()
  const list = useMockStore(suppliers)
  const { loading, error } = useMockStore(state)

  useEffect(() => {
    if (!enabled || loadedStoreId === store.storeId) return
    loadedStoreId = store.storeId
    void load(store.storeId)
  }, [enabled, store.storeId])

  return {
    suppliers: list,
    loading,
    error,
    byId: (id: number | null | undefined) => list.find((s) => s.supplierId === id),
    reload: () => load(store.storeId),
    create: async (req: SupplierRequest) => {
      const saved = await purchaseApi.createSupplier(store.storeId, req)
      suppliers.set((prev) => [...prev, saved].sort(byName))
      return saved
    },
    update: async (supplierId: number, req: SupplierRequest) => {
      const saved = await purchaseApi.updateSupplier(store.storeId, supplierId, req)
      suppliers.set((prev) => prev.map((s) => (s.supplierId === supplierId ? saved : s)).sort(byName))
      return saved
    },
    remove: async (supplierId: number) => {
      await purchaseApi.deleteSupplier(store.storeId, supplierId)
      suppliers.set((prev) => prev.filter((s) => s.supplierId !== supplierId))
    },
  }
}
