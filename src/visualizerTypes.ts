export type VisualizerType = 'circular' | 'spectrum-bars' | 'waveform'

export type VisualizerConfig = {
  visualizerType: VisualizerType
  primaryColor: string
  secondaryColor: string
  sensitivity: number
  bassReaction: number
  midReaction: number
  trebleReaction: number
  glow: boolean
  particles: boolean
  symmetry: boolean
  reflection: boolean
  cameraMovement: boolean
  animationSpeed: number
  circleRadius: number
  barCount: number
}

export const defaultVisualizerConfig: VisualizerConfig = {
  visualizerType: 'circular', primaryColor: '#6d35ff', secondaryColor: '#44d8ff', sensitivity: 65,
  bassReaction: 75, midReaction: 55, trebleReaction: 60, glow: true, particles: true,
  symmetry: true, reflection: true, cameraMovement: true, animationSpeed: 1, circleRadius: 22, barCount: 128,
}

export function isVisualizerConfig(value: unknown): value is VisualizerConfig {
  if (!value || typeof value !== 'object') return false
  const config = value as Partial<VisualizerConfig>
  return ['circular', 'spectrum-bars', 'waveform'].includes(config.visualizerType ?? '') &&
    typeof config.primaryColor === 'string' && typeof config.secondaryColor === 'string' &&
    [config.sensitivity, config.bassReaction, config.midReaction, config.trebleReaction, config.animationSpeed, config.circleRadius, config.barCount].every((item) => typeof item === 'number' && Number.isFinite(item)) &&
    [config.glow, config.particles, config.symmetry, config.reflection, config.cameraMovement].every((item) => typeof item === 'boolean')
}
