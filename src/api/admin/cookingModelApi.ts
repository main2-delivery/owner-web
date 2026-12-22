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

export const cookingModelApi = {
  status: () => client.get<ApiResponse<CookingModelStatus>>('/owner/admin/cooking-models').then((r) => r.data.data),
  retrain: (source: CookingSource) =>
    client.post<ApiResponse<CookingModel>>('/owner/admin/cooking-models/retrain', { source }).then((r) => r.data.data),
}
