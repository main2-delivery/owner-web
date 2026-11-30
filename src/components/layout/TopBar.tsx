import { MOCK_STORE } from '../../mocks/orders'
import { useCurrentStore } from '../../hooks/store/useCurrentStore'
import { useAuth } from '../../hooks/auth/useAuth'
import type { StoreStatus } from '../../types/store'

interface Props {
  isOpen: boolean
  onToggleOpen: () => void
  onLogout: () => void
}

const STATUS_LABEL: Record<StoreStatus, string> = {
  OPEN: '영업중',
  PREPARING: '준비중',
  PAUSED: '일시중지',
  CLOSED: '영업종료',
}

export default function TopBar({ isOpen, onToggleOpen, onLogout }: Props) {
  const { state, store } = useCurrentStore()
  const { owner } = useAuth()
  return (
    <header className="topbar">
      <div className="topbar-left">
        <span className="logo">띱</span>
        <strong>{state === 'loading' ? '…' : (store?.name ?? '가게 없음')}</strong>
        {store && (
          <button
            className={`open-chip ${isOpen ? 'on' : 'off'}`}
            onClick={onToggleOpen}
            title={isOpen ? '누르면 영업을 종료해요' : '누르면 영업을 시작해요'}
          >
            {STATUS_LABEL[store.status] ?? store.status}
          </button>
        )}
      </div>
      {/* 오늘 주문 수는 주문 API 연동(다음 단계) 전까지 목업 */}
      <div className="topbar-center">오늘 주문 {MOCK_STORE.todayOrderCount}건</div>
      <div className="topbar-right">
        <span className="muted">알림음 켜짐</span>
        <span>{owner ? `${owner.name} 사장님` : ''}</span>
        <button className="btn btn-secondary btn-sm" onClick={onLogout}>
          로그아웃
        </button>
      </div>
    </header>
  )
}
