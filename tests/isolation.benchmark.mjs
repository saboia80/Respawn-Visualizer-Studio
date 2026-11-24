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

const out=process.argv[3]||'before';const mechanism=process.argv[4]||'all';
const mappingCount=Number(process.argv[5]||0);const glowEnabled=process.argv[6]!=='off';const particleCount=Number(process.argv[7]||512);const glowScope=process.argv[8]||'global';
let instrumentationId;
try{
 await Promise.all([cdp('Page.enable'),cdp('Runtime.enable'),cdp('DOM.enable'),cdp('Performance.enable')]);
 instrumentationId=(await cdp('Page.addScriptToEvaluateOnNewDocument',{source:`(()=>{try{const token=${JSON.stringify(out+'-'+mappingCount+'-'+Date.now())};if(sessionStorage.getItem('multi-benchmark-session')!==token){sessionStorage.removeItem('respawn-active-project');sessionStorage.setItem('multi-benchmark-session',token)}}catch{};const m=window.__bench={pending:new Set(),callbacks:0,cpu:0,commits:0,long:[],gl:0,textures:0,uploads:[]};const raf=requestAnimationFrame,cancel=cancelAnimationFrame;window.requestAnimationFrame=f=>{let id=raf(t=>{m.pending.delete(id);const a=performance.now();try{f(t)}finally{m.cpu+=performance.now()-a;m.callbacks++}});m.pending.add(id);return id};window.cancelAnimationFrame=id=>{m.pending.delete(id);cancel(id)};window.__REACT_DEVTOOLS_GLOBAL_HOOK__={supportsFiber:true,renderers:new Map(),inject(renderer){this.renderers.set(1,renderer);return 1},onCommitFiberRoot:()=>m.commits++,onCommitFiberUnmount:()=>{}};try{new PerformanceObserver(list=>m.long.push(...list.getEntries().map(x=>x.duration))).observe({entryTypes:['longtask']})}catch{};m.nativeByte=0;m.nativeFloat=0;m.nativeTime=0;m.maxReads=0;const nodeIds=new WeakMap();let nextNode=0,lastEpoch=null,counts={};for(const [method,counter] of [['getByteFrequencyData','nativeByte'],['getFloatFrequencyData','nativeFloat'],['getFloatTimeDomainData','nativeTime']]){const fn=AnalyserNode.prototype[method];AnalyserNode.prototype[method]=function(...args){m[counter]++;const t=document.timeline.currentTime;if(t!==lastEpoch){lastEpoch=t;counts={}}if(!nodeIds.has(this))nodeIds.set(this,++nextNode);const key=nodeIds.get(this)+'/'+method;counts[key]=(counts[key]||0)+1;m.maxReads=Math.max(m.maxReads,counts[key]);return fn.apply(this,args)}}m.shadowed=0;m.drawCpu=0;m.drawCalls=0;m.arcs=0;for(const method of ['fill','drawImage','stroke']){const fn=CanvasRenderingContext2D.prototype[method];CanvasRenderingContext2D.prototype[method]=function(...args){const start=performance.now();if(this.shadowBlur>0)m.shadowed++;try{return fn.apply(this,args)}finally{m.drawCpu+=performance.now()-start;m.drawCalls++}}};const arc=CanvasRenderingContext2D.prototype.arc;CanvasRenderingContext2D.prototype.arc=function(...args){m.arcs++;return arc.apply(this,args)};const shadow=Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype,'shadowBlur');Object.defineProperty(CanvasRenderingContext2D.prototype,'shadowBlur',{get:shadow.get,set(value){return shadow.set.call(this,window.__glowLevel===undefined?value:value*window.__glowLevel)}});const gc=HTMLCanvasElement.prototype.getContext;const seen=new WeakSet();HTMLCanvasElement.prototype.getContext=function(...args){const c=gc.apply(this,args);if(c&&String(args[0]).includes('webgl')&&!seen.has(c)){seen.add(c);m.gl++;const create=c.createTexture.bind(c);c.createTexture=()=>{m.textures++;return create()}}return c}})()`})).identifier;
 await cdp('Emulation.setDeviceMetricsOverride',{width:1920,height:1080,deviceScaleFactor:2,mobile:false});
 await evaluate('window.__multiNavigating=true');await cdp('Page.navigate',{url:'http://127.0.0.1:5198/create'});await wait('!window.__multiNavigating && Boolean(document.querySelector(".create-card"))');
 await evaluate('localStorage.setItem("respawn-preview-quality","balanced")');
 const ids=await evaluate(`(async()=>{const m=await import('/src/libraryStore.ts'),{editorDefaults}=await import('/src/projectSnapshot.ts'),{createLayer}=await import('/src/visualizerScene.ts'),{createMediaShape}=await import('/src/mediaShapes.ts');const canvas=document.createElement('canvas');canvas.width=1280;canvas.height=720;const ctx=canvas.getContext('2d');ctx.fillStyle='#6030a0';ctx.fillRect(0,0,1280,720);const image=await new Promise(r=>canvas.toBlob(r,'image/png'));const img={metadata:{id:crypto.randomUUID(),name:'bench.png',mimeType:'image/png',mediaType:'image',createdAt:Date.now()},blob:image};const wav=new ArrayBuffer(44+8000*120*2),d=new DataView(wav);const txt=(s,o)=>[...s].forEach((c,i)=>d.setUint8(o+i,c.charCodeAt(0)));txt('RIFF',0);d.setUint32(4,wav.byteLength-8,true);txt('WAVEfmt ',8);d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,1,true);d.setUint32(24,8000,true);d.setUint32(28,16000,true);d.setUint16(32,2,true);d.setUint16(34,16,true);txt('data',36);d.setUint32(40,wav.byteLength-44,true);for(let i=0;i<960000;i++)d.setInt16(44+i*2,Math.sin(i*Math.PI/40)*12000*(.5+.5*Math.sin(i/4000)),true);const audio={metadata:{id:crypto.randomUUID(),name:'benchmark.wav',mimeType:'audio/wav',mediaType:'audio',createdAt:Date.now()},blob:new Blob([wav],{type:'audio/wav'})};await m.putMedia(img);await m.putMedia(audio);const ids={};for(const complex of [100]){const settings=structuredClone(editorDefaults);const mechanism=${JSON.stringify(mechanism)};
for(const k of Object.keys(settings.effects))settings.effects[k]=false;settings.effects.audio=true;settings.effects.neon=true;settings.effects.glow=complex>0;settings.effects.particles=true;
settings.scene.layers=['particles','pm','pc','pb','all','all2d'].includes(mechanism)?[createLayer('particles','#c977ff','all',${particleCount})]:[];
settings.concertStageSettings.composition.ringEnabled=(mechanism==='all'||mechanism==='all2d');settings.concertStageSettings.intensity=100;
for(const e of Object.values(settings.concertStageSettings.effects))e.enabled=false;
if(mechanism==='ring'&&complex===0){settings.concertStageSettings.composition.ringEnabled=true;settings.concertStageSettings.intensity=100}
settings.glowAutomation={...settings.glowAutomation,enabled:${glowEnabled},source:'manual',manual:1,peak:1,base:0,targets:['visualizer','particles','media','composition','bloom']};
settings.audioStudio={...settings.audioStudio,mediaId:audio.metadata.id,enabled:false,bpm:120,source:'bass',destination:'glow',max:1+complex/50};
if(['bloom','pb','mb','cb','all'].includes(mechanism)){settings.scene3D=true;settings.scene3DMode='particles';settings.particleCount=15000}
const shapes=Array.from({length:4},(_,i)=>({...createMediaShape('circle',img.metadata.id),x:20+i*20,width:18,height:30,glowIntensity:(['media','pm','mc','mb','all','all2d'].includes(mechanism))?complex:0,blur:0,shadow:false}));
;
if(!settings.scene3D)settings.scene.layers.push(createLayer('circular-spectrum','#a969ff','bass',64));
settings.glowAutomation.scope=${JSON.stringify(glowScope)};settings.glowAutomation.layerId=settings.scene.layers.find(l=>l.type==='particles').id;settings.glowAutomation.shapeId=shapes[0].id;
const sources=['bass','rms','treble','mid','sub','lowmid','highmid','custom','grid','beat','drop'];
const targets=settings.scene3D?['composition.brightness','media.opacity','media.glow','composition.glow']:['composition.brightness','particles.glow','visualizer.intensity','visualizer.scale','media.opacity','media.glow','composition.glow'];
settings.multiReactivity={version:1,bindings:Array.from({length:${mappingCount}},(_,i)=>({id:'bench-'+i,enabled:true,source:sources[i%sources.length],target:targets[i%targets.length],sensitivity:1,threshold:.05,min:1,max:1.15,attack:.03,release:.3,invert:false,combine:'max',shapeId:targets[i%targets.length].startsWith('media.')?shapes[0].id:'',legacy:false,layerId:targets[i%targets.length].startsWith('visualizer.')?settings.scene.layers.find(l=>l.type!=='particles').id:targets[i%targets.length].startsWith('particles.')?settings.scene.layers.find(l=>l.type==='particles').id:''}))};
const p=await m.createProject('Benchmark '+complex,{version:1,settings,slots:{audio:audio.metadata.id,background:img.metadata.id},shapes,route:'create'});ids[String(complex)]=p.id}return ids})()`);
 const rows=[];
 for(const complex of [100]){
  await evaluate(`sessionStorage.setItem('respawn-active-project',${JSON.stringify(ids[String(complex)])})`);
  await evaluate('window.__multiNavigating=true');await cdp('Page.navigate',{url:'http://127.0.0.1:5198/create'});await wait('!window.__multiNavigating && document.querySelector(".library-save-status")?.innerText.includes("Saved") && document.querySelector(".shared-audio").duration>0');
  for(const route of ['concept-art'])for(const fullscreen of [false,true])for(const playing of [false,true]){
   await evaluate('document.querySelectorAll(".benchmark-expanded").forEach(n=>n.classList.remove("benchmark-expanded"))');if(await evaluate('!!document.fullscreenElement'))await evaluate('document.exitFullscreen()');
   await navigate(route);await wait(`location.pathname==='/${route}'`);
   await evaluate(`(()=>{const a=document.querySelector('.shared-audio');if(a.paused)document.querySelector(${JSON.stringify(route==='concept-art'?'.concept-art .transport button':'.content .transport button')}).click()})()`);await wait('!document.querySelector(".shared-audio").paused');await evaluate('document.querySelector(".shared-audio").pause()');await new Promise(r=>setTimeout(r,150));
   const selector=route==='concept-art'?'.concept-art:not([hidden]) .preview-screen':'.content:not([hidden]) .preview-screen';
   if(fullscreen)await evaluate(`(async()=>{const screen=document.querySelector(${JSON.stringify(selector)});await screen.requestFullscreen().catch(()=>{});if(!document.fullscreenElement){if(!document.getElementById('benchmark-style')){const style=document.createElement('style');style.id='benchmark-style';style.textContent='body .preview-screen.benchmark-expanded{position:fixed;inset:0;z-index:999999;background:#050507;display:grid;place-items:center}body .preview-screen.benchmark-expanded .preview-stage{width:100vw!important;height:56.25vw!important;max-width:100vw!important;max-height:100vh!important;aspect-ratio:16/9;margin:0}';document.head.append(style)}screen.classList.add('benchmark-expanded')}})()`);
   await evaluate(`(()=>{const a=document.querySelector('.shared-audio');if(${playing}){if(a.paused){const root=document.querySelector(${JSON.stringify(route==='concept-art'?'.concept-art':'.content:not([hidden])')});root.querySelector('.transport button').click()}}else a.pause()})()`);
   await evaluate('window.__glowLevel='+complex/100);await new Promise(r=>setTimeout(r,600));
   await evaluate(`(async()=>{const path=performance.getEntriesByType('resource').find(x=>x.name.includes('/src/multiReactivity.ts'));if(path){const m=await import(path.name);window.__multiBenchmark=m.multiRuntime;window.__multiBenchmark.measure=true}})()`);
   const warmup=await evaluate(`new Promise(resolve=>{let frames=0;const start=performance.now();const tick=now=>{frames++;if(frames>=30||now-start>8000){resolve({frames,ms:now-start});return}requestAnimationFrame(tick)};requestAnimationFrame(tick)})`);
   const metricsBefore=await cdp('Performance.getMetrics');
   const row=await evaluate(`new Promise(resolve=>{const e=window.__multiBenchmark,eb={frames:e?.frames||0,cpu:e?.updateMs||0,fft:e?.fftReads||0,time:e?.timeReads||0};const b=window.__bench;b.maxReads=0;const base={cpu:b.cpu,commits:b.commits,callbacks:b.callbacks,drawCpu:b.drawCpu,drawCalls:b.drawCalls,arcs:b.arcs,shadowed:b.shadowed,nb:b.nativeByte,nf:b.nativeFloat,nt:b.nativeTime},times=[];b.long=[];let previous=performance.now(),start=previous;const tick=now=>{times.push(now-previous);previous=now;if(now-start<3000){requestAnimationFrame(tick);return}times.sort((a,b)=>a-b);resolve({engineFrames:(e?.frames||0)-eb.frames,engineMs:(e?.updateMs||0)-eb.cpu,engineFftReads:(e?.fftReads||0)-eb.fft,engineTimeReads:(e?.timeReads||0)-eb.time,nativeByte:b.nativeByte-base.nb,nativeFloat:b.nativeFloat-base.nf,nativeTime:b.nativeTime-base.nt,maxReadsPerNodeMethodFrame:b.maxReads,fps:times.length*1000/(now-start),frameMean:(now-start)/times.length,p95:times[Math.floor(times.length*.95)],p99:times[Math.floor(times.length*.99)],rafPending:b.pending.size,rafCallbacks:b.callbacks-base.callbacks,rafCpu:b.cpu-base.cpu,drawCpu:b.drawCpu-base.drawCpu,drawCalls:b.drawCalls-base.drawCalls,arcCalls:b.arcs-base.arcs,shadowed:b.shadowed-base.shadowed,reactCommits:b.commits-base.commits,longTasks:b.long.slice(),canvas:[...document.querySelectorAll('canvas')].map(c=>({w:c.width,h:c.height,cssW:c.getBoundingClientRect().width,visible:!!c.getClientRects().length&&!!c.closest('[hidden]')===false})),webglCreated:b.gl,texturesCreated:b.textures,heap:performance.memory?.usedJSHeapSize,fullscreen:!!document.fullscreenElement,filter:document.querySelector(${JSON.stringify(route==='concept-art'?'.concept-art .preview-stage':'.content .preview-stage')})?.style.filter})};requestAnimationFrame(tick)})`);
   const end=await cdp('Performance.getMetrics');const mb=Object.fromEntries(metricsBefore.metrics.map(x=>[x.name,x.value])),me=Object.fromEntries(end.metrics.map(x=>[x.name,x.value]));Object.assign(row,{warmup,mappingCount,particleCount,glowScope,mechanism,route,complex,playing,glowEnabled,requestedFullscreen:fullscreen,scriptMs:(me.ScriptDuration-mb.ScriptDuration)*1000,taskMs:(me.TaskDuration-mb.TaskDuration)*1000,layoutMs:(me.LayoutDuration-mb.LayoutDuration)*1000});rows.push(row);console.log(out,mechanism,route,complex,fullscreen,playing,row.fps.toFixed(1),row.p95.toFixed(1));
  }
 }
 await writeFile(join(downloadDir,out+'-'+mechanism+'-'+mappingCount+'.json'),JSON.stringify({userAgent:await evaluate('navigator.userAgent'),viewport:'1920x1080 DPR2',rows},null,2));
}finally{if(instrumentationId)await cdp('Page.removeScriptToEvaluateOnNewDocument',{identifier:instrumentationId});ws.close()}





