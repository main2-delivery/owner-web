import { client } from '../client'
import type { ApiResponse } from '../../types/common'
import type { OwnerLoginRequest, OwnerMe, OwnerSignupRequest } from '../../types/auth'

// owner-server OwnerAuthController (/api/owner/auth)
// 토큰은 응답 본문이 아니라 HttpOnly 쿠키(access_token, refresh_token)로 오고, 브라우저가 알아서 저장·전송한다
export const authApi = {
  signup: (req: OwnerSignupRequest) =>
    client.post<ApiResponse<{ ownerId: number }>>('/owner/auth/signup', req).then((r) => r.data.data),
  login: (req: OwnerLoginRequest) =>
    client.post<ApiResponse<{ ownerId: number }>>('/owner/auth/login', req).then((r) => r.data.data),
  refresh: () => client.post<ApiResponse<{ ownerId: number }>>('/owner/auth/refresh').then((r) => r.data.data),
  logout: () => client.post<ApiResponse<null>>('/owner/auth/logout').then(() => undefined),
  me: () => client.get<ApiResponse<OwnerMe>>('/owner/auth/me').then((r) => r.data.data),
}
