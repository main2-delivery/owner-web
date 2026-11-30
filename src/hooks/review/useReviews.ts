import { useEffect } from 'react'
import { createMockStore, useMockStore } from '../../utils/mockStore'
import { reviewApi } from '../../api/review/reviewApi'
import { useStore } from '../store/useCurrentStore'
import type { Review } from '../../types/review'

// 리뷰 조회·답글은 owner-server(reviewApi)와 연동한다.
// 사진·별점 필터와 별점 통계를 화면에서 계산하려고, 가게 리뷰를 페이지 단위로 끝까지 불러온다
const PAGE_SIZE = 100
const MAX_PAGES = 10

const reviews = createMockStore<Review[]>([])
const loading = createMockStore(true)
let loadedKey: string | null = null

async function loadAll(storeId: number) {
  const all: Review[] = []
  for (let page = 0; page < MAX_PAGES; page++) {
    const res = await reviewApi.getReviews(storeId, { page, size: PAGE_SIZE })
    all.push(...res.reviews)
    if (!res.hasNext) break
  }
  return all
}

export function useReviews() {
  const { store } = useStore()
  const list = useMockStore(reviews)
  const isLoading = useMockStore(loading)

  useEffect(() => {
    const key = String(store.storeId)
    if (loadedKey === key) return
    loadedKey = key
    loading.set(true)
    loadAll(store.storeId)
      .then((data) => reviews.set(data))
      .catch(() => {
        loadedKey = null
      })
      .finally(() => loading.set(false))
  }, [store.storeId])

  const patch = (reviewId: number, next: Partial<Review>) =>
    reviews.set((prev) => prev.map((r) => (r.reviewId === reviewId ? { ...r, ...next } : r)))

  return {
    reviews: list,
    loading: isLoading,
    find: (reviewId: number) => list.find((r) => r.reviewId === reviewId),
    unansweredCount: list.filter((r) => r.reply == null).length,
    reply: async (reviewId: number, text: string) => {
      const saved = await reviewApi.putReply(reviewId, text)
      patch(reviewId, { reply: saved.reply, repliedAt: saved.repliedAt })
    },
    removeReply: async (reviewId: number) => {
      await reviewApi.deleteReply(reviewId)
      patch(reviewId, { reply: null, repliedAt: null })
    },
  }
}
