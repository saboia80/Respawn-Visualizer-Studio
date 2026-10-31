type SidebarProps = {
  activeTab: string
  onSelectTab: (tab: string) => void
}

const tabs = [
  ['Create', '✎'],
  ['Presets', '◈'],
  ['Library', '▣'],
  ['Elements', '♧'],
  ['Audio', '◖'],
  ['Export', '⇧'],
]

export default function Sidebar({ activeTab, onSelectTab }: SidebarProps) {
  return (
    <aside className="sidebar">
      <div className="brand-mark">∿</div>
      <div className="brand-title">VISUALIZER<br />STUDIO</div>
      <nav>
        {tabs.map(([tab, icon]) => (
          <button
            className={activeTab === tab ? 'nav-item active' : 'nav-item'}
            key={tab}
            onClick={() => onSelectTab(tab)}
          >
            <span>{icon}</span>{tab}
          </button>
        ))}
      </nav>
      <div className="sidebar-bottom">
        <button className="nav-item">⚙ Settings</button>
        <button className="nav-item">ⓘ Help</button>
      </div>
    </aside>
  )
}
