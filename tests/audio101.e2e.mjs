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

const setting=async(key,value)=>{await evaluate(`(()=>{const n=[...document.querySelectorAll('.audio-studio label')].find(n=>n.firstChild?.textContent===${JSON.stringify(key)})?.querySelector('input[type=number]');if(!n)throw Error('missing field '+${JSON.stringify(key)});Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(n,${JSON.stringify(String(value))});n.dispatchEvent(new Event('input',{bubbles:true}))})()`)};
const select=async(label,value)=>{await evaluate(`(()=>{const n=document.querySelector('select[aria-label="${label}"]');Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(n,${JSON.stringify(value)});n.dispatchEvent(new Event('change',{bubbles:true}))})()`)};
try{
 await Promise.all([cdp('Page.enable'),cdp('Runtime.enable'),cdp('DOM.enable')]);await cdp('Page.navigate',{url:'http://127.0.0.1:5198/audio'});await wait('Boolean(document.querySelector(".audio-studio"))');
 const wav=Buffer.alloc(44+8000*30*2);wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(8000,24);wav.writeUInt32LE(16000,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(wav.length-44,40);for(let i=0;i<240000;i++)wav.writeInt16LE(Math.round(Math.sin(i*2*Math.PI*100/8000)*20000),44+i*2);
 const path=join(downloadDir,'tone100.wav');await writeFile(path,wav);await file('.audio-studio input[type=file]',path);await wait(text('Analysis ready'));await click('Reactivity');await evaluate('(()=>{const n=[...document.querySelectorAll(".audio-studio label")].find(n=>n.textContent.includes("Enable shared preview")).querySelector("input");if(!n.checked)n.click()})()');await setting('threshold',0);await select('Signal source','bass');await select('Visual destination','brightness');
 await evaluate('document.querySelector(".audio-studio .transport button").click()');await wait('!document.querySelector(".shared-audio").paused');
 await wait('Number(document.querySelector(".audio-response-preview").dataset.audioValue)>1.1');
 const diag=()=>evaluate('JSON.parse(document.querySelector("[data-audio-diagnostics]").textContent)');await until(async()=>{const d=await diag();return d.raw>0 && d.final>1},"live signal and destination");const d=await diag();assert.ok(d.raw>0);assert.ok(d.final>1);assert.ok(d.connected);assert.match(await evaluate('getComputedStyle(document.querySelector(".audio-response-preview")).filter'),/brightness/);
 await setting('threshold',1);await new Promise(r=>setTimeout(r,1500));assert.ok((await diag()).final<1.02);await setting('threshold',0);await setting('sensitivity',0);await new Promise(r=>setTimeout(r,1500));assert.ok((await diag()).final<1.02);await setting('sensitivity',2);await wait('Number(document.querySelector(".audio-response-preview").dataset.audioValue)>1.1');
 await select('Visual destination','glow');await wait('getComputedStyle(document.querySelector(".audio-response-preview")).filter.includes("drop-shadow")');
 for(const route of ['create','concept-art','elements']){await navigate(route);await wait(`location.pathname==='/${route}'`);await wait('Boolean(document.querySelector(".preview-stage[data-audio-value]"))');assert.ok(await evaluate('Number(document.querySelector(".preview-stage[data-audio-value]").dataset.audioValue)>1'));assert.equal(await evaluate('document.querySelectorAll("audio.shared-audio").length'),1)}
 await navigate('audio');await click('Reactivity');await evaluate('document.querySelector(".audio-studio .transport button").click()');await wait('document.querySelector(".shared-audio").paused');await wait('Number(document.querySelector(".audio-response-preview").dataset.audioValue)===1');
 await evaluate('document.querySelector(".audio-studio details:has([data-audio-diagnostics])").open=true');await evaluate('(()=>{const n=document.querySelector("input[aria-label=\\"Temporary visual test\\"]");Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(n,"0.8");n.dispatchEvent(new Event("input",{bubbles:true}))})()');await wait('Number(document.querySelector(".audio-response-preview").dataset.audioValue)>1.2');await click('End visual test');await wait('Number(document.querySelector(".audio-response-preview").dataset.audioValue)===1');
 await click('Markers');await setting('bpm',120);await setting('offset',.25);await click('Add marker at playhead');await wait('document.querySelector(".audio-markers").innerText.includes("custom")');
 const markerCount=await evaluate('document.querySelectorAll(".audio-markers>div").length');await setting('bpm',130);assert.equal(await evaluate('document.querySelectorAll(".audio-markers>div").length'),markerCount);
 await evaluate('window.__gridPixels=document.querySelector(".audio-scroll canvas").toDataURL()');
 await evaluate('[...document.querySelectorAll(".audio-studio label")].find(n=>n.textContent.includes("Show BPM Grid")).querySelector("input").click()');
 await wait('document.querySelector(".audio-scroll canvas").toDataURL()!==window.__gridPixels');
 await evaluate('[...document.querySelectorAll(".audio-studio label")].find(n=>n.textContent.includes("Show Custom Markers")).querySelector("input").click()');
 await wait('!document.querySelector(".audio-markers").innerText.includes("custom")');
 await click('Stop');await wait('document.querySelector(".shared-audio").currentTime===0');
 await cdp('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
 await click('Reactivity');const shot=await cdp('Page.captureScreenshot',{format:'png'});await writeFile(join(downloadDir,'audio101.png'),Buffer.from(shot.data,'base64'));
 assert.deepEqual(exceptions,[]);console.log('Real audio → DOM brightness/glow, threshold, sensitivity, pause, route changes, single player, temporary test, independent BPM grid and retained markers passed');
}finally{ws.close()}






