import type { CookingStoreModel } from '../../api/admin/cookingModelApi'

// 개선율(%) = (기존 MAE - 신규 MAE) / 기존 MAE × 100. 기존 MAE 가 0 이면 비율을 계산하지 않음 (null)
export function improvementPercent(oldMae: number, newMae: number): number | null {
  if (!Number.isFinite(oldMae) || !Number.isFinite(newMae) || oldMae <= 0) return null
  return ((oldMae - newMae) / oldMae) * 100
}

// 화면 색: 좋아짐 good / 나빠짐 bad / 변화 없음 neutral
export function trend(oldMae: number, newMae: number): 'good' | 'bad' | 'neutral' {
  const diff = oldMae - newMae
  if (Math.abs(diff) < 0.005) return 'neutral'
  return diff > 0 ? 'good' : 'bad'
}

// 교체되지 않은 이유 (ml-python promotable 과 같은 순서: MAE → Pinball → P75 완료율 → 개선폭 0.5%)
export function rejectReason(m: CookingStoreModel): string {
  if (m.newMae > m.oldMae) return '평균 오차가 늘어 기존 모델 유지'
  if (m.newPinball > m.oldPinball) return 'P75 오차(Pinball)가 늘어 기존 모델 유지'
  const band = Math.max(0.1, Math.abs(m.oldCoverage - 0.75))
  if (Math.abs(m.newCoverage - 0.75) > band) return 'P75 완료율이 목표(75%)에서 멀어져 기존 모델 유지'
  return '개선 폭이 기준(0.5%)보다 작아 기존 모델 유지'
}
