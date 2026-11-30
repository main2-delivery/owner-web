import { useCallback, useState } from 'react'
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router'
import TopBar from './TopBar'
import NavBar from './NavBar'
import LogoutModal from './LogoutModal'
import Button from '../common/Button'
import Toast from '../common/Toast'
import { StoreOpenContext } from '../../hooks/store/useStoreOpen'
import { useCurrentStore } from '../../hooks/store/useCurrentStore'
import { useAuth } from '../../hooks/auth/useAuth'
import { storeApi } from '../../api/store/storeApi'
import { apiErrorMessage } from '../../utils/apiError'

const APPLY_PATH = '/store/apply'

// 로그인 후 모든 화면의 틀: 상단 바 + 내비 바 + 화면 내용.
// 가게를 다 불러온 뒤에만 화면을 그린다. 가게가 없으면 입점 신청 화면만 열어 둔다
export default function OwnerLayout() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const { logout } = useAuth()
  const { state, store, setStore, reload } = useCurrentStore()
  const [showLogout, setShowLogout] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const closeToast = useCallback(() => setToast(null), [])

  // 상단 바·주문판의 영업 켜기/끄기. 끄면 CLOSED(영업 종료)로 바꾼다
  const isOpen = store?.status === 'OPEN'
  const setIsOpen = async (open: boolean) => {
    if (!store) return
    try {
      const saved = await storeApi.changeStatus(store.storeId, open ? 'OPEN' : 'CLOSED')
      setStore({ ...store, status: saved.status })
    } catch (e) {
      setToast(apiErrorMessage(e, '영업 상태를 바꾸지 못했어요'))
    }
  }

  const content = (() => {
    if (state === 'loading') return <div className="page center muted">가게 정보를 불러오는 중이에요</div>
    if (state === 'error')
      return (
        <div className="page center">
          <p className="muted">가게 정보를 불러오지 못했어요. owner-server 가 켜져 있는지 확인해 주세요</p>
          <Button variant="secondary" onClick={() => void reload()}>
            다시 불러오기
          </Button>
        </div>
      )
    if (state === 'none' && pathname !== APPLY_PATH) return <Navigate to={APPLY_PATH} replace />
    return <Outlet />
  })()

  return (
    <StoreOpenContext value={{ isOpen, setIsOpen }}>
      <div className="app-shell">
        <TopBar isOpen={isOpen} onToggleOpen={() => void setIsOpen(!isOpen)} onLogout={() => setShowLogout(true)} />
        <NavBar />
        <div className="app-main">{content}</div>
        {showLogout && (
          <LogoutModal
            onCancel={() => setShowLogout(false)}
            onConfirm={async () => {
              await logout()
              navigate('/login', { replace: true })
            }}
          />
        )}
        {toast && <Toast message={toast} onClose={closeToast} />}
      </div>
    </StoreOpenContext>
  )
}
