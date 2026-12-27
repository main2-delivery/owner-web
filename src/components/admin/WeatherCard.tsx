import { useEffect, useState } from 'react'
import { adminApi } from '../../api/admin/adminApi'
import { apiErrorMessage } from '../../utils/apiError'
import { WEATHERS } from '../../constants/admin'
import type { WeatherStatus } from '../../types/admin'

const labelOf = (value: string | null) => WEATHERS.find((w) => w.value === value)?.label ?? '-'

// 날씨 (DUDU-127): 로봇 속도·배터리 소모가 날씨 배수만큼 바뀌고, 폭우·폭설이면 새 배차가 멈춤
// "실제 날씨" = 기상청 실황을 따름(10분마다) / 나머지 = 시연용으로 고정. 배달 서버 설정이라 업주 서버를 거쳐 호출, 감사 로그에 남음
export default function WeatherCard() {
  const [status, setStatus] = useState<WeatherStatus | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    adminApi
      .weather()
      .then((current) => setStatus(current))
      .catch((e) => setError(apiErrorMessage(e, '날씨를 불러오지 못했어요')))
  }, [])

  const change = (next: string) => {
    if (saving) return
    setSaving(true)
    setError(null)
    adminApi
      .changeWeather(next)
      .then((saved) => setStatus(saved))
      .catch((e) => setError(apiErrorMessage(e, '날씨를 바꾸지 못했어요')))
      .finally(() => setSaving(false))
  }

  const current = WEATHERS.find((w) => w.value === status?.weather)
  const observedText = status?.observed
    ? `실제 날씨 ${labelOf(status.observed)}${status.observedAt ? ` (${status.observedAt.slice(11, 16)} 기준)` : ''}`
    : '실제 날씨를 아직 못 받았어요 (기상청 키 확인)'

  return (
    <section className="card">
      <h3>날씨</h3>
      <div className="segmented segmented-fit">
        <button type="button" className={status?.auto ? 'active' : ''} disabled={saving} onClick={() => change('AUTO')}>
          실제 날씨
        </button>
        {WEATHERS.map((w) => (
          <button
            key={w.value}
            type="button"
            className={!status?.auto && w.value === status?.weather ? 'active' : ''}
            disabled={saving}
            onClick={() => change(w.value)}
          >
            {w.label}
          </button>
        ))}
      </div>
      <p className="muted">
        {status ? `지금 ${current?.label ?? status.weather} · ${current?.desc ?? ''}` : '불러오는 중이에요'}
      </p>
      {status && <p className="muted">{observedText}</p>}
      {error && <p className="notice">{error}</p>}
    </section>
  )
}
