import { useEffect, useSyncExternalStore } from 'react'
import { simulationApi } from '../../api/simulation/simulationApi'

// 시연 배속 (DUDU-58): 화면 여러 곳(상단 표시·조리 카운트다운·관리자 카드)이 같은 값을 쓰게 한 곳에 보관
// 서버 값이 바뀌어도 1분 안에 따라감 (서버들도 1분마다 다시 읽음). 서버에 못 붙으면 1 (실제 속도)
const REFRESH_MS = 60_000

let speed = 1
const listeners = new Set<() => void>()
let users = 0
let timer: ReturnType<typeof setInterval> | null = null

export function setSimulationSpeed(next: number) {
  if (next === speed) return
  speed = next
  listeners.forEach((listener) => listener())
}

function refresh() {
  simulationApi
    .get()
    .then(setSimulationSpeed)
    .catch(() => setSimulationSpeed(1))
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useSimulationSpeed() {
  useEffect(() => {
    users += 1
    if (users === 1) {
      refresh()
      timer = setInterval(refresh, REFRESH_MS)
    }
    return () => {
      users -= 1
      if (users === 0 && timer) {
        clearInterval(timer)
        timer = null
      }
    }
  }, [])
  return useSyncExternalStore(subscribe, () => speed)
}
