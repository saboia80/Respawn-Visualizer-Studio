import type { ReactNode, RefObject } from 'react'
import TransportControls from './TransportControls'

type PreviewCardProps = {
  stageRef: RefObject<HTMLDivElement | null>
  canvasRef: RefObject<HTMLCanvasElement | null>
  audioRef: RefObject<HTMLAudioElement | null>
  audioUrl: string
  backgroundUrl: string
  backgroundType: 'image' | 'video' | ''
  logoUrl: string
  playing: boolean
  time: number
  duration: number
  volume: number
  muted: boolean
  sceneOverlay: ReactNode
  threeControls: ReactNode
  sceneModeSwitch: ReactNode
  onExport: () => void
  onTogglePlay: () => void
  onSeek: (time: number) => void
  onToggleMute: () => void
  onVolumeChange: (volume: number) => void
  onAudioMetadata: (duration: number) => void
  onAudioTimeUpdate: (time: number) => void
  onAudioEnded: () => void
}

export default function PreviewCard({
  stageRef,
  canvasRef,
  audioRef,
  audioUrl,
  backgroundUrl,
  backgroundType,
  logoUrl,
  playing,
  time,
  duration,
  volume,
  muted,
  sceneOverlay,
  threeControls,
  sceneModeSwitch,
  onExport,
  onTogglePlay,
  onSeek,
  onToggleMute,
  onVolumeChange,
  onAudioMetadata,
  onAudioTimeUpdate,
  onAudioEnded,
}: PreviewCardProps) {
  const toggleFullscreen = async () => {
    if (!document.fullscreenElement) await stageRef.current?.requestFullscreen()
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
        <div ref={stageRef} className="preview-stage">
          {backgroundType === 'video' && <video src={backgroundUrl} autoPlay muted loop />}
          {backgroundType === 'image' && <img src={backgroundUrl} alt="Background" />}
          <div className="preview-tint" />
          <canvas ref={canvasRef} />
          {logoUrl && <img className="logo" src={logoUrl} alt="Logo" />}
          {sceneOverlay}
        </div>
      </div>
      <TransportControls
        audioRef={audioRef}
        audioUrl={audioUrl}
        playing={playing}
        time={time}
        duration={duration}
        volume={volume}
        muted={muted}
        onTogglePlay={onTogglePlay}
        onSeek={onSeek}
        onToggleMute={onToggleMute}
        onVolumeChange={onVolumeChange}
        onLoadedMetadata={onAudioMetadata}
        onTimeUpdate={onAudioTimeUpdate}
        onEnded={onAudioEnded}
      />
    </section>
  )
}
