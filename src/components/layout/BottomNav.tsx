import { NavLink } from 'react-router-dom'
import { ChartColumn, Compass, House, Plus, User } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

type Tab = { to: string; label: string; icon: LucideIcon; end?: boolean }

const LEFT: Tab[] = [
  { to: '/', label: '홈', icon: House, end: true },
  { to: '/explore', label: '탐색', icon: Compass },
]
const RIGHT: Tab[] = [
  { to: '/stats', label: '기록', icon: ChartColumn },
  { to: '/me', label: '프로필', icon: User },
]

function TabLink({ to, label, icon: Icon, end }: Tab) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        `flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium transition-colors ${
          isActive ? 'text-ink' : 'text-muted hover:text-ink'
        }`
      }
    >
      {({ isActive }) => (
        <>
          <Icon size={22} strokeWidth={isActive ? 2.4 : 1.8} />
          {label}
        </>
      )}
    </NavLink>
  )
}

export default function BottomNav() {
  return (
    <nav
      aria-label="하단 메뉴"
      className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-[480px] border-t border-line bg-paper/95 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:border-x"
    >
      <div className="flex items-center">
        {LEFT.map((t) => (
          <TabLink key={t.to} {...t} />
        ))}
        <div className="flex flex-1 justify-center">
          <NavLink
            to="/new"
            aria-label="기록하기"
            className="grid size-11 place-items-center rounded-2xl bg-ink text-paper shadow-sm transition-transform active:scale-95"
          >
            <Plus size={24} strokeWidth={2.4} />
          </NavLink>
        </div>
        {RIGHT.map((t) => (
          <TabLink key={t.to} {...t} />
        ))}
      </div>
    </nav>
  )
}
