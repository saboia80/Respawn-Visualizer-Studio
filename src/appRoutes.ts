export const appRoutes = [
  { id: 'create', label: 'Create', path: '/create', icon: '✎' },
  { id: 'concept-art', label: 'Concept Art', path: '/concept-art', icon: '◉' },
  { id: 'presets', label: 'Presets', path: '/presets', icon: '◈' },
  { id: 'library', label: 'Library', path: '/library', icon: '▣' },
  { id: 'elements', label: 'Elements', path: '/elements', icon: '♧' },
  { id: 'audio', label: 'Audio', path: '/audio', icon: '◖' },
  { id: 'export', label: 'Export', path: '/export', icon: '⇧' },
  { id: 'settings', label: 'Settings', path: '/settings', icon: '⚙' },
  { id: 'help', label: 'Help', path: '/help', icon: 'ⓘ' },
] as const

export type AppRouteId = typeof appRoutes[number]['id']

export function getAppRoute(pathname: string) {
  return appRoutes.find((route) => route.path === pathname)
}

export function getAppRouteById(id: AppRouteId) {
  return appRoutes.find((route) => route.id === id)!
}
