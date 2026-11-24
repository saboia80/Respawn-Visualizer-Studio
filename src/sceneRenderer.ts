import { reactivityGain, resolvedGlow, isHighlighted } from './multiReactivity'
import { glowGain } from './glowAutomation'
import { previewParticleCount, particleDiagnostics } from './particleRendering'
import type { PreviewQuality } from './previewQuality'
import type { Effects } from './components/EffectsPanel'
import type { AudioBand, SceneLayer, VisualizerScene } from './visualizerScene'

type SceneEffects = Pick<Effects, 'audio' | 'particles' | 'glow' | 'neon' | 'symmetry'>

const energy = (data: Uint8Array, band: AudioBand) => {
  const start = band === 'bass' ? 0 : band === 'mid' ? 0.18 : band === 'treble' ? 0.55 : 0
  const end = band === 'bass' ? 0.18 : band === 'mid' ? 0.55 : 1
  const from = Math.floor(data.length * start)
  const to = Math.max(from + 1, Math.floor(data.length * end))
  let total = 0
  for (let index = from; index < to; index += 1) total += data[index]
  return total / (to - from) / 255
}

function frequencyRange(band: AudioBand, length: number) {
  const start = band === 'bass' ? 0 : band === 'mid' ? 0.18 : band === 'treble' ? 0.55 : 0
  const end = band === 'bass' ? 0.18 : band === 'mid' ? 0.55 : 1
  const from = Math.floor(length * start)
  return [from, Math.max(from + 1, Math.floor(length * end))]
}

export function renderScene(
  ctx: CanvasRenderingContext2D,
  scene: VisualizerScene,
  data: Uint8Array,
  width: number,
  height: number,
  time: number,
  effects: SceneEffects,
  particleQuality: PreviewQuality = 'quality',
  highlight = false,
) {
  ctx.clearRect(0, 0, width, height)
  ctx.save()
  ctx.filter = effects.neon ? 'none' : 'saturate(0.55)'
  scene.layers.forEach((layer) => {
    if (layer.visible===false || layer.type === 'particles' && !effects.particles) return
    const intensityGain = reactivityGain(layer.type==='particles'?'particles.intensity':'visualizer.intensity',layer.id)
    if(intensityGain===0)return
    const scaleGain=layer.type==='particles'?1:Math.min(4,reactivityGain('visualizer.scale',layer.id))
    if(scaleGain===0)return
    if(scaleGain!==1){ctx.save();const x=width*layer.position.x/100,y=height*layer.position.y/100;ctx.translate(x,y);ctx.scale(scaleGain,scaleGain);ctx.translate(-x,-y)}
    const level = effects.audio ? energy(data, layer.audioBand) * layer.sensitivity : 0
    const glow = effects.glow
    if (layer.type === 'circular-spectrum') {
      drawCircularSpectrum(ctx, {
        data,
        width,
        height,
        x: layer.position.x,
        y: layer.position.y,
        size: layer.size.width,
        count: layer.animationSettings.count ?? 64,
        color: layer.color,
        opacity: Math.min(1,layer.opacity * intensityGain),
        sensitivity: layer.sensitivity * intensityGain,
        symmetry: effects.symmetry,
        glow,
        level,
        thickness: Math.max(1.5, width * 0.003) * Math.sqrt(Math.min(4,intensityGain)),
        previewQuality: particleQuality,
        glowIntensity: glowGain('visualizer',layer.id,layer.staticGlow===false?0:1),
      })
    }
    if (layer.type === 'spectrum-bars') {
      drawBars(ctx, layer, level, data, width, height, effects.symmetry, glow, particleQuality)
    }
    if (layer.type === 'waveform') {
      drawWave(ctx, layer, level, data, width, height, time, effects.symmetry, glow)
    }
    if (layer.type === 'particles') drawParticles(ctx, layer, level, width, height, time, glow, particleQuality)
    if(scaleGain!==1)ctx.restore()
    if(highlight&&isHighlighted(layer.id)){ctx.save();ctx.shadowBlur=0;ctx.globalAlpha=1;ctx.strokeStyle='#f5c7ff';ctx.lineWidth=2;ctx.setLineDash([6,4]);ctx.strokeRect(width*(layer.position.x-layer.size.width/2)/100,height*(layer.position.y-layer.size.height/2)/100,width*layer.size.width/100,height*layer.size.height/100);ctx.restore()}
  })
  ctx.restore()
}

function style(ctx: CanvasRenderingContext2D, layer: SceneLayer, glow: boolean, blur = 12) {
  const color = layer.color === 'rainbow' ? `hsl(${(performance.now() / 18) % 360} 100% 62%)` : layer.color
  ctx.strokeStyle = color
  ctx.fillStyle = color
  ctx.globalAlpha = Math.min(1,layer.opacity * reactivityGain(layer.type==='particles'?'particles.intensity':'visualizer.intensity',layer.id))
  ctx.shadowColor = color
  ctx.shadowBlur = glow ? blur * (layer.type==='particles'?resolvedGlow('particles',layer.id,layer.staticGlow===false?0:1):glowGain('visualizer',layer.id,layer.staticGlow===false?0:1)) : 0
}

type CircularSpectrumOptions = {
  data: Uint8Array
  width: number
  height: number
  x: number
  y: number
  size: number
  count: number
  color: string
  opacity: number
  sensitivity: number
  symmetry: boolean
  glow: boolean
  level: number
  thickness: number
  geometryScale?: number
  previewQuality?: PreviewQuality
  glowIntensity?: number
}

export function drawCircularSpectrum(ctx: CanvasRenderingContext2D, options: CircularSpectrumOptions) {
  const {
    data, width, height, x: xPercent, y: yPercent, size, count,
    color, opacity, sensitivity, symmetry, glow, level, thickness, geometryScale = 1, previewQuality = 'quality', glowIntensity = 1,
  } = options
  const x = width * xPercent / 100
  const y = height * yPercent / 100
  const radius = Math.min(width, height) * size / 220
  const [bandStart, bandEnd] = frequencyRange('all', data.length)

  ctx.save()
  ctx.strokeStyle = color === 'rainbow' ? `hsl(${(performance.now() / 18) % 360} 100% 62%)` : color
  ctx.fillStyle = ctx.strokeStyle
  ctx.globalAlpha = opacity
  ctx.shadowColor = ctx.strokeStyle
  ctx.shadowBlur = glow ? (18 + level * 30) * geometryScale * glowIntensity : 0
  ctx.lineWidth = thickness * geometryScale
  ctx.beginPath()
  ctx.arc(x, y, radius, 0, Math.PI * 2)
  ctx.stroke()
  const batchGlow = glow && previewQuality !== 'quality'
  if (batchGlow) ctx.beginPath()
  for (let index = 0; index < count; index += 1) {
    const position = index / count
    const normalizedFrequency = symmetry ? Math.min(position * 2, (1 - position) * 2) : position
    const bin = Math.min(bandEnd - 1, bandStart + Math.floor(normalizedFrequency * (bandEnd - bandStart)))
    const value = data.length ? data[bin] / 255 : 0
    const angle = index / count * Math.PI * 2 - (symmetry ? Math.PI / 2 : 0)
    const barLength = (6 + value * (24 + sensitivity * 46)) * geometryScale
    if (!batchGlow) ctx.beginPath()
    ctx.moveTo(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius)
    ctx.lineTo(x + Math.cos(angle) * (radius + barLength), y + Math.sin(angle) * (radius + barLength))
    if (!batchGlow) ctx.stroke()
  }
  if (batchGlow) ctx.stroke()
  ctx.restore()
}

function drawBars(
  ctx: CanvasRenderingContext2D,
  layer: SceneLayer,
  level: number,
  data: Uint8Array,
  width: number,
  height: number,
  symmetry: boolean,
  glow: boolean,
  previewQuality: PreviewQuality,
) {
  const count = layer.animationSettings.count ?? 32
  const base = height * layer.position.y / 100
  const start = width * (layer.position.x - layer.size.width / 2) / 100
  const gap = width * layer.size.width / 100 / count
  const [bandStart, bandEnd] = frequencyRange(layer.audioBand, data.length)
  style(ctx, layer, glow, 10 + level * 25)
  ctx.lineWidth = Math.max(2, gap * 0.45)
  const batchGlow = glow && previewQuality !== 'quality'
  if (batchGlow) ctx.beginPath()
  for (let index = 0; index < count; index += 1) {
    const sourceIndex = symmetry ? Math.min(index, count - 1 - index) : index
    const normalizedFrequency = sourceIndex / (symmetry ? Math.ceil(count / 2) : count)
    const bin = Math.min(bandEnd - 1, bandStart + Math.floor(normalizedFrequency * (bandEnd - bandStart)))
    const value = data[bin] / 255
    const barHeight = (4 + value * height * 0.2 * layer.sensitivity) * reactivityGain('visualizer.intensity',layer.id)
    if (!batchGlow) ctx.beginPath()
    ctx.moveTo(start + index * gap, base)
    ctx.lineTo(start + index * gap, base - barHeight)
    if (!batchGlow) ctx.stroke()
  }
  if (batchGlow) ctx.stroke()
  ctx.globalAlpha = 1
}

function drawWave(
  ctx: CanvasRenderingContext2D,
  layer: SceneLayer,
  level: number,
  data: Uint8Array,
  width: number,
  height: number,
  time: number,
  symmetry: boolean,
  glow: boolean,
) {
  const [bandStart, bandEnd] = frequencyRange(layer.audioBand, data.length)
  style(ctx, layer, glow, 14 + level * 20)
  ctx.lineWidth = 2 * Math.sqrt(Math.min(4,reactivityGain('visualizer.intensity',layer.id)))
  ctx.beginPath()
  const pointCount = 128
  for (let index = 0; index <= pointCount; index += 1) {
    const position = index / pointCount
    const normalizedFrequency = symmetry ? Math.min(position * 2, (1 - position) * 2) : position
    const bin = Math.min(bandEnd - 1, bandStart + Math.floor(normalizedFrequency * (bandEnd - bandStart)))
    const amplitude = data[bin] / 255
    const x = position * width
    const y = height * layer.position.y / 100
      + Math.sin(position * Math.PI * 12 + time * 0.002) * amplitude * height * 0.15 * layer.sensitivity * reactivityGain('visualizer.intensity',layer.id)
    if (index === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.stroke()
  ctx.globalAlpha = 1
}

const particleBuffers = new WeakMap<SceneLayer, { count: number; x: Float64Array; radius: Float64Array }>()
function drawParticles(
  ctx: CanvasRenderingContext2D, layer: SceneLayer, level: number, width: number,
  height: number, time: number, glow: boolean, quality: PreviewQuality,
) {
  const requested = layer.animationSettings.count ?? 60
  const count = previewParticleCount(requested, quality)
  if (!count) return
  let simulationMs = 0, submissionMs = 0
  let buffers = particleBuffers.get(layer)
  if (!buffers || buffers.count !== requested) {
    buffers = { count: requested, x: new Float64Array(requested), radius: new Float64Array(requested) }
    for (let i = 0; i < requested; i++) { buffers.x[i] = Math.sin(i * 17.17) * .5 + .5; buffers.radius[i] = (Math.sin(i * 17.17 * 2) * .5 + .5) * 2 }
    particleBuffers.set(layer, buffers)
  }
  style(ctx, layer, glow, 8 + level * 20)
  const batch = glow && quality !== 'quality' && resolvedGlow('particles',layer.id,layer.staticGlow===false?0:1) > 0
  if (batch) ctx.beginPath()
  for (let i = 0; i < count; i++) {
    const start = particleDiagnostics.enabled ? performance.now() : 0
    const source = Math.floor(i * requested / count)
    const x = buffers.x[source] * width
    const progress = (time * .00005 * layer.animationSettings.speed + source / requested) % 1
    const y = (layer.animationSettings.direction ?? 'bottom-to-top') === 'top-to-bottom'
      ? progress * height
      : (1 - progress) * height
    const radius = (1 + level * 4 + buffers.radius[source]) * Math.sqrt(Math.min(4,reactivityGain('particles.intensity',layer.id)))
    const afterSimulation = particleDiagnostics.enabled ? performance.now() : 0
    if (!batch) ctx.beginPath()
    else ctx.moveTo(x + radius, y)
    ctx.arc(x, y, radius, 0, Math.PI * 2)
    if (!batch) ctx.fill()
    if (particleDiagnostics.enabled) { simulationMs += afterSimulation - start; submissionMs += performance.now() - afterSimulation }
  }
  if (batch) ctx.fill()
  if (particleDiagnostics.enabled) { particleDiagnostics.updates++; particleDiagnostics.drawn += count; particleDiagnostics.simulationMs += simulationMs; particleDiagnostics.submissionMs += submissionMs }
  ctx.globalAlpha = 1
}
