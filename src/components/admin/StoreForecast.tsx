import type { CookingSimulation, CookingStoreModel } from '../../api/admin/cookingModelApi'
import { improvementPercent, rejectReason, trend } from './cookingMetrics'
import './storeLearning.css'

const DECISION_LABEL = {
  MANUAL: '점주 직접 접수',
  AUTO_ELIGIBLE: '자동 접수',
  REVIEW: '점주 확인',
  RESTRICTED: '자동 거절',
} as const

const pct = (v: number) => `${(v * 100).toFixed(0)}%`
const time = (iso: string | null | undefined) => (iso ? iso.replace('T', ' ').slice(5, 16) : '—')

interface Props {
  sim: CookingSimulation
  category?: string
  cooking: number // 지금 조리 중 건수 (이 건수일 때 다음 주문의 예측을 보여 줌)
  learning: boolean
  onLearn: () => void
}

// 관리자 매장별 조리 시간 (DUDU-116 매장별 학습): 선택한 매장의 다음 주문 예측 + 매장 학습 상태·전후 비교
// 값은 모두 서버 응답 (주문을 만들지 않고 계산한 예측, cooking_store_model 기록)
export default function StoreForecast({ sim, category, cooking, learning, onLearn }: Props) {
  const point = sim.points[Math.min(cooking, sim.points.length - 1)]
  if (!point) return null
  const store = sim.store
  const learned = point.learned === true
  const training = learning || store?.training === true
  const stats = point.source === 'STATS'
  const latest = store?.latest ?? null
  const remaining = store ? Math.max(0, store.required - store.pending) : 0
  const status = learned
    ? { label: '매장 학습 적용', tone: 'is-on' }
    : store?.active
      ? { label: stats ? '매장 모델 응답 없음 · 가게 통계' : '매장 모델 응답 없음 · 공통 모델', tone: 'is-off' }
      : latest
        ? { label: '학습했지만 기존 모델 유지', tone: '' }
        : { label: '매장 학습 전', tone: '' }

  return (
    <div className="store-forecast" aria-live="polite">
      <div className="sf-head">
        <strong>
          {sim.storeName} · 매장 ID {sim.storeId}
          {category && <span className="muted"> · {category}</span>}
        </strong>
        <span>
          <span className="sf-badge">{sim.dataSource === 'real' ? '실제 모델 (REAL)' : '시연 모델 (DEMO)'}</span>{' '}
          <span className={`sf-badge ${status.tone}`}>{status.label}</span>
        </span>
      </div>

      <div className="sf-grid">
        <div>
          {stats ? '통계 예상 조리시간' : 'AI 예상 조리시간'} (P50)
          <b>{Number(point.p50.toFixed(3))}분</b>
          P75 {Number(point.p75.toFixed(3))}분
        </div>
        <div className="is-final">
          {point.decision === 'AUTO_ELIGIBLE' ? '자동수락 안내시간' : learned ? '수락 시 안내시간' : '추천 조리시간'}
          <b>{point.displayMinutes}분</b>
          {learned
            ? `1분 단위 올림 (최대 ${sim.mode === 'MANUAL' ? 120 : sim.autoLimit}분)`
            : '5분 단위 추천 (최대 60분)'}
        </div>
        <div>
          주문 처리 결과
          <b>{DECISION_LABEL[point.decision]}</b>
          메뉴 {sim.menuCount}개 · 조리 중 {point.cookingOrderCount}건
        </div>
      </div>

      {store && (
        <div className="sf-progress">
          유효 주문 (직접 접수·조리 완료){' '}
          <b>{store.pending} / {store.required}건</b>
          {training ? ' · 매장 학습 중…' : remaining > 0 ? ` · 다음 학습까지 ${remaining}건` : ' · 학습 가능'}
          <div className="sf-bar">
            <span style={{ width: `${Math.min(100, (store.pending / store.required) * 100)}%` }} />
          </div>
        </div>
      )}

      {latest && <StoreResult model={latest} />}

      <div className="sf-foot">
        <span className="muted">
          현재 예측 {stats ? '가게 통계' : sim.modelVersion ?? '—'}
          {' · '}활성 매장 모델 {store?.active?.version ?? '없음'}
          {store?.active && ` · 매장 모델 적용 ${time(store.active.activatedAt)}`}
          {latest && ` · 마지막 학습 ${time(latest.createdAt)}`}
        </span>
        {store && store.pending >= store.required && (
          <button type="button" className="btn btn-sm btn-primary" disabled={training} onClick={onLearn}>
            {training ? '학습 중…' : '매장 학습 실행'}
          </button>
        )}
      </div>
    </div>
  )
}

// 마지막 매장 학습: 같은 검증 주문에서 기존·후보 비교. 나빠졌으면 빨강, 그대로면 회색
function StoreResult({ model }: { model: CookingStoreModel }) {
  const rate = improvementPercent(model.oldMae, model.newMae)
  const tone = trend(model.oldMae, model.newMae)
  const diff = model.oldMae - model.newMae
  const applied = model.status === 'ACTIVE'
  // P75 완료율은 75%에 가까워질수록 좋음
  const coverageTone = trend(Math.abs(model.oldCoverage - 0.75), Math.abs(model.newCoverage - 0.75))
  return (
    <div className="sf-result">
      <div>
        기존 MAE<b>{model.oldMae.toFixed(2)}분</b>
      </div>
      <div className={`is-${tone}`}>
        후보 MAE<b>{model.newMae.toFixed(2)}분</b>
      </div>
      <div className={`is-${tone}`}>
        평균 오차 {diff >= 0 ? '감소' : '증가'}
        <b>{Math.abs(diff).toFixed(2)}분</b>
      </div>
      <div className={`is-${tone}`}>
        MAE {rate == null ? '' : rate >= 0 ? '개선' : '악화'}
        <b>{rate == null ? '계산 불가' : `${Math.abs(rate).toFixed(2)}%`}</b>
      </div>
      <div className={`is-${coverageTone}`}>
        P75 완료율<b>{pct(model.oldCoverage)} → {pct(model.newCoverage)}</b>
      </div>
      <div className={`is-${trend(model.oldPinball, model.newPinball)}`}>
        P75 Pinball Loss<b>{model.oldPinball.toFixed(2)} → {model.newPinball.toFixed(2)}</b>
      </div>
      <div>
        학습 / 검증<b>{model.trainCount} / {model.gateCount}건</b>
        {model.trainSeconds.toFixed(2)}초
      </div>
      <div className={applied ? 'is-good' : 'is-neutral'}>
        모델 적용 결과<b>{applied ? '신규 모델 적용' : '기존 모델 유지'}</b>
        {!applied && rejectReason(model)}
      </div>
    </div>
  )
}
