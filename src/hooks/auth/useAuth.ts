import { authApi } from '../../api/auth/authApi'
import { setUnauthorizedHandler } from '../../api/client'
import { createMockStore, useMockStore } from '../../utils/mockStore'
import { resetCurrentStore } from '../store/useCurrentStore'
import type { OwnerLoginRequest, OwnerMe } from '../../types/auth'

// 로그인 상태. checking: 새로고침 직후 /me 로 확인 중 · in: 로그인됨 · out: 로그인 안 됨
export type AuthStatus = 'checking' | 'in' | 'out'

interface AuthState {
  status: AuthStatus
  owner: OwnerMe | null
}

const auth = createMockStore<AuthState>({ status: 'checking', owner: null })

// 다른 API 가 401 로 실패하면(재발급까지 실패) 로그아웃 상태로 바꾼다 → RequireAuth 가 로그인 화면으로 보냄
setUnauthorizedHandler(() => {
  if (auth.get().status === 'in') resetCurrentStore()
  auth.set({ status: 'out', owner: null })
})

// 새로고침해도 쿠키는 남아 있으므로 /me 로 로그인 여부를 확인한다 (만료면 client 가 재발급까지 시도)
export async function checkLogin() {
  try {
    const owner = await authApi.me()
    auth.set({ status: 'in', owner })
  } catch {
    auth.set({ status: 'out', owner: null })
  }
}

// 로그인한 뒤 처음 갈 화면: 관리자는 관리자 대시보드, 업주는 주문판 (DUDU-53)
export const homePath = (owner: OwnerMe) => (owner.admin ? '/admin' : '/orders')

export async function login(req: OwnerLoginRequest) {
  await authApi.login(req)
  resetCurrentStore() // 다른 계정으로 바꿔 로그인해도 이전 가게가 남지 않게
  const owner = await authApi.me()
  auth.set({ status: 'in', owner })
  return owner // 로그인 화면이 관리자인지 보고 갈 곳을 정함
}

export async function logout() {
  try {
    await authApi.logout() // 서버가 리프레시 토큰을 지우고 쿠키를 만료시킨다
  } finally {
    resetCurrentStore()
    auth.set({ status: 'out', owner: null })
  }
}

export function useAuth() {
  return useMockStore(auth)
}
