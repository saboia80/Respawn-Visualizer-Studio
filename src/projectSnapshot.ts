import { multiDefaults, validateMulti } from './multiReactivity'
import type { GlowConfig } from './glowAutomation'
import { glowDefaults, validateGlow } from './glowAutomation'
import { audioDefaults } from './audioDSP'
import type { Effects } from './components/EffectsPanel'
import type { ParticleFormation, SpherePalette, VortexPalette, WavePalette } from './scenes/ParticleDance3D'
import type { Scene3DMode } from './scenes/scene3DTypes'
import type { SaturnPalette } from './scenes/SaturnRings3D'
import type { RingPalette } from './scenes/ThreeSceneParts'
import type { TerrainPalette } from './scenes/NeonTerrain'
import { defaultConcertStageSettings } from './components/ConcertStageCanvas'
import type { ConcertStageSettings } from './components/ConcertStageCanvas'
import { defaultVisualizerConfig } from './visualizerTypes'
import type { VisualizerConfig } from './visualizerTypes'
import { emptyScene } from './visualizerScene'
import type { VisualizerScene } from './visualizerScene'

export const editorDefaults = { multiReactivity: multiDefaults, glowAutomation: glowDefaults as GlowConfig, audioStudio: audioDefaults,
  volume: 80,
  muted: false,
  color: '#6d35ff',
  rainbow: false,
  intensity: 70,
  sensitivity: 65,
  genre: 'Electronic / Synthwave',
  effects: {
    audio: true,
    particles: true,
    glow: true,
    neon: true,
    symmetry: true,
    reflection: true,
    parallax: true,
    camera: true,
  } as Effects,
  visualizerConfig: { ...defaultVisualizerConfig, sensitivity: 70 } as VisualizerConfig,
  scene: emptyScene() as VisualizerScene,
  scene3D: false,
  scene3DMode: 'rings' as Scene3DMode,
  scene3DPositionX: 50,
  scene3DPositionY: 50,
  particleFormation: 'galaxy' as ParticleFormation,
  particleCount: 45000,
  particleSpeed: 1,
  particleDepth: 1,
  ringPalette: 'cosmic' as RingPalette,
  ringSensitivity: 1.5,
  ringHeightScale: 1.2,
  ringParticleSize: 0.06,
  ringCrispness: 1,
  ringRotationSpeed: 1,
  ringsVisible: true,
  terrainPalette: 'cosmic' as TerrainPalette,
  terrainSensitivity: 1.5,
  terrainHeight: 1.5,
  terrainSpeed: 1,
  terrainCrispness: 1,
  terrainDustVisible: true,
  saturnPalette: 'cosmic' as SaturnPalette,
  saturnSensitivity: 1.5,
  saturnShockwave: 1.2,
  saturnParticleSize: 0.05,
  saturnCrispness: 1,
  saturnSpeed: 1,
  saturnAsteroids: true,
  vortexPalette: 'cosmic' as VortexPalette,
  vortexSensitivity: 1.5,
  vortexFunnelStrength: 1.2,
  vortexParticleSize: 0.045,
  vortexCrispness: 1,
  vortexVisible: true,
  wavePalette: 'cosmic' as WavePalette,
  waveSensitivity: 1.5,
  waveStrength: 1.2,
  waveParticleSize: 0.05,
  waveCrispness: 1,
  waveVisible: true,
  galaxySensitivity: 1.5,
  spherePalette: 'cosmic' as SpherePalette,
  sphereSensitivity: 1.5,
  sphereWaveStrength: 1.2,
  sphereParticleSize: 0.05,
  sphereCrispness: 1,
  sphereRingsVisible: true,
  prompt: "Futuristic music visualizer for an electronic track. Neon lights, particles, symmetrical mountain landscape, reflective water, cosmic sky.",
  model: 'Visualizer Pro v2',
  resolution: '1920 × 1080 (16:9)',
  createZoom: 1,
  conceptZoom: 1,
  elementsZoom: 1,
  designerDuration: '3:00',
  concertStageSettings: defaultConcertStageSettings as ConcertStageSettings,
}

import type { EditorSnapshot } from './libraryStore'
import { createMediaShape, mediaShapeTypes } from './mediaShapes'
import { isVisualizerConfig } from './visualizerTypes'
import { isVisualizerScene } from './visualizerScene'

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Estrutura de projeto inválida.')
  return value as Record<string, unknown>
}

function matches(value: unknown, sample: unknown): boolean {
  if (typeof sample === 'number') return typeof value === 'number' && Number.isFinite(value)
  if (Array.isArray(sample)) return Array.isArray(value)
  if (sample && typeof sample === 'object') {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return false
    return Object.entries(sample).every(([key, item]) => matches((value as Record<string, unknown>)[key], item))
  }
  return typeof value === typeof sample
}

function oneOf(value: unknown, choices: readonly string[]) {
  return typeof value === 'string' && choices.includes(value)
}

export function validateSnapshot(value: unknown): EditorSnapshot {
  const state = object(value)
  if (state.version !== 1 || !oneOf(state.route, ['create', 'concept-art', 'elements']) || !Array.isArray(state.shapes)) {
    throw new Error('Versão ou estrutura do projeto incompatível.')
  }
  const slots = object(state.slots)
  if (Object.entries(slots).some(([key, id]) => !oneOf(key, ['audio', 'logo', 'background']) || typeof id !== 'string' || !id)) {
    throw new Error('Referência de mídia inválida.')
  }

  const shapeSample = createMediaShape()
  const seenShapes = new Set<string>()
  const shapes = state.shapes.map(raw => {
    const shape = object(raw)
    const validated = { ...shapeSample, ...shape, animation: { ...shapeSample.animation, ...object(shape.animation) } }
    if (!matches(validated, { ...shapeSample, assetId: validated.assetId }) ||
        !(validated.assetId === null || typeof validated.assetId === 'string') ||
        !validated.id || seenShapes.has(validated.id) ||
        !oneOf(validated.shape, mediaShapeTypes) || !oneOf(validated.fit, ['cover', 'contain', 'fill']) ||
        !oneOf(validated.blendMode, ['normal', 'screen', 'multiply', 'overlay', 'lighten']) ||
        !oneOf(validated.appearance, ['clean', 'neon', 'fire', 'cyberpunk', 'holographic']) ||
        !oneOf(validated.animation.source, ['none', 'bass', 'mid', 'treble', 'beat']) ||
        !oneOf(validated.animation.reaction, ['none', 'scale', 'glow', 'border', 'rotation', 'opacity'])) throw new Error('Media Shape inválida.')
    seenShapes.add(validated.id)
    return validated
  })
  const settings = object(state.settings)
  const complete = Object.fromEntries(Object.entries(editorDefaults).map(([key, fallback]) =>
    [key, Object.hasOwn(settings, key) ? settings[key] : fallback],
  )) as typeof editorDefaults
  if (!matches(complete, editorDefaults) || !isVisualizerConfig(complete.visualizerConfig) ||
      !isVisualizerScene(complete.scene) ||
      !oneOf(complete.scene3DMode, ['rings', 'particles', 'terrain', 'saturn']) ||
      !oneOf(complete.particleFormation, ['galaxy', 'sphere', 'wave', 'wave-travel', 'vortex']) ||
      !oneOf(complete.concertStageSettings.effects.smoke.side, ['left', 'right', 'both']) ||
      [complete.ringPalette, complete.terrainPalette, complete.saturnPalette, complete.wavePalette, complete.vortexPalette, complete.spherePalette]
        .some(palette => !oneOf(palette, ['cosmic', 'cyber', 'emerald', 'solar']))) throw new Error('Configurações do visualizer inválidas.')
  if ([complete.createZoom, complete.conceptZoom, complete.elementsZoom].some(zoom => zoom < 0.65 || zoom > 3) ||
      complete.particleCount < 0 || complete.particleCount > 150_000) throw new Error('Parâmetros do preview fora do intervalo.')
  validateGlow(complete.glowAutomation)
  const audio = complete.audioStudio
  if (!Number.isFinite(audio.bpm) || audio.bpm < 0 || audio.bpm > 400 || audio.floor >= 0 || audio.floor < -120 || audio.smoothing < 0 || audio.smoothing > .99 || audio.min < 0 || audio.max < audio.min || audio.max > 10 || audio.sensitivity < 0 || audio.sensitivity > 10 || audio.threshold < 0 || audio.threshold > 1 || audio.attack < 0 || audio.release < 0 || audio.markers.length > 20000 ||
      !['sub','bass','lowmid','mid','highmid','treble','beat','drop'].includes(audio.source) || !['brightness','glow'].includes(audio.destination) ||
      audio.markers.some(m => !m || typeof m.id !== 'string' || !Number.isFinite(m.time) || m.time < 0 || !['beat','drop','custom'].includes(m.kind) || !Number.isFinite(m.confidence) || typeof m.confirmed !== 'boolean')) throw new Error('Configuração Audio Studio inválida.')
  complete.multiReactivity = validateMulti(settings.multiReactivity, audio)
  const layerSample = { id: '', position: { x: 0, y: 0 }, size: { width: 0, height: 0 }, opacity: 0, sensitivity: 0, animationSettings: { speed: 0 } }
  if (new Set(complete.scene.layers.map(l=>l.id)).size!==complete.scene.layers.length) throw new Error('IDs de camadas duplicados.')
  if (complete.scene.layers.some(layer => !layer.id || (layer.name!==undefined&&(typeof layer.name!=='string'||layer.name.length>160)) || (layer.visible!==undefined&&typeof layer.visible!=='boolean') || (layer.staticGlow!==undefined&&typeof layer.staticGlow!=='boolean') || !matches(layer, layerSample) ||
    (layer.animationSettings.direction !== undefined && !oneOf(layer.animationSettings.direction, ['top-to-bottom', 'bottom-to-top'])) ||
    (layer.animationSettings.count !== undefined && (!Number.isInteger(layer.animationSettings.count) ||
      layer.animationSettings.count < 0 || layer.animationSettings.count > 8192)))) {
    throw new Error('Camada do visualizer inválida.')
  }
  return { version: 1, route: state.route as EditorSnapshot['route'], slots, shapes, settings: complete } as EditorSnapshot
}


