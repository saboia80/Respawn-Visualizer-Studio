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

try{
 await Promise.all([cdp('Page.enable'),cdp('Runtime.enable')]);await cdp('Page.navigate',{url:'http://127.0.0.1:5198/create'});await wait('Boolean(document.querySelector(".create-card"))');
 console.log(await evaluate('import("/tests/particles.integration.ts").then(m=>m.testParticles())'));
 const url=await evaluate('window.particleVisual');await writeFile(join(downloadDir,'particles-visual.png'),Buffer.from(url.split(',')[1],'base64'));
 const id=await evaluate(`(async()=>{const m=await import('/src/libraryStore.ts'),d=await import('/src/visualizerScene.ts');const p=await m.createProject('Particle lifecycle',{version:1,settings:{effects:{audio:true,particles:true,glow:true,neon:true,symmetry:true,reflection:true,parallax:true,camera:true},scene:{layers:[d.createLayer('particles','#c977ff','all',512)],animationSettings:{speed:1,symmetry:true}}},slots:{},shapes:[],route:'create'});return p.id})()`);
 await evaluate('sessionStorage.setItem("respawn-active-project",'+JSON.stringify(id)+')');await evaluate('window.__particleReload=true');await cdp('Page.reload');await wait('!window.__particleReload && document.querySelector(".library-save-status")?.textContent.includes("Particle lifecycle") && document.querySelector(".library-save-status")?.textContent.includes("Saved")');await wait('Boolean(document.querySelector("select[aria-label=\\"Preview quality\\"]"))');
 const counts={};for(const quality of ['performance','balanced','quality']){
  await evaluate(`(()=>{const n=document.querySelector('select[aria-label="Preview quality"]');n.value=${JSON.stringify(quality)};n.dispatchEvent(new Event('change',{bubbles:true}))})()`);await new Promise(r=>setTimeout(r,200));
  await evaluate(`(()=>{const c=document.querySelector('.content .scene-visualizer-canvas').getContext('2d');c.__originalArc??=c.arc.bind(c);c.__originalClear??=c.clearRect.bind(c);window.__particleCount=0;window.__particleCounts=[];c.arc=function(...args){window.__particleCount++;return c.__originalArc(...args)};c.clearRect=function(...args){if(window.__particleCount)window.__particleCounts.push(window.__particleCount);window.__particleCount=0;return c.__originalClear(...args)}})()`);
  await new Promise(r=>setTimeout(r,100));counts[quality]=await evaluate('window.__particleCounts.reduce((a,b)=>a+b,0)/window.__particleCounts.length');assert.equal(counts[quality],quality==='quality'?512:quality==='balanced'?384:205);
 }
 // Persisted scene count remains unchanged across preview quality changes.
 const saved=await evaluate(`import('/src/libraryStore.ts').then(m=>m.loadProject(${JSON.stringify(id)})).then(e=>e.state.settings.scene.layers[0].animationSettings.count)`);assert.equal(saved,512);
 await evaluate('import("/src/particleRendering.ts").then(m=>m.particleDiagnostics.enabled=false)');
 console.log('Saved count preserved across quality changes:',saved,'Observed counts:',counts);
}finally{ws.close()}

