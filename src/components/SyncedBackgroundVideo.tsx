import { useEffect, useRef } from 'react'

type Props = {
  src: string
  playing: boolean
  time: number
  className?: string
}

export default function SyncedBackgroundVideo({ src, playing, time, className }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null)

  const syncPosition = (video: HTMLVideoElement) => {
    const targetTime = Number.isFinite(video.duration) && video.duration > 0
      ? time % video.duration
      : time
    if (Number.isFinite(targetTime) && (!playing || Math.abs(video.currentTime - targetTime) > 0.75)) {
      video.currentTime = targetTime
    }
  }

  useEffect(() => {
    const video = videoRef.current
    if (!video) return

    syncPosition(video)
    if (!playing) {
      video.pause()
      return
    }
    if (!video.paused) return

    void video.play().catch((error: unknown) => {
      if (error instanceof DOMException && error.name === 'AbortError') return
      console.error('Falha ao reproduzir vídeo de background sincronizado com o áudio:', error)
    })
  }, [playing, time, src])

  return (
    <video
      ref={videoRef}
      className={className}
      src={src}
      muted
      loop
      playsInline
      onLoadedMetadata={(event) => syncPosition(event.currentTarget)}
    />
  )
}
