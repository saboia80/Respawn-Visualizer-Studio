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
  const expression = 'Array.from(' + scope + '.querySelectorAll("button, .nav-item")).find(node=>node.textContent.replace("＋", "").trim() === ' + JSON.stringify(label) + ')'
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



let instrument;
try{
 await Promise.all([cdp('Page.enable'),cdp('Runtime.enable'),cdp('DOM.enable')]);
 instrument=(await cdp('Page.addScriptToEvaluateOnNewDocument',{source:`window.__contexts=0;const AC=AudioContext;window.AudioContext=class extends AC{constructor(...a){super(...a);window.__contexts++}};window.__fftEpochs=new Map();for(const name of ['getFloatFrequencyData','getByteFrequencyData']){const fn=AnalyserNode.prototype[name];AnalyserNode.prototype[name]=function(...a){const key=String(document.timeline.currentTime)+'/'+this.fftSize+'/'+name;window.__fftEpochs.set(key,(window.__fftEpochs.get(key)||0)+1);return fn.apply(this,a)}}`})).identifier;
 await cdp('Page.navigate',{url:'http://127.0.0.1:5198/create'});await wait('Boolean(document.querySelector(".create-card"))');
 const id=await evaluate(`(async()=>{const m=await import('/src/libraryStore.ts'),{createMediaShape}=await import('/src/mediaShapes.ts'),{editorDefaults}=await import('/src/projectSnapshot.ts'),{glowDefaults}=await import('/src/glowAutomation.ts'),{createLayer}=await import('/src/visualizerScene.ts');const c=document.createElement('canvas');c.width=256;c.height=256;c.getContext('2d').fillRect(0,0,256,256);const blob=await new Promise(r=>c.toBlob(r,'image/png'));const record={metadata:{id:crypto.randomUUID(),name:'glow-fixture.png',mimeType:'image/png',mediaType:'image',createdAt:Date.now()},blob};const wav=new ArrayBuffer(320044),v=new DataView(wav);const text=(s,o)=>[...s].forEach((x,i)=>v.setUint8(o+i,x.charCodeAt(0)));text('RIFF',0);v.setUint32(4,320036,true);text('WAVEfmt ',8);v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,8000,true);v.setUint32(28,16000,true);v.setUint16(32,2,true);v.setUint16(34,16,true);text('data',36);v.setUint32(40,320000,true);for(let i=0;i<160000;i++)v.setInt16(44+i*2,Math.sin(i*Math.PI/40)*22000,true);const audio={metadata:{id:crypto.randomUUID(),name:'glow-test.wav',mimeType:'audio/wav',mediaType:'audio',createdAt:Date.now()},blob:new Blob([wav],{type:'audio/wav'})};const shape={...createMediaShape('circle',record.metadata.id),glowIntensity:100,shadow:false,animation:{source:'none',reaction:'none',sensitivity:200,intensity:100}};const {createBinding}=await import('/src/multiReactivity.ts');const bind=(id,source,target,min=1,max=2,shapeId='')=>({...createBinding(id),source,target,min,max,shapeId,threshold:0,sensitivity:2,attack:.2,release:.4});const event=(id,target,min=1,max=2,shapeId='')=>({...bind(id,'custom',target,min,max,shapeId),sensitivity:1});const bindings=[bind('brightness','bass','composition.brightness'),bind('particle-glow','rms','particles.glow',0,2),event('scale','visualizer.scale'),event('media-opacity','media.opacity',1,2,shape.id),event('media-glow','media.glow',0,2,shape.id),event('lasers','concert.lasers',0,2)];const p=await m.createProject('Multi lifecycle',{version:1,settings:{audioStudio:{...editorDefaults.audioStudio,mediaId:audio.metadata.id,markers:[{id:'custom-1',time:2,kind:'custom',confirmed:true,confidence:1}],bpm:120},multiReactivity:{version:1,bindings},scene:{layers:[createLayer('circular-spectrum','#aa66ff','bass',64),createLayer('particles','#aa66ff','bass',128)],animationSettings:{speed:1,symmetry:true}},concertStageSettings:{...editorDefaults.concertStageSettings,effects:{lasers:editorDefaults.concertStageSettings.effects.lasers,smoke:{...editorDefaults.concertStageSettings.effects.smoke,enabled:false},fire:{...editorDefaults.concertStageSettings.effects.fire,enabled:false}}}},shapes:[{...shape,opacity:50}],slots:{audio:audio.metadata.id},route:'create'},[record,audio]);return p.id})()`);
 await evaluate('sessionStorage.setItem("respawn-active-project",'+JSON.stringify(id)+');window.__reload=true');await cdp('Page.navigate',{url:'http://127.0.0.1:5198/create'});await wait('!window.__reload && document.querySelector(".library-save-status")?.textContent.includes("Multi lifecycle") && document.querySelector(".shared-audio").duration>0');
 await evaluate('document.querySelector(".content .transport button").click()');await wait('!document.querySelector(".shared-audio").paused');
 const diag=()=>evaluate(`import(performance.getEntriesByType('resource').find(x=>x.name.includes('/src/multiReactivity.ts')).name).then(m=>Object.fromEntries([...m.multiRuntime.diagnostics].map(([k,v])=>[k,{...v}])))`);
 await until(async()=>{const d=await diag();return d.brightness?.raw>0&&d['particle-glow']?.raw>0&&d.brightness.output>1},'real Bass and RMS outputs');
 assert.match(await evaluate('getComputedStyle(document.querySelector(".preview-stage")).filter'),/brightness/);
 await evaluate('window.__fftEpochs.clear()');await new Promise(r=>setTimeout(r,350));assert.ok(await evaluate('Math.max(...window.__fftEpochs.values())<=1'),'More than one read per analyser/FFT method/frame');
 await evaluate('document.querySelector(".shared-audio").pause()');
 const seek=async(time)=>{await evaluate(`document.querySelector('.shared-audio').currentTime=${time}`);await new Promise(r=>setTimeout(r,100))};
 await evaluate(`window.__scales=[];const scale=CanvasRenderingContext2D.prototype.scale;CanvasRenderingContext2D.prototype.scale=function(x,y){if(this.canvas.matches('.scene-visualizer-canvas'))window.__scales.push(x);return scale.call(this,x,y)}`);
 await seek(2.1);await until(async()=>Math.abs((await diag()).scale?.output-1.5)<.02,'seek-time scale');assert.ok(await evaluate('window.__scales.some(x=>Math.abs(x-1.5)<.02)'));
 assert.ok(Math.abs(await evaluate('Number(getComputedStyle(document.querySelector(".content .media-shape-inner")).opacity)')-.75)<.02);
 assert.equal((await diag()).brightness.output,1,'Continuous pause is neutral');assert.equal(await evaluate('getComputedStyle(document.querySelector(".preview-stage")).filter'),'none');
 for(const route of ['concept-art','elements','create']){await navigate(route);await wait('location.pathname==='+JSON.stringify('/'+route));await until(async()=>Math.abs((await diag()).scale?.output-1.5)<.02,'route-time scale');assert.equal(await evaluate('document.querySelectorAll("audio.shared-audio").length'),1)}
 await navigate('elements');await wait('Boolean(document.querySelector(".elements-page .concept-effects-canvas"))');await seek(2.1);
 const alpha=()=>evaluate('(()=>{const c=document.querySelector(".elements-page .concept-effects-canvas"),p=c.getContext("2d").getImageData(0,0,c.width,c.height).data;let sum=0;for(let i=3;i<p.length;i+=4)sum+=p[i];return sum})()');await until(async()=>await alpha()>0,'Concert laser pixels after mount');assert.ok(await alpha()>0,'Concert laser pixels missing');await seek(3);await until(async()=>await alpha()===0,'Concert laser clears after seek');assert.equal(await alpha(),0,'Concert laser residual after envelope ended');assert.equal(await evaluate('getComputedStyle(document.querySelector(".elements-page .media-shape-object")).filter'),'none');
 await navigate('audio');await click('Multi-Reactivity');await wait('document.querySelectorAll(".multi-binding").length===6');
 const row=id=>'document.querySelector('+JSON.stringify('.multi-binding[data-binding-id="'+id+'"]')+')';
 const setNumber=async(id,label,value)=>evaluate(`(()=>{const r=${row(id)};r.open=true;const n=r.querySelector('input[aria-label='+${JSON.stringify(JSON.stringify('Mapping '+label))}+']');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(n,${JSON.stringify(String(value))});n.dispatchEvent(new Event('input',{bubbles:true}))})()`);
 await setNumber('brightness','Sensitivity',0);await evaluate('document.querySelector(".audio-studio .transport button").click()');await wait('!document.querySelector(".shared-audio").paused');await until(async()=>(await diag()).brightness.output<1.01,'sensitivity zero');
 await setNumber('brightness','Sensitivity',10);await setNumber('brightness','Threshold',1);await until(async()=>(await diag()).brightness.output<1.01,'threshold one');await setNumber('brightness','Threshold',0);await until(async()=>(await diag()).brightness.output>1.1,'threshold restored');
 await evaluate(`${row('brightness')}.querySelector('input[aria-label="Mapping enabled"]').click()`);await wait('getComputedStyle(document.querySelector(".audio-response-preview")).filter==="none"');
 await evaluate(`${row('scale')}.open=true`);await click('Duplicate',row('scale'));await wait('document.querySelectorAll(".multi-binding").length===7');await evaluate('Array.from(document.querySelectorAll(".multi-binding")).at(-1).open=true');await click('Delete','Array.from(document.querySelectorAll(".multi-binding")).at(-1)');await wait('document.querySelectorAll(".multi-binding").length===6');
 for(let i=6;i<16;i++)await click('Add mapping');await wait('document.querySelectorAll(".multi-binding").length===16');assert.equal(await evaluate('[...document.querySelectorAll("button")].find(n=>n.textContent.replace("＋", "").trim()==="Add mapping").disabled'),true);
 await evaluate('document.querySelector(".shared-audio").pause()');await click('Stop');await wait('document.querySelector(".shared-audio").currentTime===0');await seek(19.95);await evaluate('document.querySelector(".shared-audio").loop=true;document.querySelector(".shared-audio").play()');await wait('document.querySelector(".shared-audio").currentTime<1');await evaluate('document.querySelector(".shared-audio").pause()');
 await wait('document.querySelector(".library-save-status").textContent.includes("Saved")');
 const saved=await evaluate(`(async()=>{const m=await import('/src/libraryStore.ts'),b=await import('/src/projectBackup.ts');const p=await m.loadProject(${JSON.stringify(id)});const encoded=b.encodeBackup('Multi restore',p.state,await m.loadReferencedMedia(p.state));const d=await b.decodeBackup(encoded);const stale={...p.state,settings:{...p.state.settings,audioStudio:{...p.state.settings.audioStudio,mediaId:'previous-audio'}}};const staleDecoded=await b.decodeBackup(b.encodeBackup('Stale analysis',stale,await m.loadReferencedMedia(stale)));if(staleDecoded.state.settings.audioStudio.mediaId!=='')throw new Error('Stale analysis identity was rebound to another audio');if(JSON.stringify(staleDecoded.state.settings.audioStudio.markers)!==JSON.stringify(stale.settings.audioStudio.markers))throw new Error('Stale markers were discarded');const restored=await m.createProject('Multi restored',d.state,d.media);return {bindings:p.state.settings.multiReactivity.bindings,restored:d.state.settings.multiReactivity.bindings,id:restored.id}})()`);assert.equal(saved.bindings.length,16);assert.deepEqual(saved.bindings,saved.restored);
 await evaluate('window.__multiReload=true');await cdp('Page.reload');await wait('!window.__multiReload && document.querySelector(".shared-audio")?.duration>0');await click('Multi-Reactivity');await wait('document.querySelectorAll(".multi-binding").length===16');
 await navigate('library');await click('Open',card('Multi restored'));await wait('location.pathname==="/elements"');await navigate('audio');await click('Multi-Reactivity');await wait('document.querySelectorAll(".multi-binding").length===16');
 await cdp('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:false});await wait('document.documentElement.scrollWidth<=innerWidth');await cdp('Emulation.clearDeviceMetricsOverride');
 const legacy=await evaluate(`(async()=>{const m=await import('/src/libraryStore.ts'),p=await m.loadProject(${JSON.stringify(id)});const settings={...p.state.settings,audioStudio:{...p.state.settings.audioStudio,enabled:true,source:'bass',destination:'brightness',sensitivity:2,threshold:0}};delete settings.multiReactivity;const q=await m.createProject('Multi legacy',{...p.state,settings,route:'create'});const saved=await m.loadProject(q.id);return saved.state.settings.multiReactivity.bindings})()`);assert.equal(legacy.length,1);assert.equal(legacy[0].id,'legacy-audio-response');
 await navigate('library');await click('Refresh');await click('Open',card('Multi legacy'));await wait('location.pathname==="/create"');await evaluate('document.querySelector(".content .transport button").click()');await wait('Number(document.querySelector(".preview-stage").dataset.multiBrightness)>1');assert.equal(await evaluate('getComputedStyle(document.querySelector(".preview-stage")).filter.split("brightness").length-1'),1);
 assert.equal(await evaluate('document.querySelectorAll("audio.shared-audio").length'),1);assert.equal(await evaluate('window.__contexts'),1);assert.deepEqual(exceptions,[]);
 console.log('Multi applied Canvas scale, media opacity/glow, Concert laser pixels, real Bass/RMS, independent outputs, one FFT read per node/frame, UI CRUD/limit, threshold/sensitivity, pause/stop/seek/loop/routes, autosave/reload/RVS, legacy migration, single player/context and mobile passed');
}finally{if(instrument)await cdp('Page.removeScriptToEvaluateOnNewDocument',{identifier:instrument});ws.close()}
