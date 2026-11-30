import axios from 'axios'
import { authApi } from '../auth/authApi'
import type { OrderStatusResponse, OwnerOrderResponse } from './orderApi'

// owner-server 실시간 주문 구독 (SSE, DUDU-34): GET /api/owner/stores/{storeId}/orders/stream
// 로그인 쿠키(HttpOnly access_token)를 브라우저가 자동으로 실어 보낸다. EventSource 는 헤더를 못 넣어서
// 테스트 헤더 시절에는 쓸 수 없었고, 쿠키 로그인(#32) 이후에 쓸 수 있게 됐다
//   active-orders : 연결(재연결) 직후 진행 중 주문 전체 → 끊긴 사이 놓친 주문이 없게
//   new-order     : 새 주문 한 장
//   order-status  : 접수·거절·조리 완료·고객 취소 { orderId, status, cookingMinutes, reason }
export interface OrderStreamHandlers {
  onActiveOrders: (orders: OwnerOrderResponse[]) => void
  onNewOrder: (order: OwnerOrderResponse) => void
  onOrderStatus: (event: OrderStatusResponse) => void
  onConnectionChange?: (connected: boolean) => void
}

const RETRY_MS = 3_000

// 구독을 시작하고, 끊는 함수를 돌려준다 (화면을 떠날 때 호출)
export function subscribeOrders(storeId: number, handlers: OrderStreamHandlers) {
  let source: EventSource | null = null
  let retryTimer: ReturnType<typeof setTimeout> | undefined
  let stopped = false

  const listen = <T,>(name: string, handle: (data: T) => void) =>
    source?.addEventListener(name, (e) => handle(JSON.parse((e as MessageEvent<string>).data) as T))

  const connect = () => {
    source = new EventSource(`/api/owner/stores/${storeId}/orders/stream`, { withCredentials: true })
    source.onopen = () => handlers.onConnectionChange?.(true)
    listen<OwnerOrderResponse[]>('active-orders', handlers.onActiveOrders)
    listen<OwnerOrderResponse>('new-order', handlers.onNewOrder)
    listen<OrderStatusResponse>('order-status', handlers.onOrderStatus)

    // 끊김: 네트워크·서버 재시작·액세스 토큰 만료(401) 모두 여기로 온다.
    // EventSource 는 401 같은 이유를 알려 주지 않으므로 직접 닫고, axios 로 로그인 상태를 확인한 뒤 다시 연결한다
    // (만료면 axios 인터셉터가 재발급, 재발급도 실패하면 로그인 화면으로 보낸다)
    source.onerror = () => {
      source?.close()
      handlers.onConnectionChange?.(false)
      scheduleReconnect()
    }
  }

  // 다시 연결하기 전에 로그인 상태 확인. /auth/me 는 axios 인터셉터가 자동 재발급을 하지 않는 주소라서
  // 액세스 토큰 만료(AUTH_TOKEN_EXPIRED)면 여기서 직접 재발급한 뒤 연결한다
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
          // 서버에 아예 연결이 안 되면 다시 시도. 재발급까지 실패(로그인이 풀림)하면 멈추고, 다음 화면 요청에서 로그인 화면으로 간다
          if (axios.isAxiosError(e) && !e.response) scheduleReconnect()
          else handlers.onConnectionChange?.(false)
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
