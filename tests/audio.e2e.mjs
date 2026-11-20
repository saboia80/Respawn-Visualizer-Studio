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
 await Promise.all([cdp('Page.enable'),cdp('Runtime.enable'),cdp('DOM.enable')]);
 await cdp('Page.navigate',{url:'http://127.0.0.1:5198/audio'});await wait('Boolean(document.querySelector(".audio-studio"))');
 const wav=Buffer.alloc(44+8000*12*2);wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(8000,24);wav.writeUInt32LE(16000,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(wav.length-44,40);
 for(let i=0;i<8000*12;i++){const k=i%4000;wav.writeInt16LE(k<100?Math.round(Math.sin(k*.4)*Math.exp(-k/20)*30000):0,44+i*2)}
 const path=join(downloadDir,'synthetic.wav');await writeFile(path,wav);await file('.audio-studio input[type=file]',path);await wait(text('Analysis ready'));await wait(text('Estimated BPM: 120'));assert.equal(await evaluate('document.querySelectorAll(".shared-audio").length'),1);
 await click('Analyze again');await click('Cancel analysis');await wait(text('Cancelled'));await new Promise(r=>setTimeout(r,300));assert.equal(await evaluate('document.querySelector(".audio-studio [role=status]").textContent'),'Cancelled');await click('Analyze again');await wait(text('Analysis ready'));
 await evaluate('(()=>{const c=document.querySelector(".audio-scroll canvas"),r=c.getBoundingClientRect();c.dispatchEvent(new MouseEvent("click",{bubbles:true,clientX:r.left+r.width/2}))})()');await wait('document.querySelector(".shared-audio").currentTime>5');
 await click('Markers'); await click('Add marker at playhead');await wait('document.querySelector(".audio-markers").innerText.includes("custom")');
 await wait(text('Saved'));
 const roundtrip=await evaluate(`(async()=>{const m=await import('/src/libraryStore.ts'),b=await import('/src/projectBackup.ts');const id=sessionStorage.getItem('respawn-active-project');const entry=await m.loadProject(id);const restored=await b.importBackup(new File([b.encodeBackup(entry.project.name,entry.state,entry.media)],'audio.rvs'));const copy=await m.loadProject(restored.id);return {gate:copy.state.settings.audioStudio.mediaId===copy.state.slots.audio,bpm:copy.state.settings.audioStudio.bpm,markers:copy.state.settings.audioStudio.markers.length}})()`);assert.equal(roundtrip.gate,true);assert.equal(roundtrip.bpm,120);assert.ok(roundtrip.markers>0);
 await cdp('Page.reload');await wait(text('Analysis ready'));await click('Markers');await wait('document.querySelector(".audio-markers").innerText.includes("custom")');
 await navigate('create');await wait('location.pathname==="/create"');assert.equal(await evaluate('document.querySelectorAll("audio.shared-audio").length'),1);
 await navigate('audio');await wait(text('Analysis ready'));
 const bad=join(downloadDir,'bad.wav');await writeFile(bad,'not audio');await file('.audio-studio input[type=file]',bad);await wait('Boolean(document.querySelector(".audio-studio [role=alert]"))');
 assert.deepEqual(exceptions,[]);console.log('Audio UI: valid import, analysis, marker persistence/reload, shared player, navigation and corrupt decode passed');
} finally {ws.close()}



