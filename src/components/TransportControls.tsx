import type { RefObject } from 'react'

type TransportControlsProps = {
  audioRef: RefObject<HTMLAudioElement | null>
  audioUrl: string
  playing: boolean
  time: number
  duration: number
  volume: number
  muted: boolean
  onTogglePlay: () => void
  onSeek: (time: number) => void
  onToggleMute: () => void
  onVolumeChange: (volume: number) => void
  onLoadedMetadata: (duration: number) => void
  onTimeUpdate: (time: number) => void
  onEnded: () => void
}

function formatTime(seconds: number) {
  return `${Math.floor(seconds / 60).toString().padStart(2, '0')}:${Math.floor(seconds % 60).toString().padStart(2, '0')}`
}

export default function TransportControls({
  audioRef,
  audioUrl,
  playing,
  time,
  duration,
  volume,
  muted,
  onTogglePlay,
  onSeek,
  onToggleMute,
  onVolumeChange,
  onLoadedMetadata,
  onTimeUpdate,
  onEnded,
}: TransportControlsProps) {
  return (
    <>
      <div className="transport">
        <button onClick={onTogglePlay}>{playing ? '❚❚' : '▶'}</button>
        <span>{formatTime(time)} / {formatTime(duration)}</span>
        <input
          type="range"
          min="0"
          max={duration || 0}
          value={time}
          onChange={(event) => onSeek(Number(event.target.value))}
          aria-label="Posição do áudio"
        />
        <button
          className="volume-button"
          onClick={onToggleMute}
          title={muted ? 'Ativar som' : 'Silenciar'}
        >
          {muted || volume === 0 ? '🔇' : '🔊'}
        </button>
        <input
          className="volume-slider"
          type="range"
          min="0"
          max="100"
          value={muted ? 0 : volume}
          onChange={(event) => onVolumeChange(Number(event.target.value))}
          aria-label="Volume"
        />
      </div>
      <audio
        ref={audioRef}
        src={audioUrl}
        onLoadedMetadata={(event) => onLoadedMetadata(event.currentTarget.duration)}
        onTimeUpdate={(event) => onTimeUpdate(event.currentTarget.currentTime)}
        onEnded={onEnded}
      />
    </>
  )
}
