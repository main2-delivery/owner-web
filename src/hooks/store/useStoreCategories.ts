import { useEffect, useState } from 'react'
import axios from 'axios'
import { storeApi } from '../../api/store/storeApi'
import { STORE_CATEGORIES } from '../../mocks/store'
import type { StoreCategory } from '../../types/store'

// 가게 카테고리 목록 (입점 신청용). owner-server GET /api/owner/categories
// 서버에 아예 연결되지 않을 때만 목업 목록을 쓴다. 서버가 빈 목록을 주면 그대로 빈 목록 (아직 카테고리 미등록)
export function useStoreCategories() {
  const [categories, setCategories] = useState<StoreCategory[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    storeApi
      .getCategories()
      .then(setCategories)
      .catch((e) => {
        if (axios.isAxiosError(e) && !e.response) {
          setCategories(STORE_CATEGORIES.map((c) => ({ categoryId: c.id, categoryName: c.name })))
        }
      })
      .finally(() => setLoading(false))
  }, [])

  return { categories, loading }
}
