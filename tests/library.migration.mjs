import assert from 'node:assert/strict'
import { readdir, writeFile, stat } from 'node:fs/promises'
import { join } from 'node:path'

const downloadDir = process.argv[2]
const pages = await fetch('http://127.0.0.1:9229/json').then(response => response.json())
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


try {
  await Promise.all([cdp('Page.enable'), cdp('Runtime.enable'), cdp('DOM.enable')])
  await cdp('Page.navigate', { url: 'http://127.0.0.1:5198/create' })
  await wait('location.pathname === "/create" && document.querySelector(".create-card textarea") && !document.querySelector(".content[inert]")')
  const audio = Buffer.alloc(8044, 128)
  audio.write('RIFF', 0)
  audio.writeUInt32LE(8036, 4)
  audio.write('WAVEfmt ', 8)
  audio.writeUInt32LE(16, 16)
  audio.writeUInt16LE(1, 20)
  audio.writeUInt16LE(1, 22)
  audio.writeUInt32LE(8000, 24)
  audio.writeUInt32LE(8000, 28)
  audio.writeUInt16LE(1, 32)
  audio.writeUInt16LE(8, 34)
  audio.write('data', 36)
  audio.writeUInt32LE(8000, 40)
  const audioPath = join(downloadDir, 'fixture.wav')
  await writeFile(audioPath, audio)
  await file('.uploads input[accept="audio/*"]', audioPath)
  await wait('document.querySelector(".shared-audio")?.duration === 1')
  const scenePath = join(downloadDir, 'migration-scene.png')
  await writeFile(scenePath, Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2O0AAAAASUVORK5CYII=', 'base64'))
  await file('.uploads input[accept*="video/"]', scenePath)
  await wait('Boolean(document.querySelector(".preview-stage img[alt=Background]")?.naturalWidth)')
  await navigate('concept-art')
  const reactive = 'Array.from(document.querySelectorAll(".concept-art label")).find(label=>label.textContent.includes("Audio reactive"))?.querySelector("input[type=checkbox]")'
  await wait(reactive)
  await evaluate('if (!(' + reactive + ').checked) (' + reactive + ').click()')
  await wait(reactive + '.checked')
  await navigate('elements')
  await wait('document.querySelector(".elements-page .preview-stage")')
  await click('＋ Add Circle', 'document.querySelector(".elements-page")')
  await wait(text('Media Shape'))
  await wait(text('Saved'))
  await evaluate('window.__beforeTestReload = true')
  await cdp('Page.reload')
  await wait('!window.__beforeTestReload && document.querySelector(".shared-audio")?.duration === 1 && ' + text('Media Shape'))
  await navigate('concept-art')
  await wait(reactive + '.checked')
  console.log('Audio blob, Concept Art reactive setting and new Elements shape survived reload.')

  await cdp('Page.navigate', { url: 'http://127.0.0.1:5198/tests/blank.html' })
  await wait('location.pathname === "/tests/blank.html" && document.title === "Isolated migration test"')
  await evaluate('sessionStorage.clear()')
  await cdp('Storage.clearDataForOrigin', { origin: 'http://127.0.0.1:5198', storageTypes: 'indexeddb,local_storage' })
  await evaluate(`(async () => {
    const { createMediaShape } = await import('/src/mediaShapes.ts');
    const db = await new Promise((resolve, reject) => {
      const open = indexedDB.open('respawn-visualizer-media', 1);
      open.onupgradeneeded = () => open.result.createObjectStore('media-assets', { keyPath: 'metadata.id' });
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    await new Promise((resolve, reject) => {
      const tx = db.transaction('media-assets', 'readwrite');
      tx.objectStore('media-assets').put({
        metadata: { id: 'legacy-asset', name: 'legacy.png', mimeType: 'image/png', mediaType: 'image', createdAt: Date.now() },
        blob: new Blob([Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2O0AAAAASUVORK5CYII='), c=>c.charCodeAt(0))], { type: 'image/png' }),
      });
      tx.oncomplete = resolve;
      tx.onabort = () => reject(tx.error);
    });
    db.close();
    localStorage.setItem('respawn-media-shapes-v1', JSON.stringify([{ ...createMediaShape('circle', 'legacy-asset'), name: 'Legacy circle' }]));
  })()`)
  await cdp('Page.navigate', { url: 'http://127.0.0.1:5198/elements' })
  await wait(text('Legacy circle'))
  await wait('Boolean(document.querySelector(".media-shape-object img")?.naturalWidth)')
  await navigate('library')
  await evaluate('window.prompt = () => "Migrated legacy"')
  await click('Save current project')
  await wait(card('Migrated legacy') + '?.isConnected')
  await click('Open', card('Migrated legacy'))
  await wait('location.pathname === "/elements" && ' + text('Legacy circle'))
  console.log('Version 1 IndexedDB media and legacy localStorage layer migrated and opened as a project.')
  assert.deepEqual(exceptions, [])
} catch (error) {
  console.error(await evaluate("document.body.innerText"), exceptions)
  throw error
} finally {
  ws.close()
}




