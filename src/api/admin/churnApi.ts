import { client } from '../client'
import type { ApiResponse } from '../../types/common'

// 고객 이탈 예측 (DUDU-130) + 운영 인사이트 카드 (DUDU-131). 관리자만 (/api/owner/admin/**)
// 학습·예측·문구는 ml-python 이 하고, 업주 서버가 데이터를 모아 보내고 결과를 저장·캐시함
// 모델 하나의 테스트 성능 (매번 로지스틱·랜덤포레스트·LightGBM 3개를 비교해서 AUC 1등을 씀)
export interface ChurnModelScore {
  name: 'logistic' | 'random_forest' | 'lightgbm'
  trainAcc: number
  testAcc: number // 학습과 10% 이상 차이 나면 과적합
  f1: number
  auc: number
  top10Precision: number
  seconds: number
}

export interface ChurnRun {
  runId: number
  modelVersion: string
  runKey: string // 저장소 폴더 churn/<runKey>/ (CSV·model.pkl·metrics.json)
  bestModel: ChurnModelScore['name']
  models: ChurnModelScore[]
  auc: number // 뽑힌 모델의 테스트 AUC. 0.5 = 동전 던지기
  top10Precision: number // 위험 상위 10% 중 실제 이탈 비율
  baseRate: number // 전체 이탈 비율
  trainRows: number
  testRows: number
  predictRows: number
  importance: Record<string, number> // 한국어 특징 이름 → 비중 (큰 순, 합 1)
  triggerType: 'MANUAL' | 'SCHEDULED'
  ranAt: string
}

export interface ChurnCustomer {
  userId: number
  nickname: string | null
  probability: number // 0~1
  reasons: string // "최근 14일 주문 0건 · 마지막 주문 후 41일" 처럼 ' · ' 로 이어진 문장
  orders: number // 최근 60일 주문 수
  daysSinceLastOrder: number
}

export interface ChurnOverview {
  run: ChurnRun | null // 아직 한 번도 안 돌렸으면 null
  highRisk: number // 70% 이상
  mediumRisk: number // 40~70%
  customers: ChurnCustomer[]
}

export interface InsightAction {
  title: string
  evidence: string
  action: string
}

export interface Insight {
  actions: InsightAction[]
  source: 'llm' | 'rules' // rules = LLM 이 안 돼서 규칙 문구로 대신
  model: string | null
  fallbackReason: string | null
  period: string
  generatedAt: string
}

export const churnApi = {
  overview: (limit = 50) =>
    client.get<ApiResponse<ChurnOverview>>('/owner/admin/churn', { params: { limit } }).then((r) => r.data.data),
  // 학습 + 예측 한 번 (수 초). 이미 도는 중이면 409
  run: () => client.post<ApiResponse<ChurnOverview>>('/owner/admin/churn/run').then((r) => r.data.data),
  // 1시간 캐시. refresh 는 캐시를 버리고 새로 만듦
  insight: () => client.get<ApiResponse<Insight>>('/owner/admin/insight').then((r) => r.data.data),
  refreshInsight: () => client.post<ApiResponse<Insight>>('/owner/admin/insight/refresh').then((r) => r.data.data),
}
