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
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:`(()=>{const p=window.__perf={pending:new Set()};const r=requestAnimationFrame,c=cancelAnimationFrame;window.requestAnimationFrame=fn=>{let id=r(t=>{p.pending.delete(id);fn(t)});p.pending.add(id);return id};window.cancelAnimationFrame=id=>{p.pending.delete(id);c(id)};const gc=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(...args){const x=gc.apply(this,args);if(x&&String(args[0]).includes('webgl'))window.__gl=x;return x}})()`});
 await cdp('Emulation.setDeviceMetricsOverride',{width:1920,height:1080,deviceScaleFactor:2,mobile:false});
 await cdp('Page.navigate',{url:'http://127.0.0.1:5198/create'});await wait('Boolean(document.querySelector(".create-card"))');
 const id=await evaluate(`(async()=>{const m=await import('/src/libraryStore.ts'),v=await import('/src/visualizerScene.ts');const wav=new ArrayBuffer(64044),view=new DataView(wav);const text=(str,offset)=>[...str].forEach((c,i)=>view.setUint8(offset+i,c.charCodeAt(0)));text('RIFF',0);view.setUint32(4,64036,true);text('WAVEfmt ',8);view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);view.setUint32(24,8000,true);view.setUint32(28,16000,true);view.setUint16(32,2,true);view.setUint16(34,16,true);text('data',36);view.setUint32(40,64000,true);for(let i=0;i<32000;i++)view.setInt16(44+i*2,Math.sin(i*Math.PI/40)*15000,true);const audio={metadata:{id:crypto.randomUUID(),name:'performance-regression.wav',mimeType:'audio/wav',mediaType:'audio',createdAt:Date.now()},blob:new Blob([wav],{type:'audio/wav'})};await m.putMedia(audio);const p=await m.createProject('Performance regression',{version:1,settings:{scene:{layers:[v.createLayer('waveform','#cc66ff','all')],animationSettings:{speed:1,symmetry:true}}},shapes:[],slots:audio?{audio:audio.metadata.id}:{},route:'create'});return p.id})()`);
 await evaluate('sessionStorage.setItem("respawn-active-project",'+JSON.stringify(id)+')');await cdp('Page.reload');await wait('document.querySelector(".library-save-status")?.innerText.includes("Saved")');
 await evaluate(`window.__exports=[];window.__exportAlphas=[];const click=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){if(this.href.startsWith('data:image/png')){const img=new Image();img.onload=()=>{window.__exports.push([img.width,img.height]);const c=document.createElement('canvas');c.width=img.width;c.height=img.height;const x=c.getContext('2d');x.drawImage(img,0,0);window.__exportAlphas.push(x.getImageData(0,0,1,1).data[3])};img.src=this.href;return}return click.call(this)}`);
 const resolutions={};
 for(const mode of ['performance','balanced','quality']){await wait('Boolean(document.querySelector("select[aria-label=\\"Preview quality\\"]"))');
  await evaluate(`(()=>{const n=document.querySelector('select[aria-label="Preview quality"]');n.value=${JSON.stringify(mode)};n.dispatchEvent(new Event('change',{bubbles:true}))})()`);
  await new Promise(r=>setTimeout(r,150));resolutions[mode]=await evaluate('({width:document.querySelector(".content .scene-visualizer-canvas").width,height:document.querySelector(".content .scene-visualizer-canvas").height,css:document.querySelector(".content .preview-stage").clientWidth})');
  await click('▣');await until(async()=>await evaluate('window.__exports.length')===Object.keys(resolutions).length,'PNG export');
 }
 assert.ok(resolutions.performance.width<resolutions.balanced.width&&resolutions.balanced.width<resolutions.quality.width);
 const exports=await evaluate('window.__exports');assert.deepEqual(await evaluate('window.__exportAlphas'),[255,255,255]);assert.deepEqual(exports[0],exports[1]);assert.deepEqual(exports[1],exports[2]);assert.ok(exports[0][0]>=resolutions.quality.width);
 console.log('Quality modes alter Canvas resolution; PNG export dimensions stay identical:',JSON.stringify({resolutions,exports}));
 for(const width of [1100,1700,1200,1920,1000,1920]){await cdp('Emulation.setDeviceMetricsOverride',{width,height:1080,deviceScaleFactor:2,mobile:false});await new Promise(r=>setTimeout(r,80))}
 for(const route of ['concept-art','elements','create','library','create','elements','library']){await navigate(route);await wait(`location.pathname==='/${route}'`)}
 await new Promise(r=>setTimeout(r,250));const loops=await evaluate('window.__perf.pending.size');assert.ok(loops<=2,'Orphan RAF loops on Library: '+loops);console.log('Repeated resize/navigation leaves',loops,'RAF loop(s) on Library.');
 await navigate('create');await wait('Boolean(document.querySelector(".content .transport button"))');await evaluate('document.querySelector(".content .transport button").click()');await wait('!document.querySelector(".shared-audio").paused');await evaluate('document.querySelector(".shared-audio").pause()');
 const glId=await evaluate(`(async()=>{const m=await import('/src/libraryStore.ts'),e=await m.loadProject(${JSON.stringify(id)});return (await m.createProject('WebGL recovery',{...e.state,settings:{...e.state.settings,scene3D:true,effects:{...e.state.settings.effects,glow:false,particles:false}}})).id})()`);
 await navigate('library');await evaluate('window.__gl=undefined');await wait('Boolean(document.querySelector(".library-card"))');await click('Open',card('WebGL recovery'));await wait('location.pathname==="/create"');
 await evaluate('document.querySelector(".content .transport button").click()');await new Promise(r=>setTimeout(r,1000));
 const available=await evaluate('Boolean(window.__gl?.getExtension("WEBGL_lose_context"))');let renderer=null;
 if(available){renderer=await evaluate('(()=>{const g=window.__gl,e=g.getExtension("WEBGL_debug_renderer_info");return e?g.getParameter(e.UNMASKED_RENDERER_WEBGL):g.getParameter(g.RENDERER)})()');await evaluate('window.__lose=window.__gl.getExtension("WEBGL_lose_context");window.__lose.loseContext()');await wait('Boolean(document.querySelector("canvas[data-context-status=lost]"))');await evaluate('window.__lose.restoreContext()');await wait('Boolean(document.querySelector("canvas[data-context-status=ready]"))');console.log('WebGL context loss/restoration passed:',renderer)}else console.log('WebGL loss/restore skipped: context/extension unavailable');
 await navigate('library');await wait('location.pathname==="/library"');await new Promise(r=>setTimeout(r,700));const glCleanup=await evaluate('({loops:window.__perf.pending.size,canvases:document.querySelectorAll(".interactive-three-canvas").length})');assert.ok(glCleanup.loops<=2);assert.equal(glCleanup.canvases,0);
 await evaluate(`(async()=>{const m=await import('/src/libraryStore.ts'),{createMediaShape}=await import('/src/mediaShapes.ts');const records=['image','video'].map(kind=>({metadata:{id:crypto.randomUUID(),name:'broken.'+(kind==='image'?'png':'mp4'),mimeType:kind==='image'?'image/png':'video/mp4',mediaType:kind,createdAt:Date.now()},blob:new Blob(['invalid'],{type:kind==='image'?'image/png':'video/mp4'})}));await m.createProject('Media decode recovery',{version:1,settings:{},shapes:records.map(r=>createMediaShape('circle',r.metadata.id)),slots:{},route:'create'},records)})()`);
 await click('Refresh');await wait(card('Media decode recovery')+'?.isConnected');await click('Open',card('Media decode recovery'));await wait('document.querySelectorAll(".content .media-shape-empty").length===2');console.log('3D unmount cleanup and image/video decode fallbacks passed.');
 await writeFile(join(downloadDir,'performance-tests.json'),JSON.stringify({resolutions,exports,libraryRafLoops:loops,webglAvailable:available,renderer,exceptions},null,2));
}finally{ws.close()}



