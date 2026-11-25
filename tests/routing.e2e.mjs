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
 instrument=(await cdp('Page.addScriptToEvaluateOnNewDocument',{source:`window.__contexts=0;const AC=AudioContext;window.AudioContext=class extends AC{constructor(...a){super(...a);window.__contexts++}};window.__routingCalls=[];const scale=CanvasRenderingContext2D.prototype.scale,stroke=CanvasRenderingContext2D.prototype.stroke,fill=CanvasRenderingContext2D.prototype.fill;CanvasRenderingContext2D.prototype.fill=function(...args){if(this.canvas.matches('.scene-visualizer-canvas'))window.__routingCalls.push(['fill',this.shadowBlur,this.globalAlpha]);return fill.apply(this,args)};CanvasRenderingContext2D.prototype.scale=function(x,y){if(this.canvas.matches('.scene-visualizer-canvas'))window.__routingCalls.push(['scale',x]);return scale.call(this,x,y)};CanvasRenderingContext2D.prototype.stroke=function(...args){if(this.canvas.matches('.scene-visualizer-canvas'))window.__routingCalls.push(['stroke',this.globalAlpha,this.shadowBlur]);if(window.__routingCalls.length>3000)window.__routingCalls.splice(0,2000);return stroke.apply(this,args)};`})).identifier;
 await cdp('Page.navigate',{url:'http://127.0.0.1:5198/create'});await wait('Boolean(document.querySelector(".create-card"))');
  const id=await evaluate(`(async()=>{const m=await import('/src/libraryStore.ts'),{createMediaShape}=await import('/src/mediaShapes.ts'),{editorDefaults}=await import('/src/projectSnapshot.ts'),{glowDefaults}=await import('/src/glowAutomation.ts'),{createLayer}=await import('/src/visualizerScene.ts');const c=document.createElement('canvas');c.width=256;c.height=256;c.getContext('2d').fillRect(0,0,256,256);const blob=await new Promise(r=>c.toBlob(r,'image/png'));const record={metadata:{id:crypto.randomUUID(),name:'glow-fixture.png',mimeType:'image/png',mediaType:'image',createdAt:Date.now()},blob};const wav=new ArrayBuffer(320044),v=new DataView(wav);const text=(s,o)=>[...s].forEach((x,i)=>v.setUint8(o+i,x.charCodeAt(0)));text('RIFF',0);v.setUint32(4,320036,true);text('WAVEfmt ',8);v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,8000,true);v.setUint32(28,16000,true);v.setUint16(32,2,true);v.setUint16(34,16,true);text('data',36);v.setUint32(40,320000,true);for(let i=0;i<160000;i++)v.setInt16(44+i*2,Math.sin(i*Math.PI/40)*12000+Math.sin(i*Math.PI/2)*8000,true);const audio={metadata:{id:crypto.randomUUID(),name:'glow-test.wav',mimeType:'audio/wav',mediaType:'audio',createdAt:Date.now()},blob:new Blob([wav],{type:'audio/wav'})};const shape={...createMediaShape('circle',record.metadata.id),glowIntensity:100,shadow:false,animation:{source:'none',reaction:'none',sensitivity:200,intensity:100}};const {createBinding}=await import('/src/multiReactivity.ts');const bind=(id,source,target,min=1,max=2,shapeId='')=>({...createBinding(id),source,target,min,max,shapeId,threshold:0,sensitivity:2,attack:.2,release:.4});const event=(id,target,min=1,max=2,shapeId='')=>({...bind(id,'custom',target,min,max,shapeId),sensitivity:1});const bindings=[bind('brightness','bass','composition.brightness'),bind('particle-glow','rms','particles.glow',0,2),event('scale','visualizer.scale'),event('media-opacity','media.opacity',1,2,shape.id),event('media-glow','media.glow',0,2,shape.id),event('lasers','concert.lasers',0,2)];const p=await m.createProject('Multi lifecycle',{version:1,settings:{audioStudio:{...editorDefaults.audioStudio,mediaId:audio.metadata.id,markers:[{id:'custom-1',time:2,kind:'custom',confirmed:true,confidence:1}],bpm:120},multiReactivity:{version:1,bindings},scene:{layers:[createLayer('circular-spectrum','#aa66ff','bass',64),createLayer('particles','#aa66ff','bass',128)],animationSettings:{speed:1,symmetry:true}},concertStageSettings:{...editorDefaults.concertStageSettings,effects:{lasers:editorDefaults.concertStageSettings.effects.lasers,smoke:{...editorDefaults.concertStageSettings.effects.smoke,enabled:false},fire:{...editorDefaults.concertStageSettings.effects.fire,enabled:false}}}},shapes:[{...shape,opacity:50}],slots:{audio:audio.metadata.id},route:'create'},[record,audio]);return p.id})()`);

 const fixture=await evaluate(`(async()=>{const m=await import('/src/libraryStore.ts'),{createBinding}=await import('/src/multiReactivity.ts'),{createLayer}=await import('/src/visualizerScene.ts');const old=await m.loadProject(${JSON.stringify(id)}),a={...createLayer('circular-spectrum','#ff66ff','bass',64),name:'Ring A',position:{x:25,y:50}},b={...createLayer('spectrum-bars','#66ffff','treble',64),name:'Bars B',opacity:.5,position:{x:70,y:60}},p={...createLayer('particles','#b888ff','all',512),name:'Particles C'};const row=(id,source,target,layerId,min,max)=>({...createBinding(id),source,target,layerId,min,max,threshold:0,sensitivity:2,attack:.1,release:.2});const state={...old.state,settings:{...old.state.settings,scene:{...old.state.settings.scene,layers:[a,b,p]},multiReactivity:{version:1,bindings:[row('route-a','bass','visualizer.scale',a.id,1,3),row('route-b','rms','visualizer.intensity',b.id,0,2),row('route-p','mid','particles.glow',p.id,0,3)]},glowAutomation:{...old.state.settings.glowAutomation,enabled:true,source:'manual',manual:0,targets:['composition','media','particles']}}};const next=await m.createProject('Routing 1.2',state);return {id:next.id,a:a.id,b:b.id,p:p.id,shape:state.shapes[0].id}})()`);
 await evaluate('sessionStorage.setItem("respawn-active-project",'+JSON.stringify(fixture.id)+');window.__routingReload=true');await cdp('Page.navigate',{url:'http://127.0.0.1:5198/create'});await wait('!window.__routingReload && document.querySelector(".library-save-status")?.textContent.includes("Routing 1.2") && document.querySelector(".shared-audio").duration>0');
 const diag=()=>evaluate(`import(performance.getEntriesByType('resource').find(x=>x.name.includes('/src/multiReactivity.ts')).name).then(m=>Object.fromEntries([...m.multiRuntime.diagnostics].map(([k,v])=>[k,{...v}])))`);
 await evaluate('document.querySelector(".content .transport button").click()');await until(async()=>{const d=await diag();return d['route-a']?.raw>0&&d['route-b']?.raw>0&&d['route-p']?.raw>0},'three real simultaneous audio sources');
 assert.ok(await evaluate('window.__routingCalls.some(c=>c[0]==="scale"&&c[1]>1.1)'),'actual Canvas scale');assert.ok(await evaluate('window.__routingCalls.some(c=>c[0]==="stroke"&&c[1]<.5)'),'actual intensity alpha');assert.ok(await evaluate('window.__routingCalls.some(c=>c[0]==="fill"&&c[1]>0)'), 'Actual particle halo must survive zero Glow Automation');
 await evaluate(`document.querySelector('.two-d-layer-item button[title="Audio Routing"]').click()`);await wait('document.querySelectorAll(".multi-binding").length===3');assert.equal(await evaluate(`document.querySelector('[aria-label="Routing object"]').value`),'layer:'+fixture.a);
 const row=id=>'document.querySelector('+JSON.stringify('.multi-binding[data-binding-id="'+id+'"]')+')';
 const input=async(selector,value,event='input')=>evaluate(`(()=>{const n=document.querySelector(${JSON.stringify(selector)});Object.getOwnPropertyDescriptor(${event==='change'?'HTMLSelectElement':'HTMLInputElement'}.prototype,'value').set.call(n,${JSON.stringify(String(value))});n.dispatchEvent(new Event(${JSON.stringify(event)},{bubbles:true}))})()`);
 await input('[aria-label="Routing object"]','layer:'+fixture.a,'change');await input('[aria-label="Routing object name"]','Renamed ring');await wait(row('route-a')+'.textContent.includes("Renamed ring")');
 const before=await diag();await input('.multi-binding[data-binding-id="route-a"] input[aria-label="Mapping Max"]',1);await until(async()=>(await diag())['route-a'].output===1,'A independently edited');assert.ok((await diag())['route-b'].output>0);
 await evaluate(row('route-a')+'.querySelector("input[type=checkbox]").click()');await until(async()=>!(await diag())['route-a'].connected,'A disabled');assert.equal((await diag())['route-b'].connected,true);
 await click('Test Effect',row('route-a'));await until(async()=>(await diag())['route-a'].output>1.3,'test disabled mapping');await click('End test',row('route-a'));await until(async()=>!(await diag())['route-a'].connected,'test ended restores disabled');
 await evaluate(row('route-a')+'.querySelector("input[type=checkbox]").click()');await evaluate('document.querySelector(".shared-audio").pause()');await input('.multi-binding[data-binding-id="route-a"] input[aria-label="Mapping Max"]',3);
 await click('Test Effect',row('route-a'));await until(async()=>(await diag())['route-a'].output>1.3,'test without playback');await click('End test',row('route-a'));await until(async()=>(await diag())['route-a'].output===1,'test restored pause');
 await evaluate('document.querySelector("[aria-label=\\"Routing object visible\\"]").click()');await wait(row('route-a')+'.textContent.includes("Object hidden")');assert.equal(await evaluate(row('route-a')+'.querySelectorAll("button")[2].textContent'), 'Test Effect');
 await evaluate('document.querySelector("[aria-label=\\"Routing object visible\\"]").click()');await wait(row('route-a')+'.textContent.includes("Available") || '+row('route-a')+'.textContent.includes("paused")');
 // Full compositor: G2 zero + Multi composition and media glow remain visible with one halo per object.
 await input('.multi-binding[data-binding-id="route-a"] select[aria-label="Mapping target"]','composition.glow','change');await click('Test Effect',row('route-a'));await wait('getComputedStyle(document.querySelector(".preview-stage")).filter.includes("drop-shadow")');assert.equal(await evaluate('getComputedStyle(document.querySelector(".preview-stage")).filter.split("drop-shadow").length-1'),1);await click('End test',row('route-a'));await wait('getComputedStyle(document.querySelector(".preview-stage")).filter==="none"');
 await input('.multi-binding[data-binding-id="route-a"] select[aria-label="Mapping target"]','media.glow:'+fixture.shape,'change');await click('Test Effect',row('route-a'));await wait('getComputedStyle(document.querySelector(".content .media-shape-object")).filter.includes("drop-shadow")');assert.equal(await evaluate('getComputedStyle(document.querySelector(".content .media-shape-object")).filter.split("drop-shadow").length-1'),1);await click('End test',row('route-a'));
 // Delete original B from real layer tree; reconnection is explicit.
 await input('[aria-label="Routing object"]','layer:'+fixture.b,'change');
 await evaluate(`document.querySelector('[aria-label="Remover elemento spectrum-bars"]').click()`);await wait(row('route-b')+'.textContent.includes("Object missing")');assert.equal((await diag())['route-b'].connected,false);assert.equal(await evaluate('[...document.querySelectorAll(".multi-reactivity button")].find(n=>n.textContent.replace("＋", "").trim()==="Add mapping").disabled'),true);
 await input('.multi-binding[data-binding-id="route-b"] select[aria-label="Mapping target"]','visualizer.intensity:layer:'+fixture.a,'change');await wait(row('route-b')+'.textContent.includes("Renamed ring")');
 // Switch rendering mode using real settings control (same setter used by editor).
 await click('Close Audio Routing','document.querySelector(".routing-dock")');await evaluate(`document.querySelector('.scene-mode-switch button:last-child').click()`);
 await click('Audio Routing','document.querySelector(".routing-dock")');await wait(row('route-b')+'.textContent.includes("2D only")');assert.equal((await diag())['route-b'].connected,false);await click('Close Audio Routing','document.querySelector(".routing-dock")');await evaluate('document.querySelector(".scene-mode-switch button:first-child").click()');
 // Save/reload/import validates identity of renamed, missing and manually reconnected objects.
 await click('Audio Routing','document.querySelector(".routing-dock")');await wait('document.querySelector(".library-save-status").textContent.includes("Saved")');
 const backup=await evaluate(`(async()=>{const m=await import('/src/libraryStore.ts'),b=await import('/src/projectBackup.ts'),p=await m.loadProject(${JSON.stringify(fixture.id)}),d=await b.decodeBackup(b.encodeBackup('Routing backup',p.state,await m.loadReferencedMedia(p.state)));const missingState={...p.state,settings:{...p.state.settings,scene:{...p.state.settings.scene,layers:p.state.settings.scene.layers.filter(l=>l.id!==${JSON.stringify(fixture.p)})}}};const missing=await b.decodeBackup(b.encodeBackup('Missing target',missingState,await m.loadReferencedMedia(missingState)));if(missing.state.settings.multiReactivity.bindings.find(r=>r.id==='route-p').layerId!==${JSON.stringify(fixture.p)})throw Error('Missing target identity discarded');const next=await m.createProject('Routing restored',d.state,d.media);return {id:next.id,original:p.state.settings.multiReactivity,restored:d.state.settings.multiReactivity,layers:d.state.settings.scene.layers}})()`);assert.deepEqual(backup.original,backup.restored);assert.equal(backup.layers.find(l=>l.id===fixture.a).name,'Renamed ring');assert.equal(backup.layers.some(l=>l.id===fixture.b),false);
 await evaluate('window.__routingReload=true');await cdp('Page.reload');await wait('!window.__routingReload && document.querySelector(".shared-audio").duration>0');await click('Audio Routing','document.querySelector(".routing-dock")');await wait('document.querySelectorAll(".multi-binding").length===3');await wait(row('route-b')+'.textContent.includes("Renamed ring")');
 await navigate('library');await click('Open',card('Routing restored'));await wait('location.pathname==="/create" && document.querySelector(".library-save-status").textContent.includes("Routing restored")');await evaluate('window.dispatchEvent(new Event("respawn-routing-open"))');await wait('document.querySelectorAll(".multi-binding").length===3');assert.equal(await evaluate(row('route-b')+'.querySelector("select[aria-label=\\"Mapping target\\"]").value'),'visualizer.intensity:layer:'+fixture.a);await evaluate('window.__routingCalls=[]');await click('Test Effect',row('route-b'));await wait('window.__routingCalls.some(c=>c[0]==="stroke"&&c[1]>.1&&c[1]<.65)');await click('End test',row('route-b'));await click('Highlight Target',row('route-a'));await wait('getComputedStyle(document.querySelector(".content .media-shape-object")).outlineStyle==="dashed"');assert.equal(await evaluate(`document.querySelector('[aria-label="Routing object"]').value`),'media:'+fixture.shape);
 assert.equal(await evaluate('document.querySelectorAll("audio.shared-audio").length'),1);
 await navigate('audio');await click('Multi-Reactivity');assert.equal(await evaluate('document.querySelectorAll("canvas.scene-visualizer-canvas").length'),0);assert.equal(await evaluate('document.querySelectorAll("canvas[data-engine]").length'),0);
 await cdp('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:false});await wait('document.documentElement.scrollWidth<=innerWidth');await writeFile(join(downloadDir,'routing-mobile.png'),Buffer.from((await cdp('Page.captureScreenshot',{format:'png',captureBeyondViewport:true})).data,'base64'));await cdp('Emulation.clearDeviceMetricsOverride');
 await click('View scene / Audio Routing');await wait('document.querySelector(".routing-dock.expanded")');await writeFile(join(downloadDir,'routing-editor.png'),Buffer.from((await cdp('Page.captureScreenshot',{format:'png',captureBeyondViewport:true})).data,'base64'));
 await click('Close Audio Routing','document.querySelector(".routing-dock")');
 const visual=await evaluate('import("/tests/routing.visual.ts").then(m=>m.routingVisual())');await writeFile(join(downloadDir,'routing-comparison.png'),Buffer.from(visual.comparison.split(',')[1],'base64'));delete visual.comparison;await writeFile(join(downloadDir,'routing-tests.json'),JSON.stringify({visual,realAudioSources:3,realCanvasTargets:3,backup:true,reload:true,mobile:true,exceptions},null,2));assert.deepEqual(exceptions,[]);console.log('Routing: three real sources, Canvas changes, per-ID selection/rename/delete/reconnect, independent controls, zero-G2 conflicts, one halo, transient test, reload/backup/mobile and isolated Canvas pixel suite passed');
}finally{if(instrument)await cdp('Page.removeScriptToEvaluateOnNewDocument',{identifier:instrument});ws.close()}
