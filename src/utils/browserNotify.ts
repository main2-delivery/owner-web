import { createMockStore } from './mockStore'

// 브라우저(OS) 알림 — Notification API (DUDU-96)
// 탭이 백그라운드일 때만 띄우고, 누르면 이 탭으로 돌아와 주문판을 연다
export type NotifyPermission = NotificationPermission | 'unsupported'

const supported = () => typeof window !== 'undefined' && 'Notification' in window

export const notifyPermission = createMockStore<NotifyPermission>(supported() ? Notification.permission : 'unsupported')

// 첫 진입 때 "알림 켜기" 클릭으로 권한 요청 (사용자 동작 안에서 불러야 허용 창이 확실히 뜬다)
export async function requestNotifyPermission() {
  if (!supported()) return
  if (Notification.permission === 'default') {
    try {
      await Notification.requestPermission()
    } catch {
      // 오래된 브라우저는 콜백 방식만 지원 → 무시
    }
  }
  notifyPermission.set(Notification.permission)
}

interface NotifyOptions {
  title: string
  body: string
  tag: string // 같은 tag 는 한 번만 (같은 주문 알림이 쌓이지 않게)
  onClick: () => void
}

// 탭이 보이는 중이면 띄우지 않는다 (팝업 + 음성으로 충분)
export function showBrowserNotification({ title, body, tag, onClick }: NotifyOptions) {
  if (!supported() || Notification.permission !== 'granted') return
  if (document.visibilityState !== 'hidden') return
  try {
    const n = new Notification(title, { body, tag, requireInteraction: true })
    n.onclick = () => {
      window.focus()
      onClick()
      n.close()
    }
  } catch {
    // 일부 모바일 브라우저는 new Notification 을 막음 → 팝업·음성만
  }
}
