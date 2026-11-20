import type { PreviewQuality } from './previewQuality'

// Device preview budget only. Exporters keep the requested count and vector path.
export function previewParticleCount(requested: number, quality: PreviewQuality) {
  return Math.ceil(Math.max(0, requested) * (quality === 'performance' ? .4 : quality === 'balanced' ? .75 : 1))
}

export const particleDiagnostics = { enabled: false, updates: 0, drawn: 0, simulationMs: 0, submissionMs: 0 }
export function clearParticleDiagnostics() { particleDiagnostics.updates = 0; particleDiagnostics.drawn = 0; particleDiagnostics.simulationMs = 0; particleDiagnostics.submissionMs = 0 }
