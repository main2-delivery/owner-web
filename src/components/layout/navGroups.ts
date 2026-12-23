import { useLocation } from 'react-router'

// 메뉴를 3묶음으로 나눈다: 위쪽 큰 탭(묶음) + 왼쪽 사이드 메뉴(묶음 안 화면)
// 주문 접수 묶음은 주문판이 왼쪽에 상태별 개수를 직접 그려서 사이드 메뉴가 없다
export interface NavItem {
  to: string
  label: string
}

export interface NavGroup {
  key: 'orders' | 'store' | 'inventory'
  label: string
  to: string // 위쪽 탭을 누르면 가는 첫 화면
  items: NavItem[]
  // 이 묶음에 속하는 주소인지 (사이드 메뉴에 없는 /menus/new, /reviews/3 같은 하위 화면 포함)
  match: (path: string) => boolean
}

export const NAV_GROUPS: NavGroup[] = [
  {
    key: 'orders',
    label: '주문 접수',
    to: '/orders',
    items: [],
    match: (p) => p.startsWith('/orders'),
  },
  {
    key: 'store',
    label: '매장 관리',
    to: '/sales',
    items: [
      { to: '/sales', label: '오늘 요약' },
      { to: '/sales/orders', label: '매출·주문 내역' },
      { to: '/menus', label: '메뉴 관리' },
      { to: '/reviews', label: '리뷰' },
      { to: '/store', label: '가게 정보' },
      { to: '/store/hours', label: '영업시간·휴무' },
    ],
    match: (p) => ['/sales', '/menus', '/reviews', '/store'].some((s) => p.startsWith(s)),
  },
  {
    key: 'inventory',
    label: '재고·발주',
    to: '/inventory',
    items: [
      { to: '/inventory', label: '재고 현황' },
      { to: '/inventory/recipes', label: '레시피' },
      { to: '/inventory/purchase', label: '발주 제안' },
      { to: '/inventory/orders', label: '발주서' },
      { to: '/inventory/inbounds', label: '입고 내역' },
      { to: '/inventory/suppliers', label: '거래처' },
      { to: '/inventory/stocktake', label: '재고 실사' },
      { to: '/inventory/ledger', label: '재고 원장' },
    ],
    match: (p) => p.startsWith('/inventory'),
  },
]

export function useCurrentGroup() {
  const { pathname } = useLocation()
  return NAV_GROUPS.find((g) => g.match(pathname)) ?? NAV_GROUPS[0]
}
