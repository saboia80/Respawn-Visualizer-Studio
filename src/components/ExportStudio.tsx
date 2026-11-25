import { useEffect, useRef, useState } from 'react'
import type { AppShellProps } from './AppShell'
import { getMedia } from '../libraryStore'
import type { StoredMedia } from '../libraryStore'
import { checkCoverage, checkMedia, safeFilename, validateOptions, webmTypes } from '../export/coverage'
import type { ExportOptions } from '../export/coverage'
import { abortError, abortable, createCompositor, waitEvent } from '../export/compositor'
import { recordProject } from '../export/recorder'
import type { ExportOutput, ExportPhase } from '../export/recorder'
import { audioResponseClock, audioResponseReadyEvent } from '../useAudioResponse'
import { withAudioSamplingFrame } from '../audioSampling'
import '../export.css'

const phaseLabels: Record<ExportPhase, string> = { idle: 'Pronto', preparing: 'Preparando', recording: 'Gravando', finalizing: 'Finalizando e verificando arquivo', success: 'Vídeo pronto', error: 'Erro', cancelled: 'Cancelado' }
type Props = { props: AppShellProps; onBusy: (busy: boolean) => void }

export default function ExportStudio({ props, onBusy }: Props) {
  const snapshot = props.library.snapshot, fingerprint = JSON.stringify(snapshot)
  const [records, setRecords] = useState<StoredMedia[] | null>(null), [mediaError, setMediaError] = useState('')
  const [phase, setPhase] = useState<ExportPhase>('idle'), [seconds, setSeconds] = useState(0), [error, setError] = useState('')
  const codecs = webmTypes.filter(type => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(type))
  const [options, setOptions] = useState<ExportOptions>({ name: 'respawn-export', height: 720, fps: 30, mbps: 4, start: 0, end: 0, mime: codecs[0] || '' })
  const [output, setOutput] = useState<(ExportOutput & { name: string }) | null>(null)
  const canvas = useRef<HTMLCanvasElement>(null), controller = useRef<AbortController | null>(null), mounted = useRef(true)
  const outputVideo = useRef<HTMLVideoElement>(null)
  const busy = ['preparing', 'recording', 'finalizing'].includes(phase)
  const coverage = checkCoverage(props.settings, snapshot)
  const blockers = [...coverage.blockers, ...(records ? checkMedia(records, snapshot) : []), ...(mediaError ? [mediaError] : [])]
  if (!props.audioUrl || !Number.isFinite(props.duration) || props.duration <= 0) blockers.push('Importe um áudio válido no projeto antes de exportar.')
  if (props.muted || props.volume <= 0) blockers.push('Player mudo: ajuste o volume no editor. A exportação usa o volume atual do projeto.')
  if (!codecs.length || typeof HTMLCanvasElement.prototype.captureStream !== 'function') blockers.push('Este navegador não oferece WebM + Opus / Canvas captureStream. Use Chrome/Edge desktop compatível.')
  if (props.library.importing || props.library.session.busy) blockers.push('Aguarde a importação/abertura do projeto terminar.')
  useEffect(() => {
    mounted.current = true
    props.onPreviewTargetMounted()
    return () => { mounted.current = false; outputVideo.current?.pause(); controller.current?.abort(abortError()); onBusy(false) }
  }, [])
  useEffect(() => {
    let current = true
    controller.current?.abort(new Error('O projeto mudou durante a exportação.'))
    setRecords(null); setMediaError(''); setOutput(null)
    const ids = new Set([snapshot.slots.background, snapshot.slots.logo, ...snapshot.shapes.filter(s => s.visible).map(s => s.assetId)].filter((id): id is string => Boolean(id)))
    void Promise.all([...ids].map(getMedia)).then(rows => { if (current) setRecords(rows) }).catch(reason => { if (current) setMediaError(reason instanceof Error ? reason.message : 'Erro ao ler mídias do projeto.') })
    return () => { current = false }
  }, [fingerprint])
  useEffect(() => { if (props.duration > 0) setOptions(o => ({ ...o, end: Math.min(props.duration, 30) })) }, [props.audioUrl, props.duration])
  useEffect(() => {
    const video = outputVideo.current
    return () => { if (video) { video.pause(); video.removeAttribute('src'); video.load() } if (output) URL.revokeObjectURL(output.url) }
  }, [output])
  useEffect(() => {
    if (!busy) return
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = '' }
    const leave = () => controller.current?.abort(abortError())
    window.addEventListener('beforeunload', warn); window.addEventListener('pagehide', leave)
    return () => { window.removeEventListener('beforeunload', warn); window.removeEventListener('pagehide', leave) }
  }, [busy])
  function change<K extends keyof ExportOptions>(key: K, value: ExportOptions[K]) { setOptions(o => ({ ...o, [key]: value })) }
  async function start() {
    if (controller.current || blockers.length || !records || !canvas.current || !props.audioRef.current) return
    const current = new AbortController(); controller.current = current; onBusy(true)
    outputVideo.current?.pause()
    setOutput(null); setError(''); setSeconds(0); setPhase('preparing')
    let compositor: Awaited<ReturnType<typeof createCompositor>> | undefined
    try {
      validateOptions(options, props.duration)
      await abortable(props.library.session.flush(), current.signal)
      current.signal.throwIfAborted()
      const analyser = await abortable(props.onPrepareExportAudio(), current.signal)
      current.signal.throwIfAborted()
      compositor = await createCompositor(canvas.current, structuredClone(props.settings), structuredClone(snapshot), records, analyser, current.signal)
      // Wait for the actual shared engine, with cancellation/timeout; no presentation RAF dependency.
      if (audioResponseClock.analyser !== analyser) await waitEvent(window, audioResponseReadyEvent, current.signal, 5000)
      if (audioResponseClock.analyser !== analyser || !audioResponseClock.update) throw new Error('O motor de reatividade do projeto não ficou disponível.')
      current.signal.throwIfAborted()
      const result = await recordProject({ audio: props.audioRef.current!, analyser, canvas: canvas.current, options, controller: current, renderFrame: (time, width, height) => withAudioSamplingFrame(() => { audioResponseClock.update?.(); compositor!.renderFrame(time, width, height) }),
        onProgress: (state, elapsed) => { if (mounted.current) { setPhase(state); setSeconds(elapsed) } } })
      if (!mounted.current || current.signal.aborted) { URL.revokeObjectURL(result.url); return }
      setOutput({ ...result, name: safeFilename(options.name) }); setPhase('success'); setSeconds(result.duration)
    } catch (reason) {
      current.abort(reason)
      if (mounted.current) { setPhase(reason instanceof DOMException && reason.name === 'AbortError' ? 'cancelled' : 'error'); setError(reason instanceof Error ? reason.message : 'Falha na exportação.') }
    } finally { compositor?.dispose(); controller.current = null; if (mounted.current) onBusy(false) }
  }
  return <section className="content export-studio">
    <header><div><span className="overline">RESPAWN RECORDS / EXPORT STUDIO 1.0</span><h1>Seu projeto em vídeo</h1></div></header>
    <p>WebM com áudio, gravado em tempo real. Mantenha esta aba visível. FPS solicitado é um alvo; cenas pesadas podem perder quadros sem acelerar a música.</p>
    <div ref={props.stageRef} data-export-target="true" className="export-runtime-target" aria-hidden="true" />
    <div className="export-grid">
      <section className="card"><h2>Export settings</h2><fieldset disabled={busy}>
        <label>Nome do arquivo<input value={options.name} maxLength={100} onChange={e => change('name', e.target.value)} /></label>
        <label>Formato / codec<select value={options.mime} onChange={e => change('mime', e.target.value)}>{codecs.map(type => <option key={type} value={type}>{type.includes('vp9') ? 'WebM · VP9 + Opus' : 'WebM · VP8 + Opus'}</option>)}<option disabled value="video/mp4">MP4 — sem encoder/muxer validado nesta versão</option></select></label>
        <label>Resolução<select value={options.height} onChange={e => change('height', +e.target.value)}><option value={720}>1280 × 720 · 720p</option><option value={1080}>1920 × 1080 · 1080p</option></select></label>
        <label>FPS solicitado<select value={options.fps} onChange={e => change('fps', +e.target.value)}>{[24, 30, 60].map(f => <option key={f}>{f}</option>)}</select></label>
        <label>Bitrate de vídeo<select value={options.mbps} onChange={e => change('mbps', +e.target.value)}>{[4, 8, 12].map(f => <option key={f} value={f}>{f} Mbps</option>)}</select></label>
        <div className="export-range"><label>Início (s)<input type="number" min={0} step="0.1" value={options.start} onChange={e => change('start', +e.target.value)} /></label><label>Fim (s)<input type="number" min={0} max={props.duration} step="0.1" value={options.end} onChange={e => change('end', +e.target.value)} /></label></div>
        <p>Duração: {Math.max(0, options.end - options.start).toFixed(2)} s / áudio: {Number.isFinite(props.duration) ? props.duration.toFixed(2) : '0'} s. Máximo 600 s e estimativa de 240 MiB.</p>
      </fieldset><button className="generate" disabled={busy || blockers.length > 0 || !records} onClick={() => void start()}>Exportar vídeo</button></section>
      <section className="card export-coverage"><h2>Coverage check</h2>{!records && !mediaError && <p role="status">Lendo mídias da Library…</p>}
        <ul>{coverage.supported.map(text => <li key={text}>{text}</li>)}</ul>
        <p>Resolução independente de Performance/Balanced/Quality. Sem captura da interface. Volume atual do player; vídeos exportados não são salvos na Library.</p>
        {blockers.length > 0 ? <div role="alert"><strong>Exportação bloqueada para evitar omissões</strong><ul>{blockers.map((text, i) => <li key={i}>{text}</li>)}</ul></div> : records && <p className="export-ready">Composição dentro da cobertura 1.0. As imagens serão decodificadas e verificadas antes de gravar (GIF, APNG e WebP animado são bloqueados).</p>}
      </section>
      <section className="card export-status"><h2>Render status</h2><p role="status" aria-live="polite">{phaseLabels[phase]} · {seconds.toFixed(2)} s</p>
        <progress max={Math.max(.5, options.end - options.start)} value={seconds} aria-label="Progresso pelo relógio do áudio" />
        {busy && <button onClick={() => controller.current?.abort(abortError())}>Cancelar exportação</button>}{error && <p role="alert">{error}</p>}
        <canvas ref={canvas} aria-label="Frames do compositor de exportação" />
      </section>
      <section className="card export-output"><h2>Output</h2>{output ? <>
        <p>{output.name} · {output.mime}<br />{(output.blob.size / 1024 ** 2).toFixed(2)} MiB · {output.width} × {output.height} · {output.duration.toFixed(2)} s capturados</p>
        <p>{output.frames} frames enviados · {output.effectiveFps.toFixed(1)} FPS de composição medidos. O encoder pode produzir uma cadência diferente; FPS constante não é garantido.</p>
        <video ref={outputVideo} src={output.url} controls playsInline preload="metadata" onPlay={() => props.audioRef.current?.pause()} /><a className="export-download" href={output.url} download={output.name}>Baixar WebM</a>
      </> : <p>O preview e o download aparecerão após a gravação e a verificação de um frame decodificado. Ainda não há arquivo gerado.</p>}</section>
    </div>
  </section>
}
