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
  await Promise.all([cdp('Page.enable'),cdp('Runtime.enable')]);
  await cdp('Page.navigate',{url:'http://127.0.0.1:5198/tests/blank.html'});
  await wait('location.pathname === "/tests/blank.html"');
  await evaluate('sessionStorage.clear()');
  await cdp('Storage.clearDataForOrigin',{origin:'http://127.0.0.1:5198',storageTypes:'indexeddb,local_storage'});
  await evaluate(`(async()=>{
    const db=await new Promise((resolve,reject)=>{
      const r=indexedDB.open('respawn-visualizer-media',2);
      r.onupgradeneeded=()=>{r.result.createObjectStore('projects',{keyPath:'id'});r.result.createObjectStore('snapshots',{keyPath:'id'});r.result.createObjectStore('media-assets',{keyPath:'metadata.id'})};
      r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
    });
    const canvas=document.createElement('canvas');canvas.width=1280;canvas.height=720;
    const ctx=canvas.getContext('2d');const gradient=ctx.createLinearGradient(0,0,1280,720);gradient.addColorStop(0,'#6d24ee');gradient.addColorStop(1,'#101020');ctx.fillStyle=gradient;ctx.fillRect(0,0,1280,720);
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
    await new Promise((resolve,reject)=>{
      const tx=db.transaction(['projects','snapshots','media-assets'],'readwrite');
      tx.objectStore('media-assets').add({metadata:{id:'v2-media',name:'v2 background.png',mimeType:'image/png',mediaType:'image',createdAt:1000},blob});
      tx.objectStore('projects').add({id:'v2-project',name:'Preserved v2 project',createdAt:1000,updatedAt:2000,revision:7,thumbnailId:'v2-media'});
      tx.objectStore('snapshots').add({id:'v2-project',revision:7,state:{version:1,settings:{prompt:'v2 survived',scene3DPositionX:37},shapes:[],slots:{background:'v2-media'},route:'create'}});
      tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
    });db.close();
  })()`);
  await cdp('Page.navigate',{url:'http://127.0.0.1:5198/library'});
  await wait(card('Preserved v2 project')+'?.isConnected');
  const loaded=await evaluate(`import('/src/libraryStore.ts').then(async m=>{const e=await m.loadProject('v2-project');const t=await import('/src/projectThumbnails.ts').then(m=>m.projectThumbnail('v2-media'));return {id:e.project.id,createdAt:e.project.createdAt,updatedAt:e.project.updatedAt,revision:e.project.revision,slot:e.state.slots.background,prompt:e.state.settings.prompt,x:e.state.settings.scene3DPositionX,media:e.media[0].blob.size,thumbnail:t.blob?.size}})`);
  assert.equal(loaded.id,'v2-project');assert.equal(loaded.createdAt,1000);assert.equal(loaded.updatedAt,2000);assert.equal(loaded.revision,7);assert.equal(loaded.slot,'v2-media');assert.equal(loaded.prompt,'v2 survived');assert.equal(loaded.x,37);assert.ok(loaded.media>0);assert.ok(loaded.thumbnail>0);
  const version=await evaluate('new Promise(resolve=>{const r=indexedDB.open("respawn-visualizer-media");r.onsuccess=()=>{const version=r.result.version;r.result.close();resolve(version)}})');
  assert.equal(version,3);
  await click('Open',card('Preserved v2 project'));
  await wait('document.querySelector("textarea")?.value === "v2 survived"');
  await navigate('library');await wait(card('Preserved v2 project')+'?.isConnected');
  await wait('Boolean(document.querySelector(".library-preview img")?.naturalWidth)');
  await cdp('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
  const shot=await cdp('Page.captureScreenshot',{format:'png'});
  await writeFile(join(downloadDir,'library12-desktop.png'),Buffer.from(shot.data,'base64'));
  assert.deepEqual(exceptions,[]);
  console.log('v2 → v3 additive migration preserved project ID, timestamps, revision, settings, media reference and blob; thumbnail generated and editor reopened.');
} finally {ws.close()}

