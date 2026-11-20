import { cleanupOrphanMedia, createProject, deleteProject, duplicateProject, getMedia, getThumbnail, listProjects, loadProject, putMedia, removeMedia, saveProject } from '../src/libraryStore'
import type { EditorSnapshot, StoredMedia } from '../src/libraryStore'
import { projectThumbnail } from '../src/projectThumbnails'

function check(value: unknown, message: string): asserts value { if (!value) throw new Error(message) }
async function rejects(action: () => Promise<unknown>, pattern: RegExp) {
  try { await action() } catch (error) { check(error instanceof Error && pattern.test(error.message), String(error)); return }
  throw new Error('Expected failure: ' + pattern)
}

export async function testLibrary12() {
  if (location.port !== '5198') throw new Error('Use only the isolated test server on port 5198.')
  const state: EditorSnapshot = { version: 1, settings: {}, slots: {}, shapes: [], route: 'create' }
  const ids: string[] = []
  const mediaIds: string[] = []
  const canvas = document.createElement('canvas')
  canvas.width = 1280; canvas.height = 720
  const context = canvas.getContext('2d')!
  context.fillStyle = '#7c32ef'; context.fillRect(0, 0, 1280, 720)
  const png = await new Promise<Blob>(resolve => canvas.toBlob(blob => resolve(blob!), 'image/png'))
  const pixels = new Uint8Array(await png.arrayBuffer())
  const record = (old = false): StoredMedia => ({ metadata: { id: crypto.randomUUID(), name: 'Library12.png', mimeType: 'image/png', mediaType: 'image', createdAt: Date.now() - (old ? 172_800_000 : 0) }, blob: new Blob([pixels], { type: 'image/png' }) })
  try {
    const shared = record(true), orphan = record(true), recent = record(), draft = record(true)
    for (const item of [shared, orphan, recent, draft]) { await putMedia(item); mediaIds.push(item.metadata.id) }
    await rejects(() => createProject('Invalid slot', { ...state, slots: { audio: shared.metadata.id } }), /incompatível/)
    const a = await createProject('Library12 A', { ...state, slots: { background: shared.metadata.id } })
    ids.push(a.id)
    const b = await duplicateProject(a.id)
    ids.push(b.id)
    check(a.id !== b.id, 'Project copies need independent IDs.')
    const before = await loadProject(b.id)
    await rejects(() => saveProject(a.id, a.revision, { ...state, settings: { particleCount: Infinity } }), /inválid/)
    check((await loadProject(a.id)).project.revision === a.revision, 'Invalid write must preserve saved revision.')

    const original = IDBObjectStore.prototype.put
    try {
      IDBObjectStore.prototype.put = function(value: unknown, key?: IDBValidKey) {
        if (this.name === 'snapshots') throw new DOMException('Test quota', 'QuotaExceededError')
        return original.call(this, value, key)
      }
      await rejects(() => saveProject(a.id, a.revision, state), /Test quota/)
    } finally { IDBObjectStore.prototype.put = original }
    check((await loadProject(a.id)).project.revision === a.revision, 'Quota failure must roll back project metadata and snapshot together.')

    const image = await projectThumbnail(shared.metadata.id)
    check(image.blob && image.blob.size <= 128 * 1024, 'Bounded thumbnail must be generated.')
    const bitmap = await createImageBitmap(image.blob)
    check(bitmap.width === 320 && bitmap.height === 180, 'Thumbnail resolution must be bounded.')
    bitmap.close()
    check((await getThumbnail(shared.metadata.id))?.blob?.size === image.blob.size, 'Thumbnail must persist.')
    const decode = globalThis.createImageBitmap
    try {
      globalThis.createImageBitmap = () => Promise.reject(new Error('Cache should avoid decoding again.'))
      check((await projectThumbnail(shared.metadata.id)).blob?.size === image.blob.size, 'Cached thumbnail must avoid repeated decoding.')
    } finally { globalThis.createImageBitmap = decode }
    await saveProject(b.id, b.revision, { ...before.state, settings: { ...before.state.settings, prompt: 'Independent copy edit' } })
    check((await loadProject(a.id)).state.settings.prompt !== 'Independent copy edit', 'Editing duplicate must not change original snapshot.')
    await deleteProject(a.id)
    const legacy = localStorage.getItem('respawn-media-shapes-v1')
    try {
      localStorage.setItem('respawn-media-shapes-v1', '{}')
      await rejects(() => cleanupOrphanMedia(state), /referências/)
      check((await getMedia(orphan.metadata.id)).blob.size === pixels.length, 'Unverifiable legacy references must block cleanup.')
    } finally {
      if (legacy === null) localStorage.removeItem('respawn-media-shapes-v1')
      else localStorage.setItem('respawn-media-shapes-v1', legacy)
    }
    const removed = await cleanupOrphanMedia({ ...state, slots: { background: draft.metadata.id } })
    check(removed.includes(orphan.metadata.id), 'Old orphan should be removed.')
    check(!removed.includes(shared.metadata.id) && !removed.includes(recent.metadata.id) && !removed.includes(draft.metadata.id), 'Shared, recent and current draft media must survive cleanup.')
    check((await getMedia(shared.metadata.id)).blob.size === pixels.length, 'Shared bytes survive project deletion.')
    check((await loadProject(b.id)).state.slots.background === before.state.slots.background, 'Copy must remain independent and readable.')

    // Simulate browser data loss, not a normal application deletion.
    const db = await new Promise<IDBDatabase>(resolve => { const r = indexedDB.open('respawn-visualizer-media'); r.onsuccess = () => resolve(r.result) })
    await new Promise<void>((resolve, reject) => { const tx = db.transaction('media-assets', 'readwrite'); tx.objectStore('media-assets').delete(shared.metadata.id); tx.oncomplete = () => resolve(); tx.onabort = () => reject(tx.error) })
    db.close()
    check((await listProjects()).find(p => p.id === b.id)?.missingMediaIds?.includes(shared.metadata.id), 'Library should identify missing media.')
    await rejects(() => loadProject(b.id), /preservado/)
    check((await listProjects()).some(p => p.id === b.id), 'Unreadable media must not delete project metadata.')
    return 'Library12: write validation, atomic quota rollback, shared-media cleanup, bounded cached thumbnails and missing media passed.'
  } finally {
    for (const id of ids) await deleteProject(id)
    for (const id of mediaIds) await removeMedia(id, state)
  }
}
