import { useCallback, useEffect, useState } from 'react'
import { apiErrorMessage } from '../../utils/apiError'

interface Page<T> {
  items: T[]
  nextCursor: number | null
}

// 최신순 커서 목록 (입고·발주서). key(조건)가 바뀌거나 version 이 오르면 처음부터, "더 보기"는 nextCursor 로 이어 받는다.
// enabled 가 false 면(목업·미가입) 부르지 않는다
export function useCursorList<T>(
  fetchPage: (before?: number) => Promise<Page<T>>,
  key: string,
  enabled: boolean,
  version = 0,
  errorText = '목록을 불러오지 못했어요',
) {
  const [items, setItems] = useState<T[]>([])
  const [cursor, setCursor] = useState<number | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!enabled) return
    let alive = true
    setLoading(true)
    setError(null)
    fetchPage()
      .then((page) => {
        if (!alive) return
        setItems(page.items)
        setCursor(page.nextCursor)
      })
      .catch((e) => alive && setError(apiErrorMessage(e, errorText)))
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
    // fetchPage 는 매번 새로 만들어지므로 조건(key)으로만 다시 부른다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, key, version])

  const loadMore = useCallback(async () => {
    if (cursor == null || loading) return
    setLoading(true)
    try {
      const page = await fetchPage(cursor)
      setItems((prev) => [...prev, ...page.items])
      setCursor(page.nextCursor)
    } catch (e) {
      setError(apiErrorMessage(e, errorText))
    } finally {
      setLoading(false)
    }
  }, [cursor, loading, fetchPage, errorText])

  return { items, hasMore: cursor != null, loading, error, loadMore }
}
