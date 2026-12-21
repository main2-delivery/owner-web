import { useEffect, useRef, useState } from 'react'
import { adminApi } from '../../api/admin/adminApi'
import { apiErrorMessage } from '../../utils/apiError'
import type { ActivityLog, DateRange } from '../../types/admin'

const PAGE_SIZE = 50

export interface ActivityLogFilter extends DateRange {
  userId: string // 비어 있으면 전체 고객
  type: string // 비어 있으면 모든 행동
}

interface Cursor {
  time: string
  id: number
}

// 행동 로그 목록 (DUDU-53). 커서 방식 "더 보기": 받은 마지막 줄의 (시각, id) 를 다음 요청에 넘김
// 조건이 바뀌면 처음부터 다시. 조건을 빨리 바꿔서 이전 요청 응답이 늦게 와도 섞이지 않게 요청 번호로 거름
export function useActivityLogs(filter: ActivityLogFilter) {
  const [logs, setLogs] = useState<ActivityLog[]>([])
  const [cursor, setCursor] = useState<Cursor | null>(null)
  const [hasNext, setHasNext] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const requestRef = useRef(0)

  const load = (after: Cursor | null) => {
    const requestId = ++requestRef.current
    const userId = Number(filter.userId)
    setLoading(true)
    adminApi
      .activityLogs({
        from: filter.from,
        to: filter.to,
        userId: filter.userId !== '' && Number.isInteger(userId) ? userId : undefined,
        type: filter.type || undefined,
        cursorTime: after?.time,
        cursorId: after?.id,
        limit: PAGE_SIZE,
      })
      .then((page) => {
        if (requestId !== requestRef.current) return
        setLogs((prev) => (after ? [...prev, ...page.logs] : page.logs))
        setCursor(page.nextCursorTime && page.nextCursorId != null ? { time: page.nextCursorTime, id: page.nextCursorId } : null)
        setHasNext(page.hasNext)
        setError(null)
      })
      .catch((e) => {
        if (requestId === requestRef.current) setError(apiErrorMessage(e, '행동 로그를 불러오지 못했어요'))
      })
      .finally(() => {
        if (requestId === requestRef.current) setLoading(false)
      })
  }

  useEffect(() => {
    setLogs([])
    setHasNext(false)
    load(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 조건 값이 바뀔 때만 처음부터 다시
  }, [filter.from, filter.to, filter.userId, filter.type])

  const loadMore = () => {
    if (cursor && !loading) load(cursor)
  }

  return { logs, hasNext, loading, error, loadMore }
}
