import { useEffect } from 'react'
import { createMockStore, useMockStore } from '../../utils/mockStore'
import { menuApi } from '../../api/menu/menuApi'
import { useStore } from '../store/useCurrentStore'
import type { DailyLimit, Menu, MenuFlag } from '../../types/menu'

// 메뉴 목록·등록·수정·삭제·복사, 대표·품절·숨김은 owner-server(menuApi)와 연동한다.
// 한정 수량·카테고리는 아직 백엔드 API가 없어 화면에서만 바뀐다
const menus = createMockStore<Menu[]>([])
const loading = createMockStore(true)
let loadedKey: string | null = null

const FLAGS: MenuFlag[] = ['soldOut', 'hidden', 'representative']

// 사진은 ImagePicker 가 고르자마자 업로드해서, 여기에는 서버 이미지 주소만 들어온다
const toRequest = (m: Menu) => ({
  name: m.name,
  description: m.description ?? '',
  price: m.price ?? 0,
  imageUrl: m.imageUrl,
})

export function useMenus() {
  const { store } = useStore()
  const list = useMockStore(menus)
  const isLoading = useMockStore(loading)

  useEffect(() => {
    const key = String(store.storeId)
    if (loadedKey === key) return
    loadedKey = key
    loading.set(true)
    menuApi
      .getMenus(store.storeId)
      .then((data) => menus.set(data))
      .catch(() => {
        loadedKey = null
      })
      .finally(() => loading.set(false))
  }, [store.storeId])

  const update = (menuId: number, patch: Partial<Menu>) =>
    menus.set((prev) => prev.map((m) => (m.menuId === menuId ? { ...m, ...patch } : m)))

  return {
    menus: list,
    loading: isLoading,
    // 메뉴 카테고리 API 가 아직 없어 메뉴에 붙은 카테고리만 모은다
    categories: [...new Set(list.flatMap((m) => (m.category ? [m.category] : [])))],
    find: (menuId: number) => list.find((m) => m.menuId === menuId),
    // 화면을 먼저 바꾸고, 서버 저장이 실패하면 되돌린다
    toggle: async (menuId: number, flag: MenuFlag) => {
      const target = list.find((m) => m.menuId === menuId)
      if (!target) return
      const value = !target[flag]
      update(menuId, { [flag]: value })
      try {
        await menuApi.setFlag(menuId, flag, value)
      } catch (e) {
        update(menuId, { [flag]: !value })
        throw e
      }
    },
    copy: async (menuId: number) => {
      const target = list.find((m) => m.menuId === menuId)
      if (!target) return
      // 서버는 이름·설명·가격·사진만 복사하고 대표·품절·숨김은 꺼진 채로 만든다
      const base = { ...target, soldOut: false, hidden: false, representative: false, dailyLimit: null }
      const newId = (await menuApi.copy(menuId)).menuId
      menus.set((prev) => {
        const at = prev.findIndex((m) => m.menuId === menuId)
        return [...prev.slice(0, at + 1), { ...base, menuId: newId }, ...prev.slice(at + 1)]
      })
    },
    save: async (menu: Menu) => {
      const prev = list.find((m) => m.menuId === menu.menuId)
      let saved: Menu
      if (prev) {
        saved = { ...menu, ...(await menuApi.update(menu.menuId, toRequest(menu))) }
      } else {
        const { menuId } = await menuApi.create(store.storeId, toRequest(menu))
        saved = { ...menu, menuId, soldOut: false, hidden: false, representative: false }
      }
      // 대표·품절·숨김은 별도 API라, 폼에서 바뀐 것만 따로 저장한다
      for (const flag of FLAGS) {
        if (saved[flag] !== menu[flag]) saved = { ...saved, ...(await menuApi.setFlag(saved.menuId, flag, menu[flag])) }
      }
      const result = { ...saved, category: menu.category, dailyLimit: menu.dailyLimit }
      if (prev) update(menu.menuId, result)
      else menus.set((p) => [...p, result])
    },
    remove: async (menuId: number) => {
      await menuApi.remove(menuId)
      menus.set((prev) => prev.filter((m) => m.menuId !== menuId))
    },
    setDailyLimit: (menuId: number, limit: DailyLimit | null) => update(menuId, { dailyLimit: limit }),
    nextId: () => Math.max(0, ...list.map((m) => m.menuId)) + 1,
  }
}
