import { NavLink, useLocation } from 'react-router'
import { useCurrentGroup, NAV_GROUPS, type NavGroup } from './navGroups'

// 묶음별 아이콘 (선 아이콘, 글자색을 따라감)
function GroupIcon({ group }: { group: NavGroup['key'] }) {
  const common = { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, 'aria-hidden': true }
  switch (group) {
    case 'orders':
      return (
        <svg {...common}>
          <path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" />
          <path d="M9 8h6M9 12h6" />
        </svg>
      )
    case 'store':
      return (
        <svg {...common}>
          <path d="M4 10l1.5-5h13L20 10" />
          <path d="M4 10h16v10H4z" />
          <path d="M10 20v-5h4v5" />
        </svg>
      )
    default:
      return (
        <svg {...common}>
          <path d="M3 8l9-5 9 5-9 5z" />
          <path d="M3 8v8l9 5 9-5V8" />
        </svg>
      )
  }
}

// 왼쪽 좁은 아이콘 메뉴 (배민 주문접수처럼 아이콘 + 작은 글자)
export default function NavBar() {
  const current = useCurrentGroup()
  return (
    <nav className="rail">
      {NAV_GROUPS.map((g) => (
        <NavLink key={g.key} to={g.to} className={`rail-item${g.key === current.key ? ' active' : ''}`}>
          <GroupIcon group={g.key} />
          <span>{g.label}</span>
        </NavLink>
      ))}
    </nav>
  )
}

// 흰 화면 위쪽의 작은 탭 (묶음 안 화면들). 하위 화면(/menus/new 등)에서도 부모 탭이 켜지게 가장 길게 맞는 항목을 고른다
export function SideNav() {
  const group = useCurrentGroup()
  const { pathname } = useLocation()
  if (group.items.length === 0) return null
  const activeTo = group.items
    .filter((i) => pathname === i.to || pathname.startsWith(`${i.to}/`))
    .sort((a, b) => b.to.length - a.to.length)[0]?.to
  return (
    <nav className="sub-tabs">
      {group.items.map((i) => (
        <NavLink key={i.to} to={i.to} end className={`sub-tab${i.to === activeTo ? ' active' : ''}`}>
          {i.label}
        </NavLink>
      ))}
    </nav>
  )
}
