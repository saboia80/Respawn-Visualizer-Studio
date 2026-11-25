import assert from 'node:assert/strict'
import { readdir, writeFile, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { readFile, rm } from 'node:fs/promises'
import { inspectWebM } from './export.webm.mjs'

const downloadDir = process.argv[2]
const pages = await fetch(`http://127.0.0.1:${process.env.EXPORT_CDP_PORT || 9229}/json`).then(response => response.json())
const ws = new WebSocket(pages.find(page => page.type === 'page').webSocketDebuggerUrl)
await new Promise((resolve, reject) => {
  ws.addEventListener('open', resolve, { once: true })
  ws.addEventListener('error', reject, { once: true })
})
let token = 0
const requests = new Map()
const exceptions = []
ws.addEventListener('message', event => {
  const message = JSON.parse(event.data)
  if (message.id) {
    const call = requests.get(message.id)
    requests.delete(message.id)
    if (message.error) call.reject(new Error(message.error.message))
    else call.resolve(message.result)
  } else if (message.method === 'Runtime.exceptionThrown') {
    exceptions.push(message.params.exceptionDetails.exception?.description)
  }
})
function cdp(method, params = {}) {
  const id = ++token
  return new Promise((resolve, reject) => {
    requests.set(id, { resolve, reject })
    ws.send(JSON.stringify({ id, method, params }))
  })
}
async function evaluate(expression) {
  const data = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, userGesture: true })
  if (data.exceptionDetails) throw new Error(data.exceptionDetails.exception?.description ?? data.exceptionDetails.text)
  return data.result.value
}
async function until(predicate, description, seconds = 75) {
  const deadline = Date.now() + seconds * 1000
  let error
  while (Date.now() < deadline) {
    try { if (await predicate()) return } catch (reason) { error = reason }
    await new Promise(resolve => setTimeout(resolve, 250))
  }
  throw new Error('Timed out: ' + description + (error ? ': ' + error.message : ''))
}
const wait = expression => until(() => evaluate('Boolean(' + expression + ')'), expression)
const text = value => 'document.body.innerText.includes(' + JSON.stringify(value) + ')'
const click = async (label, scope = 'document') => {
  const expression = 'Array.from(' + scope + '.querySelectorAll("button, .nav-item")).find(node=>node.textContent.trim() === ' + JSON.stringify(label) + ')'
  await wait(expression + '?.isConnected && !' + expression + '.matches(":disabled")')
  await evaluate(expression + '.click()')
}
const card = name => 'Array.from(document.querySelectorAll(".library-card")).find(x=>x.querySelector("h2")?.textContent === ' + JSON.stringify(name) + ')'
const editPrompt = value => evaluate(`{
  const field = document.querySelector('.create-card textarea');
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(field, ${JSON.stringify(value)});
  field.dispatchEvent(new Event('input', { bubbles: true }));
}`)
async function file(selector, filename) {
  await wait('Boolean(document.querySelector(' + JSON.stringify(selector) + '))')
  const { root } = await cdp('DOM.getDocument')
  const { nodeId } = await cdp('DOM.querySelector', { nodeId: root.nodeId, selector })
  await cdp('DOM.setFileInputFiles', { nodeId, files: [filename] })
}
const navigate = label => evaluate('document.querySelector(".nav-item[href=\\"/' + label + '\\"]").click()')

let contextInstrument
try {
  await Promise.all([cdp('Page.enable'), cdp('Runtime.enable'), cdp('DOM.enable')])
  await cdp('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false })
  await cdp('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: downloadDir })
  contextInstrument = (await cdp('Page.addScriptToEvaluateOnNewDocument', { source: 'window.__exportContexts=0;const NativeContext=AudioContext;window.AudioContext=class extends NativeContext{constructor(...args){super(...args);window.__exportContexts++}}' })).identifier
  await cdp('Page.navigate', { url: 'http://127.0.0.1:5198/tests/blank.html' })
  await wait('location.pathname === "/tests/blank.html"')
  const fixture = await evaluate(`import('/tests/export.fixture.ts').then(m=>m.fixture())`)
  await cdp('Page.navigate', { url: 'http://127.0.0.1:5198/export' })
  await wait('document.querySelector(".export-ready") && document.querySelector(".shared-audio").duration === 8')
  assert.equal(await evaluate('document.querySelectorAll(".shared-audio").length'), 1)
  assert.equal(await evaluate('document.querySelectorAll(".scene-visualizer-canvas, .three-scene-layer, .concept-effects-canvas").length'), 0, 'No duplicate preview renderer')
  const original = await evaluate(`import('/tests/export.fixture.ts').then(m=>m.snapshot()).then(JSON.stringify)`)
  const set = (label, value) => evaluate(`(()=>{const label=Array.from(document.querySelectorAll('.export-studio label')).find(x=>x.textContent.startsWith(${JSON.stringify(label)}));const el=label.querySelector('input,select');Object.getOwnPropertyDescriptor(el.tagName==='SELECT'?HTMLSelectElement.prototype:HTMLInputElement.prototype,'value').set.call(el,${JSON.stringify(String(value))});el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}))})()`)
  const resources = () => evaluate(`import('/src/export/recorder.ts').then(m=>({...m.exportResources}))`)
  const evidence = []
  for (const [height, fps, codec] of [[720, 30, 'vp9'], [1080, 24, 'vp9'], [720, 60, 'vp8']]) {
    await set('Resolução', height); await set('FPS', fps); await set('Início', 2); await set('Fim', 5); await set('Nome', `export-${height}-${fps}`)
    await set('Formato', `video/webm;codecs=${codec},opus`)
    await evaluate('(()=>{const a=document.querySelector(".shared-audio");a.currentTime=1.1;a.playbackRate=1.25;a.loop=true})()')
    await new Promise(r => setTimeout(r, 300))
    await click('Exportar vídeo')
    await wait('document.querySelector(".export-output video") || document.querySelector(".export-status [role=alert]")')
    assert.equal(await evaluate('document.querySelector(".export-status [role=alert]")?.textContent'), undefined)
    const url = await evaluate('document.querySelector(".export-output video").src')
    const decoded = await evaluate(`import('/tests/export.fixture.ts').then(m=>m.inspect(${JSON.stringify(url)}))`)
    assert.equal(decoded.width, height * 16 / 9); assert.equal(decoded.height, height)
    assert.ok(Math.abs(decoded.audioDuration - 3) < .22, JSON.stringify(decoded))
    assert.ok(decoded.silentRms < .02); assert.ok(decoded.toneRms > .08)
    assert.ok(Math.abs(decoded.onset - .5) < .13, `Audio interval onset ${decoded.onset}`)
    const [before, peak] = decoded.frames
    assert.ok(before.background[2] > before.background[0] * 2, 'Blue background was encoded')
    assert.ok(peak.shape[0] > before.shape[0] + 45, `Marker routed opacity must change: ${JSON.stringify(decoded.frames)}`)
    assert.ok(peak.shape[0] > peak.shape[2] * 2, 'Red media shape was encoded')
    assert.ok(peak.logo[0] > 180 && peak.logo[1] < 80, 'Logo was encoded')
    assert.ok(decoded.frames.some(frame => frame.white > 0), 'White particles were encoded')
    assert.ok(peak.maskCorner[2] > peak.maskCorner[0], 'Circle mask corner retains background')
    assert.ok(peak.green > before.green + 100, 'Visualizer pixels respond to synchronized tone')
    const [laterBefore,laterPeak]=decoded.frames.slice(2)
    assert.ok(laterPeak.shape[0] > laterBefore.shape[0] + 45, 'A second marker must update the encoded shape after the first second')
    assert.ok(laterPeak.green > laterBefore.green + 100, 'FFT must keep updating throughout the encoded interval')
    const restored = await evaluate('(()=>{const a=document.querySelector(".shared-audio");return {time:a.currentTime,paused:a.paused,rate:a.playbackRate,loop:a.loop}})()')
    assert.ok(Math.abs(restored.time - 1.1) < .03); assert.equal(restored.paused, true); assert.equal(restored.rate, 1.25); assert.equal(restored.loop, true)
    assert.deepEqual(await resources(), { recordings: 0, tracks: 0, taps: 0 })
    assert.equal(await evaluate(`import('/tests/export.fixture.ts').then(m=>m.snapshot()).then(JSON.stringify)`), original)
    const path = join(downloadDir, `export-${height}-${fps}.webm`)
    await rm(path, { force: true })
    await evaluate('document.querySelector(".export-download").click()')
    await until(async () => (await stat(path).catch(() => null))?.size > 1024, 'Video download')
    const container = inspectWebM(await readFile(path)), video = container.tracks.find(t => t.type === 1), audio = container.tracks.find(t => t.type === 2)
    assert.equal(video.width, height * 16 / 9); assert.equal(video.height, height); assert.equal(audio.codec, 'A_OPUS'); assert.equal(video.codec, codec === 'vp9' ? 'V_VP9' : 'V_VP8')
    const vt = container.timing.find(t => t.track === video.number), at = container.timing.find(t => t.track === audio.number)
    assert.ok(vt.frames > fps * 1.8); assert.ok(Math.abs(vt.first - at.first) < .13); assert.ok(Math.abs(vt.last - at.last) < .2)
    evidence.push({ height, requestedFps: fps, decoded, container, restored })
    console.log(`Decoded ${height}p/${fps}: ${video.codec}+Opus, ${vt.frames} video frames, ${decoded.audioDuration.toFixed(3)}s audio, onset ${decoded.onset.toFixed(3)}s`)
  }
  await set('Fim', 7)
  await click('Exportar vídeo'); await wait(text('Gravando')); await click('Cancelar exportação'); await wait(text('Cancelado'))
  await until(async () => (await resources()).recordings === 0, 'Cancellation cleanup')
  assert.deepEqual(await resources(), { recordings: 0, tracks: 0, taps: 0 }); assert.equal(await evaluate('document.querySelector(".export-download")'), null)
  // Same player/context restored when an active export is cancelled by navigation.
  await click('Exportar vídeo'); await wait(text('Gravando')); await evaluate('window.confirm=()=>false'); await navigate('create'); assert.equal(await evaluate('location.pathname'), '/export')
  await evaluate('window.confirm=()=>true'); await navigate('create'); await wait('location.pathname === "/create"')
  await until(async () => (await resources()).recordings === 0, 'Navigation cleanup'); assert.deepEqual(await resources(), { recordings: 0, tracks: 0, taps: 0 })
  await navigate('export'); await wait('Boolean(document.querySelector(".export-ready"))')
  // A real encoder construction failure must not leave a temporary audio tap alive.
  await evaluate('window.savedMediaRecorder=window.MediaRecorder;window.MediaRecorder=class extends window.savedMediaRecorder {constructor(...args){throw new Error("Synthetic encoder failure")}}')
  await click('Exportar vídeo'); await wait(text('Synthetic encoder failure')); assert.deepEqual(await resources(), { recordings: 0, tracks: 0, taps: 0 })
  await evaluate('window.MediaRecorder=window.savedMediaRecorder')
  const codecFailure = await evaluate(`(async()=>{const m=await import('/src/export/recorder.ts');try{await m.recordProject({audio:document.querySelector('audio'),analyser:null,canvas:document.createElement('canvas'),options:{height:720,fps:30,mbps:4,start:0,end:1,mime:'video/mp4'},controller:new AbortController(),renderFrame(){},onProgress(){}})}catch(e){return e.message}})()`)
  assert.match(codecFailure, /Codec/)
  const animated = await evaluate(`(async()=>{const {isAnimatedImage}=await import('/src/export/compositor.ts');const b=new Uint8Array(24);b.set([82,73,70,70],0);b.set([87,69,66,80],8);b.set([65,78,73,77],12);return isAnimatedImage(new Blob([b]))})()`)
  assert.equal(animated, true)
  // Backup round-trip still retains all scene/media/automation references after exports.
  const backup = await evaluate(`(async()=>{const m=await import('/src/libraryStore.ts'),b=await import('/src/projectBackup.ts');const e=await m.loadProject(${JSON.stringify(fixture.id)});const copy=await b.importBackup(new File([b.encodeBackup(e.project.name,e.state,e.media)],'export.rvs'));const c=await m.loadProject(copy.id);const ids=new Map(e.media.map(old=>[old.metadata.id,c.media.find(row=>row.metadata.name===old.metadata.name).metadata.id]));const expected=structuredClone(e.state);expected.slots=Object.fromEntries(Object.entries(expected.slots).map(([k,v])=>[k,ids.get(v)]));expected.settings.audioStudio.mediaId=ids.get(e.state.slots.audio);expected.shapes.forEach(s=>{s.assetId=ids.get(s.assetId)});return {same:JSON.stringify(expected)===JSON.stringify(c.state),media:c.media.length}})()`)
  assert.equal(backup.same, true); assert.equal(backup.media, 3)
  assert.equal(await evaluate('window.__exportContexts'), 1, 'Only one playback AudioContext')
  // Natural end-of-file, and restoration of a player that was already running.
  await set('Início', 6); await set('Fim', 8); await evaluate('document.querySelector("audio").play()')
  await click('Exportar vídeo'); await wait('document.querySelector(".export-output video") || document.querySelector(".export-status [role=alert]")')
  assert.equal(await evaluate('document.querySelector(".export-status [role=alert]")?.textContent'), undefined)
  await wait('!document.querySelector("audio").paused'); await evaluate('document.querySelector(".export-output video").play()')
  await wait('document.querySelector("audio").paused'); await evaluate('void(window.__oldExportVideo=document.querySelector(".export-output video"))')
  await navigate('create'); await wait('window.__oldExportVideo.paused && !window.__oldExportVideo.getAttribute("src")')
  assert.deepEqual(await resources(), { recordings: 0, tracks: 0, taps: 0 })
  const blockedCases = []
  for (const [kind, message] of [['3d', 'WebGL'], ['concert', 'Concert Stage'], ['elements', 'Concert Stage'], ['gif', 'GIF'], ['video', 'vídeo importado'], ['effects', 'sombra']]) {
    await cdp('Page.navigate', { url: 'http://127.0.0.1:5198/tests/blank.html' }); await wait('location.pathname === "/tests/blank.html"')
    await evaluate(`import('/tests/export.fixture.ts').then(m=>m.variant(${JSON.stringify(fixture.id)},${JSON.stringify(kind)}))`)
    await cdp('Page.navigate', { url: 'http://127.0.0.1:5198/export' }); await wait('document.querySelector(".export-coverage [role=alert]")')
    await wait(text(message))
    assert.equal(await evaluate('Array.from(document.querySelectorAll("button")).find(x=>x.textContent === "Exportar vídeo").disabled'), true)
    assert.equal(await evaluate('document.querySelector(".export-download")'), null)
    blockedCases.push(kind)
  }
  // Read failure after editor hydration, in this test profile only. Restore the exact blob afterwards.
  await evaluate(`sessionStorage.setItem('respawn-active-project',${JSON.stringify(fixture.id)})`)
  await cdp('Page.navigate', { url: 'http://127.0.0.1:5198/create' }); await wait('document.querySelector(".shared-audio").duration === 8')
  await evaluate(`(async()=>{const m=await import('/src/libraryStore.ts'),e=await m.loadProject(${JSON.stringify(fixture.id)});window.__missingExportRecord=await m.getMedia(e.state.slots.logo);await new Promise((resolve,reject)=>{const r=indexedDB.open('respawn-visualizer-media');r.onsuccess=()=>{const db=r.result,tx=db.transaction('media-assets','readwrite');tx.objectStore('media-assets').delete(e.state.slots.logo);tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>reject(tx.error)}})})()`)
  await navigate('export'); await wait(text('Mídia ausente'))
  assert.equal(await evaluate('Array.from(document.querySelectorAll("button")).find(x=>x.textContent === "Exportar vídeo").disabled'), true)
  await evaluate(`import('/src/libraryStore.ts').then(m=>m.putMedia(window.__missingExportRecord))`); blockedCases.push('missing')
  await cdp('Page.reload'); await wait('Boolean(document.querySelector(".export-ready"))')
  // Responsive route without a recording/renderer loop, using the real application layout.
  await cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: false })
  assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'), true)
  await writeFile(join(downloadDir, 'export-mobile.png'), Buffer.from((await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true })).data, 'base64'))
  await cdp('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1100, deviceScaleFactor: 1, mobile: false })
  await writeFile(join(downloadDir, 'export-desktop.png'), Buffer.from((await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true })).data, 'base64'))
  await writeFile(join(downloadDir, 'export-evidence.json'), JSON.stringify({ evidence, backup, blockedCases, contexts: 1, exceptions }, null, 2))
  assert.deepEqual(exceptions, [])
  console.log('Export UI: 720p/1080p, VP8/VP9+Opus, decoded pixels/audio/interval sync, 24/30/60 targets, quality independence, cancellation/navigation/encoder cleanup, player/snapshot restoration and backup passed')
} finally { if (contextInstrument) await cdp('Page.removeScriptToEvaluateOnNewDocument', { identifier: contextInstrument }); ws.close() }
