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
 await Promise.all([cdp('Page.enable'),cdp('Runtime.enable'),cdp('DOM.enable')]);await cdp('Page.navigate',{url:'http://127.0.0.1:5198/create'});await wait('Boolean(document.querySelector(".create-card"))');
 const id=await evaluate(`(async()=>{const m=await import('/src/libraryStore.ts'),{createMediaShape}=await import('/src/mediaShapes.ts');const c=document.createElement('canvas');c.width=256;c.height=256;c.getContext('2d').fillRect(0,0,256,256);const blob=await new Promise(r=>c.toBlob(r,'image/png'));const record={metadata:{id:crypto.randomUUID(),name:'glow-fixture.png',mimeType:'image/png',mediaType:'image',createdAt:Date.now()},blob};const wav=new ArrayBuffer(320044),v=new DataView(wav);const text=(s,o)=>[...s].forEach((x,i)=>v.setUint8(o+i,x.charCodeAt(0)));text('RIFF',0);v.setUint32(4,320036,true);text('WAVEfmt ',8);v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,8000,true);v.setUint32(28,16000,true);v.setUint16(32,2,true);v.setUint16(34,16,true);text('data',36);v.setUint32(40,320000,true);for(let i=0;i<160000;i++)v.setInt16(44+i*2,Math.sin(i*Math.PI/40)*22000,true);const audio={metadata:{id:crypto.randomUUID(),name:'glow-test.wav',mimeType:'audio/wav',mediaType:'audio',createdAt:Date.now()},blob:new Blob([wav],{type:'audio/wav'})};const shape={...createMediaShape('circle',record.metadata.id),glowIntensity:0,shadow:false,animation:{source:'bass',reaction:'glow',sensitivity:200,intensity:100}};const p=await m.createProject('Glow lifecycle',{version:1,settings:{},shapes:[shape],slots:{audio:audio.metadata.id},route:'elements'},[record,audio]);return p.id})()`);
 await evaluate('sessionStorage.setItem("respawn-active-project",'+JSON.stringify(id)+');window.__glowReload=true');await cdp('Page.navigate',{url:'http://127.0.0.1:5198/elements'});await wait('!window.__glowReload && document.querySelector(".library-save-status")?.textContent.includes("Glow lifecycle")');
 await wait('Boolean(document.querySelector(".elements-page .media-shape-object"))');await evaluate('document.querySelector(".elements-page .media-shape-object").click()');
 await evaluate('document.querySelector(".elements-page .transport button").click()');await wait('!document.querySelector(".shared-audio").paused');await wait('parseFloat(document.querySelector(".elements-page .media-shape-object").style.getPropertyValue("--reaction-glow-blur"))>0.05');
 const select=async(value)=>evaluate(`(()=>{const label=[...document.querySelectorAll('.media-field')].find(n=>n.firstChild.textContent.trim()==='Source');const n=label.querySelector('select');n.value=${JSON.stringify(value)};n.dispatchEvent(new Event('change',{bubbles:true}))})()`);
 await select('none');await wait('document.querySelector(".elements-page .media-shape-object").style.getPropertyValue("--reaction-glow-blur")==="0px"');assert.equal(await evaluate('getComputedStyle(document.querySelector(".elements-page .media-shape-object")).filter'),'none');
 await select('bass');await wait('parseFloat(document.querySelector(".elements-page .media-shape-object").style.getPropertyValue("--reaction-glow-blur"))>0.05');await evaluate('document.querySelector(".shared-audio").pause()');await wait('getComputedStyle(document.querySelector(".elements-page .media-shape-object")).filter==="none"');
 console.log('Media Shapes: real audio glow, source disable/reset, re-enable and neutral pause filter passed.');assert.deepEqual(exceptions,[]);
}finally{ws.close()}
