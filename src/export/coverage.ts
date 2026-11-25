import type { editorDefaults } from '../projectSnapshot'
import type { EditorSnapshot, StoredMedia } from '../libraryStore'

export type ExportSettings = typeof editorDefaults
export type Coverage = { supported: string[]; blockers: string[] }

// Fail closed: a new renderer/DOM effect needs an adapter before it can be recorded.
export function checkCoverage(settings: ExportSettings, snapshot: EditorSnapshot): Coverage {
  const blockers: string[] = []
  const supported = ['Canvas 2D, camadas e partículas em Quality', 'FFT, Glow 2D, Multi-Reactivity e roteamento por objeto', 'Imagens estáticas, fundo/tint/parallax e logo', 'Media Shapes estáticas: máscaras, posição, tamanho, rotação, fit, opacity/scale Multi']
  if (snapshot.route !== 'create') blockers.push('Concept Art / Elements: Concert Stage e composição CSS ainda não têm compositor de vídeo. Abra uma composição Create para exportar.')
  if (settings.scene3D) blockers.push('Visualizer 3D / WebGL / Bloom: sem adaptador de exportação nesta versão.')
  if (settings.effects.reflection) blockers.push('Reflection: halo CSS sem adaptador. Desative Reflection no editor para exportar.')
  if (settings.effects.camera && settings.scene.layers.some(l => l.visible !== false)) blockers.push('Camera Move: transformação CSS sem adaptador. Desative Camera Move no editor para exportar.')
  const known = new Set(['circular-spectrum', 'spectrum-bars', 'waveform', 'particles'])
  if (settings.scene.layers.some(l => l.visible !== false && !known.has(l.type))) blockers.push('Tipo de visualizer sem adaptador de vídeo.')
  for (const shape of snapshot.shapes.filter(s => s.visible)) {
    const label = shape.name || shape.id
    if (!shape.assetId) blockers.push(`${label}: shape sem mídia; placeholder DOM não exportável.`)
    if (shape.borderWidth || shape.glowIntensity || shape.shadow || shape.blur || shape.blendMode !== 'normal' || shape.animation.source !== 'none' && shape.animation.reaction !== 'none') {
      blockers.push(`${label}: borda/glow/sombra/blur/blend ou animação própria ainda sem equivalência fiel. Use aparência Clean sem reação própria; Multi scale/opacity é suportado.`)
    }
  }
  return { supported, blockers }
}

export function checkMedia(records: StoredMedia[], snapshot: EditorSnapshot): string[] {
  const ids = new Set([snapshot.slots.background, snapshot.slots.logo, ...snapshot.shapes.filter(s => s.visible).map(s => s.assetId)].filter(Boolean))
  return records.filter(r => ids.has(r.metadata.id) && r.metadata.mediaType !== 'image').map(r => `${r.metadata.name}: ${r.metadata.mediaType === 'video' ? 'vídeo importado' : 'GIF/animação'} ainda não tem compositor temporal nesta versão.`)
}

export function validateOptions(options: ExportOptions, duration: number) {
  if (![720, 1080].includes(options.height) || ![24, 30, 60].includes(options.fps) || ![4, 8, 12].includes(options.mbps)) throw new Error('Resolução, FPS ou bitrate inválido.')
  if (![options.start, options.end, duration].every(Number.isFinite) || options.start < 0 || options.end > duration + .01 || options.end - options.start < .5 || options.end - options.start > 600) throw new Error('Selecione um trecho de 0,5 a 600 segundos dentro do áudio.')
  if ((options.end - options.start) * (options.mbps * 1e6 + 192000) / 8 > 240 * 1024 ** 2) throw new Error('Trecho estimado acima de 240 MiB. Reduza duração ou bitrate; a gravação usa memória do navegador.')
}
export type ExportOptions = { name: string; height: number; fps: number; mbps: number; start: number; end: number; mime: string }
export const webmTypes = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus']
export const safeFilename = (name: string) => (name.trim().replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').replace(/\.(webm|mp4)$/i, '').slice(0, 100) || 'respawn-export') + '.webm'
