import { client } from '../client'
import type { ApiResponse } from '../../types/common'
import type { MenuRecipe, RecipeUpdateRequest, StoreMenu } from '../../types/inventory'

// store-server 메뉴 복사본 · 레시피 (DUDU-36). 주문이 접수되면 서버가 레시피대로 재고를 빼고 원장에 "주문 차감"으로 남긴다
const base = (storeId: number) => `/owner/saas/stores/${storeId}/menus`
const data = <T>(r: { data: ApiResponse<T> }) => r.data.data

export const recipeApi = {
  // 복사본이 비어 있으면 서버가 owner-server 에서 한 번 더 받아 온다 (그래도 실패하면 빈 목록)
  getMenus: (storeId: number) => client.get<ApiResponse<StoreMenu[]>>(base(storeId)).then(data),
  // 다시 불러오기: owner-server 메뉴와 똑같이 맞춘다. owner-server 가 꺼져 있으면 503 MENU_SYNC_FAILED
  syncMenus: (storeId: number) => client.post<ApiResponse<StoreMenu[]>>(`${base(storeId)}/sync`).then(data),
  getRecipe: (storeId: number, menuId: number) => client.get<ApiResponse<MenuRecipe>>(`${base(storeId)}/${menuId}/recipe`).then(data),
  saveRecipe: (storeId: number, menuId: number, req: RecipeUpdateRequest) =>
    client.put<ApiResponse<MenuRecipe>>(`${base(storeId)}/${menuId}/recipe`, req).then(data),
}
