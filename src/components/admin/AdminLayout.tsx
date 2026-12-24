import { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router'
import Modal from '../common/Modal'
import Button from '../common/Button'
import { logout, useAuth } from '../../hooks/auth/useAuth'

// 관리자 화면 틀 (DUDU-53). 업주 화면(OwnerLayout)과 같은 모양·색이지만 따로 둔 이유:
// OwnerLayout 은 들어가자마자 현재 가게를 불러오고 주문판 SSE 를 연결함 → 가게 없는 관리자 계정은 에러·목업이 뜸
// 여기선 가게·주문 관련은 아무것도 부르지 않음
const ADMIN_NAV = [
  { to: '/admin', label: '대시보드', icon: 'dashboard' },
  { to: '/admin/control', label: '관제', icon: 'control' },
  { to: '/admin/cooking', label: '조리 시간', icon: 'cooking' },
  { to: '/admin/logs', label: '행동 로그', icon: 'logs' },
  { to: '/admin/churn', label: '이탈 예측', icon: 'churn' },
  { to: '/admin/monitoring', label: '모니터링', icon: 'monitoring' },
] as const

function AdminIcon({ name }: { name: (typeof ADMIN_NAV)[number]['icon'] }) {
  const common = { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, 'aria-hidden': true }
  switch (name) {
    case 'monitoring':
      return (
        <svg {...common}>
          <path d="M3 12h4l3-7 4 14 3-7h4" />
        </svg>
      )
    case 'logs':
      return (
        <svg {...common}>
          <path d="M8 6h12M8 12h12M8 18h12" />
          <path d="M4 6h.01M4 12h.01M4 18h.01" />
        </svg>
      )
    case 'churn':
      return (
        <svg {...common}>
          <circle cx="9" cy="8" r="3.2" />
          <path d="M3.5 19c.6-3.2 2.8-5 5.5-5 1.4 0 2.6.4 3.6 1.2" />
          <path d="M16 13l5 5M21 13l-5 5" />
        </svg>
      )
    case 'cooking':
      return (
        <svg {...common}>
          <circle cx="12" cy="13" r="8" />
          <path d="M12 9v4l3 2M10 2h4" />
        </svg>
      )
    case 'control':
      return (
        <svg {...common}>
          <path d="M12 21s-6-5.5-6-10a6 6 0 0 1 12 0c0 4.5-6 10-6 10z" />
          <circle cx="12" cy="11" r="2.2" />
        </svg>
      )
    default:
      return (
        <svg {...common}>
          <path d="M4 13h6V4H4zM14 20h6v-9h-6zM14 4v4h6V4zM4 20h6v-4H4z" />
        </svg>
      )
  }
}

export default function AdminLayout() {
  const navigate = useNavigate()
  const { owner } = useAuth()
  const [showLogout, setShowLogout] = useState(false)

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-brand">
          <span className="logo-mark" aria-hidden="true">
            띱
          </span>
          <strong className="logo-text">띱 관리자</strong>
        </div>
        <div className="topbar-right">
          <span className="top-pill">{owner?.name}</span>
          <button className="top-pill ghost" onClick={() => setShowLogout(true)}>
            로그아웃
          </button>
        </div>
      </header>
      <div className="app-body">
        <nav className="rail">
          {ADMIN_NAV.map((item) => (
            // end: /admin 이 /admin/control 에서도 켜지지 않게
            <NavLink key={item.to} to={item.to} end className={({ isActive }) => `rail-item${isActive ? ' active' : ''}`}>
              <AdminIcon name={item.icon} />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="app-panel">
          <div className="app-main">
            <Outlet />
          </div>
        </div>
      </div>
      {showLogout && (
        <Modal>
          <h3>로그아웃할까요?</h3>
          <div className="modal-footer">
            <Button variant="secondary" onClick={() => setShowLogout(false)}>
              취소
            </Button>
            <Button onClick={() => void logout().finally(() => navigate('/login', { replace: true }))}>로그아웃</Button>
          </div>
        </Modal>
      )}
    </div>
  )
}
