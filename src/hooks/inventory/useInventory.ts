import { useEffect } from 'react'
import axios from 'axios'
import { createMockStore, useMockStore } from '../../utils/mockStore'
import { inventoryApi } from '../../api/inventory/inventoryApi'
import { useCurrentStore } from '../store/useCurrentStore'
import { MOCK_INGREDIENTS, MOCK_LEDGER, MOCK_RECIPE } from '../../mocks/inventory'
import type { ApiResponse } from '../../types/common'
import type {
  AdjustReason,
  CustomColumn,
  CustomColumnCreateRequest,
  CustomUnit,
  Ingredient,
  IngredientCreateRequest,
  IngredientRow,
  IngredientUpdateRequest,
  Recipe,
  StockLevel,
} from '../../types/inventory'

// 재고 (매장 관리 시스템, store-server). 재료 목록·등록·수정·삭제·부족 목록, 추가 항목(정의·값)을 서버와 연동한다 (DUDU-36).
// 실사 보정(조정)·원장 이력·입고도 서버 연동. 레시피는 레시피 화면(recipeApi)에서 따로 다루고, 여기 recipe 는 목업 화면용
// 주문 접수 시 레시피대로 재고를 빼는 것은 서버 몫 (원장에 DEDUCT)
//
// loading: 불러오는 중 · api: store-server 재료 · not-subscribed: 이 가게가 매장 관리에 가입 전
// mock: 가게가 목업이거나 store-server 가 꺼져 있음 · error: 서버가 다른 이유로 거절
export type InventorySource = 'loading' | 'api' | 'not-subscribed' | 'mock' | 'error'

const ingredients = createMockStore<Ingredient[]>(MOCK_INGREDIENTS)
const recipe = createMockStore<Recipe>(MOCK_RECIPE)
const state = createMockStore<{ source: InventorySource; error: string | null }>({ source: 'loading', error: null })
// 서버가 정한 부족 재료 번호 (안전 재고 미만). 목업이면 화면에서 계산
const lowStockIds = createMockStore<number[] | null>(null)
const customColumns = createMockStore<CustomColumn[]>([])
const customUnits = createMockStore<CustomUnit[]>([])
const adjustReasons = createMockStore<AdjustReason[]>([])
let loadedKey: string | null = null

// 서버 재료는 오늘 사용량이 아직 없다 (차감 이력이 생기면 채운다)
const fromRow = ({ ingredientId, ...rest }: IngredientRow): Ingredient => ({ id: ingredientId, ...rest, usedToday: 0 })
const byName = (a: Ingredient, b: Ingredient) => a.name.localeCompare(b.name, 'ko')

async function loadLowStock(storeId: number) {
  try {
    lowStockIds.set((await inventoryApi.getLowStock(storeId)).map((r) => r.ingredientId))
  } catch {
    lowStockIds.set(null) // 못 받으면 화면 계산으로
  }
}

// 추가 항목 정의·단위 목록은 실패해도 재고 화면은 그대로 쓸 수 있게 따로 불러온다
async function loadCustomColumns(storeId: number) {
  try {
    const [columns, units] = await Promise.all([inventoryApi.getCustomColumns(storeId), inventoryApi.getCustomUnits(storeId)])
    customColumns.set(columns)
    customUnits.set(units)
  } catch {
    customColumns.set([])
  }
}

async function loadAdjustReasons(storeId: number) {
  try {
    adjustReasons.set(await inventoryApi.getAdjustReasons(storeId))
  } catch {
    adjustReasons.set([])
  }
}

async function load(storeId: number) {
  state.set({ source: 'loading', error: null })
  try {
    ingredients.set((await inventoryApi.getIngredients(storeId)).map(fromRow))
    state.set({ source: 'api', error: null })
    void loadLowStock(storeId)
    void loadCustomColumns(storeId)
    void loadAdjustReasons(storeId)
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

// 부족 = 안전 재고 미만 (store-server low-stock 과 같은 기준) · 주의 = 안전 재고의 120% 미만
export const stockLevel = (i: Ingredient): StockLevel =>
  i.stock < i.safetyStock ? 'SHORT' : i.stock < i.safetyStock * 1.2 ? 'LOW' : 'ENOUGH'

export function useInventory() {
  const { source: storeSource, store } = useCurrentStore()
  const list = useMockStore(ingredients)
  const { source, error } = useMockStore(state)
  const serverLowIds = useMockStore(lowStockIds)

  useEffect(() => {
    if (storeSource === 'loading') return
    const key = `${storeSource}:${store.storeId}`
    if (loadedKey === key) return
    loadedKey = key
    if (storeSource === 'mock') {
      lowStockIds.set(null)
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
    // 부족한 재료: 서버 low-stock 목록 순서(모자란 비율 큰 순), 없으면 화면 기준
    lowStock:
      source === 'api' && serverLowIds
        ? serverLowIds.flatMap((id) => list.filter((i) => i.id === id))
        : list.filter((i) => stockLevel(i) === 'SHORT'),
    customColumns: useMockStore(customColumns),
    customUnits: useMockStore(customUnits),
    adjustReasons: useMockStore(adjustReasons),
    recipe: useMockStore(recipe),
    ledger: MOCK_LEDGER,
    byId: (id: number) => list.find((i) => i.id === id),
    // 목업에서는 입고를 화면 안에서만 바꾼다 (서버 입고는 purchaseApi.createInbound → refresh)
    canChangeStock: source === 'mock',
    // 조정: 실제로 센 수량으로 맞춘다. 서버가 차이를 계산해 원장에 남기고, 바뀐 수량을 돌려준다
    adjust: async (id: number, actualStock: number, reason: string, requestId?: string) => {
      const result = await inventoryApi.adjust(store.storeId, id, { actualStock, reason }, requestId)
      ingredients.set((prev) => prev.map((i) => (i.id === id ? { ...i, stock: result.stockAfter } : i)))
      return result
    },
    afterStockChange: () => loadLowStock(store.storeId),
    reload: () => load(store.storeId),
    // 입고처럼 서버에서 여러 재료 수량이 바뀐 뒤: 화면을 "불러오는 중"으로 바꾸지 않고 수량만 새로 받는다
    refresh: async () => {
      try {
        ingredients.set((await inventoryApi.getIngredients(store.storeId)).map(fromRow))
      } catch {
        // 못 받으면 다음에 화면을 열 때 다시 받는다
      }
      await loadLowStock(store.storeId)
    },
    // 매장 관리 가입 후 재료를 다시 불러온다
    subscribe: async () => {
      await inventoryApi.subscribe(store.storeId)
      await load(store.storeId)
    },
    createIngredient: async (req: IngredientCreateRequest) => {
      const saved = fromRow(await inventoryApi.createIngredient(store.storeId, req))
      ingredients.set((prev) => [...prev, saved].sort(byName))
      void loadLowStock(store.storeId)
    },
    // 이름·안전 재고·추가 항목 값이 바뀐다
    updateIngredient: async (id: number, req: IngredientUpdateRequest) => {
      const saved = fromRow(await inventoryApi.updateIngredient(store.storeId, id, req))
      ingredients.set((prev) => prev.map((i) => (i.id === id ? { ...saved, usedToday: i.usedToday } : i)).sort(byName))
      void loadLowStock(store.storeId)
    },
    // 서버는 삭제 표시만 한다 (이력은 남고, 같은 이름으로 다시 등록 가능)
    deleteIngredient: async (id: number) => {
      await inventoryApi.deleteIngredient(store.storeId, id)
      ingredients.set((prev) => prev.filter((i) => i.id !== id))
      void loadLowStock(store.storeId)
    },
    createCustomColumn: async (req: CustomColumnCreateRequest) => {
      const saved = await inventoryApi.createCustomColumn(store.storeId, req)
      customColumns.set((prev) => [...prev, saved])
    },
    // 칸을 지우면 재료마다 들고 있던 그 항목 값도 화면에서 뺀다
    deleteCustomColumn: async (customColumnId: number) => {
      await inventoryApi.deleteCustomColumn(store.storeId, customColumnId)
      customColumns.set((prev) => prev.filter((c) => c.customColumnId !== customColumnId))
      ingredients.set((prev) =>
        prev.map((i) => {
          if (!i.customValues) return i
          const rest = { ...i.customValues }
          delete rest[customColumnId]
          return { ...i, customValues: rest }
        }),
      )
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
