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

// 관리자 조리 시간 시뮬레이터 (DUDU-116): 주문을 만들지 않고 조리 중 0~20건일 때 예측·판정만 계산
export type KitchenModeName = 'MANUAL' | 'AUTO' | 'BUSY'
export type CookingDecision = 'MANUAL' | 'AUTO_ELIGIBLE' | 'REVIEW' | 'RESTRICTED'

export interface CookingSimulationPoint {
  cookingOrderCount: number
  p50: number
  p75: number
  displayMinutes: number
  decision: CookingDecision
  source: 'MODEL' | 'STATS'
  learned?: boolean // 매장 모델로 예측 (DUDU-116 매장별 학습)
}

// 매장별 학습 기록 1건 (V34). 점수는 같은 검증 주문에서 기존 모델·후보 모델
export interface CookingStoreModel {
  version: string
  baseVersion: string
  status: 'ACTIVE' | 'REJECTED' | 'RETIRED'
  trainCount: number
  gateCount: number
  oldMae: number
  newMae: number
  oldPinball: number
  newPinball: number
  oldCoverage: number
  newCoverage: number
  trainSeconds: number
  createdAt: string
  activatedAt: string | null
}

export interface CookingStoreLearning {
  pending: number // 마지막 매장 학습 이후 직접 접수·조리 완료 건수
  required: number // 30
  training: boolean // 선택한 매장과 출처의 학습 실행 여부
  active: CookingStoreModel | null // 지금 적용 중인 매장 모델
  latest: CookingStoreModel | null // 마지막 학습 기록 (탈락 포함)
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
  dataSource?: 'real' | 'demo'
  store?: CookingStoreLearning | null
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
  // source: real(실제 모델) / demo(시연 모델). 주문을 만들지 않고 예측만
  simulate: (storeId: number, mode: KitchenModeName, menuCount: number, source?: 'real' | 'demo', signal?: AbortSignal) =>
    client
      .get<ApiResponse<CookingSimulation>>('/owner/admin/cooking-simulation', {
        params: { storeId, mode, menuCount, source }, signal,
      })
      .then((r) => r.data.data),
  storeLearning: (storeId: number, source: 'real' | 'demo', signal: AbortSignal) =>
    client
      .get<ApiResponse<CookingStoreLearning>>(`/owner/admin/cooking-simulation/stores/${storeId}/learning`, {
        params: { source }, signal,
      })
      .then((r) => r.data.data),
  // 매장 학습 지금 실행: 마지막 학습 이후 직접 접수·완료 30건 필요. 통과하면 이 매장만 교체
  learnStore: (storeId: number, source: 'real' | 'demo') =>
    client
      .post<ApiResponse<CookingStoreLearning>>(`/owner/admin/cooking-simulation/stores/${storeId}/learning`, null, {
        params: { source },
      })
      .then((r) => r.data.data),
}
