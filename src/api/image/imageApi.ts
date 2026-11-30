import { client } from '../client'
import type { ApiResponse } from '../../types/common'

// owner-server ImageController (POST /api/owner/images, multipart 필드 file)
// 돌려받은 imageUrl 을 가게 logoUrl · 메뉴 imageUrl 에 그대로 넣는다
export const imageApi = {
  upload: (file: File) => {
    const form = new FormData()
    form.append('file', file)
    return client
      .post<ApiResponse<{ imageUrl: string }>>('/owner/images', form, { timeout: 30_000 })
      .then((r) => r.data.data.imageUrl)
  },
}
