import { useEffect, useState } from 'react'
import { adminApi } from '../../api/admin/adminApi'
import { apiErrorMessage } from '../../utils/apiError'
import type { DashboardSummary, DateRange } from '../../types/admin'

const REFRESH_MS = 10_000

// 관리자 대시보드 숫자 + 고객 행동 종류별 건수. 기간이 바뀌면 다시 부르고, 보는 동안 10초마다 새로고침
// 기간을 바꾼 직후 이전 기간 응답이 늦게 와도 덮어쓰지 않게 alive 로 막음
export function useAdminDashboard(range: DateRange) {
  const [summary, setSummary] = useState<DashboardSummary | null>(null)
  const [activity, setActivity] = useState<Record<string, number> | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    const load = () => {
      Promise.all([adminApi.summary(range), adminApi.activitySummary(range)])
        .then(([s, a]) => {
          if (!alive) return
          setSummary(s)
          setActivity(a)
          setError(null)
        })
        .catch((e) => {
          if (alive) setError(apiErrorMessage(e, '대시보드를 불러오지 못했어요'))
        })
    }
    load()
    const timer = setInterval(load, REFRESH_MS)
    return () => {
      alive = false
      clearInterval(timer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 객체가 아니라 날짜 값이 바뀔 때만 다시 부름
  }, [range.from, range.to])

  return { summary, activity, error }
}
