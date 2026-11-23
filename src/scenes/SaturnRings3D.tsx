import { readByteSpectrum } from '../audioSampling'
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { EffectComposer } from '@react-three/postprocessing'
import Bloom from '../components/AutomatedBloom'

export type SaturnPalette = 'cosmic' | 'cyber' | 'emerald' | 'solar'

const palettes: Record<SaturnPalette, { inside: string; outside: string; core: string }> = {
  cosmic: { inside: '#ec4899', outside: '#3b82f6', core: '#a855f7' },
  cyber: { inside: '#facc15', outside: '#06b6d4', core: '#ef4444' },
  emerald: { inside: '#34d399', outside: '#0284c7', core: '#10b981' },
  solar: { inside: '#f97316', outside: '#b91c1c', core: '#fde047' },
}

type Props = {
  analyser: AnalyserNode
  palette: SaturnPalette
  sensitivity: number
  shockwaveStrength: number
  particleSize: number
  crispness: number
  movementSpeed: number
  asteroids: boolean
  bloom: boolean
  rainbow: boolean
  audioReactive: boolean
}

const asteroidCount = 8000

function createParticleTexture(crispness: number) {
  const canvas = document.createElement('canvas')
  canvas.width = 32
  canvas.height = 32
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Não foi possível criar a textura dos asteroides')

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

export default function SaturnRings3D({
  analyser,
  palette,
  sensitivity,
  shockwaveStrength,
  particleSize,
  crispness,
  movementSpeed,
  asteroids,
  bloom,
  rainbow,
  audioReactive,
}: Props) {
  const planet = useRef<THREE.Group>(null)
  const points = useRef<THREE.Points>(null)
  const frequencyData = useMemo(() => new Uint8Array(analyser.frequencyBinCount), [analyser])
  const colors = useMemo(() => palettes[palette], [palette])
  const particleTexture = useMemo(() => createParticleTexture(crispness), [crispness])
  const particleColor = useMemo(() => new THREE.Color(), [])

  const orbit = useMemo(() => {
    const positions = new Float32Array(asteroidCount * 3)
    const baseColors = new Float32Array(asteroidCount * 3)
    const radii = new Float32Array(asteroidCount)
    const angles = new Float32Array(asteroidCount)
    const speeds = new Float32Array(asteroidCount)
    const heights = new Float32Array(asteroidCount)
    const normalizedRadii = new Float32Array(asteroidCount)

    for (let index = 0; index < asteroidCount; index += 1) {
      const offset = index * 3
      const normalizedRadius = Math.pow(Math.random(), 0.7)
      const radius = 2.8 + normalizedRadius * (8.5 - 2.8)
      const angle = Math.random() * Math.PI * 2
      const height = (Math.random() - 0.5) * 0.4 * (1 - normalizedRadius * 0.5)
      positions[offset] = Math.cos(angle) * radius
      positions[offset + 1] = height
      positions[offset + 2] = Math.sin(angle) * radius
      radii[index] = radius
      angles[index] = angle
      speeds[index] = (0.2 + (1 - normalizedRadius) * 0.8) * (Math.random() < 0.1 ? -1 : 1)
      heights[index] = height
      normalizedRadii[index] = normalizedRadius
    }

    return { positions, baseColors, radii, angles, speeds, heights, normalizedRadii }
  }, [])

  const displayColors = useMemo(() => new Float32Array(orbit.baseColors), [orbit])
  const insideColor = useMemo(() => new THREE.Color(colors.inside), [colors])
  const outsideColor = useMemo(() => new THREE.Color(colors.outside), [colors])

  useEffect(() => {
    const color = new THREE.Color()
    for (let index = 0; index < asteroidCount; index += 1) {
      const offset = index * 3
      color.copy(insideColor).lerp(outsideColor, orbit.normalizedRadii[index])
      orbit.baseColors[offset] = color.r
      orbit.baseColors[offset + 1] = color.g
      orbit.baseColors[offset + 2] = color.b
      displayColors[offset] = color.r
      displayColors[offset + 1] = color.g
      displayColors[offset + 2] = color.b
    }
    const colorAttribute = points.current?.geometry.attributes.color
    if (colorAttribute) colorAttribute.needsUpdate = true
  }, [displayColors, insideColor, orbit, outsideColor])

  useEffect(() => () => particleTexture.dispose(), [particleTexture])

  useFrame((state, delta) => {
    readByteSpectrum(analyser, frequencyData)
    if (!audioReactive) frequencyData.fill(0)

    const bandAverage = (from: number, to: number) => {
      const start = Math.floor(frequencyData.length * from)
      const end = Math.max(start + 1, Math.floor(frequencyData.length * to))
      let total = 0
      for (let index = start; index < end; index += 1) total += frequencyData[index]
      return total / ((end - start) * 255) * sensitivity
    }

    const bass = bandAverage(0, 0.15)
    const mid = bandAverage(0.15, 0.5)
    const treble = bandAverage(0.5, 1)
    const time = state.clock.elapsedTime * movementSpeed

    if (planet.current) {
      const scale = 1 + bass * 0.45
      planet.current.scale.setScalar(scale)
      planet.current.rotation.y = time * 0.3
      planet.current.rotation.x = Math.sin(time * 0.5) * 0.2
    }

    const object = points.current
    if (!object) return

    const positionAttribute = object.geometry.attributes.position as THREE.BufferAttribute
    const colorAttribute = object.geometry.attributes.color as THREE.BufferAttribute
    const positions = positionAttribute.array as Float32Array
    const renderedColors = colorAttribute.array as Float32Array

    for (let index = 0; index < asteroidCount; index += 1) {
      const offset = index * 3
      orbit.angles[index] += orbit.speeds[index] * delta * 0.6 * (1 + mid * 0.8)
      const angle = orbit.angles[index]
      const radius = orbit.radii[index]
        + bass * shockwaveStrength * (1.2 / (orbit.radii[index] * 0.5))
        + Math.sin(angle * 3 + time * 2) * (treble * 0.2)

      positions[offset] = Math.cos(angle) * radius
      positions[offset + 1] = orbit.heights[index] + Math.sin(angle * 5 + time * 3) * (mid * 0.3)
      positions[offset + 2] = Math.sin(angle) * radius

      if (rainbow) {
        particleColor.setHSL((time * 0.12 + orbit.normalizedRadii[index] * 0.8) % 1, 1, 0.6)
      } else {
        particleColor.setRGB(
          orbit.baseColors[offset],
          orbit.baseColors[offset + 1],
          orbit.baseColors[offset + 2],
        )
      }
      const glow = 1 + bass * 1.2 + treble * 1.5
      renderedColors[offset] = Math.min(1, particleColor.r * glow)
      renderedColors[offset + 1] = Math.min(1, particleColor.g * glow)
      renderedColors[offset + 2] = Math.min(1, particleColor.b * glow)
    }

    positionAttribute.needsUpdate = true
    colorAttribute.needsUpdate = true
    object.rotation.y = time * 0.05
  })

  return (
    <>
      <group ref={planet}>
        <mesh>
          <icosahedronGeometry args={[1.6, 3]} />
          <meshBasicMaterial color={colors.core} transparent opacity={0.85} />
        </mesh>
        <mesh scale={1.05}>
          <icosahedronGeometry args={[1.6, 3]} />
          <meshBasicMaterial color="#fff" wireframe transparent opacity={0.25} />
        </mesh>
      </group>
      {asteroids && (
        <points ref={points} rotation={[0.2, 0, 0.1]}>
          <bufferGeometry>
            <bufferAttribute attach="attributes-position" args={[orbit.positions, 3]} />
            <bufferAttribute attach="attributes-color" args={[displayColors, 3]} />
          </bufferGeometry>
          <pointsMaterial
            map={particleTexture}
            size={particleSize}
            sizeAttenuation
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            vertexColors
            transparent
            opacity={0.95}
          />
        </points>
      )}
      {bloom && (
        <EffectComposer>
          <Bloom intensity={1.25} luminanceThreshold={0.12} mipmapBlur radius={0.7} />
        </EffectComposer>
      )}
    </>
  )
}
