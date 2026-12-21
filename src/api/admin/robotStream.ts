import axios from 'axios'
import { authApi } from '../auth/authApi'
import type { RobotLocation } from '../../types/admin'

// 관리자 관제 실시간 로봇 위치 (SSE, DUDU-53): GET /api/owner/admin/robots/stream
//   connected      : 연결 직후 한 번 (본문 없음, 연결 확인용)
//   robot-location : 움직이는 로봇마다 1초에 한 번 (배달 서버 → Redis Pub/Sub → 업주 서버)
// 끊기면 주문 SSE(orderStream)와 같은 방식: 닫고 → 3초 뒤 로그인 확인(만료면 재발급) → 다시 연결
// (재연결 코드가 orderStream 과 같음 → 12/22 개편 때 공통 함수로 뺄 후보)
export interface RobotStreamHandlers {
  onLocation: (location: RobotLocation) => void
  onConnectionChange?: (connected: boolean) => void
}

const RETRY_MS = 3_000

// 구독을 시작하고, 끊는 함수를 돌려준다 (화면을 떠날 때 호출)
export function subscribeRobots(handlers: RobotStreamHandlers) {
  let source: EventSource | null = null
  let retryTimer: ReturnType<typeof setTimeout> | undefined
  let stopped = false

  const connect = () => {
    source = new EventSource('/api/owner/admin/robots/stream', { withCredentials: true })
    source.onopen = () => handlers.onConnectionChange?.(true)
    source.addEventListener('robot-location', (e) => {
      handlers.onLocation(JSON.parse((e as MessageEvent<string>).data) as RobotLocation)
    })
    source.onerror = () => {
      source?.close()
      handlers.onConnectionChange?.(false)
      scheduleReconnect()
    }
  }

  const ensureLoggedIn = async () => {
    try {
      await authApi.me()
    } catch (e) {
      if (axios.isAxiosError(e) && e.response?.status === 401 && e.response.data?.error?.code === 'AUTH_TOKEN_EXPIRED') {
        await authApi.refresh()
        return
      }
      throw e
    }
  }

  const scheduleReconnect = () => {
    if (stopped) return
    retryTimer = setTimeout(() => {
      ensureLoggedIn()
        .then(() => {
          if (!stopped) connect()
        })
        .catch((e) => {
          // 서버에 연결 자체가 안 되면 다시 시도. 로그인이 풀렸으면 멈춤 (다음 화면 요청에서 로그인 화면으로)
          if (axios.isAxiosError(e) && !e.response) scheduleReconnect()
        })
    }, RETRY_MS)
  }

  connect()
  return () => {
    stopped = true
    clearTimeout(retryTimer)
    source?.close()
  }
}
