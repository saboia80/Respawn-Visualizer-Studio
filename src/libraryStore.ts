import type { MediaShape } from './mediaShapes'
import { validateSnapshot } from './projectSnapshot'

export type Asset = { id: string; name: string; mimeType: string; mediaType: 'audio' | 'image' | 'gif' | 'video'; createdAt: number }
export type StoredMedia = { metadata: Asset; blob: Blob }
export type AssetSlot = 'audio' | 'background' | 'logo'
export type EditorSnapshot = {
  version: 1
  settings: Record<string, unknown>
  shapes: MediaShape[]
  slots: Partial<Record<AssetSlot, string>>
  route: 'create' | 'concept-art' | 'elements'
}
export type Project = { id: string; name: string; createdAt: number; updatedAt: number; revision: number; thumbnailId?: string; missingMediaIds?: string[] }
export type MediaInfo = { metadata: Asset; size: number }
export type Thumbnail = { id: string; blob: Blob | null }
type SnapshotRecord = { id: string; revision: number; state: EditorSnapshot }

const mediaStore = 'media-assets'
const stores = ['projects', 'snapshots', mediaStore, 'thumbnails']
export const databaseVersion = 3
const dbName = 'respawn-visualizer-media'

function open(): Promise<IDBDatabase> {
  if (!globalThis.indexedDB) return Promise.reject(new Error('Este navegador não disponibiliza IndexedDB.'))
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(dbName, databaseVersion)
    request.onupgradeneeded = () => {
      for (const store of stores) {
        if (!request.result.objectStoreNames.contains(store)) {
          request.result.createObjectStore(store, { keyPath: store === mediaStore ? 'metadata.id' : 'id' })
        }
      }
    }
    let blocked = false
    request.onblocked = () => {
      blocked = true
      reject(new Error('Feche as outras abas do Studio para atualizar a Library.'))
    }
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      request.result.onversionchange = () => request.result.close()
      if (blocked) request.result.close()
      else resolve(request.result)
    }
  })
}

function result<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function transaction<T>(mode: IDBTransactionMode, action: (tx: IDBTransaction) => Promise<T>): Promise<T> {
  const db = await open()
  try {
    const tx = db.transaction(stores, mode)
    const done = new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve()
      tx.onabort = () => reject(tx.error ?? new Error('Operação cancelada no armazenamento local.'))
    })
    void done.catch(() => {})
    try {
      const value = await action(tx)
      await done
      return value
    } catch (error) {
      try { tx.abort() } catch { /* transaction already ended */ }
      throw error
    }
  } finally {
    db.close()
  }
}

export function storageError(error: unknown) {
  if (error instanceof DOMException && error.name === 'QuotaExceededError') return 'O navegador ficou sem espaço para salvar. Libere espaço na Library e tente novamente.'
  if (error instanceof DOMException && error.name === 'VersionError') return 'O banco foi aberto por uma versão mais recente do Studio. Atualize esta aba; os dados foram preservados.'
  if (error instanceof DOMException && error.name === 'SecurityError') return 'O navegador bloqueou o armazenamento desta origem. Verifique as permissões e o modo privado.'
  if (error instanceof DOMException && error.name === 'InvalidStateError') return 'O armazenamento está temporariamente indisponível. Reabra esta aba e tente novamente.'
  if (error instanceof Error) return error.message
  return 'Falha ao acessar o armazenamento do navegador.'
}

export const listProjects = () => transaction('readonly', async tx => {
  const [projects, snapshots, keys] = await Promise.all([
    result<Project[]>(tx.objectStore('projects').getAll()),
    result<SnapshotRecord[]>(tx.objectStore('snapshots').getAll()),
    result(tx.objectStore(mediaStore).getAllKeys()),
  ])
  const ids = new Set(keys)
  return projects.map(project => {
    if (!project || typeof project.id !== 'string' || typeof project.name !== 'string' ||
        !Number.isSafeInteger(project.revision) || project.revision < 1 ||
        !Number.isFinite(new Date(project.createdAt).getTime()) || !Number.isFinite(new Date(project.updatedAt).getTime())) {
      throw new Error('Metadados de projeto ilegíveis. Os dados foram preservados.')
    }
    const snapshot = snapshots.find(item => item.id === project.id)
    return { ...project, missingMediaIds: snapshot ? mediaReferences(validateSnapshot(snapshot.state)).filter(id => !ids.has(id)) : [] }
  })
})
function validateStoredMedia(value: StoredMedia): StoredMedia {
  const metadata = value?.metadata
  if (!metadata || typeof metadata.id !== 'string' || !metadata.id ||
      typeof metadata.name !== 'string' || typeof metadata.mimeType !== 'string' ||
      !Number.isFinite(metadata.createdAt) ||
      mediaTypeFromMime(metadata.mimeType) !== metadata.mediaType ||
      !mediaTypeFromMime(metadata.mimeType) || !(value.blob instanceof Blob)) {
    throw new Error('Um arquivo da biblioteca está ilegível. Os dados armazenados foram preservados.')
  }
  return value
}

export const listMedia = () => transaction('readonly', async tx =>
  (await result<StoredMedia[]>(tx.objectStore(mediaStore).getAll())).map(validateStoredMedia))

export const listMediaInfo = () => transaction('readonly', async tx =>
  (await result<StoredMedia[]>(tx.objectStore(mediaStore).getAll())).map(value => {
    const { metadata, blob } = validateStoredMedia(value)
    return { metadata, size: blob.size } satisfies MediaInfo
  }))

export const getThumbnail = (id: string) => transaction('readonly', async tx => {
  const value: Thumbnail | undefined = await result(tx.objectStore('thumbnails').get(id))
  if (!value || value.id !== id) return undefined
  if (value.blob === null) return value
  return value.blob instanceof Blob && value.blob.size <= 128 * 1024 && value.blob.type === 'image/webp' ? value : undefined
})
export const getMedia = (id: string) => transaction('readonly', async tx => {
  const value: StoredMedia | undefined = await result(tx.objectStore(mediaStore).get(id))
  if (!value) throw new Error('Mídia ausente. Restaure um backup para recuperar o arquivo.')
  return validateStoredMedia(value)
})
export const putThumbnail = (thumbnail: Thumbnail) => transaction('readwrite', async tx => {
  if (thumbnail.blob && (thumbnail.blob.size > 128 * 1024 || thumbnail.blob.type !== 'image/webp')) throw new Error('Miniatura inválida.')
  if (await result(tx.objectStore(mediaStore).count(thumbnail.id))) tx.objectStore('thumbnails').put(thumbnail)
})

export function mediaReferences(state: EditorSnapshot): string[] {
  return [...new Set([...Object.values(state.slots), ...state.shapes.map(shape => shape.assetId)].filter((id): id is string => Boolean(id)))]
}

async function readMedia(tx: IDBTransaction, state: EditorSnapshot) {
  return Promise.all(mediaReferences(state).map(async id => {
    const record: StoredMedia | undefined = await result(tx.objectStore(mediaStore).get(id))
    if (!record || !(record.blob instanceof Blob)) throw new Error(`Arquivo de mídia indisponível: ${id}. O projeto foi preservado; restaure um backup com as mídias necessárias.`)
    const validated = validateStoredMedia(record)
    const kind = validated.metadata.mediaType
    if ((state.slots.audio === id && kind !== 'audio') ||
        (state.slots.logo === id && kind !== 'image' && kind !== 'gif') ||
        (state.slots.background === id && kind === 'audio') ||
        (kind === 'audio' && state.shapes.some(shape => shape.assetId === id))) {
      throw new Error('Uma referência de mídia possui tipo incompatível com o editor. Os dados foram preservados.')
    }
    return validated
  }))
}

export const loadReferencedMedia = (state: EditorSnapshot) => transaction('readonly', tx => readMedia(tx, state))

async function readProject(tx: IDBTransaction, id: string) {
  const [project, snapshot]: [Project | undefined, SnapshotRecord | undefined] = await Promise.all([
    result(tx.objectStore('projects').get(id)), result(tx.objectStore('snapshots').get(id)),
  ])
  if (!project || !snapshot || snapshot.revision !== project.revision || snapshot.state?.version !== 1) {
    throw new Error('Projeto indisponível ou salvo em uma versão incompatível.')
  }
  return { project, state: validateSnapshot(snapshot.state) }
}

export const loadProject = (id: string) => transaction('readonly', async tx => {
  const entry = await readProject(tx, id)
  return { ...entry, media: await readMedia(tx, entry.state) }
})

function thumbnail(state: EditorSnapshot, records: StoredMedia[]) {
  return [state.slots.background, state.slots.logo, ...state.shapes.map(shape => shape.assetId)].find(id =>
    records.some(({ metadata }) => metadata.id === id && (metadata.mediaType === 'image' || metadata.mediaType === 'gif')),
  ) ?? undefined
}

async function insertProject(tx: IDBTransaction, name: string, state: EditorSnapshot) {
  state = validateSnapshot(state)
  name = validateName(name)
  const records = await readMedia(tx, state)
  const now = Date.now()
  const project: Project = { id: crypto.randomUUID(), name, createdAt: now, updatedAt: now, revision: 1, thumbnailId: thumbnail(state, records) }
  tx.objectStore('projects').add(project)
  tx.objectStore('snapshots').add({ id: project.id, revision: 1, state } satisfies SnapshotRecord)
  return project
}

export const createProject = (name: string, state: EditorSnapshot, media: StoredMedia[] = []) => transaction('readwrite', async tx => {
  for (const record of media) tx.objectStore(mediaStore).add(validateStoredMedia(record))
  return insertProject(tx, name, state)
})

export const saveProject = (id: string, revision: number, state: EditorSnapshot) => transaction('readwrite', async tx => {
  state = validateSnapshot(state)
  const { project } = await readProject(tx, id)
  if (project.revision !== revision) throw new Error('O projeto mudou em outra aba. Exporte uma cópia das alterações antes de reabrir o projeto.')
  const records = await readMedia(tx, state)
  const updated = { ...project, revision: revision + 1, updatedAt: Date.now(), thumbnailId: thumbnail(state, records) }
  tx.objectStore('projects').put(updated)
  tx.objectStore('snapshots').put({ id, revision: updated.revision, state } satisfies SnapshotRecord)
  return updated
})

export const renameProject = (id: string, name: string) => transaction('readwrite', async tx => {
  name = validateName(name)
  const { project } = await readProject(tx, id)
  tx.objectStore('projects').put({ ...project, name, updatedAt: Date.now() })
})

export const duplicateProject = (id: string) => transaction('readwrite', async tx => {
  const { project, state } = await readProject(tx, id)
  return insertProject(tx, `${project.name.slice(0, 112)} (copy)`, state)
})

export const deleteProject = (id: string) => transaction('readwrite', async tx => {
  tx.objectStore('projects').delete(id)
  tx.objectStore('snapshots').delete(id)
})

export const putMedia = (record: StoredMedia) => transaction('readwrite', async tx => {
  tx.objectStore(mediaStore).add(validateStoredMedia(record))
})

function validateName(name: string) {
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 120) throw new Error('Use um nome de projeto com 1 a 120 caracteres.')
  return name.trim()
}

export const legacyShapesKey = 'respawn-media-shapes-v1'

function legacyReferences(id: string) {
  try {
    const raw = localStorage.getItem(legacyShapesKey)
    if (!raw) return false
    const shapes: unknown = JSON.parse(raw)
    if (!Array.isArray(shapes)) throw new Error('Camadas antigas inválidas.')
    return shapes.some(shape => shape?.assetId === id)
  } catch {
    throw new Error('Não foi possível verificar as referências das camadas antigas.')
  }
}

export const removeMedia = (id: string, current: EditorSnapshot) => transaction('readwrite', async tx => {
  const snapshots: SnapshotRecord[] = await result(tx.objectStore('snapshots').getAll())
  if (legacyReferences(id) || mediaReferences(current).includes(id) || snapshots.some(snapshot => mediaReferences(snapshot.state).includes(id))) {
    throw new Error('Este arquivo está em uso no editor ou em um projeto salvo.')
  }
  tx.objectStore(mediaStore).delete(id)
  tx.objectStore('thumbnails').delete(id)
})

// Snapshot and media reads/deletes share one transaction: a saved reference cannot race cleanup.
export const cleanupOrphanMedia = (current: EditorSnapshot) => transaction('readwrite', async tx => {
  const snapshots = await result<SnapshotRecord[]>(tx.objectStore('snapshots').getAll())
  const references = new Set(mediaReferences(validateSnapshot(current)))
  for (const snapshot of snapshots) for (const id of mediaReferences(validateSnapshot(snapshot.state))) references.add(id)
  const records = await result<StoredMedia[]>(tx.objectStore(mediaStore).getAll())
  const removed: string[] = []
  for (const record of records) {
    const { metadata } = validateStoredMedia(record)
    // Protect recent imports, including work in progress in another tab.
    if (references.has(metadata.id) || legacyReferences(metadata.id) || Date.now() - metadata.createdAt < 86_400_000) continue
    tx.objectStore(mediaStore).delete(metadata.id)
    tx.objectStore('thumbnails').delete(metadata.id)
    removed.push(metadata.id)
  }
  return removed
})

const formats: Record<string, string> = {
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif',
  svg: 'image/svg+xml', avif: 'image/avif', bmp: 'image/bmp',
  mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', ogv: 'video/ogg',
  mp3: 'audio/mpeg', wav: 'audio/wav', weba: 'audio/webm', oga: 'audio/ogg',
  ogg: 'audio/ogg', m4a: 'audio/mp4', aac: 'audio/aac', flac: 'audio/flac', opus: 'audio/ogg',
}

export const mediaAccept = Object.keys(formats).map(extension => '.' + extension).join(',')

export function mediaTypeFromMime(mime: string): Asset['mediaType'] | undefined {
  const family = /^(audio|image|video)\/[a-z0-9._+-]+$/.exec(mime)?.[1] as 'audio' | 'image' | 'video' | undefined
  return mime === 'image/gif' ? 'gif' : family
}

export function prepareMedia(file: File): StoredMedia {
  const extension = file.name.split('.').pop()?.toLowerCase() ?? ''
  const mimeType = file.type && file.type !== 'application/octet-stream' ? file.type : formats[extension]
  const mediaType = mimeType && mediaTypeFromMime(mimeType)
  if (!file.size || !mediaType) throw new Error('Selecione uma imagem, vídeo ou áudio em um formato compatível.')
  return {
    metadata: { id: crypto.randomUUID(), name: file.name, mimeType, mediaType, createdAt: Date.now() },
    blob: file.slice(0, file.size, mimeType),
  }
}
