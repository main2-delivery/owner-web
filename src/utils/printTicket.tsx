import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import OrderTicket from '../components/order/OrderTicket'
import type { Order } from '../types/order'

// 주문표 한 장 인쇄 (DUDU-97)
// body 바로 아래 인쇄 전용 영역에 주문표를 그리고 window.print() → 인쇄창이 닫히면 영역을 지운다
// 인쇄 중에만 body에 printing-ticket 을 붙여, @media print 에서 앱 화면을 숨긴다 (order-ticket.css)
export function printTicket(order: Order, storeName: string) {
  const host = document.createElement('div')
  host.className = 'print-host'
  document.body.appendChild(host)
  document.body.classList.add('printing-ticket')

  const root = createRoot(host)
  // 인쇄창이 뜨기 전에 주문표가 화면에 다 그려져 있어야 해서 동기로 그린다
  flushSync(() => root.render(<OrderTicket order={order} storeName={storeName} />))

  const cleanup = () => {
    window.removeEventListener('afterprint', cleanup)
    document.body.classList.remove('printing-ticket')
    root.unmount()
    host.remove()
  }
  window.addEventListener('afterprint', cleanup)
  window.print()
}
