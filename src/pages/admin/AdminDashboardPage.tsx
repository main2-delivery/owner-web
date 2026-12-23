import { useState } from 'react'
import { Bar, BarChart, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import PageHeader from '../../components/common/PageHeader'
import PeriodPicker, { presetRange } from '../../components/admin/PeriodPicker'
import InsightCard from '../../components/admin/InsightCard'
import { useAdminDashboard } from '../../hooks/admin/useAdminDashboard'
import { formatWon } from '../../utils/format'
import {
  ACTIVITY_LABEL,
  CHART_COLOR,
  ORDER_STATUS_LABEL,
  ORDER_STATUS_ORDER,
  RISK_ACTIVITIES,
  RISK_ACTIVITY_ORDER,
} from '../../constants/admin'
import type { DateRange } from '../../types/admin'

const ACTIVITY_TOP = 12 // 일반 행동이 15개라 많은 순 12개만

function orderBarColor(status: string) {
  if (status === 'REJECTED' || status === 'CANCELED') return CHART_COLOR.danger
  if (status === 'DELIVERED') return CHART_COLOR.green
  return CHART_COLOR.primary
}

// 관리자 대시보드 (DUDU-53). 오늘 할 일 카드(DUDU-131) + 기간 고르기 → 숫자 카드 5개 + 주문 상태별 + 고객 행동(일반) + 불만·이탈 신호
export default function AdminDashboardPage() {
  const [range, setRange] = useState<DateRange>(() => presetRange(1))
  const { summary: S, activity, error } = useAdminDashboard(range)

  const orderBars = ORDER_STATUS_ORDER.map((status) => ({
    status,
    label: ORDER_STATUS_LABEL[status],
    count: S?.orderCounts[status] ?? 0,
  }))
  const orderTotal = orderBars.reduce((sum, b) => sum + b.count, 0)

  // 일반 행동: 불만·이탈 신호는 빼고 많은 순 (신호는 수백 배 적어서 같은 눈금이면 안 보임 → 아래 카드로 따로)
  const activityBars = Object.entries(activity ?? {})
    .filter(([type]) => !RISK_ACTIVITIES.has(type))
    .map(([type, count]) => ({ type, label: ACTIVITY_LABEL[type] ?? type, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, ACTIVITY_TOP)

  // 불만·이탈 신호: 0건도 빠짐없이. 막대는 주문 1,000건당 (기간이 달라도 비교되게), 끝의 숫자는 건수
  const riskBars = RISK_ACTIVITY_ORDER.map((type) => {
    const count = activity?.[type] ?? 0
    return { type, label: ACTIVITY_LABEL[type], count, per1000: orderTotal > 0 ? (count / orderTotal) * 1000 : 0 }
  })

  const robots = S?.robotCounts ?? {}
  const robotTotal = Object.values(robots).reduce((sum, n) => sum + n, 0)
  const deliveries = S?.deliveryCounts ?? {}

  return (
    <div className="page">
      <PageHeader title="대시보드" description="주문·배달·로봇·고객 행동을 한눈에. 10초마다 새로고침">
        <PeriodPicker value={range} onChange={(next) => setRange(next)} />
      </PageHeader>
      {error && <p className="notice">{error}</p>}

      {/* 운영 인사이트 (DUDU-131): 기간 선택과 상관없이 오늘 vs 어제 */}
      <InsightCard />

      {/* 숫자 카드가 5개라 이 화면만 5칸 (업주 오늘 요약과 같은 방식) */}
      <div className="kpis" style={{ gridTemplateColumns: 'repeat(5, minmax(0, 1fr))' }}>
        <Kpi label="주문" value={`${orderTotal.toLocaleString('ko-KR')}건`} note={`거절·취소 ${(S?.orderCounts.REJECTED ?? 0) + (S?.orderCounts.CANCELED ?? 0)}건`} />
        <Kpi label="거래액" value={formatWon(S?.sales ?? 0)} note="고객 결제 금액 (접수 이후 주문)" />
        <Kpi
          label="수수료 수익"
          value={formatWon(S?.commissionRevenue ?? 0)}
          note={`배달 완료 ${(S?.settledCount ?? 0).toLocaleString('ko-KR')}건의 중개 수수료`}
        />
        <Kpi
          label="평균 배달 시간"
          value={S?.avgDeliveryMinutes == null ? '-' : `${S.avgDeliveryMinutes.toFixed(1)}분`}
          note={`배차 대기 ${deliveries.WAITING ?? 0} · 배달 중 ${(deliveries.ASSIGNED ?? 0) + (deliveries.DELIVERING ?? 0)}`}
        />
        <Kpi
          label="로봇 (지금)"
          value={`${robots.DELIVERING ?? 0} / ${robotTotal}대 운행`}
          note={`대기 ${robots.IDLE ?? 0} · 복귀·충전 ${(robots.RETURNING ?? 0) + (robots.CHARGING ?? 0)} · 정비 ${robots.MAINTENANCE ?? 0}`}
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
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} width={56} />
              <Tooltip formatter={(v) => [`${Number(v).toLocaleString('ko-KR')}건`, '주문']} />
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
            <span className="muted">건</span>
          </div>
          {activityBars.length === 0 ? (
            <p className="muted">이 기간에 쌓인 행동 로그가 없어요</p>
          ) : (
            <ResponsiveContainer width="100%" height={Math.max(260, activityBars.length * 26)}>
              <BarChart data={activityBars} layout="vertical" margin={{ left: 8 }}>
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12 }} />
                <YAxis type="category" dataKey="label" width={96} tick={{ fontSize: 12 }} />
                <Tooltip formatter={(v) => [`${Number(v).toLocaleString('ko-KR')}건`, '행동']} />
                <Bar dataKey="count" fill={CHART_COLOR.blue} radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </section>
      </div>

      <section className="card">
        <div className="between">
          <h3>불만·이탈 신호</h3>
          <span className="muted">막대 = 주문 1,000건당 · 끝 숫자 = 건수</span>
        </div>
        <ResponsiveContainer width="100%" height={riskBars.length * 40 + 30}>
          <BarChart data={riskBars} layout="vertical" margin={{ left: 8, right: 72 }}>
            <XAxis type="number" tick={{ fontSize: 12 }} />
            <YAxis type="category" dataKey="label" width={110} tick={{ fontSize: 12 }} />
            <Tooltip formatter={(v) => [`${Number(v).toFixed(1)}건`, '주문 1,000건당']} />
            <Bar dataKey="per1000" fill={CHART_COLOR.danger} radius={[0, 6, 6, 0]}>
              <LabelList dataKey="count" position="right" style={{ fontSize: 12 }} formatter={(v) => `${Number(v).toLocaleString('ko-KR')}건`} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </section>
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
