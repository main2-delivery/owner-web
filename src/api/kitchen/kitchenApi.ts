import { client } from '../client'
import type { ApiResponse } from '../../types/common'

// 가게 주방 모드 (DUDU-119)
//   MANUAL 기본    : 추천 시간만, 점주가 직접 접수
//   AUTO   자동 접수: 예측(P50) 60분 이하 주문은 5초 팝업 뒤 자동 접수, 넘으면 점주가 직접
//   BUSY   바쁨    : 예측(P75)으로 5초 뒤 자동 접수, 주문 폭주(60분 초과·조리 중 10건 이상)는 10초 뒤 자동 거절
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
