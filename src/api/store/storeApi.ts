import { client } from '../client'
import type { ApiResponse } from '../../types/common'
import type {
  StoreBasicInfoRequest,
  StoreCategory,
  StoreCreateRequest,
  StoreDetail,
  StoreStatus,
  StoreUpdateRequest,
} from '../../types/store'

// owner-server StoreController (/api/owner/stores)
export const storeApi = {
  apply: (req: StoreCreateRequest) =>
    client.post<ApiResponse<{ storeId: number }>>('/owner/stores', req).then((r) => r.data.data),
  getMyStores: () =>
    client
      .get<ApiResponse<{ storeId: number; name: string; address: string; status: string }[]>>('/owner/stores')
      .then((r) => r.data.data),
  getStore: (storeId: number) =>
    client.get<ApiResponse<StoreDetail>>(`/owner/stores/${storeId}`).then((r) => r.data.data),
  updateStore: (storeId: number, req: StoreUpdateRequest) =>
    client.put<ApiResponse<StoreDetail>>(`/owner/stores/${storeId}`, req).then((r) => r.data.data),
  // 가게 이름·카테고리·주소 수정 (주소를 못 찾으면 400 STORE_GEOCODING_FAILED, 아무것도 안 바뀜)
  updateBasicInfo: (storeId: number, req: StoreBasicInfoRequest) =>
    client.patch<ApiResponse<StoreDetail>>(`/owner/stores/${storeId}/basic-info`, req).then((r) => r.data.data),
  // 영업 상태 OPEN · PREPARING · PAUSED · CLOSED (DUDU-18). 영업시간이 없으면 OPEN 은 400
  changeStatus: (storeId: number, status: StoreStatus) =>
    client
      .patch<ApiResponse<{ storeId: number; status: StoreStatus }>>(`/owner/stores/${storeId}/status`, { status })
      .then((r) => r.data.data),
  // 가게 카테고리 목록 (입점 신청 때 필수로 고름, 화면 순서대로)
  getCategories: () => client.get<ApiResponse<StoreCategory[]>>('/owner/categories').then((r) => r.data.data),
}
