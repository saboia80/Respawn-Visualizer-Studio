import { readByteSpectrum } from '../audioSampling'
import { previewParticleCount } from '../particleRendering'
import { usePreviewQuality } from '../previewQuality'
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { EffectComposer } from '@react-three/postprocessing'
import Bloom from '../components/AutomatedBloom'

export type ParticleFormation = 'galaxy' | 'sphere' | 'wave' | 'wave-travel' | 'vortex'
export type VortexPalette = 'cosmic' | 'cyber' | 'emerald' | 'solar'
export type WavePalette = 'cosmic' | 'cyber' | 'emerald' | 'solar'
export type SpherePalette = 'cosmic' | 'cyber' | 'emerald' | 'solar'
type Props = {
  analyser: AnalyserNode
  primaryColor: string
  secondaryColor: string
  sensitivity: number
  formation: ParticleFormation
  bloom: boolean
  cameraMovement: boolean
  rainbow?: boolean
  particleCount?: number
  movementSpeed?: number
  depth?: number
  vortexPalette?: VortexPalette
  vortexSensitivity?: number
  vortexFunnelStrength?: number
  vortexParticleSize?: number
  vortexCrispness?: number
  vortexVisible?: boolean
  wavePalette?: WavePalette
  waveSensitivity?: number
  waveStrength?: number
  waveParticleSize?: number
  waveCrispness?: number
  waveVisible?: boolean
  galaxySensitivity?: number
  spherePalette?: SpherePalette
  sphereSensitivity?: number
  sphereWaveStrength?: number
  sphereParticleSize?: number
  sphereCrispness?: number
  sphereRingsVisible?: boolean
  audioReactive?: boolean
}
const energy = (data: Uint8Array, from: number, to: number) => { let value = 0; const start = Math.floor(data.length * from), end = Math.max(start + 1, Math.floor(data.length * to)); for (let i = start; i < end; i += 1) value += data[i]; return value / (end - start) / 255 }
function RainbowController({ enabled, color }: { enabled: boolean; color: string }) {
  useFrame((state) => {
    state.scene.traverse((object) => {
      const material = (object as THREE.Mesh | THREE.Points).material as THREE.Material & { color?: THREE.Color }
      if (!material?.color) return
      if (enabled) material.color.setHSL((state.clock.elapsedTime * .12 + object.id * .001) % 1, 1, .6)
      else material.color.set(color)
    })
  })
  return null
}

function GalaxyField({
  analyser,
  count,
  sensitivity,
  movementSpeed,
  audioReactive,
  active,
}: {
  analyser: AnalyserNode
  count: number
  sensitivity: number
  movementSpeed: number
  audioReactive: boolean
  active: boolean
}) {
  const points = useRef<THREE.Points>(null)
  const data = useMemo(() => new Uint8Array(analyser.frequencyBinCount), [analyser])
  const { positions, originalPositions, baseColors, colors } = useMemo(() => {
    const positions = new Float32Array(count * 3)
    const colors = new Float32Array(count * 3)
    const originalPositions = new Float32Array(count * 3)
    const inside = new THREE.Color('#ff609f')
    const outside = new THREE.Color('#00ffff')
    const color = new THREE.Color()

    for (let index = 0; index < count; index += 1) {
      const offset = index * 3
      const radius = Math.pow(Math.random(), 3) * 7
      const branchAngle = (index % 4) / 4 * Math.PI * 2
      const spinAngle = radius * 1.2
      const randomOffset = () => Math.pow(Math.random(), 3) * (Math.random() < 0.5 ? 1 : -1) * 0.5 * radius
      const randomX = randomOffset()
      const randomY = randomOffset()
      const randomZ = randomOffset()
      const x = Math.cos(branchAngle + spinAngle) * radius + randomX
      const y = randomY
      const z = Math.sin(branchAngle + spinAngle) * radius + randomZ

      positions[offset] = x
      positions[offset + 1] = y
      positions[offset + 2] = z
      originalPositions[offset] = x
      originalPositions[offset + 1] = y
      originalPositions[offset + 2] = z

      color.copy(inside).lerp(outside, radius / 7)
      color.r += (Math.random() - 0.5) * 0.1
      color.g += (Math.random() - 0.5) * 0.1
      color.b += (Math.random() - 0.5) * 0.1
      colors[offset] = color.r
      colors[offset + 1] = color.g
      colors[offset + 2] = color.b
    }

    return { positions, originalPositions, baseColors: colors, colors: new Float32Array(colors) }
  }, [count])
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 64
    canvas.height = 64
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Não foi possível criar a textura das partículas da galáxia')
    const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32)
    gradient.addColorStop(0, 'rgba(255, 255, 255, 1)')
    gradient.addColorStop(0.2, 'rgba(255, 255, 255, 0.8)')
    gradient.addColorStop(0.5, 'rgba(255, 255, 255, 0.2)')
    gradient.addColorStop(1, 'rgba(255, 255, 255, 0)')
    context.fillStyle = gradient
    context.fillRect(0, 0, 64, 64)
    return new THREE.CanvasTexture(canvas)
  }, [])
  useEffect(() => () => texture.dispose(), [texture])

  useFrame((state, delta) => {
    if (!active) return
    readByteSpectrum(analyser, data)
    if (!audioReactive) data.fill(0)
    const bandAverage = (from: number, to: number) => {
      const start = Math.floor(data.length * from)
      const end = Math.max(start + 1, Math.floor(data.length * to))
      let total = 0
      for (let index = start; index < end; index += 1) total += data[index]
      return total / ((end - start) * 255) * sensitivity
    }

    const avgBass = bandAverage(0, 0.2)
    const avgMid = bandAverage(0.2, 0.6)
    const avgTreble = bandAverage(0.6, 1)
    const object = points.current
    if (!object) return

    object.rotation.y += delta * (0.09 * movementSpeed + avgMid * 0.24)
    const targetScale = 1 + avgBass * 0.45
    const scaleBlend = 1 - Math.exp(-delta * 6.32)
    object.scale.x = THREE.MathUtils.lerp(object.scale.x, targetScale, scaleBlend)
    object.scale.y = THREE.MathUtils.lerp(object.scale.y, targetScale + avgBass * 0.2, scaleBlend)
    object.scale.z = THREE.MathUtils.lerp(object.scale.z, targetScale, scaleBlend)

    const positionAttribute = object.geometry.attributes.position as THREE.BufferAttribute
    const colorAttribute = object.geometry.attributes.color as THREE.BufferAttribute
    const positionArray = positionAttribute.array as Float32Array
    const colorArray = colorAttribute.array as Float32Array
    const time = state.clock.elapsedTime
    const frequencyCount = data.length

    for (let index = 0; index < count; index += 1) {
      const offset = index * 3
      const originalX = originalPositions[offset]
      const originalY = originalPositions[offset + 1]
      const originalZ = originalPositions[offset + 2]
      const frequencyIntensity = data[index % frequencyCount] / 255 * sensitivity
      const turbulence = Math.sin(time * 3 + originalX) * avgTreble * 0.3
      const waveY = Math.cos(time * 2 + originalZ) * avgMid * 0.4

      positionArray[offset] = originalX + originalX * frequencyIntensity * 0.15 + turbulence
      positionArray[offset + 1] = originalY + waveY + turbulence * 0.5
      positionArray[offset + 2] = originalZ + originalZ * frequencyIntensity * 0.15 + turbulence

      colorArray[offset] = Math.min(1, baseColors[offset] + avgBass * 0.6)
      colorArray[offset + 1] = Math.min(1, baseColors[offset + 1] + avgTreble * 0.5)
      colorArray[offset + 2] = Math.min(1, baseColors[offset + 2] + avgMid * 0.7)
    }

    positionAttribute.needsUpdate = true
    colorAttribute.needsUpdate = true
  })

  return (
    <points ref={points} visible={active}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-color" args={[colors, 3]} />
      </bufferGeometry>
      <pointsMaterial
        size={0.018}
        sizeAttenuation
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        vertexColors
        map={texture}
        transparent
        opacity={0.85}
      />
    </points>
  )
}

const spherePalettes: Record<SpherePalette, { inside: string; outside: string; rings: string }> = {
  cosmic: { inside: '#9333ea', outside: '#06b6d4', rings: '#f472b6' },
  cyber: { inside: '#ec4899', outside: '#eab308', rings: '#3b82f6' },
  emerald: { inside: '#10b981', outside: '#2dd4bf', rings: '#a7f3d0' },
  solar: { inside: '#ef4444', outside: '#f59e0b', rings: '#fde047' },
}

function SphereField({
  analyser,
  count,
  cameraMovement,
  movementSpeed,
  sensitivity,
  palette,
  waveStrength,
  particleSize,
  crispness,
  ringsVisible,
  audioReactive,
  active,
}: {
  analyser: AnalyserNode
  count: number
  cameraMovement: boolean
  movementSpeed: number
  sensitivity: number
  palette: SpherePalette
  waveStrength: number
  particleSize: number
  crispness: number
  ringsVisible: boolean
  audioReactive: boolean
  active: boolean
}) {
  const sphere = useRef<THREE.Points>(null)
  const rings = useRef<THREE.Points>(null)
  const data = useMemo(() => new Uint8Array(analyser.frequencyBinCount), [analyser])
  const ringCount = Math.round(count / 8)
  const { positions, originalPositions, normals, baseColors, colors } = useMemo(() => {
    const positions = new Float32Array(count * 3)
    const colors = new Float32Array(count * 3)
    const originalPositions = new Float32Array(count * 3)
    const normals = new Float32Array(count * 3)
    const baseColors = new Float32Array(count * 3)
    const colorInside = new THREE.Color(spherePalettes[palette].inside)
    const colorOutside = new THREE.Color(spherePalettes[palette].outside)
    const color = new THREE.Color()

    for (let index = 0; index < count; index += 1) {
      const offset = index * 3
      const phi = Math.acos(-1 + (2 * index) / count)
      const theta = Math.sqrt(count * Math.PI) * phi
      const radiusFactor = 0.75 + Math.random() * 0.25
      const radius = 3.5 * radiusFactor

      const x = radius * Math.cos(theta) * Math.sin(phi)
      const y = radius * Math.sin(theta) * Math.sin(phi)
      const z = radius * Math.cos(phi)
      positions[offset] = x
      positions[offset + 1] = y
      positions[offset + 2] = z
      originalPositions[offset] = x
      originalPositions[offset + 1] = y
      originalPositions[offset + 2] = z
      normals[offset] = x / radius
      normals[offset + 1] = y / radius
      normals[offset + 2] = z / radius

      color.copy(colorInside).lerp(colorOutside, radiusFactor)
      colors[offset] = color.r
      colors[offset + 1] = color.g
      colors[offset + 2] = color.b
      baseColors[offset] = color.r
      baseColors[offset + 1] = color.g
      baseColors[offset + 2] = color.b
    }

    return { positions, originalPositions, normals, baseColors, colors: new Float32Array(colors) }
  }, [count, palette])
  const { ringPositions, ringOriginalPositions, ringColors } = useMemo(() => {
    const ringPositions = new Float32Array(ringCount * 3)
    const ringOriginalPositions = new Float32Array(ringCount * 3)
    const ringColors = new Float32Array(ringCount * 3)
    const ringColor = new THREE.Color(spherePalettes[palette].rings)

    for (let index = 0; index < ringCount; index += 1) {
      const offset = index * 3
      const angle = Math.random() * Math.PI * 2
      const radius = 3.5 * 1.35 + Math.random() * 0.9
      const x = Math.cos(angle) * radius
      const y = (Math.random() - 0.5) * 0.25
      const z = Math.sin(angle) * radius
      ringPositions[offset] = x
      ringPositions[offset + 1] = y
      ringPositions[offset + 2] = z
      ringOriginalPositions[offset] = x
      ringOriginalPositions[offset + 1] = y
      ringOriginalPositions[offset + 2] = z
      ringColors[offset] = ringColor.r
      ringColors[offset + 1] = ringColor.g
      ringColors[offset + 2] = ringColor.b
    }

    return { ringPositions, ringOriginalPositions, ringColors }
  }, [palette, ringCount])
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 32
    canvas.height = 32
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Não foi possível criar a textura das partículas da esfera')

    if (crispness > 0.5) {
      const inset = (1 - crispness) * 6
      context.fillStyle = '#ffffff'
      context.fillRect(inset, inset, 32 - inset * 2, 32 - inset * 2)
    } else {
      const gradient = context.createRadialGradient(16, 16, 0, 16, 16, 16)
      gradient.addColorStop(0, 'rgba(255, 255, 255, 1)')
      gradient.addColorStop(0.5, 'rgba(255, 255, 255, 0.5)')
      gradient.addColorStop(1, 'rgba(255, 255, 255, 0)')
      context.fillStyle = gradient
      context.fillRect(0, 0, 32, 32)
    }

    const particleTexture = new THREE.CanvasTexture(canvas)
    const filter = crispness > 0.5 ? THREE.NearestFilter : THREE.LinearFilter
    particleTexture.magFilter = filter
    particleTexture.minFilter = filter
    return particleTexture
  }, [crispness])

  useEffect(() => () => texture.dispose(), [texture])

  useFrame((state, delta) => {
    if (!active) return
    readByteSpectrum(analyser, data)
    if (!audioReactive) data.fill(0)
    const bandAverage = (from: number, to: number) => {
      const start = Math.floor(data.length * from)
      const end = Math.max(start + 1, Math.floor(data.length * to))
      let total = 0
      for (let index = start; index < end; index += 1) total += data[index]
      return total / ((end - start) * 255) * sensitivity
    }
    const avgBass = bandAverage(0, 0.25)
    const avgMid = bandAverage(0.25, 0.65)
    const avgTreble = bandAverage(0.65, 1)
    const spherePoints = sphere.current
    const ringPoints = rings.current
    const time = state.clock.elapsedTime * 1.2

    if (cameraMovement && spherePoints) {
      spherePoints.rotation.y += delta * (0.12 + avgMid * 0.3) * movementSpeed
      spherePoints.rotation.x += delta * (0.048 + avgTreble * 0.18) * movementSpeed
    }
    if (cameraMovement && ringPoints) {
      ringPoints.rotation.z -= delta * (0.18 + avgBass * 0.24) * movementSpeed
    }

    if (spherePoints) {
      const scale = 1 + avgBass * 0.35
      const scaleBlend = 1 - Math.exp(-delta * 7.68)
      spherePoints.scale.setScalar(THREE.MathUtils.lerp(spherePoints.scale.x, scale, scaleBlend))
      const positionAttribute = spherePoints.geometry.attributes.position as THREE.BufferAttribute
      const colorAttribute = spherePoints.geometry.attributes.color as THREE.BufferAttribute
      const positionArray = positionAttribute.array as Float32Array
      const colorArray = colorAttribute.array as Float32Array

      for (let index = 0; index < count; index += 1) {
        const offset = index * 3
        const x = originalPositions[offset]
        const y = originalPositions[offset + 1]
        const z = originalPositions[offset + 2]
        const wave = Math.sin(time * 4 + x * 2 + y * 2) * Math.cos(time * 3 + z * 2)
        const displacement = wave * avgMid * 0.4 * waveStrength + avgBass * 0.15

        positionArray[offset] = x + normals[offset] * displacement
        positionArray[offset + 1] = y + normals[offset + 1] * displacement
        positionArray[offset + 2] = z + normals[offset + 2] * displacement
        colorArray[offset] = Math.min(1, baseColors[offset] + avgBass * 0.5)
        colorArray[offset + 1] = Math.min(1, baseColors[offset + 1] + avgTreble * 0.6)
        colorArray[offset + 2] = Math.min(1, baseColors[offset + 2] + avgMid * 0.5)
      }

      positionAttribute.needsUpdate = true
      colorAttribute.needsUpdate = true
    }

    if (ringPoints && ringsVisible) {
      const positionAttribute = ringPoints.geometry.attributes.position as THREE.BufferAttribute
      const positionArray = positionAttribute.array as Float32Array
      for (let index = 0; index < ringCount; index += 1) {
        const offset = index * 3
        const x = ringOriginalPositions[offset]
        const y = ringOriginalPositions[offset + 1]
        const z = ringOriginalPositions[offset + 2]
        const pulse = Math.sin(time * 5 + index) * avgTreble * 0.35
        positionArray[offset] = x + x * avgBass * 0.15
        positionArray[offset + 1] = y + pulse
        positionArray[offset + 2] = z + z * avgBass * 0.15
      }
      positionAttribute.needsUpdate = true
    }
  })

  return (
    <>
      <points ref={sphere} visible={active}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[positions, 3]} />
          <bufferAttribute attach="attributes-color" args={[colors, 3]} />
        </bufferGeometry>
        <pointsMaterial
          size={particleSize}
          sizeAttenuation
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          vertexColors
          map={texture}
          transparent
          opacity={0.9}
        />
      </points>
      <points ref={rings} visible={active && ringsVisible} rotation-x={Math.PI * 0.15}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[ringPositions, 3]} />
          <bufferAttribute attach="attributes-color" args={[ringColors, 3]} />
        </bufferGeometry>
        <pointsMaterial
          size={particleSize * 0.8}
          sizeAttenuation
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          vertexColors
          map={texture}
          transparent
          opacity={0.75}
        />
      </points>
    </>
  )
}

const wavePalettes: Record<WavePalette, { inside: string; outside: string }> = {
  cosmic: { inside: '#9333ea', outside: '#06b6d4' },
  cyber: { inside: '#ec4899', outside: '#eab308' },
  emerald: { inside: '#10b981', outside: '#2dd4bf' },
  solar: { inside: '#ef4444', outside: '#f59e0b' },
}

function WaveField({
  analyser,
  count,
  cameraMovement,
  movementSpeed,
  palette,
  sensitivity,
  waveStrength,
  particleSize,
  crispness,
  visible,
  audioReactive,
  active,
}: {
  analyser: AnalyserNode
  count: number
  sensitivity: number
  cameraMovement: boolean
  movementSpeed: number
  palette: WavePalette
  waveStrength: number
  particleSize: number
  crispness: number
  visible: boolean
  audioReactive: boolean
  active: boolean
}) {
  const points = useRef<THREE.Points>(null)
  const data = useMemo(() => new Uint8Array(analyser.frequencyBinCount), [analyser])
  const paletteColors = useMemo(() => wavePalettes[palette], [palette])
  const { positions, originalPositions, baseColors, colors, distances, gridX, gridZ } = useMemo(() => {
    const gridX = Math.ceil(Math.sqrt(count))
    const gridZ = Math.ceil(count / gridX)
    const spacing = 0.12
    const positions = new Float32Array(count * 3)
    const originalPositions = new Float32Array(count * 3)
    const baseColors = new Float32Array(count * 3)
    const colors = new Float32Array(count * 3)
    const distances = new Float32Array(count)
    const colorInside = new THREE.Color(paletteColors.inside)
    const colorOutside = new THREE.Color(paletteColors.outside)
    const color = new THREE.Color()
    const halfX = gridX * spacing / 2
    const halfZ = gridZ * spacing / 2
    const maxRadius = Math.hypot(halfX, halfZ)
    let index = 0

    for (let x = 0; x < gridX && index < count; x += 1) {
      for (let z = 0; z < gridZ && index < count; z += 1) {
        const offset = index * 3
        const posX = x * spacing - halfX
        const posZ = z * spacing - halfZ
        const distance = Math.hypot(posX, posZ)
        const mix = Math.min(distance / maxRadius, 1)
        color.copy(colorInside).lerp(colorOutside, mix)

        positions[offset] = posX
        positions[offset + 1] = 0
        positions[offset + 2] = posZ
        originalPositions[offset] = posX
        originalPositions[offset + 1] = 0
        originalPositions[offset + 2] = posZ
        colors[offset] = color.r
        colors[offset + 1] = color.g
        colors[offset + 2] = color.b
        baseColors[offset] = color.r
        baseColors[offset + 1] = color.g
        baseColors[offset + 2] = color.b
        distances[index] = distance
        index += 1
      }
    }

    return { positions, originalPositions, baseColors, colors, distances, gridX, gridZ }
  }, [count, paletteColors])
  const texture = useMemo(() => createVortexTexture(crispness), [crispness])
  const audioSensitivity = sensitivity

  useEffect(() => () => texture.dispose(), [texture])

  useFrame((state) => {
    if (!active || !visible) return
    const now = state.clock.elapsedTime
    readByteSpectrum(analyser, data)
    if (!audioReactive) data.fill(0)
    const bass = energy(data, 0, 0.2) * audioSensitivity
    const mid = energy(data, 0.2, 0.7) * audioSensitivity
    const treble = energy(data, 0.7, 1) * audioSensitivity
    const geometry = points.current?.geometry
    if (!geometry) return

    const positionAttribute = geometry.attributes.position as THREE.BufferAttribute
    const colorAttribute = geometry.attributes.color as THREE.BufferAttribute
    const positionArray = positionAttribute.array as Float32Array
    const colorArray = colorAttribute.array as Float32Array
    const time = now * movementSpeed
    let index = 0

    for (let x = 0; x < gridX && index < count; x += 1) {
      for (let z = 0; z < gridZ && index < count; z += 1) {
        const offset = index * 3
        const originalX = originalPositions[offset]
        const originalZ = originalPositions[offset + 2]
        const distance = distances[index]
        const wave1 = Math.sin(distance * 0.8 - time * 3) * (0.3 + bass * 1.5)
        const wave2 = Math.cos(originalX * 0.6 + time * 2) * (0.2 + mid)
        const wave3 = Math.sin(originalZ * 0.6 + time * 2.5) * (0.15 + treble * 0.8)
        const height = (wave1 + wave2 + wave3) * waveStrength

        positionArray[offset + 1] = height
        colorArray[offset] = Math.min(1, baseColors[offset] + Math.abs(height) * 0.35 + treble * 0.4)
        colorArray[offset + 1] = Math.min(1, baseColors[offset + 1] + Math.abs(height) * 0.35 + mid * 0.3)
        colorArray[offset + 2] = Math.min(1, baseColors[offset + 2] + Math.abs(height) * 0.35 + bass * 0.3)
        index += 1
      }
    }

    positionAttribute.needsUpdate = true
    colorAttribute.needsUpdate = true
    if (points.current) points.current.rotation.y = cameraMovement ? time * 0.15 : 0
  })

  return (
    <points ref={points} visible={active && visible}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-color" args={[colors, 3]} />
      </bufferGeometry>
      <pointsMaterial
        size={particleSize}
        sizeAttenuation
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        vertexColors
        map={texture}
        transparent
        opacity={0.95}
      />
    </points>
  )
}

const vortexPalettes: Record<VortexPalette, { inside: string; outside: string; core: string }> = {
  cosmic: { inside: '#ec4899', outside: '#3b82f6', core: '#a855f7' },
  cyber: { inside: '#facc15', outside: '#06b6d4', core: '#ef4444' },
  emerald: { inside: '#34d399', outside: '#0284c7', core: '#10b981' },
  solar: { inside: '#f97316', outside: '#b91c1c', core: '#fde047' },
}

function createVortexTexture(crispness: number) {
  const canvas = document.createElement('canvas')
  canvas.width = 32
  canvas.height = 32
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Não foi possível criar a textura pixelada do vórtice')

  if (crispness > 0.5) {
    const inset = (1 - crispness) * 6
    context.fillStyle = '#fff'
    context.fillRect(inset, inset, 32 - inset * 2, 32 - inset * 2)
  } else {
    const gradient = context.createRadialGradient(16, 16, 0, 16, 16, 16)
    gradient.addColorStop(0, 'rgba(255, 255, 255, 1)')
    gradient.addColorStop(0.5, 'rgba(255, 255, 255, 0.5)')
    gradient.addColorStop(1, 'rgba(255, 255, 255, 0)')
    context.fillStyle = gradient
    context.fillRect(0, 0, 32, 32)
  }

  const texture = new THREE.CanvasTexture(canvas)
  texture.magFilter = crispness > 0.5 ? THREE.NearestFilter : THREE.LinearFilter
  texture.minFilter = crispness > 0.5 ? THREE.NearestFilter : THREE.LinearFilter
  return texture
}

function VortexField({
  analyser,
  count,
  sensitivity,
  movementSpeed,
  palette,
  funnelStrength,
  particleSize,
  crispness,
  visible,
  audioReactive,
}: {
  analyser: AnalyserNode
  count: number
  sensitivity: number
  movementSpeed: number
  palette: VortexPalette
  funnelStrength: number
  particleSize: number
  crispness: number
  visible: boolean
  audioReactive: boolean
}) {
  const points = useRef<THREE.Points>(null)
  const data = useMemo(() => new Uint8Array(analyser.frequencyBinCount), [analyser])
  const paletteColors = useMemo(() => vortexPalettes[palette], [palette])
  const { positions, angles, radii, heights, speedOffsets, baseColors, colors } = useMemo(() => {
    const positions = new Float32Array(count * 3)
    const colors = new Float32Array(count * 3)
    const baseColors = new Float32Array(count * 3)
    const angles = new Float32Array(count)
    const radii = new Float32Array(count)
    const heights = new Float32Array(count)
    const speedOffsets = new Float32Array(count)
    const colorInside = new THREE.Color(paletteColors.inside)
    const colorOutside = new THREE.Color(paletteColors.outside)
    const colorCore = new THREE.Color(paletteColors.core)
    const color = new THREE.Color()

    for (let index = 0; index < count; index += 1) {
      const offset = index * 3
      const ratio = index / count
      const radius = 0.3 + Math.pow(ratio, 1.4) * (9 - 0.3)
      const angle = Math.random() * Math.PI * 2
      const height = -Math.pow(1 - radius / 9, 2) * 8 + (Math.random() - 0.5) * 0.4
      const normalizedDistance = (radius - 0.3) / (9 - 0.3)
      if (normalizedDistance < 0.25) {
        color.copy(colorCore).lerp(colorInside, normalizedDistance / 0.25)
      } else {
        color.copy(colorInside).lerp(colorOutside, (normalizedDistance - 0.25) / 0.75)
      }

      positions[offset] = Math.cos(angle) * radius
      positions[offset + 1] = height
      positions[offset + 2] = Math.sin(angle) * radius
      angles[index] = angle
      radii[index] = radius
      heights[index] = height
      speedOffsets[index] = 0.5 + Math.random() * 1.5
      colors[offset] = color.r
      colors[offset + 1] = color.g
      colors[offset + 2] = color.b
      baseColors[offset] = color.r
      baseColors[offset + 1] = color.g
      baseColors[offset + 2] = color.b
    }

    return { positions, angles, radii, heights, speedOffsets, baseColors, colors }
  }, [count, paletteColors])
  const texture = useMemo(() => createVortexTexture(crispness), [crispness])
  const audioSensitivity = sensitivity

  useEffect(() => () => texture.dispose(), [texture])

  useEffect(() => {
    if (points.current) points.current.visible = visible
  }, [visible])

  useFrame((state) => {
    if (!visible) return
    const now = state.clock.elapsedTime
    readByteSpectrum(analyser, data)
    if (!audioReactive) data.fill(0)
    const bassEnd = Math.max(1, Math.floor(data.length * 0.15))
    const midEnd = Math.max(bassEnd + 1, Math.floor(data.length * 0.5))
    let bassSum = 0
    let midSum = 0
    let trebleSum = 0
    for (let index = 0; index < data.length; index += 1) {
      if (index < bassEnd) bassSum += data[index]
      else if (index < midEnd) midSum += data[index]
      else trebleSum += data[index]
    }
    const bass = bassSum / bassEnd / 255
    const mid = midSum / (midEnd - bassEnd) / 255
    const trebleCount = Math.max(1, data.length - midEnd)
    const treble = trebleSum / trebleCount / 255
    const time = now * movementSpeed
    const geometry = points.current?.geometry
    if (!geometry) return

    const positionAttribute = geometry.attributes.position as THREE.BufferAttribute
    const colorAttribute = geometry.attributes.color as THREE.BufferAttribute
    const positionArray = positionAttribute.array as Float32Array
    const colorArray = colorAttribute.array as Float32Array

    for (let index = 0; index < count; index += 1) {
      const offset = index * 3
      const baseRadius = radii[index]
      const angle = angles[index] + time * (1.5 / (baseRadius + 0.2)) * speedOffsets[index] + Math.sin(angles[index] * 2 + time) * mid * audioSensitivity * 0.08
      const bassBoost = Math.min(0.25, bass * audioSensitivity * 0.18)
      const dynamicRadius = baseRadius * (1 + bassBoost * (1 - baseRadius / 9))
      const heightWave = Math.sin(time * 3 + baseRadius * 2) * treble * audioSensitivity * 0.4
      const glow = 1 + (bass * 0.6 + treble * 0.8) * audioSensitivity

      positionArray[offset] = Math.cos(angle) * dynamicRadius
      positionArray[offset + 1] = heights[index] * funnelStrength + heightWave
      positionArray[offset + 2] = Math.sin(angle) * dynamicRadius
      colorArray[offset] = Math.min(1, baseColors[offset] * glow)
      colorArray[offset + 1] = Math.min(1, baseColors[offset + 1] * glow)
      colorArray[offset + 2] = Math.min(1, baseColors[offset + 2] * glow)
    }

    positionAttribute.needsUpdate = true
    colorAttribute.needsUpdate = true
    if (points.current) {
      points.current.rotation.y = time * 0.05
    }
  })

  return (
    <points ref={points} visible={visible}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-color" args={[colors, 3]} />
      </bufferGeometry>
      <pointsMaterial
        size={particleSize}
        sizeAttenuation
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        vertexColors
        map={texture}
        transparent
        opacity={0.92}
      />
    </points>
  )
}

function ParticleField({ analyser, primaryColor, sensitivity, formation, count, cameraMovement, movementSpeed = 1 }: Omit<Props, 'bloom'> & { count: number }) {
  const points = useRef<THREE.Points>(null)
  const data = useMemo(() => new Uint8Array(analyser.frequencyBinCount), [analyser])
  const positions = useMemo(() => {
    const values = new Float32Array(count * 3)
    const columns = Math.ceil(Math.sqrt(count * 1.8))
    const rows = Math.ceil(count / columns)

    for (let index = 0; index < count; index += 1) {
      const base = index * 3
      const progress = index / Math.max(1, count - 1)

      if (formation === 'wave-travel') {
        const column = index % columns
        const row = Math.floor(index / columns)
        values[base] = (column / Math.max(1, columns - 1) - 0.5) * 4.8
        values[base + 1] = 1.05 - (row / Math.max(1, rows - 1)) * 2.1
        values[base + 2] = (Math.random() - 0.5) * 0.08
      } else {
        const arm = index % 7
        const angle = progress * Math.PI * 8 + arm * (Math.PI * 2 / 7)
        const radius = 0.35 + progress * 1.55
        values[base] = Math.cos(angle) * radius
        values[base + 1] = (Math.random() - 0.5) * 0.22
        values[base + 2] = Math.sin(angle) * radius
      }
    }

    return values
  }, [count, formation])

  useFrame((_, delta) => {
    readByteSpectrum(analyser, data)
    const mid = energy(data, 0.18, 0.55)
    if (cameraMovement && points.current) {
      points.current.rotation.y += delta * (0.08 + mid * 0.45) * movementSpeed
    }
  })

  return (
    <points ref={points}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial
        color={new THREE.Color(primaryColor)}
        size={0.035 + sensitivity / 4000}
        sizeAttenuation
        transparent
        opacity={0.9}
        blending={THREE.AdditiveBlending}
      />
    </points>
  )
}

export default function ParticleDance3D({
  analyser,
  primaryColor,
  secondaryColor,
  sensitivity,
  formation,
  bloom,
  cameraMovement,
  rainbow = false,
  particleCount = 45000,
  movementSpeed = 1,
  depth = 1,
  vortexPalette = 'cosmic',
  vortexSensitivity = 1.5,
  vortexFunnelStrength = 1.2,
  vortexParticleSize = 0.045,
  vortexCrispness = 1,
  vortexVisible = true,
  wavePalette = 'cosmic',
  waveSensitivity = 1.5,
  waveStrength = 1.2,
  waveParticleSize = 0.05,
  waveCrispness = 1,
  waveVisible = true,
  galaxySensitivity = 1.5,
  spherePalette = 'cosmic',
  sphereSensitivity = 1.5,
  sphereWaveStrength = 1.2,
  sphereParticleSize = 0.05,
  sphereCrispness = 1,
  sphereRingsVisible = true,
  audioReactive = true,
}: Props) {
  const quality = usePreviewQuality()
  return (
    <>
      <group scale={[depth, depth, depth]}>
        <GalaxyField
          analyser={analyser}
          count={previewParticleCount(particleCount, quality)}
          sensitivity={galaxySensitivity}
          movementSpeed={movementSpeed}
          audioReactive={audioReactive}
          active={formation === 'galaxy'}
        />
        <SphereField
          analyser={analyser}
          count={previewParticleCount(Math.min(particleCount, 32000), quality)}
          cameraMovement={cameraMovement}
          movementSpeed={movementSpeed}
          sensitivity={sphereSensitivity}
          palette={spherePalette}
          waveStrength={sphereWaveStrength}
          particleSize={sphereParticleSize}
          crispness={sphereCrispness}
          ringsVisible={sphereRingsVisible}
          audioReactive={audioReactive}
          active={formation === 'sphere'}
        />
        <WaveField
          analyser={analyser}
          count={previewParticleCount(Math.min(particleCount, 32400), quality)}
          sensitivity={waveSensitivity}
          cameraMovement={cameraMovement}
          movementSpeed={movementSpeed}
          palette={wavePalette}
          waveStrength={waveStrength}
          particleSize={waveParticleSize}
          crispness={waveCrispness}
          visible={waveVisible}
          audioReactive={audioReactive}
          active={formation === 'wave'}
        />
        {formation === 'vortex'
          ? <VortexField
            analyser={analyser}
            count={previewParticleCount(Math.min(particleCount, 22000), quality)}
            sensitivity={vortexSensitivity}
            movementSpeed={movementSpeed}
            palette={vortexPalette}
            funnelStrength={vortexFunnelStrength}
            particleSize={vortexParticleSize}
            crispness={vortexCrispness}
            visible={vortexVisible}
            audioReactive={audioReactive}
          />
          : formation !== 'galaxy' && formation !== 'sphere' && formation !== 'wave'
            ? <ParticleField analyser={analyser} primaryColor={primaryColor} secondaryColor={secondaryColor} sensitivity={sensitivity} formation={formation} count={previewParticleCount(particleCount, quality)} cameraMovement={cameraMovement} movementSpeed={movementSpeed} rainbow={rainbow} />
            : null}
        <RainbowController enabled={rainbow} color={primaryColor} />
      </group>
      {bloom && (
        <EffectComposer>
          <Bloom intensity={1.45} luminanceThreshold={0.08} mipmapBlur radius={0.8} />
        </EffectComposer>
      )}
    </>
  )
}
