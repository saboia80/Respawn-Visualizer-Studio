import { createMediaShape } from '../src/mediaShapes'
import { createLayer } from '../src/visualizerScene'
import { editorDefaults, validateSnapshot } from '../src/projectSnapshot'
import { createProject, deleteProject, duplicateProject, listMedia, listProjects, loadProject, putMedia, removeMedia, renameProject, saveProject, storageError } from '../src/libraryStore'
import type { EditorSnapshot, StoredMedia } from '../src/libraryStore'
import { decodeBackup, encodeBackup, importBackup } from '../src/projectBackup'

function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message)
}

async function rejects(action: () => unknown, expected: RegExp) {
  try {
    await action()
  } catch (error) {
    check(error instanceof Error && expected.test(error.message), String(error))
    return
  }
  throw new Error('Expected the operation to fail.')
}

// Run in a dedicated browser profile against the Vite development server.
export async function testLibrary() {
  const marker = crypto.randomUUID()
  const name = 'Library integration ' + marker
  const id = crypto.randomUUID()
  const pixels = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2O0AAAAASUVORK5CYII='), c => c.charCodeAt(0))
  const media: StoredMedia = {
    metadata: { id, name: 'pixel.png', mimeType: 'image/png', mediaType: 'image', createdAt: Date.now() },
    blob: new Blob([pixels], { type: 'image/png' }),
  }
  const layer = { ...createLayer('waveform', '#ff11dd', 'mid'), position: { x: 22, y: 69 } }
  const shape = { ...createMediaShape('hexagon', id), rotation: 32, opacity: 71 }
  const state: EditorSnapshot = {
    version: 1, route: 'concept-art', slots: { background: id }, shapes: [shape],
    settings: {
      ...editorDefaults, scene3DPositionX: 31, conceptZoom: 1.4,
      scene: { ...editorDefaults.scene, layers: [layer] },
      concertStageSettings: { ...editorDefaults.concertStageSettings, sceneReactivity: 94 },
    },
  }

  const ids: string[] = []
  const blobs: string[] = [id]
  try {
    check(storageError(new DOMException('full', 'QuotaExceededError')).includes('sem espaço'), 'Quota errors should be actionable.')
    const corruptId = crypto.randomUUID()
    blobs.push(corruptId)
    await rejects(() => putMedia({ metadata: { ...media.metadata, id: corruptId }, blob: null } as unknown as StoredMedia), /ilegível/)
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('respawn-visualizer-media')
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('media-assets', 'readwrite')
      tx.objectStore('media-assets').put({ metadata: { ...media.metadata, id: corruptId }, blob: null })
      tx.oncomplete = () => resolve()
      tx.onabort = () => reject(tx.error)
    })
    db.close()
    await rejects(() => listMedia(), /ilegível/)
    await removeMedia(corruptId, { ...state, slots: {}, shapes: [] })
    const project = await createProject(name, state, [media])
    ids.push(project.id)
    check(project.thumbnailId === id, 'Thumbnail should reference the saved background.')
    const initial = await loadProject(project.id)
    check(initial.state.shapes[0].rotation === 32 && initial.media[0].blob.size === pixels.length, 'Layer and binary media round trip.')
    const updated = await saveProject(project.id, project.revision, { ...state, settings: { ...state.settings, muted: true } })
    check(updated.revision === 2, 'A save should advance the revision.')
    await rejects(() => saveProject(project.id, project.revision, state), /mudou em outra aba/)
    await rejects(() => removeMedia(id, { ...state, slots: {}, shapes: [] }), /em uso/)
    await renameProject(project.id, name + ' renamed')
    check((await listProjects()).some(item => item.name === name + ' renamed'), 'Rename should persist.')
    const copy = await duplicateProject(project.id)
    ids.push(copy.id)
    check((await loadProject(copy.id)).state.slots.background === id, 'Duplicate keeps valid shared media references.')
    check((await loadProject(copy.id)).state.shapes[0].id === shape.id, 'Layer IDs must remain stable within independent project snapshots.')

    const final = await loadProject(project.id)
    const encoded = encodeBackup(final.project.name, final.state, final.media)
    const restored = await importBackup(new File([encoded], 'integration.rvs'))
    ids.push(restored.id)
    const decoded = await loadProject(restored.id)
    for (const record of decoded.media) blobs.push(record.metadata.id)
    const settings = validateSnapshot(decoded.state).settings as typeof editorDefaults
    check(settings.scene.layers[0].position.y === 69 && settings.conceptZoom === 1.4, 'Visualizer positions and zoom hydrate.')
    check(settings.concertStageSettings.sceneReactivity === 94 && settings.muted, 'Stage effects and audio settings hydrate.')
    check(decoded.state.shapes[0].assetId === decoded.state.slots.background && decoded.state.slots.background !== id, 'Restored slots and shapes are remapped together.')
    const bytes = new Uint8Array(await decoded.media[0].blob.arrayBuffer())
    check(bytes.every((byte, index) => byte === pixels[index]) && bytes.length === pixels.length, 'Backup preserves media bytes.')
    await rejects(() => decodeBackup(encoded.slice(0, -1)), /inválido/)
    await rejects(() => validateSnapshot({ ...state, version: 2 }), /incompatível/)
    await rejects(() => validateSnapshot({ ...state, settings: { ...state.settings, scene: { ...settings.scene, layers: [{ ...layer, position: null }] } } }), /Camada/)
    await deleteProject(project.id)
    await rejects(() => loadProject(project.id), /indisponível/)
    return 'CRUD, revision conflict, media protection, round trip, and malformed backup checks passed.'
  } finally {
    for (const item of ids) await deleteProject(item)
    for (const blob of blobs) await removeMedia(blob, { ...state, slots: {}, shapes: [] })
  }
}
