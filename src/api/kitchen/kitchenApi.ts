import { client } from '../client'
import type { ApiResponse } from '../../types/common'

// 가게 주방 모드 (DUDU-119)
//   MANUAL 기본    : 추천 시간만, 점주가 직접 접수
//   AUTO   자동 접수: 조리 중 10건 미만·예측 60분 이하는 5초 팝업 뒤 자동 접수, 그 외는 점주가 선택
//   BUSY   바쁨    : 같은 기준으로 5초 뒤 자동 접수, 그 외(주문 폭주)는 10초 뒤 자동 거절. 추천 시간은 두 모드 같음(P50)
export type KitchenMode = 'MANUAL' | 'AUTO' | 'BUSY'

export interface KitchenStatusResponse {
  storeId: number
  mode: KitchenMode
  modeChangedAt: string | null
  scheduledCount: number // 이번에 모드를 바꾸면서 자동 접수·거절을 예약한 대기 주문 수
}

export const kitchenApi = {
  get: (storeId: number) =>
    client.get<ApiResponse<KitchenStatusResponse>>(`/owner/stores/${storeId}/kitchen`).then((r) => r.data.data),
  changeMode: (storeId: number, mode: KitchenMode) =>
    client
      .patch<ApiResponse<KitchenStatusResponse>>(`/owner/stores/${storeId}/kitchen/mode`, { mode })
      .then((r) => r.data.data),
}
