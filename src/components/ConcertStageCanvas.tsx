import { previewParticleCount } from '../particleRendering'
import { resizePreviewCanvas, usePreviewQuality } from '../previewQuality'
import { useEffect, useRef } from 'react'
import { drawCircularSpectrum } from '../sceneRenderer'

export type ConcertEffectSettings = {
  enabled: boolean
  intensity: number
  color: string
  speed: number
}

export type ConcertEffects = {
  lasers: ConcertEffectSettings
  smoke: ConcertSmokeSettings
  flashes: ConcertEffectSettings
  fire: ConcertEffectSettings
}

export type ConcertComposition = {
  ringEnabled: boolean
  ringX: number
  ringY: number
  ringScale: number
  ringThickness: number
  ringColor: string
}

export type ConcertSmokeSide = 'left' | 'right' | 'both'

export type ConcertSmokeSettings = ConcertEffectSettings & {
  side: ConcertSmokeSide
}

export type ConcertStageSettings = {
  intensity: number
  sensitivity: number
  effects: Omit<ConcertEffects, 'smoke'> & { smoke: ConcertSmokeSettings }
  composition: ConcertComposition
  sceneAudioReactive: boolean
  sceneReactivity: number
}

export const defaultConcertStageSettings: ConcertStageSettings = {
  intensity: 78,
  sensitivity: 64,
  effects: {
    lasers: { enabled: true, intensity: 72, color: '#ff45df', speed: 82 },
    smoke: { enabled: true, intensity: 62, color: '#b8c5d8', speed: 38, side: 'both' },
    flashes: { enabled: true, intensity: 68, color: '#fff3df', speed: 100 },
    fire: { enabled: true, intensity: 82, color: '#ff642e', speed: 85 },
  },
  composition: {
    ringEnabled: true,
    ringX: 50,
    ringY: 60,
    ringScale: 100,
    ringThickness: 2.5,
    ringColor: '#ff9a54',
  },
  sceneAudioReactive: false,
  sceneReactivity: 50,
}

type Props = {
  active: boolean
  analyser: AnalyserNode | null
  playing: boolean
  sensitivity: number
  intensity: number
  effects: ConcertEffects
  composition: ConcertComposition
  onSignalLevel: (level: number) => void
}

type SmokeParticle = {
  side: -1 | 1
  x: number
  y: number
  radius: number
  age: number
  lifetime: number
  drift: number
  phase: number
}

type FireParticle = {
  x: number
  y: number
  velocityX: number
  velocityY: number
  radius: number
  age: number
  lifetime: number
  phase: number
}

const effectNames = ['lasers', 'smoke', 'flashes', 'fire'] as const
type EffectName = typeof effectNames[number]

function colorChannels(color: string) {
  const value = Number.parseInt(color.replace('#', ''), 16)
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255] as const
}

function rgba(color: string, alpha: number) {
  const [red, green, blue] = colorChannels(color)
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`
}

function createFireSprite(color: string) {
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 96
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Não foi possível criar o sprite de fogo do Concert Stage')
  const gradient = context.createRadialGradient(32, 57, 2, 32, 57, 38)
  gradient.addColorStop(0, 'rgba(255, 249, 205, 0.98)')
  gradient.addColorStop(0.2, rgba(color, 0.92))
  gradient.addColorStop(0.58, rgba(color, 0.42))
  gradient.addColorStop(1, rgba(color, 0))
  context.fillStyle = gradient
  context.fillRect(0, 0, canvas.width, canvas.height)
  return canvas
}

function createSmokeParticle(side: -1 | 1): SmokeParticle {
  return {
    side,
    x: side < 0 ? Math.random() * 0.26 : 0.74 + Math.random() * 0.26,
    y: 0.7 + Math.random() * 0.32,
    radius: 0.035 + Math.random() * 0.09,
    age: Math.random() * 8,
    lifetime: 6 + Math.random() * 6,
    drift: (Math.random() - 0.5) * 0.045,
    phase: Math.random() * Math.PI * 2,
  }
}

function readBand(data: Uint8Array, sampleRate: number, fromHz: number, toHz: number) {
  if (data.length === 0) return 0
  const binWidth = sampleRate / (data.length * 2)
  const start = Math.min(data.length - 1, Math.max(1, Math.floor(fromHz / binWidth)))
  const end = Math.min(data.length, Math.max(start + 1, Math.ceil(toHz / binWidth)))
  let total = 0
  for (let index = start; index < end; index += 1) total += data[index]
  return total / (end - start) / 255
}

export default function ConcertStageCanvas({
  active,
  analyser,
  playing,
  sensitivity,
  intensity,
  effects,
  composition,
  onSignalLevel,
}: Props) {
  const quality = usePreviewQuality()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const settingsRef = useRef({ analyser, playing, sensitivity, intensity, effects, composition })
  const signalCallbackRef = useRef(onSignalLevel)
  settingsRef.current = { analyser, playing, sensitivity, intensity, effects, composition }
  signalCallbackRef.current = onSignalLevel

  useEffect(() => {
    const canvas = canvasRef.current
    if (!active || !canvas) return
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Não foi possível iniciar o Canvas do Concert Stage')

    let frame = 0
    let previousTime = performance.now()
    let signalUpdateTime = 0
    let smoothedBass = 0
    let smoothedMid = 0
    let smoothedTreble = 0
    let previousBass = 0
    let bassBaseline = 0
    let beatCooldown = 0
    let dropCooldown = 0
    let beatPulse = 0
    let dropPulse = 0
    let fireSpawnRemainder = 0
    let cachedSmokeColor = ''
    let smokeSprite: HTMLCanvasElement | null = null
    let cachedFireColor = ''
    let fireSprite: HTMLCanvasElement | null = null
    const smokeBudget = previewParticleCount(44, quality)
    const fireBudget = previewParticleCount(360, quality)
    const fireDensity = previewParticleCount(100, quality) / 100
    const emitters = [0.17, 0.25, 0.75, 0.83]
    let smokeParticles: SmokeParticle[] = []
    let fireParticles: FireParticle[] = []
    let audioData = new Uint8Array(settingsRef.current.analyser?.frequencyBinCount ?? 0)

    let cssWidth = 0, cssHeight = 0
    const resize = () => {
      const bounds = canvas.getBoundingClientRect()
      cssWidth = bounds.width; cssHeight = bounds.height
      resizePreviewCanvas(canvas, context, cssWidth, cssHeight, quality)
    }

    const resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(canvas)
    resize()

    const drawBeam = (
      width: number,
      height: number,
      startX: number,
      startY: number,
      endX: number,
      endY: number,
      color: string,
      strength: number,
    ) => {
      const originX = startX * width
      const originY = startY * height
      const targetX = endX * width
      const targetY = endY * height
      const deltaX = targetX - originX
      const deltaY = targetY - originY
      const length = Math.hypot(deltaX, deltaY)
      const normalX = -deltaY / length
      const normalY = deltaX / length
      const originWidth = 12 + strength * 30
      const targetWidth = 1.5 + strength * 3
      const gradient = context.createLinearGradient(originX, originY, targetX, targetY)
      gradient.addColorStop(0, rgba(color, 0.025 * strength))
      gradient.addColorStop(0.16, rgba(color, 0.15 * strength))
      gradient.addColorStop(0.7, rgba(color, 0.045 * strength))
      gradient.addColorStop(1, rgba(color, 0.008 * strength))

      context.save()
      context.globalCompositeOperation = 'screen'
      context.shadowColor = color
      context.shadowBlur = 12 + strength * 18
      context.fillStyle = gradient
      context.beginPath()
      context.moveTo(originX + normalX * originWidth, originY + normalY * originWidth)
      context.lineTo(targetX + normalX * targetWidth, targetY + normalY * targetWidth)
      context.lineTo(targetX - normalX * targetWidth, targetY - normalY * targetWidth)
      context.lineTo(originX - normalX * originWidth, originY - normalY * originWidth)
      context.closePath()
      context.fill()

      const core = context.createLinearGradient(originX, originY, targetX, targetY)
      core.addColorStop(0, rgba(color, 0.62 * strength))
      core.addColorStop(0.4, rgba(color, 0.24 * strength))
      core.addColorStop(1, rgba(color, 0.08 * strength))
      context.globalAlpha = 1
      context.strokeStyle = core
      context.lineWidth = 0.7 + strength * 0.55
      context.beginPath()
      context.moveTo(originX, originY)
      context.lineTo(targetX, targetY)
      context.stroke()
      context.restore()
    }

    const drawSmoke = (width: number, height: number, delta: number, time: number, effect: ConcertSmokeSettings, level: number) => {
      const allowsSide = (side: -1 | 1) => effect.side === 'both'
        || (effect.side === 'left' && side === -1)
        || (effect.side === 'right' && side === 1)
      let liveSmoke = 0
      for (const particle of smokeParticles) if (particle.age < particle.lifetime && allowsSide(particle.side)) smokeParticles[liveSmoke++] = particle
      smokeParticles.length = liveSmoke
      while (smokeParticles.length < smokeBudget) {
        const side = effect.side === 'left' ? -1 : effect.side === 'right' ? 1 : smokeParticles.length % 2 === 0 ? -1 : 1
        smokeParticles.push(createSmokeParticle(side))
      }
      const minDimension = Math.min(width, height)
      context.save()
      context.globalCompositeOperation = 'screen'
      for (const particle of smokeParticles) {
        const speed = 0.25 + effect.speed / 100 * 1.75
        particle.age += delta * speed
        particle.y -= delta * (0.012 + level * 0.035) * speed
        particle.x += (particle.drift + Math.sin(time * 0.5 + particle.phase) * 0.012) * delta * speed
        particle.x = particle.side < 0
          ? Math.min(0.34, Math.max(-0.02, particle.x))
          : Math.min(1.02, Math.max(0.66, particle.x))

        const progress = particle.age / particle.lifetime
        const envelope = Math.sin(Math.PI * progress)
        const radius = particle.radius * minDimension * (0.75 + progress * 0.85)
        const x = particle.x * width + Math.sin(time * 0.7 + particle.phase) * width * 0.015
        const y = particle.y * height
        const alpha = Math.min(1, effect.intensity / 100 * envelope * (0.08 + level * 0.12) * 44 / smokeBudget)
        if (!smokeSprite || cachedSmokeColor !== effect.color) {
          cachedSmokeColor = effect.color
          smokeSprite = document.createElement('canvas'); smokeSprite.width = 128; smokeSprite.height = 128
          const smokeContext = smokeSprite.getContext('2d')!
          const gradient = smokeContext.createRadialGradient(64, 64, 0, 64, 64, 64)
          gradient.addColorStop(0, rgba(effect.color, 1)); gradient.addColorStop(.42, rgba(effect.color, .52)); gradient.addColorStop(1, rgba(effect.color, 0))
          smokeContext.fillStyle = gradient; smokeContext.fillRect(0, 0, 128, 128)
        }
        context.globalAlpha = alpha
        context.drawImage(smokeSprite, x - radius, y - radius, radius * 2, radius * 2)
      }
      context.restore()
    }

    const drawRing = (width: number, height: number, level: number, data: Uint8Array, effectIntensity: number, sensitivity: number, composition: ConcertComposition) => {
      if (!composition.ringEnabled) return
      context.save()
      context.globalCompositeOperation = 'screen'
      drawCircularSpectrum(context, {
        data,
        width,
        height,
        x: composition.ringX,
        y: composition.ringY,
        size: 55 * composition.ringScale / 100,
        count: 64,
        color: composition.ringColor,
        opacity: effectIntensity * (0.22 + level * 0.52),
        sensitivity: sensitivity / 64,
        symmetry: true,
        glow: true,
        level,
        thickness: composition.ringThickness,
        geometryScale: Math.min(width, height) / 360,
      })
      context.restore()
    }

    const drawFrame = (now: number) => {
      const settings = settingsRef.current
      const width = cssWidth
      const height = cssHeight
      if (document.hidden || width === 0 || height === 0) { previousTime = now; frame = requestAnimationFrame(drawFrame); return }
      const delta = Math.min(0.05, Math.max(0, (now - previousTime) / 1000))
      previousTime = now
      const time = now / 1000
      const analyserNow = settings.analyser
      if (analyserNow && audioData.length !== analyserNow.frequencyBinCount) {
        audioData = new Uint8Array(analyserNow.frequencyBinCount)
      }

      if (analyserNow && settings.playing) analyserNow.getByteFrequencyData(audioData)
      else audioData.fill(0)

      const sampleRate = analyserNow?.context.sampleRate ?? 44100
      const targetBass = readBand(audioData, sampleRate, 30, 250)
      const targetMid = readBand(audioData, sampleRate, 250, 4000)
      const targetTreble = readBand(audioData, sampleRate, 4000, sampleRate / 2)
      const sensitivityFactor = settings.sensitivity / 64
      const smooth = (current: number, target: number, attack: number, release: number) => {
        const timeConstant = target > current ? attack : release
        return current + (target - current) * (1 - Math.exp(-delta / timeConstant))
      }
      smoothedBass = smooth(smoothedBass, targetBass, 0.045, 0.34)
      smoothedMid = smooth(smoothedMid, targetMid, 0.075, 0.4)
      smoothedTreble = smooth(smoothedTreble, targetTreble, 0.025, 0.25)
      const bass = Math.min(1, smoothedBass * sensitivityFactor)
      const mid = Math.min(1, smoothedMid * sensitivityFactor)
      const treble = Math.min(1, smoothedTreble * sensitivityFactor)
      const level = Math.min(1, (bass + mid + treble) / 3)
      beatCooldown = Math.max(0, beatCooldown - delta)
      dropCooldown = Math.max(0, dropCooldown - delta)
      const flashSpeed = 0.25 + settings.effects.flashes.speed / 100 * 1.75
      beatPulse *= Math.exp(-delta / (0.16 / flashSpeed))
      dropPulse *= Math.exp(-delta / 0.72)

      const bassRise = bass - previousBass
      const beat = settings.playing && beatCooldown === 0 && bass > 0.16 && bassRise > Math.max(0.035, bassBaseline * 0.18)
      const drop = beat && dropCooldown === 0 && bass > Math.max(0.36, bassBaseline * 1.6) && bassRise > 0.12
      if (beat) {
        beatPulse = 1
        beatCooldown = 0.22
      }
      if (drop) {
        dropPulse = 1
        dropCooldown = 1.1
      }
      bassBaseline += (bass - bassBaseline) * (bass > bassBaseline ? delta * 0.5 : delta * 0.1)
      previousBass = bass

      if (now - signalUpdateTime > 120) {
        signalCallbackRef.current(settings.playing && analyserNow ? level : 0)
        signalUpdateTime = now
      }

      context.clearRect(0, 0, width, height)
      const globalIntensity = settings.intensity / 100
      const laser = settings.effects.lasers
      if (laser.enabled) {
        const strength = laser.intensity / 100 * globalIntensity * (0.42 + mid * 0.6 + treble * 0.28)
        const laserSpeed = 0.18 + laser.speed / 100 * 1.1
        const emitters = [0.12, 0.28, 0.72, 0.88]
        emitters.forEach((sourceX, index) => {
          const sweep = (Math.sin(time * laserSpeed + index * 1.73) + 1) / 2
          const targetX = index < 2 ? 0.12 + sweep * 0.52 : 0.88 - sweep * 0.52
          const targetY = 0.12 + Math.sin(time * 0.22 + index) * 0.035
          drawBeam(width, height, sourceX, 0.79, targetX, targetY, laser.color, strength)
        })
      }

      const smoke = settings.effects.smoke
      if (smoke.enabled) {
        drawSmoke(width, height, delta, time, {
          ...smoke,
          intensity: smoke.intensity * globalIntensity,
        }, level)
      }

      const fire = settings.effects.fire
      if (fire.enabled) {
        const fireIntensity = fire.intensity / 100 * globalIntensity
        const fireSpeed = 0.25 + fire.speed / 100 * 1.75
        const spawnRate = (12 + bass * 56 + dropPulse * 120) * fireIntensity * fireSpeed * fireDensity
        fireSpawnRemainder += delta * spawnRate
        const spawnCount = Math.floor(fireSpawnRemainder)
        fireSpawnRemainder -= spawnCount
        for (let index = 0; index < spawnCount; index += 1) {
          const sourceX = emitters[Math.floor(Math.random() * emitters.length)]
          fireParticles.push({
            x: sourceX + (Math.random() - 0.5) * 0.035,
            y: 0.84 + Math.random() * 0.04,
            velocityX: (Math.random() - 0.5) * 0.12,
            velocityY: -(0.12 + Math.random() * 0.23 + bass * 0.16 + dropPulse * 0.2),
            radius: 0.008 + Math.random() * 0.016,
            age: 0,
            lifetime: 0.55 + Math.random() * 0.8,
            phase: Math.random() * Math.PI * 2,
          })
        }
        if (drop && fireIntensity > 0) {
          for (let index = 0; index < previewParticleCount(48, quality); index += 1) {
            const sourceX = emitters[index % emitters.length]
            fireParticles.push({
              x: sourceX + (Math.random() - 0.5) * 0.065,
              y: 0.84 + Math.random() * 0.035,
              velocityX: (Math.random() - 0.5) * 0.3,
              velocityY: -(0.2 + Math.random() * 0.35),
              radius: 0.01 + Math.random() * 0.021,
              age: 0,
              lifetime: 0.7 + Math.random() * 0.8,
              phase: Math.random() * Math.PI * 2,
            })
          }
        }
        let liveFire = 0
        for (const particle of fireParticles) if (particle.age < particle.lifetime) fireParticles[liveFire++] = particle
        fireParticles.length = liveFire
        if (liveFire > fireBudget) { fireParticles.copyWithin(0, liveFire - fireBudget); fireParticles.length = fireBudget }
        if (cachedFireColor !== fire.color || !fireSprite) {
          fireSprite = createFireSprite(fire.color)
          cachedFireColor = fire.color
        }
        context.save()
        context.globalCompositeOperation = 'screen'
        for (const particle of fireParticles) {
          particle.age += delta * fireSpeed
          particle.x += particle.velocityX * delta + Math.sin(time * 3 + particle.phase) * delta * 0.012
          particle.y += particle.velocityY * delta
          particle.velocityY += delta * 0.08
          const progress = particle.age / particle.lifetime
          const fade = Math.sin(Math.PI * progress) * fireIntensity
          const particleSize = particle.radius * height * (1 - progress * 0.35)
          if (particle.x * width + particleSize < 0 || particle.x * width - particleSize > width || particle.y * height + particleSize * 2.2 < 0 || particle.y * height - particleSize * 2.2 > height) continue
          context.globalAlpha = fade
          context.drawImage(
            fireSprite,
            particle.x * width - particleSize * 0.52,
            particle.y * height - particleSize * 1.1,
            particleSize * 1.05,
            particleSize * 2.2,
          )
        }
        context.globalAlpha = 1
        context.restore()
      } else {
        fireParticles.length = 0
      }

      drawRing(width, height, level, audioData, globalIntensity, settings.sensitivity, settings.composition)

      const flashes = settings.effects.flashes
      if (flashes.enabled && beatPulse > 0.01) {
        const flashOpacity = Math.min(0.28, beatPulse * flashes.intensity / 100 * globalIntensity * 0.34)
        context.save()
        context.globalCompositeOperation = 'screen'
        const flash = context.createRadialGradient(width * 0.5, height * 0.58, 0, width * 0.5, height * 0.58, Math.max(width, height) * 0.8)
        flash.addColorStop(0, rgba(flashes.color, flashOpacity))
        flash.addColorStop(1, rgba(flashes.color, 0))
        context.fillStyle = flash
        context.fillRect(0, 0, width, height)
        context.restore()
      }

      frame = requestAnimationFrame(drawFrame)
    }

    frame = requestAnimationFrame(drawFrame)
    return () => {
      cancelAnimationFrame(frame)
      resizeObserver.disconnect()
      context.clearRect(0, 0, canvas.width, canvas.height)
    }
  }, [active, analyser, quality])

  return <canvas ref={canvasRef} className="concept-effects-canvas" aria-hidden="true" />
}
