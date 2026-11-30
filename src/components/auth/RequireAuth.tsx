import { useEffect } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router'
import { checkLogin, useAuth } from '../../hooks/auth/useAuth'

// 로그인해야 들어갈 수 있는 화면을 감싼다. 로그인 안 했으면 로그인 화면으로 (보던 주소는 기억)
export default function RequireAuth() {
  const { status } = useAuth()
  const location = useLocation()

  useEffect(() => {
    if (status === 'checking') void checkLogin()
  }, [status])

  if (status === 'checking') return <div className="auth-checking muted">로그인 확인 중…</div>
  if (status === 'out') return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return <Outlet />
}
