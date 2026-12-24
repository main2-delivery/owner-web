import { client } from '../client'
import type { ApiResponse } from '../../types/common'

// 조리 시간 모델 재학습 (DUDU-116 노트북 07, V30). 관리자만 (/api/owner/admin/**)
export type CookingSource = 'REAL' | 'DEMO'

export interface CookingModel {
  version: string
  source: CookingSource
  baseVersion: string
  status: 'ACTIVE' | 'REJECTED' | 'RETIRED'
  trainCount: number
  gateCount: number
  trainedUntil: string
  oldMae: number
  newMae: number
  oldPinball: number
  newPinball: number
  oldCoverage: number
  newCoverage: number
  trainSeconds: number
  createdAt: string
}

export interface CookingModelStatus {
  autoMinimum: number
  manualMinimum: number
  sources: { source: CookingSource; activeVersion: string; pendingCount: number }[]
  recent: CookingModel[]
}

// 관리자 조리 시간 시뮬레이터 (DUDU-116): 주문을 만들지 않고 조리 중 0~15건일 때 예측·판정만 계산
export type KitchenModeName = 'MANUAL' | 'AUTO' | 'BUSY'
export type CookingDecision = 'MANUAL' | 'AUTO_ELIGIBLE' | 'REVIEW' | 'RESTRICTED'

export interface CookingSimulationPoint {
  cookingOrderCount: number
  p50: number
  p75: number
  displayMinutes: number
  decision: CookingDecision
  source: 'MODEL' | 'STATS'
}

export interface CookingSimulation {
  storeId: number
  storeName: string
  mode: KitchenModeName
  menuCount: number
  modelVersion: string | null
  elapsedMillis: number
  autoLimit: number
  concurrentLimit: number
  points: CookingSimulationPoint[]
}

export interface CookingSimulationStore {
  storeId: number
  storeName: string
  category: string
}

export const cookingModelApi = {
  status: () => client.get<ApiResponse<CookingModelStatus>>('/owner/admin/cooking-models').then((r) => r.data.data),
  retrain: (source: CookingSource) =>
    client.post<ApiResponse<CookingModel>>('/owner/admin/cooking-models/retrain', { source }).then((r) => r.data.data),
  // 시연 모델만: 가짜 완료 30건(시연 예측 + 가게 차이 + 잡음)으로 실제 재학습
  retrainDemo: (shift: number) =>
    client.post<ApiResponse<CookingModel>>('/owner/admin/cooking-models/retrain-demo', { shift }).then((r) => r.data.data),
  simulationStores: () =>
    client
      .get<ApiResponse<CookingSimulationStore[]>>('/owner/admin/cooking-simulation/stores')
      .then((r) => r.data.data),
  simulate: (storeId: number, mode: KitchenModeName, menuCount: number) =>
    client
      .get<ApiResponse<CookingSimulation>>('/owner/admin/cooking-simulation', { params: { storeId, mode, menuCount } })
      .then((r) => r.data.data),
}
