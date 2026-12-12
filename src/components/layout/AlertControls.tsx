import { Link, useLocation } from 'react-router'
import { useMockStore } from '../../utils/mockStore'
import { alertSettings, playSound } from '../../utils/orderSound'
import { notifyPermission } from '../../utils/browserNotify'
import { useOrderBoard } from '../../hooks/order/useOrderBoard'

// 상단 바 알림 설정 (DUDU-96 R6): 알림음 켜기·끄기, 볼륨. 이 브라우저(localStorage)에 기억
// 주문판이 아닌 화면에서 접수 대기 주문이 있으면 "새 주문 N건" 으로 바로 이동
export default function AlertControls() {
  const settings = useMockStore(alertSettings)
  const permission = useMockStore(notifyPermission)
  const { pendingOrders } = useOrderBoard()
  const { pathname } = useLocation()

  return (
    <div className="alert-controls">
      {pathname !== '/orders' && pendingOrders.length > 0 && (
        <Link className="alert-new" to="/orders">
          새 주문 {pendingOrders.length}건 · 주문판으로
        </Link>
      )}
      <button
        type="button"
        className={`alert-toggle ${settings.enabled ? 'on' : 'off'}`}
        onClick={() => alertSettings.set({ ...settings, enabled: !settings.enabled })}
        title={permission === 'denied' ? '브라우저 알림이 차단돼 있어요. 브라우저 설정에서 허용해 주세요' : undefined}
      >
        {settings.enabled ? '🔔 알림음 켜짐' : '🔕 알림음 꺼짐'}
      </button>
      <input
        type="range"
        className="alert-volume"
        min={0}
        max={100}
        step={10}
        value={settings.volume}
        disabled={!settings.enabled}
        aria-label="알림음 볼륨"
        title={`볼륨 ${settings.volume}%`}
        onChange={(e) => alertSettings.set({ ...settings, volume: Number(e.target.value) })}
        onPointerUp={() => void playSound('new-order')} // 놓으면 바뀐 볼륨으로 한 번 들려준다
      />
    </div>
  )
}
