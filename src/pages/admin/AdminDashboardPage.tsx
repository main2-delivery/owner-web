import { useState } from 'react'
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import PageHeader from '../../components/common/PageHeader'
import PeriodPicker, { presetRange } from '../../components/admin/PeriodPicker'
import { useAdminDashboard } from '../../hooks/admin/useAdminDashboard'
import { formatWon } from '../../utils/format'
import { ACTIVITY_LABEL, CHART_COLOR, ORDER_STATUS_LABEL, ORDER_STATUS_ORDER, RISK_ACTIVITIES } from '../../constants/admin'
import type { DateRange } from '../../types/admin'

const ACTIVITY_TOP = 12 // 행동 종류가 21개라 많은 순 12개만

function orderBarColor(status: string) {
  if (status === 'REJECTED' || status === 'CANCELED') return CHART_COLOR.danger
  if (status === 'DELIVERED') return CHART_COLOR.green
  return CHART_COLOR.primary
}

// 관리자 대시보드 (DUDU-53 C1). 기간 고르기 → 숫자 카드 4개 + 주문 상태별 + 고객 행동 종류별
export default function AdminDashboardPage() {
  const [range, setRange] = useState<DateRange>(() => presetRange(1))
  const { summary: S, activity, error } = useAdminDashboard(range)

  const orderBars = ORDER_STATUS_ORDER.map((status) => ({
    status,
    label: ORDER_STATUS_LABEL[status],
    count: S?.orderCounts[status] ?? 0,
  }))
  const orderTotal = orderBars.reduce((sum, b) => sum + b.count, 0)

  const activityBars = Object.entries(activity ?? {})
    .map(([type, count]) => ({ type, label: ACTIVITY_LABEL[type] ?? type, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, ACTIVITY_TOP)

  const robots = S?.robotCounts ?? {}
  const robotTotal = Object.values(robots).reduce((sum, n) => sum + n, 0)
  const deliveries = S?.deliveryCounts ?? {}

  return (
    <div className="page">
      <PageHeader title="대시보드" description="주문·배달·로봇·고객 행동을 한눈에. 10초마다 새로고침">
        <PeriodPicker value={range} onChange={setRange} />
      </PageHeader>
      {error && <p className="notice">{error}</p>}

      <div className="kpis">
        <Kpi label="주문" value={`${orderTotal.toLocaleString('ko-KR')}건`} note={`거절·취소 ${(S?.orderCounts.REJECTED ?? 0) + (S?.orderCounts.CANCELED ?? 0)}건`} />
        <Kpi label="매출" value={formatWon(S?.sales ?? 0)} note="접수 이후 주문의 결제 금액" />
        <Kpi
          label="평균 배달 시간"
          value={S?.avgDeliveryMinutes == null ? '-' : `${S.avgDeliveryMinutes.toFixed(1)}분`}
          note={`배차 대기 ${deliveries.WAITING ?? 0} · 배달 중 ${(deliveries.ASSIGNED ?? 0) + (deliveries.DELIVERING ?? 0)}`}
        />
        <Kpi
          label="로봇 (지금)"
          value={`${robots.DELIVERING ?? 0} / ${robotTotal}대 운행`}
          note={`대기 ${robots.IDLE ?? 0} · 정비 ${robots.MAINTENANCE ?? 0}`}
        />
      </div>

      <div className="row">
        <section className="card grow">
          <div className="between">
            <h3>주문 상태별</h3>
            <span className="muted">건</span>
          </div>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={orderBars}>
              <XAxis dataKey="label" tick={{ fontSize: 12 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} width={40} />
              <Tooltip formatter={(v) => [`${v}건`, '주문']} />
              <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                {orderBars.map((b) => (
                  <Cell key={b.status} fill={orderBarColor(b.status)} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </section>

        <section className="card grow">
          <div className="between">
            <h3>고객 행동 (많은 순)</h3>
            <span className="admin-legend">
              <span>
                <i style={{ background: CHART_COLOR.blue }} />
                일반
              </span>
              <span>
                <i style={{ background: CHART_COLOR.danger }} />
                불만·이탈 신호
              </span>
            </span>
          </div>
          {activityBars.length === 0 ? (
            <p className="muted">이 기간에 쌓인 행동 로그가 없어요</p>
          ) : (
            <ResponsiveContainer width="100%" height={Math.max(260, activityBars.length * 26)}>
              <BarChart data={activityBars} layout="vertical" margin={{ left: 8 }}>
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12 }} />
                <YAxis type="category" dataKey="label" width={96} tick={{ fontSize: 12 }} />
                <Tooltip formatter={(v) => [`${Number(v).toLocaleString('ko-KR')}건`, '행동']} />
                <Bar dataKey="count" radius={[0, 6, 6, 0]}>
                  {activityBars.map((b) => (
                    <Cell key={b.type} fill={RISK_ACTIVITIES.has(b.type) ? CHART_COLOR.danger : CHART_COLOR.blue} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </section>
      </div>
    </div>
  )
}

function Kpi({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <section className="card kpi">
      <span className="muted strong">{label}</span>
      <strong>{value}</strong>
      <span className="muted">{note}</span>
    </section>
  )
}
