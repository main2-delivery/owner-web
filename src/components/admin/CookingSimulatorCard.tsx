import { useEffect, useState } from 'react'
import {
  cookingModelApi,
  type CookingDecision,
  type CookingSimulation,
  type CookingSimulationPoint,
  type CookingSimulationStore,
  type KitchenModeName,
} from '../../api/admin/cookingModelApi'
import { apiErrorMessage } from '../../utils/apiError'

const MODES: { value: KitchenModeName; label: string }[] = [
  { value: 'MANUAL', label: '기본' },
  { value: 'AUTO', label: '자동 접수' },
  { value: 'BUSY', label: '바쁨' },
]

const DECISION: Record<CookingDecision, { label: string; color: string }> = {
  AUTO_ELIGIBLE: { label: '5초 뒤 자동 접수', color: '#1a7f45' },
  RESTRICTED: { label: '10초 뒤 자동 거절', color: '#d64545' },
  REVIEW: { label: '점주 확인 (60분 초과)', color: '#d98a1c' },
  MANUAL: { label: '점주가 직접', color: '#8a8f98' },
}

const W = 640
const H = 240
const PAD = { left: 40, right: 16, top: 14, bottom: 34 }

// 바쁨 모드는 P75(대부분 끝나는 시간), 나머지는 P50(보통 걸리는 시간)으로 판정
const value = (p: CookingSimulationPoint, mode: KitchenModeName) => (mode === 'BUSY' ? p.p75 : p.p50)

// 관리자 조리 시간 시뮬레이터 (DUDU-116): 조리 중 주문이 늘면 AI 예측이 어떻게 오르고 언제 자동 거절로 바뀌는지
// 주문을 만들지 않고 서버가 계산만 함 → 시연 중 여러 번 눌러도 데이터가 바뀌지 않음
export default function CookingSimulatorCard() {
  const [stores, setStores] = useState<CookingSimulationStore[]>([])
  const [storeId, setStoreId] = useState<number | null>(null)
  const [mode, setMode] = useState<KitchenModeName>('BUSY')
  const [menuCount, setMenuCount] = useState(2)
  const [result, setResult] = useState<CookingSimulation | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    cookingModelApi
      .simulationStores()
      .then((list) => {
        setStores(list)
        if (list.length > 0) setStoreId(list[0].storeId)
      })
      .catch((e) => setError(apiErrorMessage(e, '가게 목록을 불러오지 못했어요')))
  }, [])

  useEffect(() => {
    if (storeId === null) return
    let alive = true
    setLoading(true)
    setError(null)
    cookingModelApi
      .simulate(storeId, mode, menuCount)
      .then((r) => alive && setResult(r))
      .catch((e) => alive && setError(apiErrorMessage(e, '시뮬레이션하지 못했어요')))
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
  }, [storeId, mode, menuCount])

  const points = result?.points ?? []
  const shownMode = result?.mode ?? mode
  const maxValue = Math.max(80, ...points.map((p) => value(p, shownMode)))
  const yMax = Math.ceil(maxValue / 20) * 20
  const x = (c: number) => PAD.left + (c / 15) * (W - PAD.left - PAD.right)
  const y = (v: number) => PAD.top + (1 - v / yMax) * (H - PAD.top - PAD.bottom)
  const firstReject = points.find((p) => p.decision === 'RESTRICTED' || p.decision === 'REVIEW')
  const stats = points.some((p) => p.source === 'STATS')
  const decisions = [...new Set(points.map((p) => p.decision))]

  return (
    <section className="card cooking-sim">
      <div className="between">
        <h3>조리 시간 시뮬레이터</h3>
        <span className="muted">주문을 만들지 않고 계산만 해요</span>
      </div>

      <div className="cooking-sim-controls">
        <select value={storeId ?? ''} onChange={(e) => setStoreId(Number(e.target.value))} aria-label="가게">
          {stores.map((s) => (
            <option key={s.storeId} value={s.storeId}>
              {s.storeName} · {s.category}
            </option>
          ))}
        </select>
        <div className="cooking-sim-modes" role="group" aria-label="주방 모드">
          {MODES.map((m) => (
            <button
              key={m.value}
              type="button"
              className={`btn btn-sm ${mode === m.value ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => setMode(m.value)}
            >
              {m.label}
            </button>
          ))}
        </div>
        <select value={menuCount} onChange={(e) => setMenuCount(Number(e.target.value))} aria-label="메뉴 수">
          {[1, 2, 3, 4, 5].map((n) => (
            <option key={n} value={n}>
              메뉴 {n}개
            </option>
          ))}
        </select>
      </div>

      {error && <p className="notice">{error}</p>}

      {points.length > 0 && (
        <>
          <svg viewBox={`0 0 ${W} ${H}`} className="cooking-sim-chart" role="img" aria-label="조리 중 주문 수에 따른 예측 조리 시간">
            {[0, yMax / 4, yMax / 2, (yMax * 3) / 4, yMax].map((v) => (
              <g key={v}>
                <line x1={PAD.left} x2={W - PAD.right} y1={y(v)} y2={y(v)} className="cooking-sim-grid" />
                <text x={PAD.left - 6} y={y(v) + 4} textAnchor="end" className="cooking-sim-axis">
                  {v}
                </text>
              </g>
            ))}
            {[0, 5, 10, 15].map((c) => (
              <text key={c} x={x(c)} y={H - PAD.bottom + 16} textAnchor="middle" className="cooking-sim-axis">
                {c}
              </text>
            ))}
            <text x={(PAD.left + W - PAD.right) / 2} y={H - 4} textAnchor="middle" className="cooking-sim-axis">
              지금 조리 중인 주문 (건)
            </text>
            <text x={10} y={PAD.top + 4} className="cooking-sim-axis">
              분
            </text>

            <line x1={PAD.left} x2={W - PAD.right} y1={y(result!.autoLimit)} y2={y(result!.autoLimit)} className="cooking-sim-limit" />
            <text x={W - PAD.right} y={y(result!.autoLimit) - 5} textAnchor="end" className="cooking-sim-limit-text">
              {result!.autoLimit}분
            </text>
            {shownMode === 'BUSY' && (
              <>
                <line x1={x(result!.concurrentLimit)} x2={x(result!.concurrentLimit)} y1={PAD.top} y2={H - PAD.bottom} className="cooking-sim-limit" />
                <text x={x(result!.concurrentLimit) + 4} y={PAD.top + 10} className="cooking-sim-limit-text">
                  {result!.concurrentLimit}건
                </text>
              </>
            )}

            <polyline
              points={points.map((p) => `${x(p.cookingOrderCount)},${y(value(p, shownMode))}`).join(' ')}
              className="cooking-sim-line"
            />
            {points.map((p) => (
              <circle
                key={p.cookingOrderCount}
                cx={x(p.cookingOrderCount)}
                cy={y(value(p, shownMode))}
                r={6}
                fill={DECISION[p.decision].color}
                className="cooking-sim-dot"
              >
                <title>
                  {`조리 중 ${p.cookingOrderCount}건 · 예측 ${value(p, shownMode).toFixed(1)}분 · 추천 ${p.displayMinutes}분 · ${DECISION[p.decision].label}`}
                </title>
              </circle>
            ))}
          </svg>

          <div className="cooking-sim-legend">
            {decisions.map((d) => (
              <span key={d}>
                <i style={{ background: DECISION[d].color }} />
                {DECISION[d].label}
              </span>
            ))}
          </div>

          <p className="cooking-sim-summary">
            {firstReject
              ? `조리 중 ${firstReject.cookingOrderCount}건부터 ${DECISION[firstReject.decision].label}`
              : shownMode === 'MANUAL'
                ? '기본 모드는 추천만 하고 점주가 직접 접수해요'
                : '0~15건 모두 자동 접수'}
          </p>
          <p className="muted">
            {stats ? '조리 예측 서버 응답 없음 → 가게 최근 주문 통계로 계산' : `AI 모델 ${result!.modelVersion}`} · 계산{' '}
            {result!.elapsedMillis}ms · {shownMode === 'BUSY' ? '대부분(75%) 끝나는 시간' : '보통 걸리는 시간'} 기준
            {loading ? ' · 계산 중…' : ''}
          </p>
        </>
      )}
    </section>
  )
}
