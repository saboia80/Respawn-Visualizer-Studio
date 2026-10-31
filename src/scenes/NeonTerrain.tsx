import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Bloom, EffectComposer } from '@react-three/postprocessing'

const vertexShader = `
  uniform float uTime;
  uniform float uBass;
  uniform float uSpeed;
  uniform float uAmplitude;
  varying vec2 vUv;
  varying float vHeight;

  void main() {
    vUv = uv;
    vec3 displaced = position;
    float time = uTime * uSpeed;
    float wave = sin(position.x * 1.15 + time) * 0.16
      + cos(position.y * 1.35 - time * 0.8) * 0.14
      + sin((position.x + position.y) * 0.7 + time * 0.55) * 0.1;
    float bassLift = uAmplitude * (0.2 + uBass * 1.8);
    displaced.z += wave * bassLift;
    vHeight = displaced.z;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
  }
`

const fragmentShader = `
  uniform vec3 uColor;
  uniform vec3 uSecondaryColor;
  uniform float uBass;
  uniform float uTime;
  uniform float uRainbow;
  varying vec2 vUv;
  varying float vHeight;

  vec3 hsv2rgb(vec3 c) {
    vec3 rgb = clamp(abs(mod(c.x * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
    return c.z * mix(vec3(1.0), rgb, c.y);
  }

  void main() {
    vec2 grid = abs(fract(vUv * 72.0 - 0.5) - 0.5);
    float distanceToLine = min(grid.x, grid.y);
    float line = 1.0 - smoothstep(0.012, 0.035, distanceToLine);
    float heightMix = clamp(0.5 + vHeight * 1.8 + uBass * 0.25, 0.0, 1.0);
    vec3 neon = mix(uColor, uSecondaryColor, heightMix);
    vec3 rainbowColor = hsv2rgb(vec3(fract(uTime * 0.12 + uBass * 0.5 + vUv.x * 0.22), 1.0, 1.0));
    neon = mix(neon, rainbowColor, uRainbow);
    float glow = 0.7 + uBass * 1.2 + uRainbow * uBass * 0.45;
    gl_FragColor = vec4(neon * glow, line * (0.72 + uBass * 0.28));
  }
`

type NeonTerrainProps = {
  analyser: AnalyserNode
  color: string
  secondaryColor: string
  speed: number
  amplitude: number
  bloom: boolean
  rainbow: boolean
}

export default function NeonTerrain({
  analyser,
  color,
  secondaryColor,
  speed,
  amplitude,
  bloom,
  rainbow,
}: NeonTerrainProps) {
  const materialRef = useRef<THREE.ShaderMaterial>(null)
  const frequencyData = useMemo(() => new Uint8Array(analyser.frequencyBinCount), [analyser])
  const material = useMemo(() => new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBass: { value: 0 },
      uSpeed: { value: speed },
      uAmplitude: { value: amplitude },
      uRainbow: { value: Number(rainbow) },
      uColor: { value: new THREE.Color(color) },
      uSecondaryColor: { value: new THREE.Color(secondaryColor) },
    },
    vertexShader,
    fragmentShader,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  }), [])

  useEffect(() => {
    material.uniforms.uColor.value.set(color)
    material.uniforms.uSecondaryColor.value.set(secondaryColor)
  }, [color, secondaryColor, material])

  useFrame((state, delta) => {
    analyser.getByteFrequencyData(frequencyData)
    const bassEnd = Math.max(1, Math.floor(frequencyData.length * 0.18))
    let bass = 0
    for (let index = 0; index < bassEnd; index += 1) bass += frequencyData[index]
    bass /= bassEnd * 255

    const uniforms = materialRef.current?.uniforms
    if (!uniforms) return
    uniforms.uTime.value = state.clock.elapsedTime
    uniforms.uBass.value = THREE.MathUtils.damp(uniforms.uBass.value, bass, 5, delta)
    uniforms.uSpeed.value = speed
    uniforms.uAmplitude.value = amplitude
    uniforms.uRainbow.value = Number(rainbow)
  }, -1)

  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.65, 0]}>
        <planeGeometry args={[18, 18, 128, 128]} />
        <primitive ref={materialRef} object={material} attach="material" />
      </mesh>
      {bloom && (
        <EffectComposer>
          <Bloom intensity={1.35} luminanceThreshold={0.08} mipmapBlur radius={0.8} />
        </EffectComposer>
      )}
    </>
  )
}
