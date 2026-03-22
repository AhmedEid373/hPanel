import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard, Users, Settings, LogOut, Mail,
  FolderOpen, TerminalSquare, BarChart2, Package, ShieldCheck,
  Gamepad2, Globe, SlidersHorizontal, LayoutGrid
} from 'lucide-react'
import { useAuthStore } from '../../store/authStore'
import { useAuth } from '../../hooks/useAuth'
import { clsx } from 'clsx'

const navItems = [
  { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/stats', icon: BarChart2, label: 'İstatistikler', adminOnly: true },
  { to: '/files', icon: FolderOpen, label: 'Dosyalar', adminOnly: true },
  { to: '/terminal', icon: TerminalSquare, label: 'Terminal', adminOnly: true },
  { to: '/websites', icon: LayoutGrid, label: 'Web Siteleri', adminOnly: true },
  { to: '/dns', icon: Globe, label: 'DNS Yönetimi', adminOnly: true },
  { to: '/game', icon: Gamepad2, label: 'Game Servers', adminOnly: true },
  { to: '/software', icon: Package, label: 'Yazılımlar', adminOnly: true },
  { to: '/security', icon: ShieldCheck, label: 'Güvenlik', adminOnly: true },
  { to: '/mail', icon: Mail, label: 'E-Posta', adminOnly: true },
  { to: '/users', icon: Users, label: 'Kullanıcılar', adminOnly: true },
  { to: '/settings', icon: SlidersHorizontal, label: 'Ayarlar', adminOnly: true },
  { to: '/profile', icon: Settings, label: 'Profil' },
]

interface SidebarProps {
  onNavigate?: () => void
}

export function Sidebar({ onNavigate }: SidebarProps) {
  const user = useAuthStore((s) => s.user)
  const { logout } = useAuth()

  return (
    <aside className="w-64 flex-shrink-0 flex flex-col h-full min-h-screen border-r"
      style={{ background: 'var(--t-surface2)', borderColor: 'var(--t-border)' }}>

      {/* Logo */}
      <div className="flex items-center gap-3 px-5 py-5 border-b border-surface-600">
        <div className="relative w-8 h-8 flex items-center justify-center">
          <div className="relative w-8 h-8 rounded-lg bg-surface-700 border border-surface-500 flex items-center justify-center">
            <span className="text-[10px] font-black italic text-slate-200">h</span>
          </div>
        </div>
        <div>
          <div className="text-lg font-black italic tracking-tight leading-none text-slate-100">
            hPanel
          </div>
          <div className="text-[9px] text-slate-600 font-mono tracking-widest">SERVER PANEL</div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-0.5">
        {navItems.map((item) => {
          if (item.adminOnly && user?.role !== 'admin') return null
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onNavigate}
              className={({ isActive }) =>
                clsx(
                  'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150',
                  isActive
                    ? 'nav-active'
                    : 'text-slate-500 hover:text-slate-200 hover:bg-surface-700/60'
                )
              }
            >
              <item.icon size={16} />
              {item.label}
            </NavLink>
          )
        })}
      </nav>

      {/* User footer */}
      <div className="border-t border-surface-600 p-3">
        <div className="flex items-center gap-3 px-2 py-2 mb-1">
          <div className="w-8 h-8 rounded-full border border-surface-500 bg-surface-700 flex items-center justify-center text-slate-300 font-bold text-xs">
            {user?.username?.[0]?.toUpperCase() || 'U'}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs text-slate-200 font-semibold truncate">{user?.username}</p>
            <p className="text-xs text-slate-600 truncate font-mono">{user?.role === 'admin' ? '// ADMIN' : '// USER'}</p>
          </div>
        </div>
        <button onClick={logout}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs text-slate-500 hover:text-red-400 hover:bg-red-500/8 transition-all duration-150">
          <LogOut size={14} />
          Çıkış Yap
        </button>
      </div>
    </aside>
  )
}
