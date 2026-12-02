import { useEffect } from 'react'
import axios from 'axios'
import { createMockStore, useMockStore } from '../../utils/mockStore'
import { inventoryApi } from '../../api/inventory/inventoryApi'
import { useCurrentStore } from '../store/useCurrentStore'
import { MOCK_INGREDIENTS, MOCK_LEDGER, MOCK_RECIPE } from '../../mocks/inventory'
import type { ApiResponse } from '../../types/common'
import type { Ingredient, IngredientCreateRequest, IngredientRow, Recipe, StockLevel } from '../../types/inventory'

// 재고 (매장 관리 시스템, store-server). 재료 목록·등록만 서버와 연동한다 (DUDU-36).
// 입고·실사 보정·이력·레시피는 아직 서버 API 가 없어 목업 (주문 접수 시 자동 차감도 서버 몫)
//
// loading: 불러오는 중 · api: store-server 재료 · not-subscribed: 이 가게가 매장 관리에 가입 전
// mock: 가게가 목업이거나 store-server 가 꺼져 있음 · error: 서버가 다른 이유로 거절
export type InventorySource = 'loading' | 'api' | 'not-subscribed' | 'mock' | 'error'

const ingredients = createMockStore<Ingredient[]>(MOCK_INGREDIENTS)
const recipe = createMockStore<Recipe>(MOCK_RECIPE)
const state = createMockStore<{ source: InventorySource; error: string | null }>({ source: 'loading', error: null })
let loadedKey: string | null = null

// 서버 재료는 오늘 사용량이 아직 없다 (차감 이력이 생기면 채운다)
const fromRow = ({ ingredientId, ...rest }: IngredientRow): Ingredient => ({ id: ingredientId, ...rest, usedToday: 0 })

async function load(storeId: number) {
  state.set({ source: 'loading', error: null })
  try {
    ingredients.set((await inventoryApi.getIngredients(storeId)).map(fromRow))
    state.set({ source: 'api', error: null })
  } catch (e) {
    if (axios.isAxiosError<ApiResponse<unknown>>(e)) {
      const code = e.response?.data?.error?.code
      if (code === 'TENANT_NOT_FOUND') return state.set({ source: 'not-subscribed', error: null })
      // 응답이 없거나, vite 프록시가 연결하지 못해 서버 응답 모양(error) 없이 5xx → store-server 가 꺼져 있음
      if (!e.response || (e.response.status >= 500 && !e.response.data?.error)) {
        ingredients.set(MOCK_INGREDIENTS)
        return state.set({ source: 'mock', error: null })
      }
      return state.set({ source: 'error', error: e.response.data?.error?.message ?? '재고를 불러오지 못했어요' })
    }
    state.set({ source: 'error', error: '재고를 불러오지 못했어요' })
  }
}

export const stockLevel = (i: Ingredient): StockLevel =>
  i.stock < i.safetyStock * 0.5 ? 'SHORT' : i.stock < i.safetyStock * 1.1 ? 'LOW' : 'ENOUGH'

export function useInventory() {
  const { source: storeSource, store } = useCurrentStore()
  const list = useMockStore(ingredients)
  const { source, error } = useMockStore(state)

  useEffect(() => {
    if (storeSource === 'loading') return
    const key = `${storeSource}:${store.storeId}`
    if (loadedKey === key) return
    loadedKey = key
    if (storeSource === 'mock') {
      ingredients.set(MOCK_INGREDIENTS)
      state.set({ source: 'mock', error: null })
      return
    }
    void load(store.storeId)
  }, [storeSource, store.storeId])

  return {
    source: storeSource === 'loading' ? ('loading' as const) : source,
    error,
    ingredients: list,
    recipe: useMockStore(recipe),
    ledger: MOCK_LEDGER,
    byId: (id: number) => list.find((i) => i.id === id),
    // 입고·실사 보정은 서버 API 전이라 목업에서만 화면 안에서 바뀐다
    canChangeStock: source === 'mock',
    reload: () => load(store.storeId),
    // 매장 관리 가입 후 재료를 다시 불러온다
    subscribe: async () => {
      await inventoryApi.subscribe(store.storeId)
      await load(store.storeId)
    },
    createIngredient: async (req: IngredientCreateRequest) => {
      const saved = fromRow(await inventoryApi.createIngredient(store.storeId, req))
      ingredients.set((prev) => [...prev, saved].sort((a, b) => a.name.localeCompare(b.name, 'ko')))
    },
    inbound: (id: number, amount: number) =>
      ingredients.set((prev) => prev.map((i) => (i.id === id ? { ...i, stock: +(i.stock + amount).toFixed(2) } : i))),
    // 실사 수량으로 장부 재고를 맞춘다
    applyStocktake: (counted: Record<number, number>) =>
      ingredients.set((prev) => prev.map((i) => (counted[i.id] != null ? { ...i, stock: counted[i.id] } : i))),
    // 로스율만큼 레시피 사용량을 늘린다
    adjustRecipe: (ingredientId: number, lossRate: number) =>
      recipe.set((prev) => ({
        ...prev,
        items: prev.items.map((it) =>
          it.ingredientId === ingredientId ? { ...it, amount: Math.round(it.amount * (1 + lossRate)) } : it,
        ),
      })),
  }
}
