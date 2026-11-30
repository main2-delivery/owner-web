import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuth } from '../../hooks/auth/useAuth'

// 로그인한 업주만 안쪽 화면을 본다. 아니면 로그인 화면으로 보내고, 로그인 뒤 원래 주소로 돌아온다
export default function RequireAuth() {
  const { status } = useAuth()
  const location = useLocation()
  if (status === 'checking') return <div className="page center muted">로그인 정보를 확인하고 있어요</div>
  if (status === 'out') return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  return <Outlet />
}
