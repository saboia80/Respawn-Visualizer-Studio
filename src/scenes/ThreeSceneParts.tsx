import { readByteSpectrum } from '../audioSampling'
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { EffectComposer } from '@react-three/postprocessing'
import Bloom from '../components/AutomatedBloom'

const bandEnergy = (data: Uint8Array, from: number, to: number) => {
  const start = Math.floor(data.length * from)
  const end = Math.max(start + 1, Math.floor(data.length * to))
  let total = 0
  for (let index = start; index < end; index += 1) total += data[index]
  return total / (end - start) / 255
}

const ringCount = 6
const pointsPerRing = 180
const baseRadius = 1.5
const radiusStep = 1.1

export type RingPalette = 'cosmic' | 'cyber' | 'emerald' | 'solar'

const ringPalettes: Record<RingPalette, { inside: string; outside: string; core: string }> = {
  cosmic: { inside: '#ec4899', outside: '#3b82f6', core: '#a855f7' },
  cyber: { inside: '#facc15', outside: '#06b6d4', core: '#ef4444' },
  emerald: { inside: '#34d399', outside: '#0284c7', core: '#10b981' },
  solar: { inside: '#f97316', outside: '#b91c1c', core: '#fde047' },
}

type Props = {
  analyser: AnalyserNode
  audioReactive: boolean
  secondaryColor: string
  bloom: boolean
  cameraMovement: boolean
  rainbow?: boolean
  palette: RingPalette
  sensitivity: number
  heightScale: number
  particleSize: number
  crispness: number
  rotationSpeed: number
  visible: boolean
}

export function NeonEqualizerRings({
  analyser,
  audioReactive,
  secondaryColor,
  bloom,
  cameraMovement,
  rainbow = false,
  palette,
  sensitivity,
  heightScale,
  particleSize,
  crispness,
  rotationSpeed,
  visible,
}: Props) {
  const points = useRef<THREE.Points>(null)
  const dust = useRef<THREE.Points>(null)
  const data = useMemo(() => new Uint8Array(analyser.frequencyBinCount), [analyser])
  const paletteColors = ringPalettes[palette]
  const primary = useMemo(() => new THREE.Color(paletteColors.inside), [paletteColors])
  const secondary = useMemo(() => new THREE.Color(paletteColors.outside), [paletteColors])
  const core = useMemo(() => new THREE.Color(paletteColors.core), [paletteColors])

  const { positions, baseColors, ringAngles, ringRadii } = useMemo(() => {
    const total = ringCount * pointsPerRing
    const positions = new Float32Array(total * 3)
    const colors = new Float32Array(total * 3)
    const ringAngles = new Float32Array(total)
    const ringRadii = new Float32Array(total)

    for (let ring = 0; ring < ringCount; ring += 1) {
      const progress = ring / (ringCount - 1)
      const ringColor = progress < 0.5
        ? core.clone().lerp(primary, progress * 2)
        : primary.clone().lerp(secondary, (progress - 0.5) * 2)
      const radius = baseRadius + ring * radiusStep

      for (let point = 0; point < pointsPerRing; point += 1) {
        const index = ring * pointsPerRing + point
        const offset = index * 3
        const angle = point / pointsPerRing * Math.PI * 2
        positions[offset] = Math.cos(angle) * radius
        positions[offset + 1] = 0
        positions[offset + 2] = Math.sin(angle) * radius
        colors[offset] = ringColor.r
        colors[offset + 1] = ringColor.g
        colors[offset + 2] = ringColor.b
        ringAngles[index] = angle
        ringRadii[index] = radius
      }
    }

    return { positions, baseColors: colors, ringAngles, ringRadii }
  }, [core, primary, secondary])
  const displayColors = useMemo(() => new Float32Array(baseColors), [baseColors])

  const dustPositions = useMemo(() => {
    const values = new Float32Array(70 * 3)
    for (let index = 0; index < 70; index += 1) {
      const angle = Math.random() * Math.PI * 2
      const radius = 1.6 + Math.random() * 1.4
      values[index * 3] = Math.cos(angle) * radius
      values[index * 3 + 1] = (Math.random() - 0.5) * 2
      values[index * 3 + 2] = Math.sin(angle) * radius
    }
    return values
  }, [])

  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 32
    canvas.height = 32
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Não foi possível criar a textura dos anéis equalizadores')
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

  useFrame((state) => {
    readByteSpectrum(analyser, data)
    if (!audioReactive) data.fill(0)
    const geometry = points.current?.geometry
    if (!geometry) return

    const positionAttribute = geometry.attributes.position as THREE.BufferAttribute
    const colorAttribute = geometry.attributes.color as THREE.BufferAttribute
    const positionArray = positionAttribute.array as Float32Array
    const colorArray = colorAttribute.array as Float32Array
    const baseColorArray = baseColors
    const time = state.clock.elapsedTime * rotationSpeed
    const audioSensitivity = sensitivity

    for (let ring = 0; ring < ringCount; ring += 1) {
      const direction = ring % 2 === 0 ? 1 : -1
      const rotation = cameraMovement
        ? time * (0.2 + (ringCount - ring) * 0.05) * direction
        : 0
      const frequencyIndex = Math.floor((ring / ringCount) * data.length * 0.75)
      const frequency = (data[frequencyIndex] / 255) * audioSensitivity

      for (let point = 0; point < pointsPerRing; point += 1) {
        const index = ring * pointsPerRing + point
        const offset = index * 3
        const angle = ringAngles[index]
        const currentAngle = angle + rotation
        const wave = Math.sin(angle * 4 + time * 2) * 0.15
        const height = frequency * heightScale + wave * (frequency + 0.1)
        const radius = ringRadii[index] + frequency * 0.3
        const glow = 1 + frequency * 1.5

        positionArray[offset] = Math.cos(currentAngle) * radius
        positionArray[offset + 1] = height
        positionArray[offset + 2] = Math.sin(currentAngle) * radius

        if (rainbow) {
          const rainbowColor = new THREE.Color().setHSL((time * 0.12 + ring / ringCount) % 1, 1, 0.6)
          colorArray[offset] = Math.min(1, rainbowColor.r * glow)
          colorArray[offset + 1] = Math.min(1, rainbowColor.g * glow)
          colorArray[offset + 2] = Math.min(1, rainbowColor.b * glow)
        } else {
          colorArray[offset] = Math.min(1, baseColorArray[offset] * glow)
          colorArray[offset + 1] = Math.min(1, baseColorArray[offset + 1] * glow)
          colorArray[offset + 2] = Math.min(1, baseColorArray[offset + 2] * glow)
        }
      }
    }

    positionAttribute.needsUpdate = true
    colorAttribute.needsUpdate = true
    if (dust.current) {
      if (cameraMovement) dust.current.rotation.y = time * 0.1
      ;(dust.current.material as THREE.PointsMaterial).size = 0.025 + bandEnergy(data, 0, 0.18) * 0.05
    }
  })

  return (
    <group>
      <points ref={points} visible={visible}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[positions, 3]} />
          <bufferAttribute attach="attributes-color" args={[displayColors, 3]} />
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
      <points ref={dust}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[dustPositions, 3]} />
        </bufferGeometry>
        <pointsMaterial
          color={secondaryColor}
          size={0.03}
          transparent
          opacity={0.75}
          blending={THREE.AdditiveBlending}
        />
      </points>
      {bloom && (
        <EffectComposer>
          <Bloom intensity={1.25} luminanceThreshold={0.12} mipmapBlur radius={0.7} />
        </EffectComposer>
      )}
    </group>
  )
}
