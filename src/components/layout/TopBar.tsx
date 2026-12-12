import { useCurrentStore } from '../../hooks/store/useCurrentStore'

interface Props {
  isOpen: boolean
  onToggleOpen: () => void
  onLogout: () => void
}

// 얇은 상단 바: 로고 · 영업 상태 / 가게 이름 · 로그아웃
export default function TopBar({ isOpen, onToggleOpen, onLogout }: Props) {
  const { source, store } = useCurrentStore()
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
      <div className="topbar-right">
        <span className="top-pill" title={source === 'mock' ? 'owner-server 에 연결하지 못해 목업 가게를 보여 주고 있어요' : undefined}>
          {source === 'loading' ? '…' : store.name}
          {source === 'mock' && <span className="muted"> · 목업</span>}
        </span>
        <button className="top-pill ghost" onClick={onLogout}>
          로그아웃
        </button>
      </div>
    </header>
  )
}
