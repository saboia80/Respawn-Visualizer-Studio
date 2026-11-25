import { editorDefaults } from '../src/projectSnapshot'
import { createProject, putMedia, loadProject } from '../src/libraryStore'
import { createLayer } from '../src/visualizerScene'
import { createMediaShape } from '../src/mediaShapes'
import { createBinding } from '../src/multiReactivity'

export async function fixture() {
  const rate = 48000, length = 8 * rate, wav = new ArrayBuffer(44 + length * 2), v = new DataView(wav)
  const text = (offset: number, value: string) => [...value].forEach((c, i) => v.setUint8(offset + i, c.charCodeAt(0)))
  text(0, 'RIFF'); v.setUint32(4, wav.byteLength - 8, true); text(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); text(36, 'data'); v.setUint32(40, length * 2, true)
  for (let i = 0; i < length; i++) { const t = i / rate, f = t % 1; v.setInt16(44 + i * 2, f >= .5 && f < .75 ? Math.round(Math.sin(2 * Math.PI * 220 * t) * 20000) : 0, true) }
  const audioId = crypto.randomUUID(), bgId = crypto.randomUUID(), shapeId = crypto.randomUUID()
  const audio = { metadata: { id: audioId, name: 'pulse.wav', mimeType: 'audio/wav', mediaType: 'audio' as const, createdAt: Date.now() }, blob: new Blob([wav], { type: 'audio/wav' }) }
  const image = async (id: string, color: string) => { const c = document.createElement('canvas'); c.width = 160; c.height = 90; const ctx = c.getContext('2d')!; ctx.fillStyle = color; ctx.fillRect(0, 0, 160, 90); return { metadata: { id, name: id + '.png', mimeType: 'image/png', mediaType: 'image' as const, createdAt: Date.now() }, blob: await new Promise<Blob>(resolve => c.toBlob(b => resolve(b!), 'image/png')) } }
  const records = [audio, await image(bgId, '#1645c0'), await image(shapeId, '#ff1010')]
  for (const record of records) await putMedia(record)
  const s = structuredClone(editorDefaults); s.effects.camera = false; s.effects.reflection = false; s.effects.parallax = true; s.audioStudio.mediaId = audioId; s.audioStudio.bpm = 120
  s.audioStudio.markers = [2.5, 3.5, 4.5].map((time, i) => ({ id: 'custom-export-' + i, kind: 'custom' as const, time, label: 'Pulse', confidence: 1, confirmed: true }))
  const layer = createLayer('spectrum-bars', '#00ff55', 'all', 48); layer.position = { x: 50, y: 85 }; layer.size = { width: 85, height: 25 }; layer.staticGlow = false
  const particles = createLayer('particles', '#ffffff', 'bass', 60); particles.position = { x: 50, y: 25 }; particles.size = { width: 100, height: 30 }
  s.scene.layers = [layer, particles]
  s.glowAutomation = { ...s.glowAutomation, enabled: true, source: 'custom', scope: 'layer', layerId: layer.id, targets: ['visualizer'], attack: .02, hold: .2, release: .12 }
  const shape = createMediaShape('circle', shapeId); shape.x = 20; shape.y = 35; shape.width = 20; shape.height = 30
  const binding = { ...createBinding('export-opacity'), source: 'custom' as const, target: 'media.opacity' as const, shapeId: shape.id, min: .15, max: 1, attack: .01, release: .3, threshold: 0 }
  s.multiReactivity.bindings = [binding]
  const state = { version: 1 as const, settings: s, route: 'create' as const, slots: { audio: audioId, background: bgId, logo: shapeId }, shapes: [shape] }
  const project = await createProject('Export fixture', state)
  sessionStorage.setItem('respawn-active-project', project.id)
  localStorage.setItem('respawn-preview-quality', 'performance')
  return { id: project.id, audioId, shapeId: shape.id, layerId: layer.id }
}

export async function inspect(url: string) {
  const blob = await fetch(url).then(r => r.blob()), data = await blob.arrayBuffer()
  const offline = new OfflineAudioContext(2, 1, 48000), audio = await offline.decodeAudioData(data.slice(0))
  const channel = audio.getChannelData(0)
  const rms = (from: number, to: number) => { let sum = 0; for (let i = Math.floor(from * audio.sampleRate); i < Math.min(channel.length, to * audio.sampleRate); i++) sum += channel[i] ** 2; return Math.sqrt(sum / ((to - from) * audio.sampleRate)) }
  let onset = -1; for (let t = 0; t < 1; t += .005) if (rms(t, t + .005) > .025) { onset = t; break }
  const video = document.createElement('video'); video.muted = true; video.src = url; video.preload = 'auto'
  await new Promise<void>((resolve, reject) => { video.onloadeddata = () => resolve(); video.onerror = () => reject(new Error('Cannot decode video')); video.load() })
  const c = document.createElement('canvas'); c.width = video.videoWidth; c.height = video.videoHeight; const ctx = c.getContext('2d', { willReadFrequently: true })!
  const frames: Record<string, unknown>[] = []
  for (const time of [.2, .6, 1.2, 1.6]) {
    await new Promise<void>(resolve => { video.onseeked = () => resolve(); video.currentTime = time })
    ctx.drawImage(video, 0, 0)
    const pixel = (x: number, y: number) => [...ctx.getImageData(Math.floor(x * c.width), Math.floor(y * c.height), 1, 1).data]
    const data = ctx.getImageData(0, Math.floor(c.height * .65), c.width, Math.floor(c.height * .3)).data
    let green = 0; for (let i = 0; i < data.length; i += 4) if (data[i + 1] > data[i] * 1.6 && data[i + 1] > data[i + 2] * 1.2 && data[i + 1] > 70) green++
    const top = ctx.getImageData(0, 0, c.width, Math.floor(c.height * .2)).data
    let white = 0; for (let i = 0; i < top.length; i += 4) if (top[i] > 130 && top[i + 1] > 130 && top[i + 2] > 130) white++
    frames.push({ time, background: pixel(.9, .1), logo: pixel(.5, .43), shape: pixel(.2, .35), maskCorner: pixel(.103, .205), green, white })
  }
  const result = { width: video.videoWidth, height: video.videoHeight, audioDuration: audio.duration, channels: audio.numberOfChannels, sampleRate: audio.sampleRate, onset, silentRms: rms(.1, .3), toneRms: rms(.56, .68), frames, bytes: blob.size }
  video.removeAttribute('src'); video.load()
  return result
}

export async function snapshot() { return (await loadProject(sessionStorage.getItem('respawn-active-project')!)).state }

export async function variant(id: string, kind: string) {
  const entry = await loadProject(id), state = structuredClone(entry.state)
  if (kind === '3d') state.settings.scene3D = true
  if (kind === 'concert' || kind === 'elements') state.route = kind === 'concert' ? 'concept-art' : 'elements'
  if (kind === 'gif' || kind === 'video') {
    const assetId = crypto.randomUUID(), type = kind === 'gif' ? 'image/gif' : 'video/webm'
    await putMedia({ metadata: { id: assetId, name: `blocked.${kind}`, mediaType: kind, mimeType: type, createdAt: Date.now() }, blob: new Blob(['unsupported temporal media fixture'], { type }) })
    state.slots.background = assetId
  }
  if (kind === 'effects') state.shapes[0].shadow = true
  const project = await createProject('Blocked ' + kind, state)
  sessionStorage.setItem('respawn-active-project', project.id)
  return project.id
}
