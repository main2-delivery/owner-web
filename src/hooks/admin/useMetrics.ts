import { useEffect, useState } from 'react'
import { adminApi } from '../../api/admin/adminApi'
import { apiErrorMessage } from '../../utils/apiError'
import { METRIC_KEYS } from '../../constants/admin'
import type { Metric } from '../../types/admin'

const REFRESH_MS = 15_000 // 배포 Prometheus 수집 주기(15초)보다 자주 불러도 값이 안 바뀜

export interface MetricState {
  key: string
  metric: Metric | null
  error: string | null
}

// 모니터링 그래프 6개. 하나가 실패해도 나머지는 보이게 지표별로 따로 받음 (allSettled)
export function useMetrics(minutes: number) {
  const [states, setStates] = useState<MetricState[]>(() => METRIC_KEYS.map((key) => ({ key, metric: null, error: null })))

  useEffect(() => {
    let alive = true
    const load = () => {
      Promise.allSettled(METRIC_KEYS.map((key) => adminApi.metric(key, minutes))).then((results) => {
        if (!alive) return
        setStates(
          results.map((result, i) =>
            result.status === 'fulfilled'
              ? { key: METRIC_KEYS[i], metric: result.value, error: null }
              : { key: METRIC_KEYS[i], metric: null, error: apiErrorMessage(result.reason, '지표를 불러오지 못했어요') },
          ),
        )
      })
    }
    load()
    const timer = setInterval(load, REFRESH_MS)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [minutes])

  return states
}
