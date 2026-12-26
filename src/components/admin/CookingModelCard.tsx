import { useCallback, useEffect, useState } from 'react'
import { cookingModelApi, type CookingModel, type CookingModelStatus, type CookingSource } from '../../api/admin/cookingModelApi'
import { apiErrorMessage } from '../../utils/apiError'

const SOURCE_LABEL: Record<CookingSource, string> = { REAL: '실제', DEMO: '시연' }
const STATUS_LABEL: Record<CookingModel['status'], string> = { ACTIVE: '교체', REJECTED: '유지', RETIRED: '이전' }

// 시연 데이터: 가짜 가게가 AI 예측보다 몇 분 느린지. 0 = 바꿀 이유 없는 대조군
const SHIFTS = [
  { value: 6, label: '6분 느린 가게' },
  { value: 3, label: '3분 느린 가게' },
  { value: 0, label: '차이 없음(대조군)' },
  { value: -4, label: '4분 빠른 가게' },
]

const pct = (v: number) => `${Math.round(v * 100)}%`
const time = (iso: string) => iso.slice(11, 16)

// 조리 시간 모델 (DUDU-116 노트북 07, V30): 실제는 점주 조리 완료가 30건 쌓이면 서버가 자동 재학습
// 시연은 [시연 데이터로 재학습]: 서버가 가짜 완료 30건을 만들어 같은 방식으로 실제 재학습 (실제 모델은 그대로)
// 앞 70% 로 보정 학습 → 뒤 30% 로 기존·후보 비교 → MAE·Pinball 이 나아지고 P75 완료율이 괜찮으면 교체, 아니면 유지
export default function CookingModelCard() {
  const [status, setStatus] = useState<CookingModelStatus | null>(null)
  const [busy, setBusy] = useState<CookingSource | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)
  const [shift, setShift] = useState(6)

  const load = useCallback(() => {
    cookingModelApi
      .status()
      .then(setStatus)
      .catch((e) => setError(apiErrorMessage(e, '모델 상태를 불러오지 못했어요')))
  }, [])

  useEffect(() => {
    load()
    const timer = window.setInterval(load, 10_000)   // 자동 재학습(1분 주기) 결과가 보이게
    return () => window.clearInterval(timer)
  }, [load])

  const retrain = (source: CookingSource) => {
    if (busy) return
    setBusy(source)
    setError(null)
    setDone(null)
    ;(source === 'DEMO' ? cookingModelApi.retrainDemo(shift) : cookingModelApi.retrain(source))
      .then((m) => {
        // 아래 시뮬레이터가 같은 실제/시연 예측을 새로 받게 알림 (새로고침 없이 결과 확인)
        if (m.status === 'ACTIVE') window.dispatchEvent(new CustomEvent('ddip:cooking-retrained', { detail: source }))
        setDone(
          m.status === 'ACTIVE'
            ? `${SOURCE_LABEL[source]} 모델 교체 · 검증 ${m.gateCount}건 MAE ${m.oldMae.toFixed(1)} → ${m.newMae.toFixed(1)}분`
            : `${SOURCE_LABEL[source]} 모델 유지 · 검증 ${m.gateCount}건 MAE ${m.oldMae.toFixed(1)} → ${m.newMae.toFixed(1)}분, 교체 조건 미달`,
        )
      })
      .catch((e) => setError(apiErrorMessage(e, '재학습하지 못했어요')))
      .finally(() => {
        setBusy(null)
        load()
      })
  }

  const latest = status?.recent[0] ?? null
  const barMax = latest ? Math.max(latest.oldMae, latest.newMae, 0.1) : 1

  return (
    <section className="card cooking-model">
      <div className="between">
        <h3>조리 시간 모델</h3>
        <span className="muted">실제: 점주 조리 완료 {status?.autoMinimum ?? 30}건마다 자동 재학습</span>
      </div>
      <div className="cooking-model-sources">
        {(status?.sources ?? []).map((s) =>
          s.source === 'DEMO' ? (
            <div key={s.source} className="cooking-model-source">
              <div>
                <strong>시연</strong> <code>{s.activeVersion}</code>
                <p className="muted">시연 데이터 30건(예측 + 가게 차이 + 잡음)으로 재학습</p>
              </div>
              <div className="cooking-model-demo">
                <select
                  className="cooking-model-select"
                  value={shift}
                  disabled={busy !== null}
                  onChange={(e) => setShift(Number(e.target.value))}
                  aria-label="시연 가게 차이"
                >
                  {SHIFTS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
                <button type="button" className="btn btn-sm btn-primary" disabled={busy !== null} onClick={() => retrain('DEMO')}>
                  {busy === 'DEMO' ? '학습 중…' : '시연 데이터로 재학습'}
                </button>
              </div>
            </div>
          ) : (
            <div key={s.source} className="cooking-model-source">
              <div>
                <strong>{SOURCE_LABEL[s.source]}</strong> <code>{s.activeVersion}</code>
                <p className="muted">
                  점주 조리 완료 {s.pendingCount} / {status?.autoMinimum}건
                </p>
              </div>
              <button
                type="button"
                className="btn btn-sm btn-outline"
                disabled={busy !== null || s.pendingCount < (status?.manualMinimum ?? 15)}
                onClick={() => retrain(s.source)}
              >
                {busy === s.source ? '학습 중…' : '지금 재학습'}
              </button>
            </div>
          ),
        )}
      </div>
      {done && <p className="cooking-model-done">{done}</p>}
      {latest && (
        <div className="cooking-model-bars" title={`${latest.baseVersion} → ${latest.version} · 같은 검증 주문 ${latest.gateCount}건`}>
          <div className="between">
            <strong>
              최근 재학습 · {SOURCE_LABEL[latest.source]} {STATUS_LABEL[latest.status]}
            </strong>
            <span className="muted">평균 오차(분) · 작을수록 정확</span>
          </div>
          {[
            { label: '기존', mae: latest.oldMae, isNew: false },
            { label: '새 모델', mae: latest.newMae, isNew: true },
          ].map((b) => (
            <div key={b.label} className="cooking-model-bar">
              <span>{b.label}</span>
              <div className="cooking-model-bar-track">
                <div
                  className={`cooking-model-bar-fill${b.isNew ? ' is-new' : ''}`}
                  style={{ width: `${Math.max(2, (b.mae / barMax) * 100)}%` }}
                />
              </div>
              <strong>{b.mae.toFixed(1)}분</strong>
            </div>
          ))}
        </div>
      )}
      {error && <p className="notice">{error}</p>}
      {status && status.recent.length > 0 && (
        <table className="cooking-model-table">
          <thead>
            <tr>
              <th>시각</th>
              <th>구분</th>
              <th>결과</th>
              <th>평균 오차(분)</th>
            </tr>
          </thead>
          <tbody>
            {status.recent.slice(0, 5).map((m) => (
              <tr key={m.version} title={`${m.baseVersion} → ${m.version} · 학습 ${m.trainCount} / 검증 ${m.gateCount}건 · P75 완료율 ${pct(m.oldCoverage)} → ${pct(m.newCoverage)}`}>
                <td>{time(m.createdAt)}</td>
                <td>{SOURCE_LABEL[m.source]}</td>
                <td>
                  <span className={`cooking-model-status is-${m.status.toLowerCase()}`}>{STATUS_LABEL[m.status]}</span>
                </td>
                <td>
                  {m.oldMae.toFixed(1)} → {m.newMae.toFixed(1)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <div className="cooking-model-legend">
        <span>
          <span className="cooking-model-status is-active">교체</span> 새 모델이 더 정확해서 바꿈
        </span>
        <span>
          <span className="cooking-model-status is-rejected">유지</span> 나아지지 않아 기존 모델 그대로
        </span>
        <span>
          <span className="cooking-model-status is-retired">이전</span> 예전에 쓰다 새 모델로 바뀜
        </span>
      </div>
    </section>
  )
}
