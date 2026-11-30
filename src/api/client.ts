import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios'
import type { ApiResponse } from '../types/common'

// 모든 API 호출은 이 인스턴스를 쓴다. /api 는 vite 프록시가 owner-server로 넘긴다.
// 로그인 토큰은 HttpOnly 쿠키라 JS로 읽지 않고, 브라우저가 요청마다 실어 보낸다 (docs/auth.md)
export const client = axios.create({
  baseURL: '/api',
  timeout: 10_000,
  withCredentials: true,
})

// 재발급도 실패해서 다시 로그인해야 할 때 부른다 (useAuth 가 등록)
let onSessionExpired: () => void = () => {}
export const setSessionExpiredHandler = (handler: () => void) => {
  onSessionExpired = handler
}

// 액세스 토큰(30분)이 만료되면 리프레시 쿠키로 새로 받고 원래 요청을 다시 보낸다.
// 여러 요청이 동시에 만료돼도 재발급은 한 번만 (리프레시 토큰은 한 번 쓰면 폐기되므로)
let refreshing: Promise<void> | null = null
const refresh = () => {
  refreshing ??= client
    .post('/owner/auth/refresh', null, { skipAuthRetry: true })
    .then(() => undefined)
    .finally(() => {
      refreshing = null
    })
  return refreshing
}

declare module 'axios' {
  interface AxiosRequestConfig {
    skipAuthRetry?: boolean // 로그인·재발급 요청 자체는 재시도하지 않는다
    retried?: boolean
  }
}

// AUTH_TOKEN_EXPIRED 만 보지 않는 이유: 액세스 쿠키 Max-Age 가 토큰 수명(30분)과 같아서, 만료되면 브라우저가
// 쿠키를 먼저 지운다. 그러면 서버는 토큰이 없다고 보고 COMMON_UNAUTHORIZED 를 준다. 그래서 첫 401 은 무엇이든 한 번 재발급해 본다
client.interceptors.response.use(undefined, async (error: AxiosError<ApiResponse<unknown>>) => {
  const config = error.config as InternalAxiosRequestConfig | undefined
  if (error.response?.status !== 401 || !config || config.skipAuthRetry) throw error

  if (!config.retried) {
    try {
      await refresh()
    } catch {
      onSessionExpired()
      throw error
    }
    config.retried = true
    return client(config)
  }
  // 재발급하고 다시 보냈는데도 401
  onSessionExpired()
  throw error
})
