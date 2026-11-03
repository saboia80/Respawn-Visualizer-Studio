import { Canvas, useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import * as THREE from 'three'
import { OrbitControls } from '@react-three/drei'
import { NeonEqualizerRings } from './ThreeSceneParts'
import type { RingPalette } from './ThreeSceneParts'
import ParticleDance3D, { ParticleFormation, SpherePalette, VortexPalette, WavePalette } from './ParticleDance3D'
import NeonTerrain, { type TerrainPalette } from './NeonTerrain'
import SaturnRings3D, { type SaturnPalette } from './SaturnRings3D'
import type { Scene3DMode } from './scene3DTypes'

type Props = {
  active: boolean
  mode: Scene3DMode
  formation: ParticleFormation
  analyser: AnalyserNode
  color: string
  secondaryColor: string
  sensitivity: number
  particles: boolean
  bloom: boolean
  cameraMovement: boolean
  rainbow?: boolean
  particleCount?: number
  movementSpeed?: number
  depth?: number
  ringPalette: RingPalette
  ringSensitivity: number
  ringHeightScale: number
  ringParticleSize: number
  ringCrispness: number
  ringRotationSpeed: number
  ringsVisible: boolean
  terrainPalette: TerrainPalette
  terrainSensitivity: number
  terrainHeight: number
  terrainSpeed: number
  terrainCrispness: number
  terrainDustVisible: boolean
  saturnPalette: SaturnPalette
  saturnSensitivity: number
  saturnShockwave: number
  saturnParticleSize: number
  saturnCrispness: number
  saturnSpeed: number
  saturnAsteroids: boolean
  vortexPalette: VortexPalette
  vortexSensitivity: number
  vortexFunnelStrength: number
  vortexParticleSize: number
  vortexCrispness: number
  vortexVisible: boolean
  wavePalette: WavePalette
  waveSensitivity: number
  waveStrength: number
  waveParticleSize: number
  waveCrispness: number
  waveVisible: boolean
  galaxySensitivity: number
  spherePalette: SpherePalette
  sphereSensitivity: number
  sphereWaveStrength: number
  sphereParticleSize: number
  sphereCrispness: number
  sphereRingsVisible: boolean
  audioReactive: boolean
}

function ScenePaletteColor({ color, rainbow }: { color: string; rainbow: boolean }) {
  const originalColors = useRef(new WeakMap<THREE.Material, THREE.Color>())
  const wasRainbow = useRef(rainbow)
  const selectedColor = useRef(new THREE.Color())
  selectedColor.current.set(color)

  useFrame(({ scene }) => {
    const restore = rainbow && !wasRainbow.current
    wasRainbow.current = rainbow
    if (rainbow && !restore) return

    scene.traverse((object) => {
      const material = (object as THREE.Mesh | THREE.Points).material
      if (!material) return
      const materials = Array.isArray(material) ? material : [material]
      materials.forEach((item) => {
        const colored = item as THREE.Material & { color?: THREE.Color }
        if (!colored.color) return
        if (!originalColors.current.has(item)) originalColors.current.set(item, colored.color.clone())
        if (restore) {
          const original = originalColors.current.get(item)
          if (original) colored.color.copy(original)
        } else {
          colored.color.copy(selectedColor.current)
        }
      })
    })
  })
  return null
}
export default function ThreeVisualizerScene({
  active,
  mode,
  formation,
  analyser,
  color,
  secondaryColor,
  sensitivity,
  particles,
  bloom,
  cameraMovement,
  rainbow = false,
  particleCount,
  movementSpeed,
  depth,
  ringPalette,
  ringSensitivity,
  ringHeightScale,
  ringParticleSize,
  ringCrispness,
  ringRotationSpeed,
  ringsVisible,
  terrainPalette,
  terrainSensitivity,
  terrainHeight,
  terrainSpeed,
  terrainCrispness,
  terrainDustVisible,
  saturnPalette,
  saturnSensitivity,
  saturnShockwave,
  saturnParticleSize,
  saturnCrispness,
  saturnSpeed,
  saturnAsteroids,
  vortexPalette,
  vortexSensitivity,
  vortexFunnelStrength,
  vortexParticleSize,
  vortexCrispness,
  vortexVisible,
  wavePalette,
  waveSensitivity,
  waveStrength,
  waveParticleSize,
  waveCrispness,
  waveVisible,
  galaxySensitivity,
  spherePalette,
  sphereSensitivity,
  sphereWaveStrength,
  sphereParticleSize,
  sphereCrispness,
  sphereRingsVisible,
  audioReactive,
}: Props) {
  if (!active) return null

  const galaxyCamera = mode === 'particles' && formation === 'galaxy'
  const sphereCamera = mode === 'particles' && formation === 'sphere'
  const waveCamera = mode === 'particles' && formation === 'wave'
  const vortexCamera = mode === 'particles' && formation === 'vortex'
  const terrainCamera = mode === 'terrain'
  const ringsCamera = mode === 'rings'
  const saturnCamera = mode === 'saturn'
  const cameraDistance = 7 / Math.tan(Math.PI / 6) * 1.25
  const cameraPosition: [number, number, number] = terrainCamera
    ? [0, 5.5, 22]
    : ringsCamera
      ? [0, 0, cameraDistance]
      : galaxyCamera
        ? [0, 6.78, 9.9]
        : sphereCamera
          ? [0, 1.89, 9.31]
          : waveCamera
          ? [0, 6.5, 13.5]
            : vortexCamera
              ? [0, 5.52, 13.55]
              : saturnCamera
                ? [0, 6, 18]
                : [0, 0, 4.5]
  const fieldOfView = ringsCamera || saturnCamera
    ? 60
    : terrainCamera
      ? 52
      : galaxyCamera || sphereCamera || vortexCamera || waveCamera
        ? 60
        : 45

  return (
    <Canvas
      className={ringsCamera || saturnCamera || terrainCamera || vortexCamera || waveCamera || galaxyCamera || sphereCamera ? 'interactive-three-canvas' : undefined}
      camera={{ position: cameraPosition, fov: fieldOfView }}
      dpr={[1, 1.35]}
      gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
    >
      {mode === 'rings'
        ? (
          <>
            <NeonEqualizerRings
              key="neon-rings"
              audioReactive={audioReactive}
              analyser={analyser}
              secondaryColor={secondaryColor}
              particles={particles}
              bloom={bloom}
              cameraMovement={cameraMovement}
              rainbow={rainbow}
              palette={ringPalette}
              sensitivity={ringSensitivity}
              heightScale={ringHeightScale}
              particleSize={ringParticleSize}
              crispness={ringCrispness}
              rotationSpeed={ringRotationSpeed}
              visible={ringsVisible}
            />
            <OrbitControls
              makeDefault
              enablePan={false}
              enableZoom
              minDistance={2}
              maxDistance={100}
              mouseButtons={{ LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.DOLLY }}
              minPolarAngle={Math.PI / 6}
              maxPolarAngle={Math.PI * 5 / 6}
            />
          </>
        )
        : mode === 'particles'
          ? (
            <>
              <ParticleDance3D
                key="particle-dance"
                analyser={analyser}
                primaryColor={color}
                secondaryColor={secondaryColor}
                sensitivity={sensitivity}
                formation={formation}
                bloom={bloom}
                cameraMovement={cameraMovement}
                rainbow={rainbow}
                particleCount={particleCount}
                movementSpeed={movementSpeed}
                depth={depth}
                vortexPalette={vortexPalette}
                vortexSensitivity={vortexSensitivity}
                vortexFunnelStrength={vortexFunnelStrength}
                vortexParticleSize={vortexParticleSize}
                vortexCrispness={vortexCrispness}
                vortexVisible={vortexVisible}
                wavePalette={wavePalette}
                waveSensitivity={waveSensitivity}
                waveStrength={waveStrength}
                waveParticleSize={waveParticleSize}
                waveCrispness={waveCrispness}
                waveVisible={waveVisible}
                galaxySensitivity={galaxySensitivity}
                spherePalette={spherePalette}
                sphereSensitivity={sphereSensitivity}
                sphereWaveStrength={sphereWaveStrength}
                sphereParticleSize={sphereParticleSize}
                sphereCrispness={sphereCrispness}
                sphereRingsVisible={sphereRingsVisible}
                audioReactive={audioReactive}
              />
              {(vortexCamera || waveCamera || galaxyCamera || sphereCamera) && (
                <OrbitControls
                  makeDefault
                  target={vortexCamera ? [0, -1, 0] : [0, 0, 0]}
                  enablePan={false}
                  enableZoom
              minDistance={2}
              maxDistance={100}
              mouseButtons={{ LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.DOLLY }}
                  minPolarAngle={Math.PI / 6}
                  maxPolarAngle={Math.PI * 5 / 6}
                />
              )}
            </>
          )
          : mode === 'terrain'
            ? (
              <>
                <NeonTerrain
                  key="neon-terrain"
                  analyser={analyser}
                  palette={terrainPalette}
                  sensitivity={terrainSensitivity}
                  heightScale={terrainHeight}
                  speed={terrainSpeed}
                  crispness={terrainCrispness}
                  dustVisible={terrainDustVisible}
                  bloom={bloom}
                  rainbow={rainbow}
                  audioReactive={audioReactive}
                />
                <OrbitControls
                  makeDefault
                  target={[0, -2, -15]}
                  enablePan={false}
                  enableZoom
              minDistance={2}
              maxDistance={100}
              mouseButtons={{ LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.DOLLY }}
                  minPolarAngle={Math.PI / 6}
                  maxPolarAngle={Math.PI * 5 / 6}
                />
              </>
            )
            : (
              <>
                <SaturnRings3D
                  key="saturn-rings"
                  analyser={analyser}
                  palette={saturnPalette}
                  sensitivity={saturnSensitivity}
                  shockwaveStrength={saturnShockwave}
                  particleSize={saturnParticleSize}
                  crispness={saturnCrispness}
                  movementSpeed={saturnSpeed}
                  asteroids={saturnAsteroids}
                  bloom={bloom}
                  rainbow={rainbow}
                  audioReactive={audioReactive}
                />
                <OrbitControls
                  makeDefault
                  enablePan={false}
                  enableZoom
              minDistance={2}
              maxDistance={100}
              mouseButtons={{ LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.DOLLY }}
                  minPolarAngle={Math.PI / 6}
                  maxPolarAngle={Math.PI * 5 / 6}
                />
              </>
            )}
      {mode !== 'particles' && <ScenePaletteColor color={color} rainbow={rainbow} />}
    </Canvas>
  )
}
