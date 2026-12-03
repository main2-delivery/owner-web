import { useCurrentStore } from '../../hooks/store/useCurrentStore'
import { useTodaySummary } from '../../hooks/sales/useTodaySummary'
import { useAuth } from '../../hooks/auth/useAuth'
import AlertControls from './AlertControls'

interface Props {
  isOpen: boolean
  onToggleOpen: () => void
  onLogout: () => void
}

export default function TopBar({ isOpen, onToggleOpen, onLogout }: Props) {
  const { source, store } = useCurrentStore()
  const { owner } = useAuth()
  // 오늘 주문 수는 오늘 요약 API(1분마다 새로고침)의 orderCount
  const { summary } = useTodaySummary()
  return (
    <header className="topbar">
      <div className="topbar-left">
        <span className="logo">띱</span>
        <strong>{source === 'loading' ? '…' : store.name}</strong>
        {source === 'mock' && (
          <span className="muted" title="owner-server 에 연결하지 못해 목업 가게를 보여 주고 있어요">
            목업
          </span>
        )}
        <button className={`open-chip ${isOpen ? 'on' : 'off'}`} onClick={onToggleOpen}>
          {isOpen ? '영업중' : '준비중'}
        </button>
      </div>
      <div className="topbar-center">오늘 주문 {summary ? summary.orderCount : '…'}건</div>
      <div className="topbar-right">
        <AlertControls />
        <span>{owner ? `${owner.name} 사장님` : ''}</span>
        <button className="btn btn-secondary btn-sm" onClick={onLogout}>
          로그아웃
        </button>
      </div>
    </header>
  )
}
