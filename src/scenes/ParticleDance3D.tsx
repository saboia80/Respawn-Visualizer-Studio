import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Bloom, DepthOfField, EffectComposer } from '@react-three/postprocessing'

export type ParticleFormation = 'galaxy' | 'sphere' | 'wave' | 'wave-travel' | 'vortex'
type Props = { analyser: AnalyserNode; primaryColor: string; secondaryColor: string; sensitivity: number; formation: ParticleFormation; bloom: boolean; cameraMovement: boolean; rainbow?: boolean; particleCount?: number; movementSpeed?: number; depth?: number }
const energy = (data: Uint8Array, from: number, to: number) => { let value = 0; const start = Math.floor(data.length * from), end = Math.max(start + 1, Math.floor(data.length * to)); for (let i = start; i < end; i += 1) value += data[i]; return value / (end - start) / 255 }
function RainbowController({ enabled }: { enabled: boolean }) { useFrame((state) => { state.scene.traverse((object) => { const material = (object as THREE.Mesh | THREE.Points).material as THREE.Material & { color?: THREE.Color }; if (!material?.color) return; if (enabled) material.color.setHSL((state.clock.elapsedTime * .12 + object.id * .001) % 1, 1, .6); else material.color.set(0xffffff) }) }); return null }

function GalaxyField({ analyser, count, primaryColor, secondaryColor, sensitivity, movementSpeed }: { analyser: AnalyserNode; count: number; primaryColor: string; secondaryColor: string; sensitivity: number; movementSpeed: number }) {
  const points = useRef<THREE.Points>(null)
  const data = useMemo(() => new Uint8Array(analyser.frequencyBinCount), [analyser])
  const { positions, baseColors } = useMemo(() => {
    const positions = new Float32Array(count * 3)
    const colors = new Float32Array(count * 3)
    const inside = new THREE.Color(primaryColor)
    const outside = new THREE.Color(secondaryColor)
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

      color.copy(inside).lerp(outside, radius / 7)
      color.r += (Math.random() - 0.5) * 0.1
      color.g += (Math.random() - 0.5) * 0.1
      color.b += (Math.random() - 0.5) * 0.1
      colors[offset] = color.r
      colors[offset + 1] = color.g
      colors[offset + 2] = color.b
    }

    return { positions, baseColors: colors }
  }, [count, primaryColor, secondaryColor])
  const displayColors = useMemo(() => new Float32Array(baseColors), [baseColors])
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
  const audioSensitivity = sensitivity / 65 * 1.5

  useEffect(() => () => texture.dispose(), [texture])

  useFrame((_, delta) => {
    analyser.getByteFrequencyData(data)
    const bandAverage = (from: number, to: number) => {
      const start = Math.floor(data.length * from)
      const end = Math.max(start + 1, Math.floor(data.length * to))
      let total = 0
      for (let index = start; index < end; index += 1) total += data[index]
      return total / ((end - start) * 255) * audioSensitivity
    }

    const avgBass = bandAverage(0, 0.2)
    const avgMid = bandAverage(0.2, 0.6)
    const avgTreble = bandAverage(0.6, 1)
    const object = points.current
    if (!object) return

    object.rotation.y += delta * (0.09 * movementSpeed + avgMid * 0.24)
    const targetScale = 1 + avgBass * 0.45
    object.scale.lerp(new THREE.Vector3(targetScale, targetScale + avgBass * 0.2, targetScale), 1 - Math.exp(-delta * 6.32))

    const colorAttribute = object.geometry.attributes.color as THREE.BufferAttribute
    const colorArray = colorAttribute.array as Float32Array

    for (let index = 0; index < count; index += 1) {
      const offset = index * 3
      colorArray[offset] = Math.min(1, baseColors[offset] + avgBass * 0.6)
      colorArray[offset + 1] = Math.min(1, baseColors[offset + 1] + avgTreble * 0.5)
      colorArray[offset + 2] = Math.min(1, baseColors[offset + 2] + avgMid * 0.7)
    }

    colorAttribute.needsUpdate = true
  })

  return (
    <points ref={points}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-color" args={[displayColors, 3]} />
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

function SphereField({ analyser, count, primaryColor, secondaryColor, cameraMovement, movementSpeed }: {
  analyser: AnalyserNode
  count: number
  primaryColor: string
  secondaryColor: string
  cameraMovement: boolean
  movementSpeed: number
}) {
  const points = useRef<THREE.Points>(null)
  const data = useMemo(() => new Uint8Array(analyser.frequencyBinCount), [analyser])
  const { positions, colors } = useMemo(() => {
    const positions = new Float32Array(count * 3)
    const colors = new Float32Array(count * 3)
    const colorInside = new THREE.Color(primaryColor)
    const colorOutside = new THREE.Color(secondaryColor)

    for (let index = 0; index < count; index += 1) {
      const offset = index * 3
      const phi = Math.acos(-1 + (2 * index) / count)
      const theta = Math.sqrt(count * Math.PI) * phi
      const radiusFactor = 0.75 + Math.random() * 0.25
      const radius = 3.5 * radiusFactor

      positions[offset] = radius * Math.cos(theta) * Math.sin(phi)
      positions[offset + 1] = radius * Math.sin(theta) * Math.sin(phi)
      positions[offset + 2] = radius * Math.cos(phi)

      const color = colorInside.clone().lerp(colorOutside, radiusFactor)
      colors[offset] = color.r
      colors[offset + 1] = color.g
      colors[offset + 2] = color.b
    }

    return { positions, colors }
  }, [count, primaryColor, secondaryColor])
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 32
    canvas.height = 32
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Não foi possível criar a textura pixelada da esfera')
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, 32, 32)
    const particleTexture = new THREE.CanvasTexture(canvas)
    particleTexture.magFilter = THREE.NearestFilter
    particleTexture.minFilter = THREE.NearestFilter
    return particleTexture
  }, [])

  useEffect(() => () => texture.dispose(), [texture])

  useFrame((_, delta) => {
    analyser.getByteFrequencyData(data)
    const mid = energy(data, 0.18, 0.55)
    if (cameraMovement && points.current) {
      points.current.rotation.y += delta * (0.08 + mid * 0.45) * movementSpeed
    }
  })

  return (
    <points ref={points}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-color" args={[colors, 3]} />
      </bufferGeometry>
      <pointsMaterial
        size={0.05}
        sizeAttenuation
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        vertexColors
        map={texture}
        transparent
        opacity={0.9}
      />
    </points>
  )
}

function WaveField({ analyser, count, primaryColor, secondaryColor, sensitivity, cameraMovement, movementSpeed }: {
  analyser: AnalyserNode
  count: number
  primaryColor: string
  secondaryColor: string
  sensitivity: number
  cameraMovement: boolean
  movementSpeed: number
}) {
  const points = useRef<THREE.Points>(null)
  const data = useMemo(() => new Uint8Array(analyser.frequencyBinCount), [analyser])
  const { positions, originalPositions, baseColors, colors, gridX, gridZ } = useMemo(() => {
    const gridX = Math.ceil(Math.sqrt(count))
    const gridZ = Math.ceil(count / gridX)
    const spacing = 0.12
    const positions = new Float32Array(count * 3)
    const originalPositions = new Float32Array(count * 3)
    const baseColors = new Float32Array(count * 3)
    const colors = new Float32Array(count * 3)
    const colorInside = new THREE.Color(primaryColor)
    const colorOutside = new THREE.Color(secondaryColor)
    const halfX = gridX * spacing / 2
    const halfZ = gridZ * spacing / 2
    const maxRadius = Math.hypot(halfX, halfZ)
    let index = 0

    for (let x = 0; x < gridX && index < count; x += 1) {
      for (let z = 0; z < gridZ && index < count; z += 1) {
        const offset = index * 3
        const posX = x * spacing - halfX
        const posZ = z * spacing - halfZ
        const mix = Math.min(Math.hypot(posX, posZ) / maxRadius, 1)
        const color = colorInside.clone().lerp(colorOutside, mix)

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
        index += 1
      }
    }

    return { positions, originalPositions, baseColors, colors, gridX, gridZ }
  }, [count, primaryColor, secondaryColor])
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 32
    canvas.height = 32
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Não foi possível criar a textura pixelada da onda')
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, 32, 32)
    const particleTexture = new THREE.CanvasTexture(canvas)
    particleTexture.magFilter = THREE.NearestFilter
    particleTexture.minFilter = THREE.NearestFilter
    return particleTexture
  }, [])
  const audioSensitivity = sensitivity / 65 * 1.5

  useEffect(() => () => texture.dispose(), [texture])

  useFrame((state) => {
    analyser.getByteFrequencyData(data)
    const bass = energy(data, 0, 0.2) * audioSensitivity
    const mid = energy(data, 0.2, 0.7) * audioSensitivity
    const treble = energy(data, 0.7, 1) * audioSensitivity
    const geometry = points.current?.geometry
    if (!geometry) return

    const positionAttribute = geometry.attributes.position as THREE.BufferAttribute
    const colorAttribute = geometry.attributes.color as THREE.BufferAttribute
    const positionArray = positionAttribute.array as Float32Array
    const colorArray = colorAttribute.array as Float32Array
    const time = state.clock.elapsedTime * movementSpeed
    let index = 0

    for (let x = 0; x < gridX && index < count; x += 1) {
      for (let z = 0; z < gridZ && index < count; z += 1) {
        const offset = index * 3
        const originalX = originalPositions[offset]
        const originalZ = originalPositions[offset + 2]
        const distance = Math.hypot(originalX, originalZ)
        const wave1 = Math.sin(distance * 0.8 - time * 3) * (0.3 + bass * 1.5)
        const wave2 = Math.cos(originalX * 0.6 + time * 2) * (0.2 + mid)
        const wave3 = Math.sin(originalZ * 0.6 + time * 2.5) * (0.15 + treble * 0.8)
        const height = (wave1 + wave2 + wave3) * 1.2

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
    <points ref={points}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-color" args={[colors, 3]} />
      </bufferGeometry>
      <pointsMaterial
        size={0.05}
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

function VortexField({ analyser, count, primaryColor, secondaryColor, sensitivity, movementSpeed }: {
  analyser: AnalyserNode
  count: number
  primaryColor: string
  secondaryColor: string
  sensitivity: number
  movementSpeed: number
}) {
  const points = useRef<THREE.Points>(null)
  const data = useMemo(() => new Uint8Array(analyser.frequencyBinCount), [analyser])
  const { positions, angles, radii, heights, speedOffsets, baseColors, colors } = useMemo(() => {
    const positions = new Float32Array(count * 3)
    const colors = new Float32Array(count * 3)
    const baseColors = new Float32Array(count * 3)
    const angles = new Float32Array(count)
    const radii = new Float32Array(count)
    const heights = new Float32Array(count)
    const speedOffsets = new Float32Array(count)
    const colorInside = new THREE.Color(primaryColor)
    const colorOutside = new THREE.Color(secondaryColor)
    const colorCore = colorInside.clone().lerp(colorOutside, 0.5)

    for (let index = 0; index < count; index += 1) {
      const offset = index * 3
      const ratio = index / count
      const radius = 0.3 + Math.pow(ratio, 1.4) * (9 - 0.3)
      const angle = Math.random() * Math.PI * 2
      const height = -Math.pow(1 - radius / 9, 2) * 8 + (Math.random() - 0.5) * 0.4
      const normalizedDistance = (radius - 0.3) / (9 - 0.3)
      const color = normalizedDistance < 0.25
        ? colorCore.clone().lerp(colorInside, normalizedDistance / 0.25)
        : colorInside.clone().lerp(colorOutside, (normalizedDistance - 0.25) / 0.75)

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
  }, [count, primaryColor, secondaryColor])
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 32
    canvas.height = 32
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Não foi possível criar a textura pixelada do vórtice')
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, 32, 32)
    const particleTexture = new THREE.CanvasTexture(canvas)
    particleTexture.magFilter = THREE.NearestFilter
    particleTexture.minFilter = THREE.NearestFilter
    return particleTexture
  }, [])
  const audioSensitivity = sensitivity / 65 * 1.5

  useEffect(() => () => texture.dispose(), [texture])

  useFrame((state) => {
    analyser.getByteFrequencyData(data)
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
    const time = state.clock.elapsedTime * movementSpeed
    const geometry = points.current?.geometry
    if (!geometry) return

    const positionAttribute = geometry.attributes.position as THREE.BufferAttribute
    const colorAttribute = geometry.attributes.color as THREE.BufferAttribute
    const positionArray = positionAttribute.array as Float32Array
    const colorArray = colorAttribute.array as Float32Array

    for (let index = 0; index < count; index += 1) {
      const offset = index * 3
      const baseRadius = radii[index]
      const angle = angles[index] + time * (1.5 / (baseRadius + 0.2)) * speedOffsets[index] * (1 + mid * audioSensitivity)
      const bassBoost = bass * audioSensitivity * 0.8
      const dynamicRadius = baseRadius * (1 + bassBoost * (1 - baseRadius / 9))
      const heightWave = Math.sin(time * 3 + baseRadius * 2) * treble * audioSensitivity * 0.4
      const glow = 1 + (bass * 0.6 + treble * 0.8) * audioSensitivity

      positionArray[offset] = Math.cos(angle) * dynamicRadius
      positionArray[offset + 1] = heights[index] * 1.2 + heightWave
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
    <points ref={points} position={[0, 4, 0]}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-color" args={[colors, 3]} />
      </bufferGeometry>
      <pointsMaterial
        size={0.045}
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
    analyser.getByteFrequencyData(data)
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

export default function ParticleDance3D({ analyser, primaryColor, secondaryColor, sensitivity, formation, bloom, cameraMovement, rainbow = false, particleCount = 45000, movementSpeed = 1, depth = 1 }: Props) {
  return (
    <group scale={[depth, depth, depth]}>
      {formation === 'galaxy'
        ? <GalaxyField analyser={analyser} count={particleCount} primaryColor={primaryColor} secondaryColor={secondaryColor} sensitivity={sensitivity} movementSpeed={movementSpeed} />
        : formation === 'sphere'
          ? <SphereField analyser={analyser} count={Math.min(particleCount, 32000)} primaryColor={primaryColor} secondaryColor={secondaryColor} cameraMovement={cameraMovement} movementSpeed={movementSpeed} />
          : formation === 'wave'
            ? <WaveField analyser={analyser} count={Math.min(particleCount, 32400)} primaryColor={primaryColor} secondaryColor={secondaryColor} sensitivity={sensitivity} cameraMovement={cameraMovement} movementSpeed={movementSpeed} />
            : formation === 'vortex'
              ? <VortexField analyser={analyser} count={Math.min(particleCount, 22000)} primaryColor={primaryColor} secondaryColor={secondaryColor} sensitivity={sensitivity} movementSpeed={movementSpeed} />
              : <ParticleField analyser={analyser} primaryColor={primaryColor} secondaryColor={secondaryColor} sensitivity={sensitivity} formation={formation} count={particleCount} cameraMovement={cameraMovement} movementSpeed={movementSpeed} rainbow={rainbow} />}
      <RainbowController enabled={rainbow} />
      {bloom && (
        <EffectComposer>
          <DepthOfField focusDistance={0.015} focalLength={0.035} bokehScale={formation === 'wave' ? 3.2 : 0} height={480} />
          <Bloom intensity={1.45} luminanceThreshold={0.08} mipmapBlur radius={0.8} />
        </EffectComposer>
      )}
    </group>
  )
}
