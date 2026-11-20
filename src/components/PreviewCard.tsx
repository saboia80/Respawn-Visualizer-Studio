import { previewModes, usePreviewQuality, setPreviewQuality } from '../previewQuality'
import type { PreviewQuality } from '../previewQuality'
import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode, RefObject } from 'react'
import ConcertStageCanvas from './ConcertStageCanvas'
import type { ConcertStageSettings } from './ConcertStageCanvas'
import TransportControls from './TransportControls'

type PreviewCardProps = {
  zoom: number
  onZoomChange: (zoom: number) => void
  stageRef: RefObject<HTMLDivElement | null>
  canvasRef: RefObject<HTMLCanvasElement | null>
  onPreviewTargetMounted: () => void
  backgroundUrl: string
  backgroundType: 'image' | 'video' | ''
  logoUrl: string
  playing: boolean
  time: number
  duration: number
  volume: number
  muted: boolean
  analyser: AnalyserNode | null
  scene3DActive?: boolean
  sceneOverlay: ReactNode
  concertStageSettings: ConcertStageSettings
  visualizerMode: 'standard' | 'concert-stage'
  active?: boolean
  onSignalLevel?: (level: number) => void
  mediaShapesOverlay: ReactNode
  onDeselectMediaShape: () => void
  threeControls: ReactNode
  sceneModeSwitch: ReactNode
  onExport: () => void
  onTogglePlay: () => void
  onSeek: (time: number) => void
  onToggleMute: () => void
  onVolumeChange: (volume: number) => void
}

export default function PreviewCard({
  zoom,
  onZoomChange,
  stageRef,
  canvasRef,
  onPreviewTargetMounted,
  backgroundUrl,
  backgroundType,
  logoUrl,
  playing,
  time,
  duration,
  volume,
  muted,
  analyser,
  scene3DActive = false,
  sceneOverlay,
  concertStageSettings,
  visualizerMode,
  active = true,
  onSignalLevel,
  mediaShapesOverlay,
  onDeselectMediaShape,
  threeControls,
  sceneModeSwitch,
  onExport,
  onTogglePlay,
  onSeek,
  onToggleMute,
  onVolumeChange,
}: PreviewCardProps) {
  const quality = usePreviewQuality()
  const fullscreenRef = useRef<HTMLDivElement>(null)
  const zoom2D = useRef(zoom)
  zoom2D.current = zoom
  const zoomDrag = useRef<{ pointerId: number; y: number } | null>(null)
  const [signalLevel, setSignalLevel] = useState(0)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [fullscreenError, setFullscreenError] = useState('')
  const previewZoom = isFullscreen ? 1 : zoom
  const isConcertStage = visualizerMode === 'concert-stage'
  const sceneReactiveEnergy = concertStageSettings.sceneAudioReactive && backgroundUrl && playing && analyser
    ? Math.min(1, signalLevel * concertStageSettings.sceneReactivity / 50)
    : 0

  useEffect(() => {
    onPreviewTargetMounted()
  }, [onPreviewTargetMounted])

  useEffect(() => {
    const syncFullscreen = () => setIsFullscreen(document.fullscreenElement === fullscreenRef.current)
    document.addEventListener('fullscreenchange', syncFullscreen)
    return () => document.removeEventListener('fullscreenchange', syncFullscreen)
  }, [])

  const toggleFullscreen = async () => {
    const screen = fullscreenRef.current
    if (!screen) return
    setFullscreenError('')
    try {
      if (document.fullscreenElement === screen) await document.exitFullscreen()
      else await screen.requestFullscreen()
    } catch (error) {
      console.error('Não foi possível alternar para tela cheia:', error)
      setFullscreenError('Não foi possível abrir a tela cheia.')
    }
  }

  const updateSignalLevel = (level: number) => {
    setSignalLevel(previous => Math.abs(previous - level) >= .015 ? level : previous)
    onSignalLevel?.(level)
  }

  return (
    <section className="card preview-card">
      <div className="card-heading">
        <span>PREVIEW</span><label title="Preview only; export resolution is unchanged">Quality <select style={{background:"#171c26",color:"#ddd",border:"1px solid #3c3353",borderRadius:5,padding:5}} aria-label="Preview quality" value={quality} onChange={e=>setPreviewQuality(e.target.value as PreviewQuality)}>{Object.entries(previewModes).map(([key, mode])=><option key={key} value={key}>{mode.label}</option>)}</select></label>
        <div className="preview-actions">
          {sceneModeSwitch}
          <button type="button" onClick={() => onZoomChange(1)} title="Reset preview zoom">Fit⌄</button>
          <button onClick={onExport}>▣</button>
          {!isFullscreen && <button onClick={toggleFullscreen} aria-label="Enter fullscreen" title="Enter fullscreen">⤢</button>}
        </div>
      </div>
      <div className={threeControls ? 'preview-workspace has-3d-controls' : 'preview-workspace'}>
        {threeControls}
        <div ref={fullscreenRef} className="preview-screen">
          <div
            ref={stageRef}
            className="preview-stage"
            data-visualizer={visualizerMode}
            data-scene3d={scene3DActive ? 'on' : 'off'}
            data-scene-reactive={concertStageSettings.sceneAudioReactive ? 'on' : 'off'}
            style={{
              '--preview-zoom-2d': previewZoom,
              '--preview-zoom-origin-x': isConcertStage && concertStageSettings.composition.ringEnabled
                ? `${concertStageSettings.composition.ringX}%`
                : '50%',
              '--preview-zoom-origin-y': isConcertStage && concertStageSettings.composition.ringEnabled
                ? `${concertStageSettings.composition.ringY}%`
                : '50%',
              ...(isConcertStage ? {
                '--scene-reactive-scale': 1 + sceneReactiveEnergy * 0.06,
                '--scene-reactive-brightness': 1 + sceneReactiveEnergy * 0.35,
                '--scene-reactive-saturation': 1 + sceneReactiveEnergy * 0.2,
              } : {}),
            } as CSSProperties}
            tabIndex={0}
            onContextMenu={(event) => event.preventDefault()}
            onKeyDown={(event) => {
              if (event.code !== 'Space' || event.repeat || event.target !== event.currentTarget) return
              if (event.currentTarget.querySelector('.media-shape-object.selected')) return
              event.preventDefault()
              onTogglePlay()
            }}
            onPointerDown={(event) => {
              if (!(event.target instanceof Element) || !event.target.closest('.media-shape-object')) {
                onDeselectMediaShape()
                event.currentTarget.focus({ preventScroll: true })
              }
              if (event.button !== 2 || event.currentTarget.dataset.scene3d === 'on') return
              event.preventDefault()
              zoomDrag.current = { pointerId: event.pointerId, y: event.clientY }
              event.currentTarget.setPointerCapture(event.pointerId)
            }}
            onPointerMove={(event) => {
              const drag = zoomDrag.current
              if (!drag || drag.pointerId !== event.pointerId) return
              zoom2D.current = Math.min(3, Math.max(0.65, zoom2D.current * Math.exp((drag.y - event.clientY) * 0.008)))
              drag.y = event.clientY
              onZoomChange(zoom2D.current)
            }}
            onPointerUp={(event) => {
              if (zoomDrag.current?.pointerId === event.pointerId) zoomDrag.current = null
            }}
            onPointerCancel={() => { zoomDrag.current = null }}
            onLostPointerCapture={() => { zoomDrag.current = null }}
          >
            {backgroundType === 'video' && <video src={backgroundUrl} autoPlay muted loop playsInline />}
            {backgroundType === 'image' && <img src={backgroundUrl} alt="Background" />}
            <div className={isConcertStage ? 'concept-vignette' : 'preview-tint'} />
            <div className="preview-zoom-content">
              <canvas ref={canvasRef} className="scene-visualizer-canvas" />
              {!isConcertStage && logoUrl && <img className="logo" src={logoUrl} alt="Logo" />}
              {isConcertStage ? (
                <>
                  <ConcertStageCanvas
                    active={active}
                    analyser={analyser}
                    playing={playing}
                    sensitivity={concertStageSettings.sensitivity}
                    intensity={concertStageSettings.intensity}
                    effects={concertStageSettings.effects}
                    composition={concertStageSettings.composition}
                    onSignalLevel={updateSignalLevel}
                  />
                  {sceneOverlay}
                </>
              ) : sceneOverlay}
              {fullscreenError && <span className="concept-fullscreen-error" role="status">{fullscreenError}</span>}
              {mediaShapesOverlay}
            </div>
          </div>
        </div>
      </div>
      <TransportControls
        playing={playing}
        time={time}
        duration={duration}
        volume={volume}
        muted={muted}
        onTogglePlay={onTogglePlay}
        onSeek={onSeek}
        onToggleMute={onToggleMute}
        onVolumeChange={onVolumeChange}
      />
    </section>
  )
}

