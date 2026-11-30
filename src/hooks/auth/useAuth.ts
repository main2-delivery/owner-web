import { useEffect } from 'react'
import { createMockStore, useMockStore } from '../../utils/mockStore'
import { authApi } from '../../api/auth/authApi'
import { setSessionExpiredHandler } from '../../api/client'
import { resetCurrentStore } from '../store/useCurrentStore'
import type { OwnerLoginRequest, OwnerMe } from '../../types/auth'

// checking: 앱을 열고 /me 로 로그인 여부를 확인하는 중 · in: 로그인됨 · out: 로그인 필요
type SessionStatus = 'checking' | 'in' | 'out'

interface Session {
  status: SessionStatus
  owner: OwnerMe | null
}

const session = createMockStore<Session>({ status: 'checking', owner: null })
let checked = false

const signOut = () => {
  resetCurrentStore()
  session.set({ status: 'out', owner: null })
}

// 재발급까지 실패하면(리프레시 만료·폐기) 로그인 화면으로 보낸다. RequireAuth 가 status 를 보고 이동
setSessionExpiredHandler(() => {
  if (session.get().status === 'in') signOut()
})

async function check() {
  try {
    session.set({ status: 'in', owner: await authApi.me() })
  } catch {
    session.set({ status: 'out', owner: null })
  }
}

export function useAuth() {
  useEffect(() => {
    if (checked) return
    checked = true
    void check()
  }, [])
  const state = useMockStore(session)
  return {
    ...state,
    login: async (req: OwnerLoginRequest) => {
      await authApi.login(req)
      session.set({ status: 'in', owner: await authApi.me() })
    },
    // 서버는 토큰이 이상해도 항상 200. 네트워크 오류여도 화면은 로그아웃 상태로 둔다
    logout: async () => {
      try {
        await authApi.logout()
      } finally {
        signOut()
      }
    },
  }
}
