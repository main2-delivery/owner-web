import { useState } from 'react'
import { Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import PageHeader from '../../components/common/PageHeader'
import { useMetrics } from '../../hooks/admin/useMetrics'
import { SERVER_LINE } from '../../constants/admin'
import type { Metric } from '../../types/admin'

const RANGES = [
  { label: '15분', minutes: 15 },
  { label: '1시간', minutes: 60 },
  { label: '3시간', minutes: 180 },
]

function hhmm(epochSeconds: number) {
  const d = new Date(epochSeconds * 1000)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

function formatValue(value: number, unit: string) {
  const digits = unit === '건/초' || unit === '%' ? 2 : 0
  return `${value.toFixed(digits)} ${unit}`
}

// 서버별 선 → 그래프 한 줄 = 한 시각 { t, customer-server: 값, owner-server: 값 ... }
function toRows(metric: Metric) {
  const rows = new Map<number, Record<string, number>>()
  metric.series.forEach((s) => {
    s.points.forEach(([t, v]) => {
      const row = rows.get(t) ?? { t }
      row[s.application] = v
      rows.set(t, row)
    })
  })
  return [...rows.values()].sort((a, b) => a.t - b.t)
}

// 관리자 모니터링 (DUDU-53). Prometheus 지표를 서버별 선으로, 15초마다 새로고침
// 응답 시간·요청 수에서 SSE(연결이 수십 분)·/actuator 는 뺌 (서버 MetricQuery)
export default function AdminMonitoringPage() {
  const [minutes, setMinutes] = useState(15)
  const states = useMetrics(minutes)

  return (
    <div className="page">
      <PageHeader title="모니터링" description="서버 4개의 요청·응답 시간·에러·자원. 15초마다 새로고침">
        <div className="segmented">
          {RANGES.map((r) => (
            <button key={r.minutes} type="button" className={r.minutes === minutes ? 'active' : ''} onClick={() => setMinutes(r.minutes)}>
              {r.label}
            </button>
          ))}
        </div>
      </PageHeader>

      <div className="admin-grid-3">
        {states.map(({ key, metric, error }) => (
          <section key={key} className="card">
            <div className="between">
              <h3>{metric?.label ?? key}</h3>
              <span className="muted">{metric?.unit}</span>
            </div>
            {error && <p className="muted">{error}</p>}
            {metric && metric.series.length === 0 && <p className="muted">아직 수집된 값이 없어요</p>}
            {metric && metric.series.length > 0 && (
              <ResponsiveContainer width="100%" height={220}>
                <LineChart data={toRows(metric)}>
                  <XAxis dataKey="t" tickFormatter={(t) => hhmm(Number(t))} tick={{ fontSize: 11 }} minTickGap={24} />
                  <YAxis tick={{ fontSize: 11 }} width={48} />
                  <Tooltip
                    labelFormatter={(t) => hhmm(Number(t))}
                    formatter={(v, name) => [formatValue(Number(v), metric.unit), SERVER_LINE[String(name)]?.label ?? String(name)]}
                  />
                  <Legend formatter={(name) => SERVER_LINE[String(name)]?.label ?? String(name)} wrapperStyle={{ fontSize: 12 }} />
                  {metric.series.map((s) => (
                    <Line
                      key={s.application}
                      type="monotone"
                      dataKey={s.application}
                      stroke={SERVER_LINE[s.application]?.color ?? '#999'}
                      dot={false}
                      strokeWidth={2}
                      connectNulls
                      isAnimationActive={false}
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            )}
          </section>
        ))}
      </div>
    </div>
  )
}
