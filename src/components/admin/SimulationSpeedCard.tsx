import { useState } from 'react'
import { simulationApi } from '../../api/simulation/simulationApi'
import { setSimulationSpeed, useSimulationSpeed } from '../../hooks/simulation/useSimulationSpeed'
import { apiErrorMessage } from '../../utils/apiError'

const SPEEDS = [1, 5, 10, 20]

// 시연 배속 바꾸기 (DUDU-58): 조리·로봇 배달·도착 예측이 같은 배속으로 빨라짐. 감사 로그에 남음
// 조리 중인 주문이 있으면 서버가 막음(409) → 남은 시간이 튀지 않게, 시연 시작 전에 정하기
export default function SimulationSpeedCard() {
  const speed = useSimulationSpeed()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const change = (next: number) => {
    if (next === speed || saving) return
    setSaving(true)
    setError(null)
    simulationApi
      .change(next)
      .then(setSimulationSpeed)
      .catch((e) => setError(apiErrorMessage(e, '배속을 바꾸지 못했어요')))
      .finally(() => setSaving(false))
  }

  return (
    <section className="card">
      <h3>시연 배속</h3>
      <div className="segmented">
        {SPEEDS.map((s) => (
          <button key={s} type="button" className={s === speed ? 'active' : ''} disabled={saving} onClick={() => change(s)}>
            ×{s}
          </button>
        ))}
      </div>
      <p className="muted">
        {speed > 1
          ? `조리 15분 → 실제 ${Math.round((15 * 60) / speed)}초 · 로봇 10분 → ${Math.round((10 * 60) / speed)}초`
          : '실제 속도예요'}
        {' · 조리 중 주문이 없을 때만 바꿀 수 있어요'}
      </p>
      {error && <p className="notice">{error}</p>}
    </section>
  )
}
