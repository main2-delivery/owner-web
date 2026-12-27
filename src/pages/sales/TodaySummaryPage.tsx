import PageHeader from '../../components/common/PageHeader'
import SegmentTabs from '../../components/common/SegmentTabs'
import { useTodaySummary } from '../../hooks/sales/useTodaySummary'
import { formatKoreanDate, formatWon } from '../../utils/format'
import { SALES_TABS } from '../../constants/sales'
import type { TodaySummary } from '../../types/sales'

const TARGET_COOK_MINUTES = 20
const OPEN_HOURS = { from: 10, to: 21 } // 그래프 기본 범위. 이 밖에 주문이 있으면 범위를 넓힌다

// 주문이 있는 시간만 오는 값을 그래프 칸(시 단위)으로 채운다
function hourlyBars(hourly: TodaySummary['hourly']) {
  const counts = new Map(hourly.map((h) => [h.hour, h.count]))
  const from = Math.min(OPEN_HOURS.from, ...hourly.map((h) => h.hour))
  const to = Math.max(OPEN_HOURS.to, ...hourly.map((h) => h.hour))
  return Array.from({ length: to - from + 1 }, (_, i) => ({ hour: from + i, count: counts.get(from + i) ?? 0 }))
}

// OWN-19: 오늘 요약 (DUDU-31). owner-server 오늘 요약 API, 1분마다 새로고침
export default function TodaySummaryPage() {
  const { summary: S, error } = useTodaySummary()

  if (!S) {
    return (
      <div className="page">
        <PageHeader title="오늘 요약" description={error ? '요약을 불러오지 못했어요' : '불러오는 중이에요'}>
          <SegmentTabs items={SALES_TABS} />
        </PageHeader>
      </div>
    )
  }

  const nowHour = new Date().getHours()
  const bars = hourlyBars(S.hourly)
  const peak = Math.max(1, ...bars.map((h) => h.count))
  const salesDiff = S.salesAmount - S.yesterdaySalesAmount
  const canceled = S.rejectedCount + S.canceledCount
  return (
    <div className="page">
      <PageHeader title="오늘 요약" description={`${formatKoreanDate(S.date)} 기준 · 매출은 접수한 주문의 메뉴 금액 (주문 시각 기준) · 접수 후 취소·환불되면 매출에서 빠져요`}>
        <SegmentTabs items={SALES_TABS} />
      </PageHeader>
      {error && <p className="muted">최신 요약을 불러오지 못해 마지막 값을 보여 주고 있어요</p>}
      {/* 숫자 카드가 5개라 이 화면만 5칸 */}
      <div className="kpis" style={{ gridTemplateColumns: 'repeat(5, minmax(0, 1fr))' }}>
        <Kpi label="오늘 매출" value={formatWon(S.salesAmount)} note={`어제 같은 시각보다 ${salesDiff >= 0 ? '+' : ''}${formatWon(salesDiff)}`} tone={salesDiff >= 0 ? 'good' : 'bad'} />
        {/* DUDU-87: 매출에서 중개·결제 수수료와 부가세를 뺀 예상 금액. 배달팁은 고객 부담이라 여기 없음 */}
        <Kpi
          label="예상 입금액"
          value={formatWon(S.settlement.expectedPayout)}
          note={`수수료·부가세 ${formatWon(S.salesAmount - S.settlement.expectedPayout)} 차감`}
        />
        <Kpi
          label="주문 수"
          value={`${S.orderCount}건`}
          note={`진행 중 ${S.inProgressCount}건 · ${formatWon(S.inProgressAmount)} / 어제 ${S.yesterdayOrderCount}건`}
        />
        <Kpi
          label="평균 조리 시간"
          value={S.avgCookMinutes == null ? '-' : `${S.avgCookMinutes}분`}
          note={S.avgCookMinutes == null ? '아직 조리 완료한 주문이 없어요' : `목표 ${TARGET_COOK_MINUTES}분 이내`}
          tone={S.avgCookMinutes == null ? undefined : S.avgCookMinutes <= TARGET_COOK_MINUTES ? 'good' : 'bad'}
        />
        <Kpi
          label="거절·취소"
          value={`${canceled}건`}
          note={`점주 거절 ${S.rejectedCount} · 고객 취소 ${S.canceledCount} · ${formatWon(S.canceledAmount ?? 0)} 매출 제외`}
          tone={canceled > 0 ? 'bad' : undefined}
        />
      </div>
      <div className="row grow-y">
        <section className="card grow">
          <div className="between">
            <h3>시간대별 주문</h3>
            <span className="muted">건</span>
          </div>
          <div className="bar-chart" role="img" aria-label="시간대별 주문 수">
            {bars.map((h) => (
              <div key={h.hour} className={`bar-col${h.count === peak ? ' peak' : ''}${h.hour > nowHour ? ' future' : ''}`}>
                {h.count > 0 && <span className="bar-value">{h.count}</span>}
                <span className="bar" style={{ height: `${(h.count / peak) * 100}%` }} />
                <span className="bar-label">{h.hour}</span>
              </div>
            ))}
          </div>
        </section>
        <section className="card w-360">
          <h3>오늘 인기 메뉴</h3>
          {S.popularMenus.length === 0 && <p className="muted">아직 접수한 주문이 없어요</p>}
          <ol className="rank-list">
            {S.popularMenus.map((m, i) => (
              <li key={m.name}>
                <b className={i < 3 ? 'accent-text' : 'muted'}>{i + 1}</b>
                <span className="grow">{m.name}</span>
                <span className="muted">{m.count}개</span>
                <b className="amount">{formatWon(m.amount)}</b>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  )
}

function Kpi({ label, value, note, tone }: { label: string; value: string; note: string; tone?: 'good' | 'bad' }) {
  return (
    <section className="card kpi">
      <span className="muted strong">{label}</span>
      <strong>{value}</strong>
      <span className={tone ? `kpi-${tone}` : 'muted'}>{note}</span>
    </section>
  )
}
