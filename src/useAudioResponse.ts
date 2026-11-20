import { useEffect, useState } from 'react'
import type { AppShellProps } from './components/AppShell'
import { bands, normalizeBand, smoothResponse } from './audioDSP'

export const audioDiagnostics = { source: '', raw: 0, thresholded: 0, smoothed: 0, final: 1, connected: false, test: null as number | null }

export function useAudioResponse(props: AppShellProps) {
  const [studio, setStudio] = useState<AnalyserNode | null>(null)
  useEffect(() => {
    if (!props.analyser) { setStudio(null); return }
    const node = props.analyser.context.createAnalyser()
    node.fftSize = 4096
    // Pull the analysis branch without adding any audible output.
    const silent = props.analyser.context.createGain()
    silent.gain.value = 0
    props.analyser.connect(node); node.connect(silent); silent.connect(props.analyser.context.destination)
    setStudio(node)
    return () => { props.analyser?.disconnect(node); node.disconnect(); silent.disconnect() }
  }, [props.analyser])
  const c = props.settings.audioStudio
  useEffect(() => {
    let frame = 0, last = performance.now(), envelope = 0, previous = 0
    let targetNode: HTMLElement | null = null, previousFilter = ''
    const data = new Float32Array(studio?.frequencyBinCount || 0)
    if (studio) studio.smoothingTimeConstant = Math.max(0, Math.min(.99, c.smoothing))
    const releaseTarget = () => {
      if (targetNode) { targetNode.style.filter = previousFilter; delete targetNode.dataset.audioValue }
      targetNode = null
    }
    const draw = () => {
      const now = performance.now(), dt = Math.min(.1, (now - last) / 1000); last = now
      const audio = props.audioRef.current, time = audio?.currentTime || 0
      const active = c.enabled && props.stageRef.current?.isConnected && audio && !audio.paused && !audio.ended && c.mediaId === props.library.snapshot.slots.audio
      let raw = 0
      if (active) {
        if (c.source === 'beat' || c.source === 'drop') {
          raw = c.markers.some(m => m.kind === c.source && !isLegacyGrid(m) && (c.automatic || m.confirmed) && time >= m.time && time - m.time < .12) ? 1 : 0
        } else if (studio) {
          studio.getFloatFrequencyData(data)
          const band = bands[Math.max(0, ['sub','bass','lowmid','mid','highmid','treble'].indexOf(c.source))]
          raw = normalizeBand(data, studio.context.sampleRate, studio.fftSize, band[0], band[1], c.floor, 1)
        }
      }
      const scaled = Math.min(1, raw * c.sensitivity)
      const gated = scaled > c.threshold ? (scaled - c.threshold) / Math.max(.001, 1 - c.threshold) : 0
      const input = active ? (c.invert ? 1 - gated : gated) : 0
      if (!active || Math.abs(time - previous) > .25) envelope = input
      else envelope = smoothResponse(input, envelope, dt, c.attack, c.release)
      previous = time
      const value = audioDiagnostics.test !== null ? 1 + audioDiagnostics.test * (c.max - 1) : active ? c.min + (c.max - c.min) * envelope : 1
      const node = props.stageRef.current
      if (node !== targetNode) { releaseTarget(); targetNode = node; previousFilter = node?.style.filter || '' }
      const enabled = c.enabled || audioDiagnostics.test !== null
      if (node) {
        const quantized = Math.round(value * 500) / 500
        const filter = enabled && Math.abs(quantized - 1) > .001 ? `${previousFilter} ${c.destination === 'glow' ? `drop-shadow(0 0 ${Math.max(0,quantized-1)*30}px #a855f7)` : `brightness(${quantized})`}`.trim() : previousFilter
        if (node.style.filter !== filter) node.style.filter = filter
        node.dataset.audioValue = String(value)
      }
      Object.assign(audioDiagnostics, { source: c.source, raw, thresholded: gated, smoothed: envelope, final: value, connected: !!node?.isConnected })
      frame = requestAnimationFrame(draw)
    }
    draw()
    return () => { cancelAnimationFrame(frame); releaseTarget(); audioDiagnostics.connected = false }
  }, [c, studio, props.library.snapshot.slots.audio])
  return studio
}

// v1.0 generated grid markers had UUID IDs, confidence=1 and confirmed=true.
// Keep their data, label them as legacy grid rather than claiming detected attacks.
export function isLegacyGrid(m: {kind:string;id:string;confidence:number;confirmed:boolean}) {
  return m.kind === 'beat' && !m.id.startsWith('beat-') && m.confidence === 1 && m.confirmed
}


