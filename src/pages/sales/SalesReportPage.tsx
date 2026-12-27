import { useState } from 'react'
import PageHeader from '../../components/common/PageHeader'
import SegmentTabs from '../../components/common/SegmentTabs'
import FilterChips from '../../components/common/FilterChips'
import { useSalesReport } from '../../hooks/sales/useSalesReport'
import { formatWon, toYmd } from '../../utils/format'
import { SALES_TABS } from '../../constants/sales'
import type { SalesHour, SalesPeriodRow, SalesUnit } from '../../types/sales'
import './sales-report.css'

type RangeKey = 'M1' | 'M3' | 'M6' | 'Y1'

// 기간 버튼 → 시작일 (오늘 포함). 서버는 최대 366일까지 받는다
const RANGE_MONTHS: Record<RangeKey, number> = { M1: 1, M3: 3, M6: 6, Y1: 12 }

function rangeOf(key: RangeKey) {
  const today = new Date()
  const from = new Date(today.getFullYear(), today.getMonth() - RANGE_MONTHS[key], today.getDate() + 1)
  return { from: toYmd(from), to: toYmd(today) }
}

// "2026-12-07" → "12/7"
const shortDate = (ymd: string) => `${Number(ymd.slice(5, 7))}/${Number(ymd.slice(8, 10))}`

// 칸 이름: 일 = 12/7, 주 = 12/7~, 월 = 12월
function rowLabel(unit: SalesUnit, row: SalesPeriodRow) {
  if (unit === 'month') return `${Number(row.periodStart.slice(5, 7))}월`
  return unit === 'week' ? `${shortDate(row.periodStart)}~` : shortDate(row.periodStart)
}

// 금액을 막대 위에 짧게: 1,234,000 → 123만
const shortWon = (value: number) => (value >= 10000 ? `${Math.round(value / 10000).toLocaleString('ko-KR')}만` : value.toLocaleString('ko-KR'))

// DUDU-94: 매출 리포트 (기간별·메뉴별·시간대별). 매출 기준은 오늘 요약과 같다 (접수한 주문의 메뉴 금액, 취소·거절 제외)
export default function SalesReportPage() {
  const [unit, setUnit] = useState<SalesUnit>('month')
  const [rangeKey, setRangeKey] = useState<RangeKey>('M3')
  const { from, to } = rangeOf(rangeKey)
  const { data, loading, error } = useSalesReport(unit, from, to)

  const header = (
    <PageHeader title="매출 리포트" description="매출은 접수한 주문의 메뉴 금액 (취소·거절 제외, 주문 시각 기준)">
      <SegmentTabs items={SALES_TABS} />
    </PageHeader>
  )

  const filters = (
    <div className="between">
      <FilterChips<RangeKey>
        value={rangeKey}
        onChange={setRangeKey}
        options={[
          { value: 'M1', label: '최근 1개월' },
          { value: 'M3', label: '최근 3개월' },
          { value: 'M6', label: '최근 6개월' },
          { value: 'Y1', label: '최근 1년' },
        ]}
      />
      <FilterChips<SalesUnit>
        value={unit}
        onChange={setUnit}
        options={[
          { value: 'day', label: '일' },
          { value: 'week', label: '주' },
          { value: 'month', label: '월' },
        ]}
      />
    </div>
  )

  if (!data) {
    return (
      <div className="page">
        {header}
        {filters}
        <p className="muted">{error ? '리포트를 불러오지 못했어요' : '불러오는 중이에요'}</p>
      </div>
    )
  }

  const { report, menus, hours } = data
  const S = report.settlement
  const peakSales = Math.max(1, ...report.rows.map((r) => r.salesAmount))
  // 칸이 많으면(일 단위 3개월 = 90칸) 막대 위 숫자·아래 이름을 띄엄띄엄 보여 준다
  const labelEvery = Math.ceil(report.rows.length / 16)
  // 칸이 많을수록 간격을 줄여 막대 굵기를 맞춤 (일 단위 6개월 183칸도 한 화면에)
  const chartGap = report.rows.length > 120 ? 2 : report.rows.length > 45 ? 4 : 10

  return (
    <div className="page">
      {header}
      {filters}
      {error && <p className="muted">최신 리포트를 불러오지 못해 마지막 값을 보여 주고 있어요</p>}
      <div className="kpis">
        <Kpi label="매출" value={formatWon(report.totalSalesAmount)} note={`${report.from} ~ ${report.to}`} />
        <Kpi label="주문 수" value={`${report.totalOrderCount.toLocaleString('ko-KR')}건`} note="접수한 주문 기준" />
        <Kpi label="객단가" value={formatWon(report.averageOrderAmount)} note="매출 ÷ 주문 수" />
        <Kpi label="예상 입금액" value={formatWon(S.expectedPayout)} note={`수수료·부가세 ${formatWon(report.totalSalesAmount - S.expectedPayout)} 차감`} />
      </div>

      <section className="card">
        <div className="between">
          <h3>기간별 매출</h3>
          <span className="muted">{loading ? '불러오는 중…' : `${report.rows.length}칸 · 원`}</span>
        </div>
        <div className="report-chart" role="img" aria-label="기간별 매출 막대 그래프" style={{ gap: chartGap }}>
          {report.rows.map((row, i) => (
            <div
              key={row.periodStart}
              className={`report-col${row.salesAmount === peakSales ? ' peak' : ''}${row.salesAmount === 0 ? ' empty' : ''}`}
              title={`${row.periodStart} ~ ${row.periodEnd} · ${formatWon(row.salesAmount)} · ${row.orderCount}건`}
            >
              {/* 막대 칸 + 날짜 칸(높이 고정): 라벨이 있든 없든 모든 막대가 같은 바닥선에서 시작 */}
              <div className="report-bar-area">
                {row.salesAmount === peakSales && row.salesAmount > 0 && <span className="report-value">{shortWon(row.salesAmount)}</span>}
                <span className="report-bar" style={{ height: `${(row.salesAmount / peakSales) * 85}%` }} />
              </div>
              <span className="report-label">{i % labelEvery === 0 ? rowLabel(report.unit, row) : ''}</span>
            </div>
          ))}
        </div>
      </section>

      <div className="row">
        <section className="card grow">
          <div className="between">
            <h3>시간대별 주문</h3>
            <span className="muted">0~23시 · 건</span>
          </div>
          <HourLine hours={hours} />
        </section>
        <section className="card w-360">
          <h3>예상 입금액 내역</h3>
          <div className="report-settle">
            <div className="between"><span>매출</span><b>{formatWon(report.totalSalesAmount)}</b></div>
            <div className="between"><span className="muted">− 중개수수료 (6.8%)</span><span>{formatWon(S.commissionFee)}</span></div>
            <div className="between"><span className="muted">− 결제수수료 (3.0%)</span><span>{formatWon(S.paymentFee)}</span></div>
            <div className="between"><span className="muted">− 부가세 (수수료의 10%)</span><span>{formatWon(S.vat)}</span></div>
            <div className="between total"><span>예상 입금액</span><span>{formatWon(S.expectedPayout)}</span></div>
          </div>
          <p className="muted">배달팁은 고객이 부담해 로봇 배달 대행에 전달돼요. 매출·입금액에는 포함되지 않아요. 실제 정산과 다를 수 있어요.</p>
        </section>
      </div>

      <div className="row">
        <section className="card grow">
          <h3>메뉴별 판매량</h3>
          {menus.length === 0 && <p className="muted">이 기간에 접수한 주문이 없어요</p>}
          <ol className="rank-list">
            {menus.map((m) => (
              <li key={m.name}>
                <b className={m.rank <= 3 ? 'accent-text' : 'muted'}>{m.rank}</b>
                <span className="grow">{m.name}</span>
                <span className="muted">{m.quantity.toLocaleString('ko-KR')}개</span>
                <b className="amount">{formatWon(m.salesAmount)}</b>
              </li>
            ))}
          </ol>
        </section>
        <section className="card grow">
          <h3>기간별 표</h3>
          <table className="report-table">
            <thead>
              <tr><th>기간</th><th>주문 수</th><th>매출</th><th>객단가</th></tr>
            </thead>
            <tbody>
              {/* 최근 칸부터, 너무 길어지지 않게 12줄까지 */}
              {[...report.rows].reverse().slice(0, 12).map((row) => (
                <tr key={row.periodStart}>
                  <td>{row.periodStart === row.periodEnd ? row.periodStart : `${row.periodStart} ~ ${shortDate(row.periodEnd)}`}</td>
                  <td>{row.orderCount.toLocaleString('ko-KR')}건</td>
                  <td>{formatWon(row.salesAmount)}</td>
                  <td>{formatWon(row.averageOrderAmount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </div>
  )
}

// 시간대별 주문 수 선 그래프 (SVG). 가로 0~23시, 세로 0~가장 많은 시간
function HourLine({ hours }: { hours: SalesHour[] }) {
  const peak = Math.max(1, ...hours.map((h) => h.orderCount))
  const busiest = hours.reduce((best, h) => (h.orderCount > best.orderCount ? h : best), hours[0])
  const points = hours.map((h) => `${(h.hour / 23) * 100},${100 - (h.orderCount / peak) * 92}`).join(' ')
  return (
    <>
      <svg className="report-line" viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="시간대별 주문 수 선 그래프">
        <line x1="0" y1="100" x2="100" y2="100" />
        <line x1="0" y1="54" x2="100" y2="54" />
        <line x1="0" y1="8" x2="100" y2="8" />
        <polyline points={points} />
      </svg>
      <div className="report-axis">
        {[0, 3, 6, 9, 12, 15, 18, 21, 23].map((h) => (
          <span key={h}>{h}시</span>
        ))}
      </div>
      <p className="muted">
        {busiest && busiest.orderCount > 0
          ? `가장 바쁜 시간은 ${busiest.hour}시 (${busiest.orderCount.toLocaleString('ko-KR')}건 · ${formatWon(busiest.salesAmount)})`
          : '이 기간에 접수한 주문이 없어요'}
      </p>
    </>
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
