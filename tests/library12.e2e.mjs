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
  await Promise.all([cdp('Page.enable'), cdp('Runtime.enable'), cdp('DOM.enable')]);
  if (process.argv[3] === 'restart') {
    const expected = JSON.parse(await (await import('node:fs/promises')).readFile(join(downloadDir,'restart.json'),'utf8'));
    await cdp('Page.navigate',{url:'http://127.0.0.1:5198/library'});
    await wait(text('Library'));
    const data=await evaluate(`import('/src/libraryStore.ts').then(m=>m.loadProject(${JSON.stringify(expected.id)})).then(e=>({prompt:e.state.settings.prompt,size:e.media[0].blob.size}))`);
    assert.equal(data.prompt,'Survives browser restart');assert.equal(data.size,expected.size);
    await wait(card('Library12 restart probe')+'?.isConnected');
    await click('Open',card('Library12 restart probe'));
    await wait('document.querySelector("textarea")?.value === "Survives browser restart"');
    console.log('Browser close/reopen: project, binary media and editor hydration passed.');
  } else {
    await cdp('Page.navigate',{url:'http://127.0.0.1:5198/library'});
    await wait(text('Library'));
    console.log(await evaluate('import("/tests/library12.integration.ts").then(m=>m.testLibrary12())'));
    await cdp('Page.navigate',{url:'http://127.0.0.1:5198/tests/session.html'});
    await wait('window.sessionHarness && !window.sessionHarness.session.busy');
    const ids=await evaluate(`(async()=>{
      const m=await import('/src/libraryStore.ts');
      const state={version:1,settings:{prompt:'A original'},shapes:[],slots:{},route:'create'};
      const a=await m.createProject('Session A',state);
      const b=await m.createProject('Session B',{...state,settings:{prompt:'B original'}});
      return {a:a.id,b:b.id};
    })()`);
    await evaluate(`window.sessionHarness.session.open(${JSON.stringify(ids.a)})`);
    await wait('window.sessionHarness.snapshot.settings.prompt === "A original"');
    await evaluate('window.sessionHarness.setSnapshot(s=>({...s,settings:{...s.settings,prompt:"A latest rapid edit"}}))');
    await wait('window.sessionHarness.snapshot.settings.prompt === "A latest rapid edit"');
    const switches=await evaluate(`Promise.allSettled([window.sessionHarness.session.open(${JSON.stringify(ids.b)}),window.sessionHarness.session.open(${JSON.stringify(ids.a)})]).then(r=>r.map(x=>x.status))`);
    assert.deepEqual(switches,['fulfilled','rejected']);
    await wait('window.sessionHarness.snapshot.settings.prompt === "B original"');
    await new Promise(r=>setTimeout(r,900));
    const saved=await evaluate(`import('/src/libraryStore.ts').then(async m=>({a:(await m.loadProject(${JSON.stringify(ids.a)})).state.settings.prompt,b:(await m.loadProject(${JSON.stringify(ids.b)})).state.settings.prompt}))`);
    assert.deepEqual(saved,{a:'A latest rapid edit',b:'B original'});
    await evaluate('window.sessionHarness.setImporting(true)');
    await wait('window.sessionHarness.session.status === "saved"');
    await evaluate('window.sessionHarness.setSnapshot(s=>({...s,settings:{...s.settings,prompt:"Wait for import"}}))');
    await wait('window.sessionHarness.snapshot.settings.prompt === "Wait for import"');
    await new Promise(r=>setTimeout(r,800));
    assert.equal(await evaluate(`import('/src/libraryStore.ts').then(m=>m.loadProject(${JSON.stringify(ids.b)})).then(e=>e.state.settings.prompt)`),'B original');
    await evaluate('window.sessionHarness.setImporting(false)');
    await until(async()=>await evaluate(`import('/src/libraryStore.ts').then(m=>m.loadProject(${JSON.stringify(ids.b)})).then(e=>e.state.settings.prompt)`) === 'Wait for import','autosave after import');
    await wait('window.sessionHarness.session.status === "saved"');
    assert.equal(await evaluate(`import('/src/libraryStore.ts').then(m=>m.loadProject(${JSON.stringify(ids.b)})).then(e=>e.state.settings.prompt)`),'Wait for import');
    await evaluate('window.sessionHarness.setSnapshot(s=>({...s,settings:{...s.settings,particleCount:Infinity}}))');
    await wait('window.sessionHarness.session.status === "error"');
    assert.equal(await evaluate(`import('/src/libraryStore.ts').then(m=>m.loadProject(${JSON.stringify(ids.b)})).then(e=>e.state.settings.particleCount)`),45000);
    await evaluate('window.sessionHarness.setSnapshot(s=>({...s,settings:{...s.settings,particleCount:45000,prompt:"Recovered after invalid write"}}))');
    await wait('window.sessionHarness.session.status === "saved"');
    console.log('Actual React hook: rapid switches, delayed autosave isolation, import deferral and invalid-write recovery passed.');
    const probe=await evaluate(`(async()=>{
      const m=await import('/src/libraryStore.ts');
      const bytes=Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2O0AAAAASUVORK5CYII='),c=>c.charCodeAt(0));
      const media={metadata:{id:crypto.randomUUID(),name:'restart.png',mimeType:'image/png',mediaType:'image',createdAt:Date.now()},blob:new Blob([bytes],{type:'image/png'})};
      const p=await m.createProject('Library12 restart probe',{version:1,settings:{prompt:'Survives browser restart'},shapes:[],slots:{background:media.metadata.id},route:'create'},[media]);
      return {id:p.id,size:bytes.length};
    })()`);
    await writeFile(join(downloadDir,'restart.json'),JSON.stringify(probe));
    await cdp('Page.navigate',{url:'http://127.0.0.1:5198/library'});
    await wait('Boolean(document.querySelector(".library-storage"))');
    assert.equal(await evaluate('document.querySelector(".library-storage").innerText.includes("estimate")'),true);
    await cdp('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:false});
    await wait('document.documentElement.scrollWidth <= innerWidth');
    const shot=await cdp('Page.captureScreenshot',{format:'png'});
    await writeFile(join(downloadDir,'library12-mobile.png'),Buffer.from(shot.data,'base64'));
    await cdp('Emulation.clearDeviceMetricsOverride');
    console.log('Storage UI and mobile layout passed. Restart probe saved.');
    await evaluate('Object.defineProperty(navigator.storage,"estimate",{configurable:true,value:undefined})');
    await click('Refresh');
    await wait(text('não informa estimativas'));
    await evaluate('delete navigator.storage.estimate');
    await click('Refresh');
    await wait('document.querySelector(".library-storage").innerText.includes("≈")');
    console.log('Storage unsupported API fallback and recovery passed.');
  }
  assert.deepEqual(exceptions,[]);
} finally {ws.close()}


