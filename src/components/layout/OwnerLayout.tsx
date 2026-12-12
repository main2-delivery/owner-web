import { useCallback, useState } from 'react'
import { Outlet, useNavigate } from 'react-router'
import TopBar from './TopBar'
import NavBar, { SideNav } from './NavBar'
import LogoutModal from './LogoutModal'
import Toast from '../common/Toast'
import { StoreOpenContext } from '../../hooks/store/useStoreOpen'
import { useCurrentStore } from '../../hooks/store/useCurrentStore'
import { storeApi } from '../../api/store/storeApi'
import { apiErrorMessage } from '../../utils/apiError'
import { logout } from '../../hooks/auth/useAuth'

// 로그인 후 모든 화면의 틀: 얇은 상단 바 + 왼쪽 아이콘 메뉴 + 흰 화면(위쪽 작은 탭 + 내용)
// 영업중/준비중은 가게의 실제 영업 상태(OPEN·PREPARING)를 쓰고, 바꾸면 owner-server 에 저장한다 (DUDU-18)
export default function OwnerLayout() {
  const navigate = useNavigate()
  const { source, store, setStore } = useCurrentStore()
  const [mockOpen, setMockOpen] = useState(true)
  const [showLogout, setShowLogout] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const closeToast = useCallback(() => setToast(null), [])

  const isOpen = source === 'api' ? store.status === 'OPEN' : mockOpen
  const setIsOpen = (open: boolean) => {
    if (source !== 'api') return setMockOpen(open)
    storeApi
      .changeStatus(store.storeId, open ? 'OPEN' : 'PREPARING')
      .then((saved) => {
        setStore({ ...store, status: saved.status })
        setToast(open ? '영업을 시작했어요. 이제 새 주문을 받아요' : '준비중으로 바꿨어요. 새 주문을 받지 않아요')
      })
      .catch((e) => setToast(apiErrorMessage(e, '영업 상태를 바꾸지 못했어요')))
  }

  return (
    <StoreOpenContext value={{ isOpen, setIsOpen }}>
      <div className="app-shell">
        <TopBar isOpen={isOpen} onToggleOpen={() => setIsOpen(!isOpen)} onLogout={() => setShowLogout(true)} />
        <div className="app-body">
          <NavBar />
          <div className="app-panel">
            <SideNav />
            <div className="app-main">
              <Outlet />
            </div>
          </div>
        </div>
        {showLogout && <LogoutModal onCancel={() => setShowLogout(false)} onConfirm={() => void logout().finally(() => navigate('/login', { replace: true }))} />}
        {toast && <Toast message={toast} onClose={closeToast} />}
      </div>
    </StoreOpenContext>
  )
}
