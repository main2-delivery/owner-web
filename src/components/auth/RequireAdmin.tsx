import { Navigate, Outlet } from 'react-router'
import { useAuth } from '../../hooks/auth/useAuth'

// 관리자 화면(/admin/**)을 감싼다. RequireAuth 안쪽이라 여기 오면 이미 로그인된 상태
// 관리자가 아니면 주문판으로. 화면 표시용 가드일 뿐, 실제 데이터는 서버가 요청마다 막음(403)
export default function RequireAdmin() {
  const { owner } = useAuth()
  if (!owner?.admin) return <Navigate to="/orders" replace />
  return <Outlet />
}
