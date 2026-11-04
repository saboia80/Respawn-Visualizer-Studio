import { useRef, useState } from 'react'
import type { CSSProperties, ReactNode, RefObject } from 'react'
import ConcertStageCanvas from './ConcertStageCanvas'
import type { ConcertStageSettings } from './ConcertStageCanvas'
import TransportControls from './TransportControls'

type PreviewCardProps = {
  stageRef: RefObject<HTMLDivElement | null>
  canvasRef: RefObject<HTMLCanvasElement | null>
  backgroundUrl: string
  backgroundType: 'image' | 'video' | ''
  logoUrl: string
  playing: boolean
  time: number
  duration: number
  volume: number
  muted: boolean
  analyser: AnalyserNode | null
  sceneOverlay: ReactNode
  concertStageSettings: ConcertStageSettings
  visualizerMode: 'standard' | 'concert-stage'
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
  stageRef,
  canvasRef,
  backgroundUrl,
  backgroundType,
  logoUrl,
  playing,
  time,
  duration,
  volume,
  muted,
  analyser,
  sceneOverlay,
  concertStageSettings,
  visualizerMode,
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
  const fullscreenRef = useRef<HTMLDivElement>(null)
  const zoom2D = useRef(1)
  const zoomDrag = useRef<{ pointerId: number; y: number } | null>(null)
  const [signalLevel, setSignalLevel] = useState(0)
  const isConcertStage = visualizerMode === 'concert-stage'
  const sceneReactiveEnergy = concertStageSettings.sceneAudioReactive && backgroundUrl && playing && analyser
    ? Math.min(1, signalLevel * concertStageSettings.sceneReactivity / 50)
    : 0

  const toggleFullscreen = async () => {
    if (!document.fullscreenElement) await fullscreenRef.current?.requestFullscreen()
    else await document.exitFullscreen()
  }

  return (
    <section className="card preview-card">
      <div className="card-heading">
        <span>PREVIEW</span>
        <div className="preview-actions">
          {sceneModeSwitch}
          <button>Fit⌄</button>
          <button onClick={onExport}>▣</button>
          <button onClick={toggleFullscreen}>⤢</button>
        </div>
      </div>
      <div className={threeControls ? 'preview-workspace has-3d-controls' : 'preview-workspace'}>
        {threeControls}
        <div ref={fullscreenRef} className="preview-screen">
          <div
            ref={stageRef}
            className="preview-stage"
            data-visualizer={visualizerMode}
            data-scene-reactive={concertStageSettings.sceneAudioReactive ? 'on' : 'off'}
            style={isConcertStage ? {
              '--scene-reactive-scale': 1 + sceneReactiveEnergy * 0.06,
              '--scene-reactive-brightness': 1 + sceneReactiveEnergy * 0.35,
              '--scene-reactive-saturation': 1 + sceneReactiveEnergy * 0.2,
            } as CSSProperties : undefined}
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
              zoom2D.current = Math.min(3, Math.max(0.5, zoom2D.current * Math.exp((drag.y - event.clientY) * 0.008)))
              drag.y = event.clientY
              event.currentTarget.style.setProperty('--preview-zoom-2d', String(zoom2D.current))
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
            <canvas ref={canvasRef} hidden={isConcertStage} />
            {!isConcertStage && logoUrl && <img className="logo" src={logoUrl} alt="Logo" />}
            {isConcertStage ? (
              <ConcertStageCanvas
                active
                analyser={analyser}
                playing={playing}
                sensitivity={concertStageSettings.sensitivity}
                intensity={concertStageSettings.intensity}
                effects={concertStageSettings.effects}
                composition={concertStageSettings.composition}
                onSignalLevel={setSignalLevel}
              />
            ) : sceneOverlay}
            {mediaShapesOverlay}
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
