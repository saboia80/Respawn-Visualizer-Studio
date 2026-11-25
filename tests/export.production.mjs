import assert from 'node:assert/strict'
import { readdir, writeFile, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { readFile, rm } from 'node:fs/promises'
import { inspectWebM } from './export.webm.mjs'

const downloadDir = process.argv[2]
const pages = await fetch('http://127.0.0.1:9231/json').then(response => response.json())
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
  await Promise.all([cdp('Page.enable'),cdp('Runtime.enable'),cdp('DOM.enable')])
  await cdp('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:downloadDir})
  await cdp('Page.navigate',{url:'http://127.0.0.1:5199/create'}); await wait('Boolean(document.querySelector(".uploads"))')
  const rate=48000, wav=Buffer.alloc(44+rate*4*2);wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(rate,24);wav.writeUInt32LE(rate*2,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(wav.length-44,40)
  for(let i=0;i<rate*4;i++)wav.writeInt16LE(Math.round(Math.sin(i*2*Math.PI*220/rate)*20000),44+i*2)
  const audioPath=join(downloadDir,'production-source.wav');await writeFile(audioPath,wav);await file('.uploads input[accept="audio/*"]',audioPath);await wait('document.querySelector("audio").duration===4')
  await evaluate('Array.from(document.querySelectorAll(".two-d-element-add")).find(x=>x.textContent.includes("Spectrum Bars")).click()')
  await evaluate('for(const key of ["Reflection", "Camera Move"]){const b=document.querySelector(`.effects button[aria-label^="${key}"]`);if(b.getAttribute("aria-pressed")==="true")b.click()}')
  await navigate('export');await wait('Boolean(document.querySelector(".export-ready"))')
  const set=(prefix,value)=>evaluate(`(()=>{const e=[...document.querySelectorAll('.export-studio label')].find(x=>x.textContent.startsWith(${JSON.stringify(prefix)})).querySelector('input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,${JSON.stringify(String(value))});e.dispatchEvent(new Event('input',{bubbles:true}))})()`)
  await set('Fim',2);await set('Nome','production-export')
  await click('Exportar vídeo');await wait('document.querySelector(".export-output video") || document.querySelector(".export-status [role=alert]")')
  assert.equal(await evaluate('document.querySelector(".export-status [role=alert]")?.textContent'),undefined)
  const decoded=await evaluate(`(async()=>{const v=document.querySelector('.export-output video'),b=await fetch(v.src).then(r=>r.arrayBuffer()),a=await new OfflineAudioContext(2,1,48000).decodeAudioData(b),d=a.getChannelData(0);let sum=0;for(const x of d)sum+=x*x;return {width:v.videoWidth,height:v.videoHeight,duration:a.duration,rms:Math.sqrt(sum/d.length)}})()`)
  assert.equal(decoded.width,1280);assert.equal(decoded.height,720);assert.ok(Math.abs(decoded.duration-2)<.2);assert.ok(decoded.rms>.1)
  const outputPath=join(downloadDir,'production-export.webm');await rm(outputPath,{force:true})
  await evaluate('document.querySelector(".export-download").click()')
  await until(async()=>await stat(outputPath).catch(()=>null),'Production download')
  const webm=inspectWebM(await readFile(outputPath));assert.equal(webm.tracks.find(t=>t.type===2).codec,'A_OPUS');assert.ok(webm.timing.find(t=>t.track===1).last>1.8)
  // Preparing cancellation while AudioContext.resume is deliberately delayed.
  await evaluate('window.restoreResume=AudioContext.prototype.resume;AudioContext.prototype.resume=function(){const ctx=this;return new Promise((resolve,reject)=>setTimeout(()=>window.restoreResume.call(ctx).then(resolve,reject),3000))}')
  await click('Exportar vídeo');await wait(text('Preparando'));await click('Cancelar exportação');await wait(text('Cancelado'))
  assert.equal(await evaluate('document.querySelector(".export-download")'),null)
  await evaluate('AudioContext.prototype.resume=window.restoreResume')
  assert.deepEqual(exceptions,[])
  await writeFile(join(downloadDir,'production-evidence.json'),JSON.stringify({decoded,webm,preparingCancellation:true,exceptions},null,2))
  console.log('Production bundle: actual Create audio import/layer/effects UI → WebM+Opus decoded at 1280x720/2s; non-silent audio and preparing cancellation passed')
} finally {ws.close()}
