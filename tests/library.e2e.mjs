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
  await cdp('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: downloadDir })
  await cdp('Page.navigate', { url: 'http://127.0.0.1:5198/tests/blank.html' })
  await wait('location.pathname === "/tests/blank.html"')
  await evaluate('sessionStorage.clear()')
  await cdp('Storage.clearDataForOrigin', { origin: 'http://127.0.0.1:5198', storageTypes: 'indexeddb,local_storage' })
  await cdp('Page.navigate', { url: 'http://127.0.0.1:5198/library' })
  await wait(text('No saved projects yet'))
  console.log('Library ready.')
  console.log(await evaluate('import("/tests/library.integration.ts").then(m=>m.testLibrary())'))
  await evaluate('window.prompt = () => "Library smoke"')
  await click('New project')
  await wait(card('Library smoke') + '?.isConnected')
  await click('Open', card('Library smoke'))
  await wait('location.pathname === "/create" && document.querySelector("textarea")')
  console.log('New project opened.')
  await editPrompt('Persisted prompt from browser test')
  const png = join(downloadDir, 'fixture.png')
  await writeFile(png, Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2O0AAAAASUVORK5CYII=', 'base64'))
  console.log('PNG fixture written.')
  await file('input[type=file][accept*="video/"]', png)
  await wait('Boolean(document.querySelector(".preview-stage img[alt=Background]")?.naturalWidth)')
  await wait(text('Saved'))
  await evaluate('window.__beforeTestReload = true')
  await cdp('Page.reload')
  await wait('!window.__beforeTestReload && document.querySelector("textarea")?.value === "Persisted prompt from browser test" && document.querySelector(".preview-stage img[alt=Background]")?.naturalWidth')
  console.log('Create editor autosaved and restored prompt and image after reload.')

  await wait('Boolean(document.querySelector(".nav-item"))')
  await navigate('concept-art')
  await wait('location.pathname === "/concept-art" && Boolean(document.querySelector(".concept-art:not([hidden]) .preview-stage"))')
  await navigate('elements')
  await wait('location.pathname === "/elements" && Boolean(document.querySelector(".elements-page .preview-stage"))')
  await navigate('library')
  await wait(card('Library smoke') + '?.isConnected')
  await evaluate('window.prompt = () => "Renamed smoke"')
  await click('Rename', card('Library smoke'))
  await wait(card('Renamed smoke') + '?.isConnected')
  await click('Duplicate', card('Renamed smoke'))
  await wait(card('Renamed smoke (copy)') + '?.isConnected')
  await click('Export backup', card('Renamed smoke'))
  const backup = join(downloadDir, 'Renamed smoke.rvs')
  await until(async () => (await stat(backup).catch(() => null))?.size > 100, 'downloaded backup')
  await file('input[accept=".rvs"]', backup)
  await wait(text('Backup restored.'))
  assert.equal(await evaluate('Array.from(document.querySelectorAll(".library-card h2")).filter(node=>node.textContent === "Renamed smoke").length'), 2)
  await click('Open', card('Renamed smoke'))
  await wait('location.pathname === "/create" && document.querySelector("textarea")?.value === "Persisted prompt from browser test"')
  await navigate('library')
  await wait(card('Renamed smoke (copy)') + '?.isConnected')
  await evaluate('window.confirm = () => false')
  await click('Delete', card('Renamed smoke (copy)'))
  assert.equal(await evaluate('Boolean(' + card('Renamed smoke (copy)') + ')'), true)
  await evaluate('window.confirm = () => true')
  await click('Delete', card('Renamed smoke (copy)'))
  await wait('!(' + card('Renamed smoke (copy)') + ')')
  console.log('Projects UI created, opened, renamed, duplicated, confirmed deletion, downloaded and restored a backup.')

  await click('Media')
  await wait(card('fixture.png') + '?.isConnected')
  await click('Delete media', card('fixture.png'))
  await wait(text('em uso'))
  const loose = join(downloadDir, 'unreferenced.png')
  await writeFile(loose, Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2O0AAAAASUVORK5CYII=', 'base64'))
  await file('.library-page input[type=file]', loose)
  await wait(card('unreferenced.png') + '?.isConnected')
  await click('Delete media', card('unreferenced.png'))
  await wait(text('Media deleted.'))
  await cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: false })
  await wait('document.documentElement.scrollWidth <= innerWidth')
  await cdp('Emulation.clearDeviceMetricsOverride')
  for (const route of ['create', 'concept-art', 'presets', 'library', 'elements', 'audio', 'export', 'settings', 'help']) {
    await navigate(route)
    await wait('location.pathname === "/' + route + '"')
  }
  await cdp('Page.navigate',{url:'http://127.0.0.1:5198/library'})
  await wait(text('Library'))
  assert.deepEqual(exceptions, [])
  console.log('Media import, protected deletion, unreferenced deletion, mobile layout and every route passed.')
} catch (error) {
  console.error(await evaluate("document.body.innerText"), exceptions);
  throw error;
} finally {
  ws.close()
}


