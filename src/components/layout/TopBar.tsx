import { Link } from 'react-router'
import { useCurrentStore } from '../../hooks/store/useCurrentStore'
import { useAuth } from '../../hooks/auth/useAuth'
import AlertControls from './AlertControls'
import SimulationSpeedBadge from './SimulationSpeedBadge'

interface Props {
  isOpen: boolean
  onToggleOpen: () => void
  onLogout: () => void
}

// 얇은 상단 바: 로고 · 영업 상태 / 가게 이름 · 로그아웃
export default function TopBar({ isOpen, onToggleOpen, onLogout }: Props) {
  const { source, store } = useCurrentStore()
  const { owner } = useAuth()
  return (
    <header className="topbar">
      <div className="topbar-brand">
        <span className="logo-mark" aria-hidden="true">
          띱
        </span>
        <strong className="logo-text">띱 사장님</strong>
      </div>
      <button className={`top-pill open-pill ${isOpen ? 'on' : 'off'}`} onClick={onToggleOpen} title="눌러서 영업 상태 바꾸기">
        <span className="dot" aria-hidden="true" />
        {isOpen ? '영업중' : '준비중'}
      </button>
      {/* 임시 휴무 중이면 영업 상태와 상관없이 고객 앱에서 주문을 받지 않는다 (DUDU-98) */}
      {store.activeClosure && (
        <Link to="/store/hours" className="top-pill closure-pill" title={`${store.activeClosure.reason} · 누르면 영업시간 화면으로`}>
          임시 휴무 중 · ~{store.activeClosure.endAt.slice(5, 16).replace('-', '.').replace('T', ' ')}
        </Link>
      )}
      <div className="topbar-right">
        {/* 시연 배속 표시 (DUDU-58): 관리자가 켜면 "×20 시연 중" */}
        <SimulationSpeedBadge />
        {/* 알림음 켜기·끄기, 볼륨, 다른 화면에서 새 주문 바로가기 (DUDU-96) */}
        <AlertControls />
        <span className="top-pill" title={source === 'mock' ? 'owner-server 에 연결하지 못해 목업 가게를 보여 주고 있어요' : undefined}>
          {source === 'loading' ? '…' : store.name}
          {source === 'mock' && <span className="muted"> · 목업</span>}
        </span>
        {/* 가게도 있는 관리자 계정이면 관리자 화면으로 (DUDU-53) */}
        {owner?.admin && (
          <Link to="/admin" className="top-pill">
            관리자 화면
          </Link>
        )}
        <button className="top-pill ghost" onClick={onLogout}>
          로그아웃
        </button>
      </div>
    </header>
  )
}
