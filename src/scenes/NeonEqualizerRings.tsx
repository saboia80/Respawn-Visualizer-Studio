import { readByteSpectrum } from '../audioSampling'
import { useMemo, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { EffectComposer } from '@react-three/postprocessing'
import Bloom from '../components/AutomatedBloom'
import * as THREE from 'three'
import type { AudioBand } from '../visualizerScene'

type Props = { analyser: AnalyserNode; color: string; secondaryColor: string; sensitivity: number; particles: boolean; bloom: boolean; active?: boolean }
const bandEnergy = (data: Uint8Array, band: AudioBand) => { const from = band === 'bass' ? 0 : band === 'mid' ? .18 : .55; const to = band === 'bass' ? .18 : band === 'mid' ? .55 : 1; let sum = 0; const start = Math.floor(data.length * from), end = Math.max(start + 1, Math.floor(data.length * to)); for (let i = start; i < end; i += 1) sum += data[i]; return sum / (end - start) / 255 }

function Rings({ analyser, color, secondaryColor, sensitivity }: Pick<Props, 'analyser' | 'color' | 'secondaryColor' | 'sensitivity'>) {
  const first = useRef<THREE.Mesh>(null), second = useRef<THREE.Mesh>(null), data = useMemo(() => new Uint8Array(analyser.frequencyBinCount), [analyser])
  useFrame((state, delta) => { readByteSpectrum(analyser, data); const bass = bandEnergy(data, 'bass'), mid = bandEnergy(data, 'mid'); const pulse = 1 + bass * sensitivity / 45; if (first.current) { first.current.rotation.z += delta * (.2 + mid); first.current.scale.setScalar(pulse); first.current.rotation.x = Math.sin(state.clock.elapsedTime * .35) * .08 } if (second.current) { second.current.rotation.z -= delta * (.14 + bass * .4); second.current.scale.setScalar(1 + bass * sensitivity / 65); second.current.rotation.y = Math.cos(state.clock.elapsedTime * .3) * .1 } })
  return <group rotation={[Math.PI / 2, 0, 0]}><mesh ref={first}><torusGeometry args={[1.45, .025, 16, 128]} /><meshBasicMaterial color={color} toneMapped={false} /></mesh><mesh ref={second}><torusGeometry args={[1.12, .018, 16, 128]} /><meshBasicMaterial color={secondaryColor} toneMapped={false} /></mesh></group>
}

function Particles({ analyser, color, sensitivity, count }: { analyser: AnalyserNode; color: string; sensitivity: number; count: number }) {
  const ref = useRef<THREE.Points>(null), data = useMemo(() => new Uint8Array(analyser.frequencyBinCount), [analyser]), positions = useMemo(() => { const values = new Float32Array(count * 3); for (let i = 0; i < count; i += 1) { const angle = Math.random() * Math.PI * 2, radius = 1.7 + Math.random() * 1.7; values[i * 3] = Math.cos(angle) * radius; values[i * 3 + 1] = (Math.random() - .5) * 2.4; values[i * 3 + 2] = Math.sin(angle) * radius } return values }, [count])
  useFrame((_, delta) => { readByteSpectrum(analyser, data); const bass = bandEnergy(data, 'bass'); if (!ref.current) return; ref.current.rotation.y += delta * (.05 + bass * .5); ref.current.scale.setScalar(1 + bass * sensitivity / 180) })
  return <points ref={ref}><bufferGeometry><bufferAttribute attach="attributes-position" args={[positions, 3]} /></bufferGeometry><pointsMaterial color={color} size={.035} sizeAttenuation transparent opacity={.8} /></points>
}

export default function NeonEqualizerRings({ analyser, color, secondaryColor, sensitivity, particles, bloom, active = true }: Props) {
  const count = 70
  if (!active) return null
  return <Canvas camera={{ position: [0, 0, 4.5], fov: 45 }} dpr={[1, 1.35]} gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}><color attach="background" args={['#000000']} /><Rings analyser={analyser} color={color} secondaryColor={secondaryColor} sensitivity={sensitivity} />{particles && <Particles analyser={analyser} color={secondaryColor} sensitivity={sensitivity} count={count} />}{bloom && <EffectComposer><Bloom intensity={1.25} luminanceThreshold={.12} mipmapBlur radius={.7} /></EffectComposer>}</Canvas>
}
