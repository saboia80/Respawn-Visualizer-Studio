import GraphicsBoundary from '../components/GraphicsBoundary'
import { previewModes, previewRatio, usePreviewQuality } from '../previewQuality'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useRef, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import * as THREE from 'three'
import { OrbitControls } from '@react-three/drei'
import { NeonEqualizerRings } from './ThreeSceneParts'
import type { RingPalette } from './ThreeSceneParts'
import ParticleDance3D, { ParticleFormation, SpherePalette, VortexPalette, WavePalette } from './ParticleDance3D'
import NeonTerrain, { type TerrainPalette } from './NeonTerrain'
import SaturnRings3D, { type SaturnPalette } from './SaturnRings3D'
import type { Scene3DMode } from './scene3DTypes'

function PreviewResources({ quality, onState }: { quality: keyof typeof previewModes; onState: (state: string) => void }) {
  const { gl, size, setDpr } = useThree()
  useEffect(() => { setDpr(Math.min(1.35, previewRatio(size.width, size.height, quality))) }, [size.width, size.height, quality, setDpr])
  useEffect(() => {
    const canvas = gl.domElement
    const lost = (event: Event) => { event.preventDefault(); canvas.dataset.contextStatus = 'lost'; onState('lost') }
    const restored = () => { canvas.dataset.contextStatus = 'ready'; onState('ready') }
    canvas.dataset.contextStatus = 'ready'; onState('ready')
    canvas.addEventListener('webglcontextlost', lost); canvas.addEventListener('webglcontextrestored', restored)
    return () => { canvas.removeEventListener('webglcontextlost', lost); canvas.removeEventListener('webglcontextrestored', restored) }
  }, [gl, onState])
  return null
}

type Props = {
  active: boolean
  mode: Scene3DMode
  positionX: number
  positionY: number
  formation: ParticleFormation
  analyser: AnalyserNode
  color: string
  secondaryColor: string
  sensitivity: number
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
  transparentBackground?: boolean
}

function ScenePositionGroup({
  positionX,
  positionY,
  target,
  children,
}: {
  positionX: number
  positionY: number
  target: [number, number, number]
  children: ReactNode
}) {
  const group = useRef<THREE.Group>(null)
  const targetVector = useRef(new THREE.Vector3())
  const forward = useRef(new THREE.Vector3())
  const right = useRef(new THREE.Vector3())
  const up = useRef(new THREE.Vector3())

  useFrame(({ camera, size }) => {
    if (!group.current || !(camera instanceof THREE.PerspectiveCamera)) return

    targetVector.current.set(...target)
    camera.getWorldDirection(forward.current)
    right.current.crossVectors(forward.current, camera.up).normalize()
    up.current.crossVectors(right.current, forward.current).normalize()

    const distance = camera.position.distanceTo(targetVector.current)
    const visibleHeight = 2 * distance * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)
    const visibleWidth = visibleHeight * (size.width / size.height)
    group.current.position
      .copy(right.current)
      .multiplyScalar(((positionX - 50) / 50) * visibleWidth / 2)
      .addScaledVector(up.current, ((50 - positionY) / 50) * visibleHeight / 2)
  })

  return <group ref={group}>{children}</group>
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
  positionX,
  positionY,
  formation,
  analyser,
  color,
  secondaryColor,
  sensitivity,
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
  transparentBackground = false,
}: Props) {
  const quality = usePreviewQuality()
  const [contextStatus, setContextStatus] = useState('ready')
  useEffect(() => { if (!active) setContextStatus('ready') }, [active])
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
  const positionTarget: [number, number, number] = terrainCamera
    ? [0, -2, -15]
    : vortexCamera
      ? [0, -1, 0]
      : [0, 0, 0]

  return (
    <GraphicsBoundary><div role="status" hidden={contextStatus !== 'lost'} style={{position:'absolute',zIndex:10,color:'white',background:'#20142c',padding:12}}>Graphics context lost. Waiting for the browser to restore it…</div><Canvas
      frameloop={contextStatus === 'lost' ? 'never' : 'always'}
      className={ringsCamera || saturnCamera || terrainCamera || vortexCamera || waveCamera || galaxyCamera || sphereCamera ? 'interactive-three-canvas' : undefined}
      camera={{ position: cameraPosition, fov: fieldOfView }}
      dpr={[.5, Math.min(1.35, previewModes[quality].dpr)]}
      gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
    >
      <PreviewResources quality={quality} onState={setContextStatus} />
      {mode === 'rings'
        ? (
          <>
            <ScenePositionGroup positionX={positionX} positionY={positionY} target={positionTarget}>
              <NeonEqualizerRings
                key="neon-rings"
                audioReactive={audioReactive}
                analyser={analyser}
                secondaryColor={secondaryColor}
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
            </ScenePositionGroup>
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
              <ScenePositionGroup positionX={positionX} positionY={positionY} target={positionTarget}>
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
              </ScenePositionGroup>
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
                <ScenePositionGroup positionX={positionX} positionY={positionY} target={positionTarget}>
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
                    transparentBackground={transparentBackground}
                  />
                </ScenePositionGroup>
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
                <ScenePositionGroup positionX={positionX} positionY={positionY} target={positionTarget}>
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
                </ScenePositionGroup>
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
    </Canvas></GraphicsBoundary>
  )
}


