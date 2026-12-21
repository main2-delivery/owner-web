import { useEffect, useState } from 'react'
import PeriodPicker, { presetRange } from './PeriodPicker'
import { adminApi } from '../../api/admin/adminApi'
import { apiErrorMessage } from '../../utils/apiError'
import { DISPATCH_METHOD_LABEL } from '../../constants/admin'
import type { DateRange, DispatchMethodStat } from '../../types/admin'

// 배차 방식별 비교 (DUDU-53, #39 Before/After). 같은 기간의 NEAREST vs HUNGARIAN
export default function DispatchCompareCard() {
  const [range, setRange] = useState<DateRange>(() => presetRange(7))
  const [stats, setStats] = useState<DispatchMethodStat[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    adminApi
      .dispatchStats(range)
      .then((list) => {
        if (!alive) return
        setStats(list)
        setError(null)
      })
      .catch((e) => {
        if (alive) setError(apiErrorMessage(e, '배차 비교를 불러오지 못했어요'))
      })
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 객체가 아니라 날짜 값이 바뀔 때만 다시 부름
  }, [range.from, range.to])

  return (
    <section className="card">
      <div className="between">
        <h3>배차 방식 비교</h3>
        <PeriodPicker value={range} onChange={(next) => setRange(next)} />
      </div>
      {error && <p className="notice">{error}</p>}
      {stats && stats.length === 0 && <p className="muted">이 기간에 배차 기록이 없어요</p>}
      {stats && stats.length > 0 && (
        <table className="admin-table">
          <thead>
            <tr>
              <th>방식</th>
              <th>배차한 주문</th>
              <th>주문당 시도</th>
              <th>거절률</th>
              <th>평균 거리 (로봇→가게)</th>
              <th>평균 대기 (조리 완료→배정)</th>
            </tr>
          </thead>
          <tbody>
            {stats.map((s) => (
              <tr key={s.method}>
                <td>
                  <strong>{DISPATCH_METHOD_LABEL[s.method] ?? s.method}</strong>
                </td>
                <td>{s.orders.toLocaleString('ko-KR')}건</td>
                <td>{s.avgAttempts.toFixed(2)}회</td>
                <td>{(s.rejectRate * 100).toFixed(1)}%</td>
                <td>{s.avgDistanceM == null ? '-' : `${Math.round(s.avgDistanceM)}m`}</td>
                <td>{s.avgWaitSeconds == null ? '-' : `${Math.round(s.avgWaitSeconds)}초`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="muted">거리·대기는 수락된 배차 기준이고 낮을수록 좋아요. 주문 수·속도 설정이 같은 조건끼리 비교해야 의미가 있어요</p>
    </section>
  )
}
