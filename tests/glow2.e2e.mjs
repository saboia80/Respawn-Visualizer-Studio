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
 const id=await evaluate(`(async()=>{const m=await import('/src/libraryStore.ts'),{createMediaShape}=await import('/src/mediaShapes.ts'),{editorDefaults}=await import('/src/projectSnapshot.ts'),{glowDefaults}=await import('/src/glowAutomation.ts'),{createLayer}=await import('/src/visualizerScene.ts');const c=document.createElement('canvas');c.width=256;c.height=256;c.getContext('2d').fillRect(0,0,256,256);const blob=await new Promise(r=>c.toBlob(r,'image/png'));const record={metadata:{id:crypto.randomUUID(),name:'glow-fixture.png',mimeType:'image/png',mediaType:'image',createdAt:Date.now()},blob};const wav=new ArrayBuffer(320044),v=new DataView(wav);const text=(s,o)=>[...s].forEach((x,i)=>v.setUint8(o+i,x.charCodeAt(0)));text('RIFF',0);v.setUint32(4,320036,true);text('WAVEfmt ',8);v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,8000,true);v.setUint32(28,16000,true);v.setUint16(32,2,true);v.setUint16(34,16,true);text('data',36);v.setUint32(40,320000,true);for(let i=0;i<160000;i++)v.setInt16(44+i*2,Math.sin(i*Math.PI/40)*22000,true);const audio={metadata:{id:crypto.randomUUID(),name:'glow-test.wav',mimeType:'audio/wav',mediaType:'audio',createdAt:Date.now()},blob:new Blob([wav],{type:'audio/wav'})};const shape={...createMediaShape('circle',record.metadata.id),glowIntensity:100,shadow:false,animation:{source:'none',reaction:'none',sensitivity:200,intensity:100}};const p=await m.createProject('Glow 2 lifecycle',{version:1,settings:{audioStudio:{...editorDefaults.audioStudio,enabled:true,destination:'glow',mediaId:audio.metadata.id,markers:[{id:'custom-1',time:2,kind:'custom',confirmed:true,confidence:1}]},glowAutomation:{...glowDefaults,enabled:true,source:'custom',attack:.2,hold:.2,release:.4,curve:'linear',targets:['visualizer','particles','media','composition','bloom']},scene:{layers:[createLayer('circular-spectrum','#aa66ff','bass',64),createLayer('particles','#aa66ff','bass',128)],animationSettings:{speed:1,symmetry:true}}},shapes:[shape],slots:{audio:audio.metadata.id},route:'create'},[record,audio]);return p.id})()`);
 await evaluate('sessionStorage.setItem("respawn-active-project",'+JSON.stringify(id)+');window.__reload=true');await cdp('Page.navigate',{url:'http://127.0.0.1:5198/create'});await wait('!window.__reload && document.querySelector(".library-save-status")?.textContent.includes("Glow 2 lifecycle")');
 await evaluate('document.querySelector(".content .transport button").click()');await wait('!document.querySelector(".shared-audio").paused');await new Promise(r=>setTimeout(r,300));assert.equal(await evaluate('getComputedStyle(document.querySelector(".preview-stage")).filter.split("drop-shadow").length-1'),1,'Maximum composition preserves a single live legacy halo while Glow Automation is zero');await evaluate('document.querySelector(".shared-audio").pause()');
 await evaluate(`window.__shadows=[];const stroke=CanvasRenderingContext2D.prototype.stroke;CanvasRenderingContext2D.prototype.stroke=function(...args){if(this.canvas.matches('.scene-visualizer-canvas'))window.__shadows.push(this.shadowBlur);if(window.__shadows.length>500)window.__shadows.splice(0,250);return stroke.apply(this,args)}`);
 const seek=async time=>{await evaluate(`new Promise((resolve,reject)=>{const a=document.querySelector('.shared-audio'),timeout=setTimeout(()=>reject(new Error('Seek/render timeout')),5000);const done=()=>requestAnimationFrame(()=>requestAnimationFrame(()=>{clearTimeout(timeout);resolve(null)}));if(a.currentTime===${time}&&!a.seeking)done();else{a.addEventListener('seeked',done,{once:true});a.currentTime=${time}}})`)};
 const value=()=>evaluate('Number(document.querySelector("[data-glow-value]").dataset.glowValue)');
 await seek(2.1);assert.ok(Math.abs(await value()-.5)<.02);
 assert.match(await evaluate('getComputedStyle(document.querySelector(".content .media-shape-object")).filter'),/drop-shadow/);
 assert.match(await evaluate('getComputedStyle(document.querySelector(".preview-stage[data-glow-value]")).filter'),/drop-shadow/);
 assert.ok(await evaluate('window.__shadows.some(x=>x>0)'));
 await new Promise(r=>setTimeout(r,150));assert.ok(Math.abs(await value()-.5)<.02,'Pause must hold music-time envelope');
 for(const route of ['concept-art','elements','create']){await navigate(route);await wait('location.pathname==='+JSON.stringify('/'+route));await wait('Boolean(document.querySelector(".preview-stage[data-glow-value]"))');assert.ok(Math.abs(await value()-.5)<.02);assert.equal(await evaluate('document.querySelectorAll("audio.shared-audio").length'),1)}
 await seek(2.5);assert.ok(Math.abs(await value()-.75)<.02);await seek(3);assert.equal(await value(),0);
 await evaluate('window.__shadows=[]');await new Promise(r=>setTimeout(r,80));assert.ok(await evaluate('window.__shadows.length>0 && window.__shadows.every(x=>x===0)'));assert.equal(await evaluate('getComputedStyle(document.querySelector(".content .media-shape-object")).filter'),'none');
 await navigate('audio');await click('Glow Automation');await wait('Boolean(document.querySelector(".glow-curve"))');
 await evaluate(`(()=>{const n=[...document.querySelectorAll('label')].find(n=>n.firstChild.textContent.trim()==='Zoom').querySelector('input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(n,'2');n.dispatchEvent(new Event('input',{bubbles:true}))})()`);await wait('document.querySelector(".glow-curve").width===2400');await evaluate('document.querySelector(".glow-scroll").scrollLeft=100');await wait('Math.abs(document.querySelector(".audio-scroll:not(.glow-scroll)").scrollLeft-100)<2');
 const input=async(label,value)=>evaluate(`(()=>{const n=document.querySelector('input[aria-label='+${JSON.stringify(JSON.stringify(label))}+']');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(n,${JSON.stringify(String(value))});n.dispatchEvent(new Event('input',{bubbles:true}))})()`);
 const select=async(label,value)=>evaluate(`(()=>{const n=document.querySelector('select[aria-label='+${JSON.stringify(JSON.stringify(label))}+']');n.value=${JSON.stringify(value)};n.dispatchEvent(new Event('change',{bubbles:true}))})()`);
 await select('Glow event source','manual');await input('Glow Manual level',1);await wait('Number(document.querySelector(".audio-response-preview").dataset.glowValue)===1');await input('Glow Manual level',0);await wait('Number(document.querySelector(".audio-response-preview").dataset.glowValue)===0');
 await select('Glow event source','custom');await click('Markers');await evaluate('document.querySelector(".audio-markers>div button:last-child").click()');await seek(2.1);assert.equal(await value(),0);
 await click('Add marker at playhead');await seek(2.2);assert.ok(await value()>.4);await evaluate(`(()=>{const n=document.querySelector('input[aria-label="Marker time"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(n,'4');n.dispatchEvent(new Event('input',{bubbles:true}))})()`);await seek(2.2);assert.equal(await value(),0);await seek(4.1);assert.ok(Math.abs(await value()-.5)<.02);
 await click('Glow Automation');await select('Glow event source','frequency');await wait('document.querySelector(".glow-automation").textContent.includes("events in this band")');
 await seek(.12);assert.ok(await value()>0,'Offline real frequency event should drive glow after seek');
 await click('Stop');await wait('document.querySelector(".shared-audio").currentTime===0');await evaluate('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))');assert.equal(await value(),0);
 await navigate('create');await evaluate('document.querySelector(".shared-audio").loop=true;document.querySelector(".shared-audio").currentTime=19.95;document.querySelector(".shared-audio").play()');await wait('document.querySelector(".shared-audio").currentTime<1');await evaluate('document.querySelector(".shared-audio").pause()');
 await wait('document.querySelector(".library-save-status").textContent.includes("Saved")');
 const round=await evaluate(`(async()=>{const m=await import('/src/libraryStore.ts'),b=await import('/src/projectBackup.ts');const p=await m.loadProject(${JSON.stringify(id)});const encoded=b.encodeBackup('Glow2 backup',p.state,await m.loadReferencedMedia(p.state));const decoded=await b.decodeBackup(encoded);if(decoded.state.settings.glowAutomation.frequencyMediaId!==decoded.state.slots.audio)throw new Error('Frequency identity not remapped');const restored=await m.createProject('Glow2 restored',decoded.state,decoded.media);return {restoredId:restored.id,config:p.state.settings.glowAutomation,restoredConfig:decoded.state.settings.glowAutomation}})()`);
 assert.equal(round.config.enabled,true);assert.equal(round.restoredConfig.source,'frequency');assert.ok(round.config.frequencyEvents.length>0);
 await evaluate('window.__glow2Reload=true');await cdp('Page.reload');await wait('!window.__glow2Reload && document.querySelector(".shared-audio")?.duration>0 && document.querySelector(".library-save-status").textContent.includes("Glow 2 lifecycle")');await seek(.12);await wait('Number(document.querySelector("[data-glow-value]").dataset.glowValue)>0');
 await navigate('library');await click('Open',card('Glow2 restored'));await wait('location.pathname==="/create"');await seek(.12);await wait('Number(document.querySelector("[data-glow-value]").dataset.glowValue)>0');
 await evaluate(`(async()=>{window.__glowGpu={draws:0,textures:0};const gc=HTMLCanvasElement.prototype.getContext,seen=new WeakSet();HTMLCanvasElement.prototype.getContext=function(...args){const c=gc.apply(this,args);if(c&&String(args[0]).includes('webgl')&&!seen.has(c)){seen.add(c);for(const name of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced'])if(c[name]){const fn=c[name].bind(c);c[name]=(...args)=>{window.__glowGpu.draws++;return fn(...args)}}const create=c.createTexture.bind(c);c.createTexture=()=>{window.__glowGpu.textures++;return create()}}return c};const {ScheduledBloomEffect}=await import('/src/components/AutomatedBloom.tsx');const p=Object.getPrototypeOf(ScheduledBloomEffect.prototype),update=p.update;window.__bloomUpdates=0;p.update=function(...args){window.__bloomUpdates++;return update.apply(this,args)};const m=await import('/src/libraryStore.ts'),old=await m.loadProject(${JSON.stringify(id)});await m.createProject('Glow2 WebGL',{...old.state,settings:{...old.state.settings,scene3D:true,scene3DMode:'particles',particleCount:1500,glowAutomation:{...old.state.settings.glowAutomation,source:'manual',manual:0,targets:['bloom']}}})})()`);
 const measureGpu=()=>evaluate(`new Promise(resolve=>{const start=performance.now(),draws=window.__glowGpu.draws,textures=window.__glowGpu.textures,updates=window.__bloomUpdates;let frames=0;const tick=now=>{frames++;if(now-start<500){requestAnimationFrame(tick);return}const c=document.querySelector('canvas[data-bloom-gain]');resolve({frames,draws:window.__glowGpu.draws-draws,texturesCreated:window.__glowGpu.textures-textures,bloomUpdates:window.__bloomUpdates-updates,resolution:[c.width,c.height]})};requestAnimationFrame(tick)})`);
 await navigate('library');await click('Refresh');await click('Open',card('Glow2 WebGL'));await wait('location.pathname==="/create"');await evaluate('document.querySelector(".content .transport button").click()');await wait('!document.querySelector(".shared-audio").paused');await evaluate('document.querySelector(".shared-audio").pause()');await wait('Boolean(document.querySelector("canvas[data-bloom-gain=\\"0\\"]"))');await evaluate('window.__bloomUpdates=0');await new Promise(r=>setTimeout(r,120));assert.equal(await evaluate('window.__bloomUpdates'),0,'Bloom blur passes must skip zero intensity');const zeroGpu=await measureGpu();
 await navigate('audio');await click('Glow Automation');await input('Glow Manual level',1);await navigate('create');await wait('Boolean(document.querySelector("canvas[data-bloom-gain=\\"1\\"]"))');await wait('window.__bloomUpdates>0');await new Promise(r=>setTimeout(r,150));const positiveGpu=await measureGpu();assert.ok(positiveGpu.draws/positiveGpu.frames>zeroGpu.draws/zeroGpu.frames);await writeFile(join(downloadDir,'glow2-bloom-passes.json'),JSON.stringify({zero:zeroGpu,positive:positiveGpu},null,2));console.log('WebGL Bloom real update passes: skipped at zero, resumed at positive gain');
 const empty=await evaluate(`(async()=>{const m=await import('/src/libraryStore.ts');return(await m.createProject('Glow2 old defaults',{version:1,settings:{},shapes:[],slots:{},route:'create'})).id})()`);await navigate('library');await click('Refresh');await click('Open',card('Glow2 old defaults'));await wait('location.pathname==="/create"');await wait('document.querySelector(".preview-stage").dataset.glowValue==="0"');
 await navigate('audio');await click('Glow Automation');assert.equal(await evaluate('document.querySelector("input[aria-label=\\"Enable Glow Automation\\"]").checked'),false);
 await cdp('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:false});await wait('document.documentElement.scrollWidth<=innerWidth');await cdp('Emulation.clearDeviceMetricsOverride');
 assert.deepEqual(exceptions,[]);console.log('Glow2 applied Canvas/CSS, pause/seek/loop, routes, marker edit/delete, manual, real frequency, reload, backup remap/restore, old project switch, single player and mobile passed');
}finally{ws.close()}
