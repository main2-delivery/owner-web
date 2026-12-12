// 점주 웹 탭을 여러 개 열어도 음성·브라우저 알림은 한 탭(대표 탭)에서만 울리게 한다 (DUDU-96)
// Web Locks API: 같은 이름의 잠금은 한 탭만 가진다. 대표 탭을 닫으면 다른 탭이 이어받는다
// 지원하지 않는 브라우저는 모든 탭이 대표 (예전과 같음)
let leader = false
let started = false

export function startAlertLeader() {
  if (started) return
  started = true
  const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined
  if (!locks) {
    leader = true
    return
  }
  void locks.request('ddip-order-alert', () => {
    leader = true
    return new Promise<void>(() => {}) // 탭이 닫힐 때까지 잠금을 쥐고 있는다
  })
}

export const isAlertLeader = () => leader
