import { useSyncExternalStore } from 'react'

export const previewModes = {
  performance: { label: 'Performance', dpr: 1, edge: 960 },
  balanced: { label: 'Balanced', dpr: 1.25, edge: 1600 },
  quality: { label: 'Quality', dpr: 2, edge: 3840 },
} as const
export type PreviewQuality = keyof typeof previewModes
const key = 'respawn-preview-quality'
function read(): PreviewQuality {
  try { const value = localStorage.getItem(key); if (value && Object.hasOwn(previewModes, value)) return value as PreviewQuality } catch { /* optional device preference */ }
  return 'balanced'
}
function subscribe(update: () => void) {
  window.addEventListener('preview-quality', update); window.addEventListener('storage', update)
  return () => { window.removeEventListener('preview-quality', update); window.removeEventListener('storage', update) }
}
export function usePreviewQuality() { return useSyncExternalStore<PreviewQuality>(subscribe, read, () => 'balanced') }
export function setPreviewQuality(value: PreviewQuality) {
  try { localStorage.setItem(key, value) } catch { /* persistence unavailable */ }
  window.dispatchEvent(new Event('preview-quality'))
}
export function previewRatio(width: number, height: number, quality = read()) {
  const mode = previewModes[quality]
  return Math.max(.1, Math.min(window.devicePixelRatio || 1, mode.dpr, mode.edge / Math.max(1, width, height)))
}
export function resizePreviewCanvas(canvas: HTMLCanvasElement, context: CanvasRenderingContext2D, width: number, height: number, quality: PreviewQuality) {
  const ratio = previewRatio(width, height, quality)
  const w = Math.max(1, Math.round(width * ratio)), h = Math.max(1, Math.round(height * ratio))
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
  context.setTransform(ratio, 0, 0, ratio, 0, 0)
}

