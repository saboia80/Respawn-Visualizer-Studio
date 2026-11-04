export const mediaShapeTypes = ['circle', 'rectangle', 'rounded-rectangle', 'ellipse', 'triangle', 'hexagon'] as const
export type MediaShapeType = typeof mediaShapeTypes[number]
export type MediaFit = 'contain' | 'cover' | 'fill'
export type MediaBlendMode = 'normal' | 'screen' | 'multiply' | 'overlay' | 'lighten'
export type MediaAudioSource = 'none' | 'bass' | 'mid' | 'treble' | 'beat'
export type MediaAudioReaction = 'none' | 'scale' | 'glow' | 'border' | 'rotation' | 'opacity'
export type MediaAppearancePreset = 'clean' | 'neon' | 'fire' | 'cyberpunk' | 'holographic'
export type MediaType = 'image' | 'gif' | 'video'

export type MediaAsset = {
  id: string
  name: string
  mimeType: string
  mediaType: MediaType
  createdAt: number
}

export type MediaShapeAnimation = {
  source: MediaAudioSource
  reaction: MediaAudioReaction
  sensitivity: number
  intensity: number
}

export type MediaShape = {
  id: string
  name: string
  assetId: string | null
  shape: MediaShapeType
  x: number
  y: number
  width: number
  height: number
  rotation: number
  lockAspect: boolean
  opacity: number
  visible: boolean
  locked: boolean
  fit: MediaFit
  borderWidth: number
  borderColor: string
  borderOpacity: number
  glowIntensity: number
  glowColor: string
  shadow: boolean
  blur: number
  blendMode: MediaBlendMode
  appearance: MediaAppearancePreset
  animation: MediaShapeAnimation
  videoLoop: boolean
  videoSpeed: number
  videoOffset: number
  videoSync: boolean
  videoPaused: boolean
}

export type MediaAssetRecord = {
  metadata: MediaAsset
  blob: Blob
}

export const mediaAppearancePresets: Record<MediaAppearancePreset, Pick<MediaShape, 'borderWidth' | 'borderColor' | 'borderOpacity' | 'glowIntensity' | 'glowColor' | 'shadow' | 'blur' | 'blendMode'>> = {
  clean: { borderWidth: 0, borderColor: '#ffffff', borderOpacity: 100, glowIntensity: 0, glowColor: '#ffffff', shadow: false, blur: 0, blendMode: 'normal' },
  neon: { borderWidth: 3, borderColor: '#a855f7', borderOpacity: 100, glowIntensity: 75, glowColor: '#a855f7', shadow: true, blur: 0, blendMode: 'screen' },
  fire: { borderWidth: 3, borderColor: '#ff642e', borderOpacity: 100, glowIntensity: 80, glowColor: '#ff642e', shadow: true, blur: 0, blendMode: 'screen' },
  cyberpunk: { borderWidth: 2, borderColor: '#28e7ff', borderOpacity: 100, glowIntensity: 65, glowColor: '#ed35ff', shadow: true, blur: 0, blendMode: 'screen' },
  holographic: { borderWidth: 2, borderColor: '#bcf7ff', borderOpacity: 85, glowIntensity: 55, glowColor: '#68dbff', shadow: true, blur: 0.3, blendMode: 'screen' },
}

export function createMediaShape(shape: MediaShapeType = 'rectangle', assetId: string | null = null): MediaShape {
  const suffix = Math.random().toString(36).slice(2, 7)
  return {
    id: `media-shape-${Date.now()}-${suffix}`,
    name: `Media Shape ${suffix.toUpperCase()}`,
    assetId,
    shape,
    x: 50,
    y: 50,
    width: 30,
    height: 30,
    rotation: 0,
    lockAspect: true,
    opacity: 100,
    visible: true,
    locked: false,
    fit: 'cover',
    ...mediaAppearancePresets.clean,
    appearance: 'clean',
    animation: { source: 'none', reaction: 'none', sensitivity: 100, intensity: 50 },
    videoLoop: true,
    videoSpeed: 1,
    videoOffset: 0,
    videoSync: true,
    videoPaused: false,
  }
}

export function detectMediaType(file: File): MediaType | null {
  const extension = file.name.split('.').pop()?.toLowerCase()
  if (['png', 'jpg', 'jpeg', 'webp'].includes(extension ?? '') && (!file.type || file.type.startsWith('image/'))) return 'image'
  if (extension === 'gif' && (!file.type || file.type === 'image/gif')) return 'gif'
  if (['mp4', 'webm'].includes(extension ?? '') && (!file.type || file.type.startsWith('video/'))) return 'video'
  return null
}

const databaseName = 'respawn-visualizer-media'
const objectStoreName = 'media-assets'
const databaseVersion = 1

function openMediaDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('Este navegador não oferece armazenamento local para mídia.'))
      return
    }

    const request = indexedDB.open(databaseName, databaseVersion)
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(objectStoreName)) {
        request.result.createObjectStore(objectStoreName, { keyPath: 'metadata.id' })
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('Não foi possível abrir o armazenamento de mídia.'))
  })
}

export async function saveMediaAsset(record: MediaAssetRecord): Promise<void> {
  const database = await openMediaDatabase()
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(objectStoreName, 'readwrite')
      transaction.objectStore(objectStoreName).put(record)
      transaction.oncomplete = () => resolve()
      transaction.onerror = () => reject(transaction.error ?? new Error('Não foi possível salvar o arquivo de mídia.'))
      transaction.onabort = () => reject(transaction.error ?? new Error('O salvamento do arquivo de mídia foi cancelado.'))
    })
  } finally {
    database.close()
  }
}

export async function loadMediaAssets(): Promise<MediaAssetRecord[]> {
  const database = await openMediaDatabase()
  try {
    return await new Promise<MediaAssetRecord[]>((resolve, reject) => {
      const request = database.transaction(objectStoreName, 'readonly').objectStore(objectStoreName).getAll()
      request.onsuccess = () => resolve(request.result as MediaAssetRecord[])
      request.onerror = () => reject(request.error ?? new Error('Não foi possível recuperar a biblioteca de mídia.'))
    })
  } finally {
    database.close()
  }
}

export async function deleteMediaAsset(assetId: string): Promise<void> {
  const database = await openMediaDatabase()
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(objectStoreName, 'readwrite')
      transaction.objectStore(objectStoreName).delete(assetId)
      transaction.oncomplete = () => resolve()
      transaction.onerror = () => reject(transaction.error ?? new Error('Não foi possível remover o arquivo de mídia.'))
    })
  } finally {
    database.close()
  }
}

const shapePaths: Record<MediaShapeType, string> = {
  circle: 'M50 1 A49 49 0 1 1 49.99 1 Z',
  rectangle: 'M1 1 H99 V99 H1 Z',
  'rounded-rectangle': 'M14 1 H86 Q99 1 99 14 V86 Q99 99 86 99 H14 Q1 99 1 86 V14 Q1 1 14 1 Z',
  ellipse: 'M50 1 C77 1 99 23 99 50 C99 77 77 99 50 99 C23 99 1 77 1 50 C1 23 23 1 50 1 Z',
  triangle: 'M50 2 L98 97 H2 Z',
  hexagon: 'M25 2 H75 L98 50 L75 98 H25 L2 50 Z',
}

export function drawMediaShapesToCanvas(
  context: CanvasRenderingContext2D,
  stage: HTMLElement,
  shapes: MediaShape[],
  width: number,
  height: number,
) {
  const stageBounds = stage.getBoundingClientRect()
  const scaleX = width / stageBounds.width
  const scaleY = height / stageBounds.height
  context.save()
  context.scale(scaleX, scaleY)
  shapes.forEach((shape) => {
    if (!shape.visible || !shape.assetId) return
    const object = stage.querySelector<HTMLElement>(`.media-shape-object[data-shape-id="${CSS.escape(shape.id)}"]`)
    const asset = object?.querySelector<HTMLImageElement | HTMLVideoElement>('[data-media-asset]')
    if (!asset || (asset instanceof HTMLImageElement && (!asset.complete || asset.naturalWidth === 0)) || (asset instanceof HTMLVideoElement && asset.readyState < HTMLMediaElement.HAVE_CURRENT_DATA)) return

    const objectWidth = stageBounds.width * shape.width / 100
    const objectHeight = stageBounds.height * shape.height / 100
    const centerX = stageBounds.width * shape.x / 100
    const centerY = stageBounds.height * shape.y / 100
    const path = new Path2D(shapePaths[shape.shape])
    context.save()
    context.translate(centerX, centerY)
    context.rotate(shape.rotation * Math.PI / 180)
    context.scale(objectWidth / 100, objectHeight / 100)
    context.globalAlpha = shape.opacity / 100
    context.globalCompositeOperation = shape.blendMode === 'normal' ? 'source-over' : shape.blendMode
    context.filter = shape.blur > 0 ? `blur(${shape.blur}px)` : 'none'
    if (shape.shadow || shape.glowIntensity > 0) {
      context.shadowColor = shape.glowIntensity > 0 ? shape.glowColor : '#000000'
      context.shadowBlur = shape.glowIntensity * 0.12 + (shape.shadow ? 12 : 0)
      context.shadowOffsetY = shape.shadow ? 5 : 0
    }
    context.save()
    context.clip(path)
    const sourceWidth = asset instanceof HTMLVideoElement ? asset.videoWidth : asset.naturalWidth
    const sourceHeight = asset instanceof HTMLVideoElement ? asset.videoHeight : asset.naturalHeight
    if (sourceWidth > 0 && sourceHeight > 0) {
      const fitScale = shape.fit === 'contain'
        ? Math.min(100 / sourceWidth, 100 / sourceHeight)
        : Math.max(100 / sourceWidth, 100 / sourceHeight)
      const drawWidth = shape.fit === 'fill' ? 100 : sourceWidth * fitScale
      const drawHeight = shape.fit === 'fill' ? 100 : sourceHeight * fitScale
      context.drawImage(asset, -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight)
    }
    context.restore()
    if (shape.borderWidth > 0) {
      context.globalAlpha = shape.borderOpacity / 100
      context.strokeStyle = shape.borderColor
      context.lineWidth = shape.borderWidth * 100 / Math.min(objectWidth, objectHeight)
      context.shadowColor = shape.glowColor
      context.shadowBlur = shape.glowIntensity * 0.12
      context.stroke(path)
    }
    context.restore()
  })
  context.restore()
}
