import MultiReactivityPanel from './MultiReactivityPanel'
import { MAX_BINDINGS, syncLegacy } from '../multiReactivity'
import { glowGridPhase } from '../glowAutomation'
import GlowAutomationPanel from './GlowAutomationPanel'
import { audioDiagnostics, audioSignals, isLegacyGrid } from '../useAudioResponse'
export { useAudioResponse } from '../useAudioResponse'
import { useEffect, useRef, useState } from 'react'
import type { AppShellProps } from './AppShell'
import { getMedia } from '../libraryStore'
import { audioDefaults } from '../audioDSP'
import type { analyze } from '../audioDSP'
import TransportControls from './TransportControls'
import './AudioStudio.css'

type Result = ReturnType<typeof analyze>
const cache = new Map<string, { result: Result; rate: number; channels: number; size: number; format: string; duration: number }>()

export default function AudioStudio(props: AppShellProps) {
  const [area, setArea] = useState('overview')
  useEffect(() => { audioDiagnostics.test = null }, [area])
  const [visibility, setVisibility] = useState({ grid: true, beat: true, drop: true, custom: true })
  const [, refreshDiagnostic] = useState(0)

  useEffect(() => {
    audioDiagnostics.monitorFrequency = area === 'reactivity' || area === 'advanced'
    if (!['reactivity', 'advanced', 'glow'].includes(area)) return
    const timer = setInterval(() => {
      refreshDiagnostic(x => x + 1)
      levelsSet(audioSignals.bands.map(x => Math.min(1, x * props.settings.audioStudio.sensitivity)))
    }, 100)
    return () => {
      clearInterval(timer)
      audioDiagnostics.monitorFrequency = false
    }
  }, [area, props.settings.audioStudio.sensitivity])

  const id = props.library.snapshot.slots.audio || ''
  const c = props.settings.audioStudio

  const set = (changes: Partial<typeof audioDefaults>) => {
    if (changes.enabled && !c.enabled && !props.settings.multiReactivity.bindings.some(b => b.legacy) && props.settings.multiReactivity.bindings.length >= MAX_BINDINGS) {
      errorSet('Remove a mapping before enabling the linked legacy response (maximum 16).')
      return
    }
    props.onSetting(s => {
      const audio = { ...s.audioStudio, ...changes }
      const bindings = syncLegacy(s.multiReactivity.bindings, audio)
      return bindings.length > MAX_BINDINGS ? s : { ...s, audioStudio: audio, multiReactivity: { version: 1, bindings } }
    })
  }

  const [status, statusSet] = useState('')
  const [error, errorSet] = useState('')
  const [info, infoSet] = useState<ReturnType<typeof cache.get>>()
  const [zoom, zoomSet] = useState(1)
  const [levels, levelsSet] = useState<number[]>([])
  const [retry, retrySet] = useState(0)

  useEffect(() => () => { audioDiagnostics.test = null }, [])

  const waveformScroll = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const worker = useRef<Worker | null>(null)
  const generation = useRef(0)

  useEffect(() => {
    const token = ++generation.current
    infoSet(undefined)
    errorSet('')
    if (!id) {
      statusSet('Import audio to begin')
      return
    }
    let active = true
    const apply = (entry: NonNullable<typeof info>) => {
      if (!active || token !== generation.current) return
      infoSet(entry)
      statusSet('Analysis ready')
      props.onSetting(s => ({ ...s, glowAutomation: { ...s.glowAutomation, frequencyMediaId: id, frequencyEvents: entry.result.frequencyEvents } }))
      if (c.mediaId !== id) set({ mediaId: id, bpm: entry.result.bpm, confidence: entry.result.confidence, markers: entry.result.markers })
    }
    const old = cache.get(id)
    if (old) {
      apply(old)
      return () => { active = false }
    }
    statusSet('Reading / decoding…')
    void getMedia(id).then(async record => {
      if (record.blob.size > 150 * 1024 * 1024) throw new Error('Audio exceeds 150 MiB analysis limit. Playback remains available.')
      const decoder = new OfflineAudioContext(1, 1, 44100)
      const buffer = await decoder.decodeAudioData(await record.blob.arrayBuffer())
      if (!active || token !== generation.current) return
      if (buffer.duration > 1800) throw new Error('Analysis supports up to 30 minutes. Playback remains available.')
      const samples = new Float32Array(buffer.length)
      for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
        const data = buffer.getChannelData(channel)
        for (let i = 0; i < samples.length; i++) samples[i] += data[i] / buffer.numberOfChannels
      }
      const w = new Worker(new URL('../audio.worker.ts', import.meta.url), { type: 'module' })
      worker.current = w
      statusSet('Analyzing rhythm / waveform…')
      w.onerror = () => { if (active) errorSet('Audio analysis worker failed.') }
      w.onmessage = e => {
        w.terminate()
        if (!active) return
        if (e.data.error) { errorSet(e.data.error); return }
        const entry = { result: e.data.result as Result, rate: buffer.sampleRate, channels: buffer.numberOfChannels, size: record.blob.size, format: record.metadata.mimeType, duration: buffer.duration }
        cache.clear()
        cache.set(id, entry)
        apply(entry)
      }
      w.postMessage({ samples, rate: buffer.sampleRate }, [samples.buffer])
    }).catch(e => {
      if (active) { errorSet(String(e)); statusSet('Analysis failed') }
    })
    return () => { active = false; generation.current++; worker.current?.terminate() }
  }, [id, retry])

  useEffect(() => {
    const node = canvas.current
    const ctx = node?.getContext('2d')
    if (!node || !ctx || !info) return
    node.width = Math.min(16000, 1000 * zoom)
    node.height = 180
    ctx.clearRect(0, 0, node.width, 180)
    ctx.strokeStyle = '#a87bff'
    ctx.beginPath()
    const peaks = info.result.peaks
    for (let x = 0; x < node.width; x++) {
      const start = Math.floor(x * peaks.length / node.width)
      const end = Math.max(start + 1, Math.ceil((x + 1) * peaks.length / node.width))
      let low = 0, high = 0
      for (let i = start; i < Math.min(end, peaks.length); i++) {
        low = Math.min(low, peaks[i][0])
        high = Math.max(high, peaks[i][1])
      }
      ctx.moveTo(x, 90 + low * 85)
      ctx.lineTo(x, 90 + high * 85)
    }
    ctx.stroke()
    for (const m of c.markers) {
      const kind = isLegacyGrid(m) ? 'grid' : m.kind
      if (!visibility[kind]) continue
      ctx.fillStyle = kind === 'grid' ? '#82768c' : kind === 'drop' ? '#ff749f' : kind === 'custom' ? '#ffdb65' : '#4ce8dc'
      ctx.fillRect(m.time / info.duration * node.width, 0, 1, 180)
    }
    if (visibility.grid && c.bpm > 0) {
      ctx.strokeStyle = '#82768c'
      ctx.setLineDash([2, 5])
      ctx.beginPath()
      const step = 60 / c.bpm
      for (let t = glowGridPhase(c.bpm, c.offset); t < info.duration; t += step) {
        const x = t / info.duration * node.width
        ctx.moveTo(x, 0)
        ctx.lineTo(x, 180)
      }
      ctx.stroke()
      ctx.setLineDash([])
    }
    ctx.fillStyle = 'white'
    ctx.fillRect(props.time / info.duration * node.width, 0, 2, 180)
  }, [info, zoom, props.time, c.markers, c.automatic, c.bpm, c.offset, visibility])

  return (
    <section className="content audio-studio">
      <header>
        <div>
          <span className="overline">RESPAWN / AUDIO STUDIO 1.2.2</span>
          <h1>Audio Studio</h1>
        </div>
        <label>Import audio<input type="file" accept="audio/*" onChange={e => props.onImportAsset(e, 'audio')} /></label>
      </header>

      <nav className="audio-tabs" aria-label="Audio sections">
        {['overview', 'markers', 'glow', 'multi', 'advanced'].map(tab => (
          <button key={tab} aria-pressed={area === tab} onClick={() => setArea(tab)}>
            {tab === 'advanced' ? 'Advanced' : tab === 'multi' ? 'Multi-Reactivity' : tab === 'glow' ? 'Glow Automation' : tab[0].toUpperCase() + tab.slice(1)}
          </button>
        ))}
      </nav>

      {(status || error) && (
        <div className="audio-status-row">
          {status && <p className="audio-status-pill" role="status">{status}</p>}
          {error && <p className="audio-error-pill" role="alert">{error}</p>}
        </div>
      )}

      <section className="card audio-transport">
        <p className="audio-transport-track">{props.audioName || 'No audio loaded'}</p>
        <TransportControls {...props} />
        <button onClick={() => { props.audioRef.current?.pause(); props.onSeek(0) }}>Stop</button>
      </section>

      <div hidden={area !== 'overview'} className="card">
        <h2>Audio Overview</h2>
        <p>{props.audioName || 'No audio'} · {info ? `${info.duration.toFixed(2)} s` : 'Metadata pending'}</p>
        <details>
          <summary>File details</summary>
          {info && <p>{info.format} · {(info.size / 1048576).toFixed(1)} MiB · {info.rate} Hz · {info.channels} channels</p>}
        </details>
        <p>Estimated BPM: {info?.result.bpm || 'Undetermined'} · confidence {Math.round((info?.result.confidence || 0) * 100)}%. Half/double tempo may also fit; tempo may vary.</p>
        <div className="multi-actions">
          <button onClick={() => { generation.current++; worker.current?.terminate(); statusSet('Cancelled') }}>Cancel analysis</button>
          <button onClick={() => { cache.delete(id); retrySet(x => x + 1) }}>Analyze again</button>
        </div>
      </div>

      <div hidden={!['overview', 'markers', 'glow'].includes(area)} className="card">
        <h2>Waveform timeline</h2>
        <label>Zoom<input type="range" min="1" max="16" value={zoom} onChange={e => zoomSet(+e.target.value)} /></label>
        <div className="audio-scroll" ref={waveformScroll} onScroll={e => {
          const curve = document.querySelector<HTMLElement>('.glow-scroll')
          if (curve && curve.scrollLeft !== e.currentTarget.scrollLeft) curve.scrollLeft = e.currentTarget.scrollLeft
        }}>
          <canvas ref={canvas} style={{ width: `${zoom * 100}%` }} tabIndex={0} aria-label="Waveform: arrows seek one second" onKeyDown={e => {
            if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
              e.preventDefault()
              props.onSeek(Math.max(0, Math.min(props.duration, props.time + (e.key === 'ArrowRight' ? 1 : -1))))
            }
          }} onMouseMove={e => {
            e.currentTarget.title = `${((e.clientX - e.currentTarget.getBoundingClientRect().left) / e.currentTarget.clientWidth * props.duration).toFixed(2)} s`
          }} onClick={e => props.onSeek((e.clientX - e.currentTarget.getBoundingClientRect().left) / e.currentTarget.clientWidth * props.duration)} />
        </div>

        <div hidden={area !== 'markers'}>
          <h2>Markers</h2>
          <p>Dashed: BPM grid · Cyan: detected transients · Pink: drop suggestions · Gold: custom. Legacy grid markers are retained.</p>
          <div className="glow-fields">
            {Object.keys(visibility).map(key => (
              <label key={key}>
                <input type="checkbox" checked={visibility[key as keyof typeof visibility]} onChange={e => setVisibility(v => ({ ...v, [key]: e.target.checked }))} />
                Show {key === 'grid' ? 'BPM Grid' : key === 'beat' ? 'Detected Beats' : key === 'drop' ? 'Drops' : 'Custom Markers'}
              </label>
            ))}
          </div>
          <div className="glow-fields">
            {(['bpm', 'offset'] as const).map(key => (
              <label key={key}>
                {key}
                <input type="number" min={key === 'bpm' ? 0 : -600} max={key === 'bpm' ? 400 : 600} step="0.01" value={c[key]} onChange={e => set({ [key]: +e.target.value })} />
              </label>
            ))}
          </div>
          <p>Grid updates independently; it never replaces detected or custom markers.</p>
          <div className="multi-actions">
            <label>
              <input type="checkbox" checked={c.automatic} onChange={e => set({ automatic: e.target.checked })} />
              Automatic beat markers
            </label>
            <button onClick={() => set({ markers: [...c.markers, { id: crypto.randomUUID(), time: props.time, kind: 'custom', confidence: 1, confirmed: true }] })}>Add marker at playhead</button>
          </div>
          <p>Drops are heuristic suggestions, not definitive classifications.</p>
          <div className="audio-markers">
            {c.markers.filter(m => visibility[isLegacyGrid(m) ? 'grid' : m.kind]).map(m => (
              <div key={m.id}>
                <button onClick={() => props.onSeek(m.time)}>{isLegacyGrid(m) ? 'legacy grid' : m.kind} · {Math.round(m.confidence * 100)}%</button>
                <input aria-label="Marker time" type="number" min="0" max={props.duration} step="0.01" value={m.time} onChange={e => set({ markers: c.markers.map(x => x.id === m.id ? { ...x, time: Math.max(0, +e.target.value) } : x) })} />
                <button onClick={() => set({ markers: c.markers.map(x => x.id === m.id ? { ...x, confirmed: !x.confirmed } : x) })}>{m.confirmed ? 'Confirmed' : 'Confirm'}</button>
                <button onClick={() => set({ markers: c.markers.filter(x => x.id !== m.id) })}>Delete</button>
              </div>
            ))}
          </div>
        </div>
      </div>

      <details hidden={area !== 'advanced'} className="card">
        <summary>Advanced frequency analyzer</summary>
        <h2>Frequency analyzer</h2>
        <div className="glow-fields">
          {['Sub Bass', 'Bass', 'Low Mid', 'Mid', 'High Mid', 'Treble'].map((name, i) => (
            <label key={name}>{name}<meter min={0} max={1} value={levels[i] || 0} /></label>
          ))}
        </div>
        <p>FFT magnitudes normalized from noise floor to 0 dBFS, averaged per band, then sensitivity/clamp; not kick classifications.</p>
      </details>

      <div hidden={area !== 'advanced' && area !== 'glow'}>
        <div ref={props.stageRef} className="audio-response-preview" style={{ height: 160, background: 'radial-gradient(circle,#8855dd,#151122)', display: 'grid', placeItems: 'center', overflow: 'hidden' }}>
          {props.backgroundUrl && props.backgroundType === 'image'
            ? <img src={props.backgroundUrl} alt="Destination preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            : <strong>Composition diagnostic only · View objects in editor</strong>}
        </div>
      </div>

      {area === 'multi' && <><MultiReactivityPanel props={props} /></>}
      {area === 'glow' && <><GlowAutomationPanel props={props} zoom={zoom} waveformScroll={waveformScroll} /></>}

      <div hidden={area !== 'advanced'} className="card">
        <h2>Audio Reactivity · linked legacy</h2>
        <p>Analyzer floor and smoothing are shared by every live binding. Other controls below edit only the linked legacy mapping; each independent mapping has its own response parameters in Multi-Reactivity.</p>
        <p>These controls edit the same linked legacy binding shown in Multi-Reactivity; they are not a second response engine.</p>
        <div className="multi-fields">
          <label>
            <input type="checkbox" checked={c.enabled} onChange={e => set({ enabled: e.target.checked })} />
            Enable shared preview response
          </label>
          <select aria-label="Signal source" value={c.source} onChange={e => set({ source: e.target.value })}>
            {['sub', 'bass', 'lowmid', 'mid', 'highmid', 'treble', 'beat', 'drop'].map(x => <option key={x}>{x}</option>)}
          </select>
          <select aria-label="Visual destination" value={c.destination} onChange={e => set({ destination: e.target.value })}>
            <option>brightness</option>
            <option>glow</option>
          </select>
        </div>
        <div className="multi-fields">
          {(['sensitivity', 'threshold', 'attack', 'release', 'max'] as const).map(key => (
            <label key={key}>
              {key}
              <input type="number" step="0.01" min={0} max={key === 'threshold' ? 1 : 10} value={c[key]} onChange={e => set({ [key]: +e.target.value })} />
            </label>
          ))}
        </div>
        <p>Live response <meter min={0} max={1} value={audioDiagnostics.smoothed} /></p>
        <details>
          <summary>Advanced Settings &amp; diagnostics</summary>
          <div className="multi-fields">
            {(['smoothing', 'floor', 'min'] as const).map(key => (
              <label key={key}>
                {key}
                <input type="number" min={key === 'floor' ? -120 : 0} max={key === 'floor' ? -10 : key === 'smoothing' ? .99 : 10} step="0.01" value={c[key]} onChange={e => set({ [key]: +e.target.value })} />
              </label>
            ))}
          </div>
          <output data-audio-diagnostics>{JSON.stringify({ source: audioDiagnostics.source, raw: audioDiagnostics.raw, thresholded: audioDiagnostics.thresholded, smoothed: audioDiagnostics.smoothed, final: audioDiagnostics.final, connected: audioDiagnostics.connected })}</output>
          <p>The temporary legacy test ends when you leave Advanced.</p>
          <div className="multi-fields">
            <label>Temporary visual test<input aria-label="Temporary visual test" type="range" min="0" max="1" step="0.01" value={audioDiagnostics.test ?? 0} onChange={e => { audioDiagnostics.test = +e.target.value; refreshDiagnostic(x => x + 1) }} /></label>
            <button onClick={() => { audioDiagnostics.test = null }}>End visual test</button>
            <label><input type="checkbox" checked={c.invert} onChange={e => set({ invert: e.target.checked })} />Invert</label>
          </div>
          <p>Destinations affect the shared preview composition in Create, Concept Art and Elements. Existing effects/Media Shapes keep their own controls. No separate kick classifier or arbitrary parameter routing.</p>
        </details>
      </div>
    </section>
  )
}