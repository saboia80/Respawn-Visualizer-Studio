import { useEffect, useState } from 'react'
import { projectThumbnail } from '../projectThumbnails'

export default function ProjectThumbnail({ sourceId }: { sourceId?: string }) {
  const [url, setUrl] = useState('')
  useEffect(() => {
    let live = true
    let url = ''
    setUrl('')
    if (sourceId) void projectThumbnail(sourceId).then(thumbnail => {
      if (!live || !thumbnail.blob) return
      url = URL.createObjectURL(thumbnail.blob)
      setUrl(url)
    }).catch(() => {})
    return () => { live = false; if (url) URL.revokeObjectURL(url) }
  }, [sourceId])
  return url ? <img src={url} alt="" loading="lazy" onError={() => setUrl('')} /> :
    <span className="library-thumbnail-fallback" aria-label="No preview">▣<small>No preview</small></span>
}
