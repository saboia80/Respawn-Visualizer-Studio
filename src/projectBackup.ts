import { createProject, loadReferencedMedia, mediaReferences, mediaTypeFromMime } from './libraryStore'
import type { EditorSnapshot, StoredMedia } from './libraryStore'
import { validateSnapshot } from './projectSnapshot'

const magic = 'RVS1'
const maxHeader = 8 * 1024 * 1024

export function encodeBackup(name: string, state: EditorSnapshot, media: StoredMedia[]) {
  const manifest = media.map(({ metadata, blob }) => ({ metadata, size: blob.size }))
  const json = new TextEncoder().encode(JSON.stringify({ name, state, manifest }))
  if (json.length > maxHeader) throw new Error('O manifesto do projeto é grande demais.')
  const prefix = new Uint8Array(8)
  prefix.set(new TextEncoder().encode(magic))
  new DataView(prefix.buffer).setUint32(4, json.length)
  return new Blob([prefix, json, ...media.map(record => record.blob)], { type: 'application/octet-stream' })
}

export async function decodeBackup(file: Blob) {
  const prefix = await file.slice(0, 8).arrayBuffer()
  if (prefix.byteLength !== 8 || new TextDecoder().decode(prefix.slice(0, 4)) !== magic) throw new Error('Formato de backup incompatível.')
  const length = new DataView(prefix).getUint32(4)
  if (length > maxHeader || length > file.size - 8) throw new Error('Manifesto de backup inválido.')
  const header = JSON.parse(await file.slice(8, 8 + length).text())
  if (typeof header?.name !== 'string' || !header.name.trim() || header.name.length > 120 || !Array.isArray(header.manifest)) {
    throw new Error('Metadados do backup inválidos.')
  }
  const state = validateSnapshot(header.state)
  const refs = new Set(mediaReferences(state))
  let offset = 8 + length
  const ids = new Map<string, string>()
  const kindById = new Map<string, string>()
  const media: StoredMedia[] = []
  for (const entry of header.manifest) {
    const metadata = entry?.metadata
    const size = entry?.size
    if (!metadata || !refs.delete(metadata.id) || typeof metadata.name !== 'string' || !metadata.name ||
        typeof metadata.mimeType !== 'string' || !Number.isFinite(metadata.createdAt) ||
        !Number.isSafeInteger(size) || size < 1 || size > file.size - offset) {
      throw new Error('Registro de mídia inválido no backup.')
    }
    const mediaType = mediaTypeFromMime(metadata.mimeType)
    if (!mediaType || mediaType !== metadata.mediaType) throw new Error('Tipo de mídia inválido no backup.')
    const id = crypto.randomUUID()
    ids.set(metadata.id, id)
    kindById.set(metadata.id, metadata.mediaType)
    media.push({
      metadata: { id, name: metadata.name, mimeType: metadata.mimeType, mediaType: metadata.mediaType, createdAt: metadata.createdAt },
      blob: file.slice(offset, offset + size, metadata.mimeType),
    })
    offset += size
  }
  if (refs.size || offset !== file.size) throw new Error('O backup contém arquivos ausentes ou dados extras.')
  for (const [slot, oldId] of Object.entries(state.slots)) {
    const kind = kindById.get(oldId)
    if ((slot === 'audio' && kind !== 'audio') || (slot === 'logo' && kind !== 'image' && kind !== 'gif') ||
        (slot === 'background' && kind === 'audio')) throw new Error('Referência de mídia incompatível no backup.')
  }
  if (state.shapes.some(shape => shape.assetId && kindById.get(shape.assetId) === 'audio')) throw new Error('Mídia incompatível com Media Shapes.')
  return {
    name: header.name.trim() as string,
    state: {
      ...state,
      settings: {...state.settings, glowAutomation: {...(state.settings.glowAutomation as typeof import('./glowAutomation').glowDefaults), frequencyMediaId: (state.settings.glowAutomation as typeof import('./glowAutomation').glowDefaults).frequencyMediaId === state.slots.audio ? ids.get(state.slots.audio)! : ''}, audioStudio: {...(state.settings.audioStudio as typeof import('./audioDSP').audioDefaults), mediaId: (state.settings.audioStudio as typeof import('./audioDSP').audioDefaults).mediaId === state.slots.audio ? ids.get(state.slots.audio)! : ''}},
      slots: Object.fromEntries(Object.entries(state.slots).map(([slot, id]) => [slot, ids.get(id)!])),
      shapes: state.shapes.map(shape => ({ ...shape, assetId: shape.assetId ? ids.get(shape.assetId)! : null })),
    },
    media,
  }
}

export async function importBackup(file: File) {
  const { name, state, media } = await decodeBackup(file)
  return createProject(name, state, media)
}

export async function downloadBackup(name: string, state: EditorSnapshot) {
  const records = await loadReferencedMedia(state)
  const url = URL.createObjectURL(encodeBackup(name, state, records))
  const link = document.createElement('a')
  link.href = url
  link.download = name.replace(/[<>:"/\\|?*]/g, '_') + '.rvs'
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000)
}
