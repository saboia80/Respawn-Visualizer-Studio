import type { EditorSnapshot, StoredMedia } from '../libraryStore'
import type { ExportSettings } from './coverage'
import { mediaShapePaths } from '../mediaShapes'
import { renderScene } from '../sceneRenderer'
import { readByteSpectrum } from '../audioSampling'
import { reactivityGain } from '../multiReactivity'
import { glowRuntime } from '../glowAutomation'

export function abortError() { return new DOMException('Exportação cancelada.', 'AbortError') }
export function abortable<T>(promise: Promise<T>, signal: AbortSignal, timeout = 15000): Promise<T> {
  return new Promise((resolve, reject) => {
    const cleanup = () => { clearTimeout(timer); signal.removeEventListener('abort', cancel) }
    const cancel = () => { cleanup(); reject(signal.reason || abortError()) }
    const timer = setTimeout(() => { cleanup(); reject(new Error('Tempo esgotado aguardando player/encoder.')) }, timeout)
    signal.addEventListener('abort', cancel, { once: true })
    promise.then(value => { cleanup(); resolve(value) }, error => { cleanup(); reject(error) })
    if (signal.aborted) cancel()
  })
}
export function waitEvent(target: EventTarget, name: string, signal: AbortSignal, timeout = 15000): Promise<void> {
  return new Promise((resolve, reject) => {
    const cleanup = () => { clearTimeout(timer); target.removeEventListener(name, done); target.removeEventListener('error', failed); signal.removeEventListener('abort', aborted) }
    const done = () => { cleanup(); resolve() }
    const failed = () => { cleanup(); reject(new Error(`Falha de mídia/encoder durante ${name}.`)) }
    const aborted = () => { cleanup(); reject(signal.reason || abortError()) }
    const timer = setTimeout(() => { cleanup(); reject(new Error(`Tempo esgotado aguardando ${name}.`)) }, timeout)
    target.addEventListener(name, done, { once: true }); target.addEventListener('error', failed, { once: true }); signal.addEventListener('abort', aborted, { once: true })
    if (signal.aborted) aborted()
  })
}

// Reject animated PNG/WebP too: metadata alone cannot establish a static image.
export async function isAnimatedImage(blob: Blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer()), view = new DataView(bytes.buffer)
  const tag = (offset: number) => String.fromCharCode(...bytes.subarray(offset, offset + 4))
  if (tag(0) === 'RIFF' && tag(8) === 'WEBP') {
    for (let i = 12; i + 8 <= bytes.length;) { if (['ANIM', 'ANMF'].includes(tag(i))) return true; const n = view.getUint32(i + 4, true); i += 8 + n + (n % 2) }
  }
  if (bytes[0] === 137 && tag(1) === 'PNG\r') {
    for (let i = 8; i + 8 <= bytes.length;) { if (tag(i + 4) === 'acTL') return true; i += 12 + view.getUint32(i) }
  }
  return false
}

export async function createCompositor(canvas: HTMLCanvasElement, settings: ExportSettings, snapshot: EditorSnapshot, records: StoredMedia[], analyser: AnalyserNode, signal: AbortSignal) {
  const images = new Map<string, HTMLImageElement>(), urls: string[] = []
  const sceneCanvas = document.createElement('canvas'), group = document.createElement('canvas')
  const ctx = canvas.getContext('2d'), sceneCtx = sceneCanvas.getContext('2d'), groupCtx = group.getContext('2d')
  if (!ctx || !sceneCtx || !groupCtx) throw new Error('Canvas 2D indisponível.')
  const dispose = () => { urls.forEach(url => URL.revokeObjectURL(url)); images.clear(); sceneCanvas.width = group.width = 0 }
  try {
    if (records.reduce((sum, r) => sum + r.blob.size, 0) > 64 * 1024 ** 2) throw new Error('Imagens acima de 64 MiB no total. Reduza os arquivos antes de exportar.')
    let totalPixels = 0
    for (const record of records) {
      signal.throwIfAborted()
      if (record.metadata.mediaType !== 'image' || await isAnimatedImage(record.blob)) throw new Error(`${record.metadata.name}: mídia animada não suportada.`)
      const img = new Image(), url = URL.createObjectURL(record.blob); urls.push(url)
      const loaded = waitEvent(img, 'load', signal); img.src = url; await loaded
      totalPixels += img.naturalWidth * img.naturalHeight
      if (!img.naturalWidth || totalPixels > 40000000) throw new Error(`${record.metadata.name}: imagem inválida ou composição acima de 40 megapixels de imagens decodificadas.`)
      images.set(record.metadata.id, img)
    }
    const data = new Uint8Array(analyser.frequencyBinCount)
    const shapes = snapshot.shapes.filter(s => s.visible)
    const paths = new Map(shapes.map(s => [s.id, new Path2D(mediaShapePaths[s.shape])]))
    function drawFit(c: CanvasRenderingContext2D, image: HTMLImageElement, x: number, y: number, w: number, h: number, fit: 'cover' | 'contain' | 'fill') {
      if (fit === 'fill') { c.drawImage(image, x, y, w, h); return }
      const scale = (fit === 'cover' ? Math.max : Math.min)(w / image.naturalWidth, h / image.naturalHeight)
      const iw = image.naturalWidth * scale, ih = image.naturalHeight * scale
      c.drawImage(image, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih)
    }
    return { dispose, renderFrame(timeSeconds: number, width: number, height: number) {
      signal.throwIfAborted()
      if (canvas.width !== width || canvas.height !== height || group.width !== width || group.height !== height) { canvas.width = sceneCanvas.width = group.width = width; canvas.height = sceneCanvas.height = group.height = height }
      readByteSpectrum(analyser, data)
      if (!settings.effects.audio) data.fill(0)
      if (settings.effects.symmetry) for (let i = 0; i < Math.floor(data.length / 2); i++) data[data.length - 1 - i] = data[i]
      groupCtx.clearRect(0, 0, width, height)
      const bg = groupCtx.createRadialGradient(width * .5, height * .4, 0, width * .5, height * .4, Math.hypot(width * .5, height * .6))
      bg.addColorStop(0, '#12144e'); bg.addColorStop(.65, '#080a12'); bg.addColorStop(1, '#080a12'); groupCtx.fillStyle = bg; groupCtx.fillRect(0, 0, width, height)
      const background = images.get(snapshot.slots.background || '')
      if (background) { groupCtx.save(); const p = settings.effects.parallax ? 1.04 : 1; groupCtx.translate(width / 2, height / 2); groupCtx.scale(p, p); drawFit(groupCtx, background, -width / 2, -height / 2, width, height, 'cover'); groupCtx.restore() }
      const halfLine = (width + height) / 4 // CSS linear-gradient(135deg), including its magic corners.
      const tint = groupCtx.createLinearGradient(width / 2 - halfLine, height / 2 - halfLine, width / 2 + halfLine, height / 2 + halfLine); tint.addColorStop(0, '#09001699'); tint.addColorStop(1, '#1d004522'); groupCtx.fillStyle = tint; groupCtx.fillRect(0, 0, width, height)
      groupCtx.save(); groupCtx.translate(width / 2, height / 2); groupCtx.scale(settings.createZoom, settings.createZoom); groupCtx.translate(-width / 2, -height / 2)
      renderScene(sceneCtx, settings.scene, data, width, height, timeSeconds * 1000, settings.effects, 'quality', false)
      groupCtx.save(); groupCtx.filter = !settings.effects.neon && settings.effects.glow ? 'brightness(.75)' : 'none'; groupCtx.drawImage(sceneCanvas, 0, 0); groupCtx.restore()
      const logo = images.get(snapshot.slots.logo || '')
      if (logo) { groupCtx.save(); groupCtx.filter = `drop-shadow(0 0 ${10 * width / 840}px white)`; drawFit(groupCtx, logo, width / 2 - 75 * width / 840, height * .43 - 50 * width / 840, 150 * width / 840, 100 * width / 840, 'contain'); groupCtx.restore() }
      for (const shape of shapes) {
        const image = images.get(shape.assetId || '')
        if (!image) throw new Error(`${shape.name}: imagem ausente.`)
        groupCtx.save(); groupCtx.translate(width * shape.x / 100, height * shape.y / 100); groupCtx.rotate(shape.rotation * Math.PI / 180)
        const scale = Math.min(4, reactivityGain('media.scale', shape.id)), sw = width * shape.width / 100, sh = height * shape.height / 100
        groupCtx.scale(scale, scale); groupCtx.translate(-sw / 2, -sh / 2)
        groupCtx.scale(sw / 100, sh / 100); groupCtx.clip(paths.get(shape.id)!); groupCtx.scale(100 / sw, 100 / sh)
        groupCtx.globalAlpha = Math.max(0, Math.min(1, shape.opacity / 100 * reactivityGain('media.opacity', shape.id)))
        drawFit(groupCtx, image, 0, 0, sw, sh, shape.fit); groupCtx.restore()
      }
      groupCtx.restore()
      ctx.clearRect(0, 0, width, height)
      ctx.save(); ctx.filter = glowRuntime.stageFilter || 'none'; ctx.drawImage(group, 0, 0); ctx.restore()
    } }
  } catch (error) { dispose(); throw error }
}
