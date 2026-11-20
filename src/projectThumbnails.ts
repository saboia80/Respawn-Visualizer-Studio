import { getMedia, getThumbnail, putThumbnail } from './libraryStore'
import type { Thumbnail } from './libraryStore'

const pending = new Map<string, Promise<Thumbnail>>()
let queue: Promise<unknown> = Promise.resolve()

// One small image at a time; cached by immutable media ID, shared by project copies.
export function projectThumbnail(id: string): Promise<Thumbnail> {
  const existing = pending.get(id)
  if (existing) return existing
  const task = queue.catch(() => {}).then(async () => {
    await new Promise(resolve => setTimeout(resolve, 0))
    const cached = await getThumbnail(id)
    if (cached) return cached
    let bitmap: ImageBitmap | undefined
    let blob: Blob | null = null
    try {
      const record = await getMedia(id)
      if (record.blob.size > 32 * 1024 * 1024) throw new Error('Image exceeds thumbnail decoding budget.')
      bitmap = await createImageBitmap(record.blob, { resizeWidth: 320, resizeHeight: 180, resizeQuality: 'high' })
      const canvas = document.createElement('canvas')
      canvas.width = 320
      canvas.height = 180
      const context = canvas.getContext('2d')
      if (!context) throw new Error('Canvas unavailable.')
      context.drawImage(bitmap, 0, 0)
      blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/webp', 0.72))
      if (blob && (blob.size > 128 * 1024 || blob.type !== 'image/webp')) blob = null
    } catch {
      // Unsupported codecs and missing assets use the visual fallback; never touch originals.
    } finally {
      bitmap?.close()
    }
    const thumbnail = { id, blob }
    try { await putThumbnail(thumbnail) } catch { /* Cache failure must not prevent opening or saving projects. */ }
    return thumbnail
  })
  queue = task
  pending.set(id, task)
  void task.finally(() => pending.delete(id)).catch(() => {})
  return task
}
