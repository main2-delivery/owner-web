import { client } from '../client'
import type { ApiResponse } from '../../types/common'
import type { OwnerLoginRequest, OwnerMe, OwnerSignupRequest } from '../../types/auth'

// owner-server OwnerAuthController (/api/owner/auth). 토큰은 Set-Cookie 로만 오간다
// 로그인·가입은 401·409 가 "입력이 틀림"이라 재발급 재시도를 하지 않는다
export const authApi = {
  signup: (req: OwnerSignupRequest) =>
    client
      .post<ApiResponse<{ ownerId: number }>>('/owner/auth/signup', req, { skipAuthRetry: true })
      .then((r) => r.data.data),
  login: (req: OwnerLoginRequest) =>
    client
      .post<ApiResponse<{ ownerId: number }>>('/owner/auth/login', req, { skipAuthRetry: true })
      .then((r) => r.data.data),
  logout: () => client.post('/owner/auth/logout', null, { skipAuthRetry: true }),
  // 앱을 열 때 로그인 상태 확인용. 만료면 인터셉터가 한 번 재발급해 본다
  me: () => client.get<ApiResponse<OwnerMe>>('/owner/auth/me').then((r) => r.data.data),
}
