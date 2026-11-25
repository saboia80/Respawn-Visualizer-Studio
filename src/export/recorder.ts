import type { ExportOptions } from './coverage'
import { validateOptions, webmTypes } from './coverage'
import { abortError, abortable, waitEvent } from './compositor'

export type ExportPhase = 'idle' | 'preparing' | 'recording' | 'finalizing' | 'success' | 'cancelled' | 'error'
export type ExportOutput = { blob: Blob; url: string; width: number; height: number; duration: number; frames: number; effectiveFps: number; mime: string }
export const exportResources = { recordings: 0, tracks: 0, taps: 0 }

// Decode an actual frame before presenting a download. This is not a codec conformance test.
async function verifyVideo(blob: Blob, width: number, height: number, signal: AbortSignal) {
  const url = URL.createObjectURL(blob), video = document.createElement('video')
  try {
    video.muted = true; video.preload = 'auto'
    const ready = waitEvent(video, 'loadeddata', signal); video.src = url; video.load(); await ready
    if (video.videoWidth !== width || video.videoHeight !== height || video.readyState < 2) throw new Error('O arquivo não contém um frame decodificável na resolução selecionada.')
  } finally { video.removeAttribute('src'); video.load(); URL.revokeObjectURL(url) }
}

export async function recordProject(args: {
  audio: HTMLAudioElement; analyser: AnalyserNode; canvas: HTMLCanvasElement; options: ExportOptions;
  controller: AbortController; renderFrame: (time: number, width: number, height: number) => void;
  onProgress: (phase: ExportPhase, seconds: number) => void;
}): Promise<ExportOutput> {
  const { audio, analyser, canvas, options: o, controller, renderFrame, onProgress } = args, { signal } = controller
  if (exportResources.recordings) throw new Error('Já existe uma exportação em andamento. Aguarde a limpeza dos recursos.')
  validateOptions(o, audio.duration)
  if (typeof MediaRecorder === 'undefined' || !webmTypes.includes(o.mime) || !MediaRecorder.isTypeSupported(o.mime) || !canvas.captureStream) throw new Error('Codec WebM + Opus ou captureStream indisponível neste navegador.')
  if (audio.muted || audio.volume <= 0) throw new Error('O player está mudo. Ajuste o volume do projeto antes de exportar.')
  const previous = { src: audio.currentSrc, requestedSrc: audio.src, time: audio.currentTime, paused: audio.paused, rate: audio.playbackRate, loop: audio.loop }
  let videoStream: MediaStream | undefined, stream: MediaStream | undefined, tap: MediaStreamAudioDestinationNode | undefined, recorder: MediaRecorder | undefined
  let tapConnected = false
  let recorderStop: Promise<void> | undefined
  let timer = 0, bytes = 0, frames = 0, elapsed = 0, lastPaint = -Infinity, lastProgress = 0
  const chunks: Blob[] = []
  const interrupted = () => { if (!audio.ended || audio.currentTime < o.end - .05) controller.abort(new Error('O áudio foi pausado ou interrompido durante a exportação.')) }
  const hidden = () => { if (document.hidden) controller.abort(new Error('Exportação interrompida: mantenha a aba visível para capturar os frames.')) }
  exportResources.recordings++
  try {
    signal.throwIfAborted()
    audio.pause(); audio.playbackRate = 1; audio.loop = false
    if (Math.abs(audio.currentTime - o.start) > .001) { const seeked = waitEvent(audio, 'seeked', signal); audio.currentTime = o.start; await seeked }
    if (audio.readyState < HTMLMediaElement.HAVE_FUTURE_DATA) await waitEvent(audio, 'canplay', signal)
    renderFrame(o.start, o.height * 16 / 9, o.height)
    // Finish lazy GPU work during preparation, before the recorder's audio clock starts.
    canvas.getContext('2d')?.getImageData(0, 0, 1, 1)
    videoStream = canvas.captureStream(0)
    let videoTrack = videoStream.getVideoTracks()[0] as CanvasCaptureMediaStreamTrack
    if (!videoTrack || typeof videoTrack.requestFrame !== 'function') { videoStream.getTracks().forEach(t => t.stop()); videoStream = canvas.captureStream(o.fps); videoTrack = videoStream.getVideoTracks()[0] as CanvasCaptureMediaStreamTrack }
    tap = (analyser.context as AudioContext).createMediaStreamDestination(); analyser.connect(tap); tapConnected = true; exportResources.taps++
    stream = new MediaStream([...videoStream.getVideoTracks(), ...tap.stream.getAudioTracks()]); exportResources.tracks += stream.getTracks().length
    recorder = new MediaRecorder(stream, { mimeType: o.mime, videoBitsPerSecond: o.mbps * 1e6, audioBitsPerSecond: 192000 })
    const activeRecorder = recorder
    const stopped = new Promise<void>((resolve, reject) => {
      activeRecorder.onstop = () => resolve()
      activeRecorder.onerror = () => { const error = new Error('Falha do encoder MediaRecorder.'); controller.abort(error); reject(error) }
    })
    recorderStop = stopped
    // Always observe stop/error even when play(), rendering or cancellation fails first.
    void stopped.catch(() => {})
    activeRecorder.ondataavailable = event => {
      if (event.data.size) { bytes += event.data.size; chunks.push(event.data) }
      if (bytes > 256 * 1024 ** 2) controller.abort(new Error('Limite de 256 MiB atingido. Reduza o trecho/bitrate.'))
    }
    const started = waitEvent(activeRecorder, 'start', signal); void started.catch(() => {}); activeRecorder.start(1000)
    // Chromium may defer `start` until both the video and the audio source deliver data.
    const play = audio.play()
    videoTrack.requestFrame?.(); frames++
    await abortable(play, signal)
    let encoderStarted = false
    void started.then(() => { encoderStarted = true; onProgress('recording', 0) }, reason => controller.abort(reason))
    audio.addEventListener('pause', interrupted); audio.addEventListener('error', interrupted); audio.addEventListener('seeking', interrupted); document.addEventListener('visibilitychange', hidden)
    await new Promise<void>((resolve, reject) => {
      let lastTime = audio.currentTime, lastAdvance = performance.now(), done = false
      const finish = (error?: unknown) => { if (done) return; done = true; signal.removeEventListener('abort', abort); clearInterval(timer); timer = 0; error ? reject(error) : resolve() }
      const abort = () => finish(signal.reason || abortError())
      signal.addEventListener('abort', abort, { once: true })
      const tick = () => {
        if (signal.aborted) { abort(); return }
        const now = performance.now()
        if (audio.currentSrc !== previous.src || audio.src !== previous.requestedSrc) { finish(new Error('A fonte de áudio mudou; exportação descartada.')); return }
        if (audio.currentTime > lastTime + .001) { lastAdvance = now; lastTime = audio.currentTime }
        elapsed = Math.max(0, audio.currentTime - o.start)
        if (elapsed >= o.end - o.start - .005 || audio.ended) { finish(); return }
        if (now - lastAdvance > 15000) { finish(new Error('Áudio sem progresso por 15 segundos.')); return }
        if (encoderStarted && now - lastProgress > 100) { onProgress('recording', elapsed); lastProgress = now }
      }
      const draw = () => {
        if (done) return
        try {
          tick(); if (done) return
          const now = performance.now()
          const period = 1000 / o.fps
          if (now - lastPaint >= period - .5) { renderFrame(audio.currentTime, o.height * 16 / 9, o.height); videoTrack.requestFrame?.(); frames++; lastPaint = Number.isFinite(lastPaint) ? lastPaint + Math.max(1, Math.floor((now - lastPaint + .5) / period)) * period : now }
        } catch (error) { finish(error) }
      }
      // The scheduler samples the playback clock. It does not advance music or simulate missed frames.
      // Unlike a preview RAF it also runs when Chromium skips offscreen presentation callbacks.
      timer = window.setInterval(draw, Math.max(4, Math.floor(1000 / o.fps / 2))); draw()
      if (signal.aborted) abort()
    })
    await started
    audio.removeEventListener('pause', interrupted)
    onProgress('finalizing', elapsed)
    renderFrame(Math.min(audio.currentTime, o.end), o.height * 16 / 9, o.height)
    audio.pause()
    // End only the temporary audio track at the selected boundary. Keep video alive long
    // enough for the final GPU frame to reach the encoder, without adding silent audio.
    tap.stream.getAudioTracks().forEach(track => track.stop())
    canvas.getContext('2d')?.getImageData(0, 0, 1, 1)
    videoTrack.requestFrame?.(); frames++
    await abortable(new Promise<void>(resolve => setTimeout(resolve, 2000 / o.fps)), signal)
    const stopAbort = () => { if (activeRecorder.state !== 'inactive') activeRecorder.stop() }
    signal.addEventListener('abort', stopAbort, { once: true })
    try { activeRecorder.stop(); await abortable(stopped, signal) } finally { signal.removeEventListener('abort', stopAbort) }
    signal.throwIfAborted()
    const blob = new Blob(chunks, { type: activeRecorder.mimeType || o.mime }); chunks.length = 0
    if (blob.size < 1024) throw new Error('O encoder retornou um arquivo vazio/incompleto.')
    await verifyVideo(blob, o.height * 16 / 9, o.height, signal)
    signal.throwIfAborted()
    return { blob, url: URL.createObjectURL(blob), width: o.height * 16 / 9, height: o.height, duration: elapsed, frames, effectiveFps: frames / Math.max(.001, elapsed), mime: blob.type }
  } catch (error) {
    controller.abort(error)
    throw error
  } finally {
    clearInterval(timer)
    audio.removeEventListener('pause', interrupted); audio.removeEventListener('error', interrupted); audio.removeEventListener('seeking', interrupted); document.removeEventListener('visibilitychange', hidden)
    if (recorder && recorder.state !== 'inactive') { try { recorder.stop() } catch { /* already stopped by encoder */ } }
    if (recorderStop) { try { await abortable(recorderStop, new AbortController().signal, 3000) } catch { /* encoder failure must not hold the editor */ } }
    if (recorder) recorder.ondataavailable = recorder.onerror = recorder.onstop = null
    if (tap) { try { if (tapConnected) analyser.disconnect(tap) } catch { /* root may already have disconnected/closed the context */ } tap.disconnect(); tap.stream.getTracks().forEach(t => t.stop()); if (tapConnected) exportResources.taps-- }
    if (stream) { stream.getTracks().forEach(t => t.stop()); exportResources.tracks -= stream.getTracks().length }
    videoStream?.getTracks().forEach(t => t.stop()); chunks.length = 0; exportResources.recordings--
    if (audio.currentSrc === previous.src && audio.src === previous.requestedSrc) {
      audio.pause(); audio.playbackRate = previous.rate; audio.loop = previous.loop
      try { audio.currentTime = previous.time; if (!previous.paused) await abortable(audio.play(), new AbortController().signal, 3000) } catch { /* autoplay may prevent restoration after navigation */ }
    }
  }
}
