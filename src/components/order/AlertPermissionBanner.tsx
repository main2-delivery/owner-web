import { useState } from 'react'
import Banner from '../layout/Banner'
import { useMockStore } from '../../utils/mockStore'
import { soundBlocked, unlockSound } from '../../utils/orderSound'
import { notifyPermission, requestNotifyPermission } from '../../utils/browserNotify'

// 첫 진입 때 "알림 켜기" 띠 (DUDU-96 R1·R4)
// 한 번 누르면 ① 소리 잠금 해제(자동 재생 정책) ② 브라우저 알림 권한 요청을 함께 한다
// 이미 허용·차단을 골랐고 소리도 막히지 않았으면 보이지 않는다
export default function AlertPermissionBanner() {
  const permission = useMockStore(notifyPermission)
  const blocked = useMockStore(soundBlocked)
  const [dismissed, setDismissed] = useState(false)

  const needsPermission = permission === 'default'
  if (dismissed || (!needsPermission && !blocked)) return null

  return (
    <Banner
      tone="warning"
      message={
        needsPermission
          ? '새 주문을 놓치지 않게 알림을 켜 주세요 (알림음 + 다른 탭에 있을 때 브라우저 알림)'
          : '브라우저가 알림음을 막았어요. 한 번 눌러 알림음을 켜 주세요'
      }
      actionLabel="알림 켜기"
      onAction={() => {
        void unlockSound()
        void requestNotifyPermission().finally(() => setDismissed(true))
      }}
    />
  )
}
