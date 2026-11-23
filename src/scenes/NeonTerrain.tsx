import { readByteSpectrum } from '../audioSampling'
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { EffectComposer } from '@react-three/postprocessing'
import Bloom from '../components/AutomatedBloom'

export type TerrainPalette = 'cosmic' | 'cyber' | 'emerald' | 'solar'

const palettes: Record<TerrainPalette, { grid: string; sun: string; particles: string; background: string }> = {
  cosmic: { grid: '#ec4899', sun: '#f43f5e', particles: '#a855f7', background: '#030008' },
  cyber: { grid: '#06b6d4', sun: '#facc15', particles: '#3b82f6', background: '#00060c' },
  emerald: { grid: '#10b981', sun: '#34d399', particles: '#059669', background: '#000a05' },
  solar: { grid: '#f97316', sun: '#ef4444', particles: '#fde047', background: '#0a0300' },
}

const terrainWidth = 70
const terrainDepth = 90
const segmentsX = 70
const segmentsZ = 90
const starCount = 2000

function terrainNoise(x: number, z: number) {
  return Math.sin(x * 0.07) * Math.cos(z * 0.07) + Math.sin(x * 0.03 + z * 0.04) * 1.5
}

function createParticleTexture(crispness: number) {
  const canvas = document.createElement('canvas')
  canvas.width = 32
  canvas.height = 32
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Não foi possível criar a textura das partículas do terreno')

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

  const texture = new THREE.CanvasTexture(canvas)
  const filter = crispness > 0.5 ? THREE.NearestFilter : THREE.LinearFilter
  texture.magFilter = filter
  texture.minFilter = filter
  return texture
}

type Props = {
  analyser: AnalyserNode
  palette: TerrainPalette
  sensitivity: number
  heightScale: number
  speed: number
  crispness: number
  dustVisible: boolean
  bloom: boolean
  rainbow: boolean
  audioReactive: boolean
  transparentBackground: boolean
}

export default function NeonTerrain({
  analyser,
  palette,
  sensitivity,
  heightScale,
  speed,
  crispness,
  dustVisible,
  bloom,
  rainbow,
  audioReactive,
  transparentBackground,
}: Props) {
  const terrain = useRef<THREE.Mesh>(null)
  const sun = useRef<THREE.Mesh>(null)
  const sunGlow = useRef<THREE.Mesh>(null)
  const stars = useRef<THREE.Points>(null)
  const frequencyData = useMemo(() => new Uint8Array(analyser.frequencyBinCount), [analyser])
  const colors = palettes[palette]
  const texture = useMemo(() => createParticleTexture(crispness), [crispness])

  useEffect(() => () => texture.dispose(), [texture])

  const { positions, baseHeights, indices } = useMemo(() => {
    const vertexCount = (segmentsX + 1) * (segmentsZ + 1)
    const positions = new Float32Array(vertexCount * 3)
    const baseHeights = new Float32Array(vertexCount)
    const indices = new Uint32Array(segmentsX * segmentsZ * 6)
    const halfWidth = terrainWidth / 2
    const halfDepth = terrainDepth / 2
    let vertex = 0

    for (let zIndex = 0; zIndex <= segmentsZ; zIndex += 1) {
      for (let xIndex = 0; xIndex <= segmentsX; xIndex += 1) {
        const x = xIndex / segmentsX * terrainWidth - halfWidth
        const z = zIndex / segmentsZ * terrainDepth - halfDepth
        const edge = Math.pow(Math.abs(x) / halfWidth, 2.2)
        const baseHeight = terrainNoise(x, z) * edge * heightScale * 3
        const offset = vertex * 3
        positions[offset] = x
        positions[offset + 1] = baseHeight
        positions[offset + 2] = z
        baseHeights[vertex] = baseHeight
        vertex += 1
      }
    }

    let indexOffset = 0
    const rowLength = segmentsX + 1
    for (let zIndex = 0; zIndex < segmentsZ; zIndex += 1) {
      for (let xIndex = 0; xIndex < segmentsX; xIndex += 1) {
        const a = zIndex * rowLength + xIndex
        const b = a + rowLength
        indices[indexOffset] = a
        indices[indexOffset + 1] = b
        indices[indexOffset + 2] = a + 1
        indices[indexOffset + 3] = a + 1
        indices[indexOffset + 4] = b
        indices[indexOffset + 5] = b + 1
        indexOffset += 6
      }
    }

    return { positions, baseHeights, indices }
  }, [heightScale])

  const starPositions = useMemo(() => {
    const values = new Float32Array(starCount * 3)
    for (let index = 0; index < starCount; index += 1) {
      const offset = index * 3
      values[offset] = (Math.random() - 0.5) * 80
      values[offset + 1] = Math.random() * 30 - 2
      values[offset + 2] = (Math.random() - 0.5) * 80 - 15
    }
    return values
  }, [])

  useFrame((state, delta) => {
    readByteSpectrum(analyser, frequencyData)
    if (!audioReactive) frequencyData.fill(0)
    let bass = 0
    let mid = 0
    const bassEnd = Math.max(1, Math.floor(frequencyData.length * 0.15))
    const midEnd = Math.max(bassEnd + 1, Math.floor(frequencyData.length * 0.5))
    for (let index = 0; index < bassEnd; index += 1) bass += frequencyData[index]
    for (let index = bassEnd; index < midEnd; index += 1) mid += frequencyData[index]
    bass = bass / (bassEnd * 255) * sensitivity
    mid = mid / ((midEnd - bassEnd) * 255) * sensitivity
    const time = state.clock.elapsedTime * speed

    const terrainObject = terrain.current
    const positionAttribute = terrainObject?.geometry.attributes.position as THREE.BufferAttribute | undefined
    if (terrainObject && positionAttribute) {
      const array = positionAttribute.array as Float32Array
      for (let index = 0; index < baseHeights.length; index += 1) {
        const offset = index * 3
        const x = positions[offset]
        const z = positions[offset + 2]
        const wave = Math.sin(z * 0.4 - time * 6) * (bass * 1.8)
          + Math.cos(x * 0.3 + time * 4) * (mid * 0.8)
        array[offset + 1] = baseHeights[index] + wave
      }
      positionAttribute.needsUpdate = true
    }

    const pulse = 1 + bass * 0.4
    sun.current?.scale.set(pulse, pulse, 1)
    sunGlow.current?.scale.set(pulse * 1.15, pulse * 1.15, 1)

    const starPoints = stars.current
    const starAttribute = starPoints?.geometry.attributes.position as THREE.BufferAttribute | undefined
    if (starAttribute && dustVisible) {
      const array = starAttribute.array as Float32Array
      for (let index = 0; index < starCount; index += 1) {
        const offset = index * 3 + 2
        array[offset] += (6 + frequencyData[Math.floor(frequencyData.length * 0.7)] / 255 * 18) * speed * delta
        if (array[offset] > 20) array[offset] = -60
      }
      starAttribute.needsUpdate = true
    }

    if (sun.current && rainbow) {
      const hue = (state.clock.elapsedTime * 0.12) % 1
      ;(sun.current.material as THREE.MeshBasicMaterial).color.setHSL(hue, 1, 0.6)
      ;(sunGlow.current?.material as THREE.MeshBasicMaterial | undefined)?.color.setHSL(hue, 1, 0.6)
    }
  })

  return (
    <>
      {!transparentBackground && <color attach="background" args={[colors.background]} />}
      <fogExp2 attach="fog" args={[colors.background, 0.025]} />
      <mesh ref={terrain} position={[0, -2, -27]}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[positions, 3]} />
          <bufferAttribute attach="index" args={[indices, 1]} />
        </bufferGeometry>
        <meshBasicMaterial color={colors.grid} wireframe transparent opacity={0.85} />
      </mesh>
      <mesh ref={sun} position={[0, 4, -45]}>
        <circleGeometry args={[10, 32]} />
        <meshBasicMaterial color={rainbow ? '#ffffff' : colors.sun} side={THREE.DoubleSide} transparent opacity={0.9} />
      </mesh>
      <mesh ref={sunGlow} position={[0, 4, -45.1]}>
        <circleGeometry args={[12.5, 32]} />
        <meshBasicMaterial color={rainbow ? '#ffffff' : colors.sun} side={THREE.DoubleSide} transparent opacity={0.25} />
      </mesh>
      <points ref={stars} visible={dustVisible}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[starPositions, 3]} />
        </bufferGeometry>
        <pointsMaterial
          color={colors.particles}
          size={0.06}
          sizeAttenuation
          transparent
          opacity={0.8}
          blending={THREE.AdditiveBlending}
          map={texture}
        />
      </points>
      {bloom && (
        <EffectComposer>
          <Bloom intensity={1.35} luminanceThreshold={0.08} mipmapBlur radius={0.8} />
        </EffectComposer>
      )}
    </>
  )
}
