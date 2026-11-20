import type { ReactNode } from 'react'
import { appRoutes } from '../appRoutes'
import type { AppRouteId } from '../appRoutes'

type SidebarProps = {
  children?: ReactNode
  activeRoute: AppRouteId
  onNavigate: (route: AppRouteId) => void
}

export default function Sidebar({ activeRoute, onNavigate, children }: SidebarProps) {
  return (
    <aside className="sidebar">
      <div className="brand-mark">∿</div>
      <div className="brand-title">VISUALIZER<br />STUDIO</div>
      <nav aria-label="Main navigation">
        {appRoutes.slice(0, 7).map(({ id, label, path, icon }) => (
          <a
            className={activeRoute === id ? 'nav-item active' : 'nav-item'}
            key={id}
            href={path}
            aria-current={activeRoute === id ? 'page' : undefined}
            onClick={(event) => {
              if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
              event.preventDefault()
              onNavigate(id)
            }}
          >
            <span>{icon}</span>{label}
          </a>
        ))}
      </nav>
      <div className="sidebar-bottom" aria-label="Support and settings">
        {appRoutes.slice(7).map(({ id, label, path, icon }) => (
          <a
            className={activeRoute === id ? 'nav-item active' : 'nav-item'}
            key={id}
            href={path}
            aria-current={activeRoute === id ? 'page' : undefined}
            onClick={(event) => {
              if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
              event.preventDefault()
              onNavigate(id)
            }}
          >
            <span>{icon}</span>{label}
          </a>
        ))}
      </div>
      {children}
    </aside>
  )
}
