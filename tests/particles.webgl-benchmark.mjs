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

const out=process.argv[3]||'before';
try{
 await Promise.all([cdp('Page.enable'),cdp('Runtime.enable'),cdp('DOM.enable'),cdp('Performance.enable')]);
 await cdp('Page.addScriptToEvaluateOnNewDocument',{source:`(()=>{const m=window.__bench={pending:new Set(),callbacks:0,cpu:0,commits:0,long:[],gl:0,textures:0,uploads:[]};const raf=requestAnimationFrame,cancel=cancelAnimationFrame;window.requestAnimationFrame=f=>{let id=raf(t=>{m.pending.delete(id);const a=performance.now();try{f(t)}finally{m.cpu+=performance.now()-a;m.callbacks++}});m.pending.add(id);return id};window.cancelAnimationFrame=id=>{m.pending.delete(id);cancel(id)};window.__REACT_DEVTOOLS_GLOBAL_HOOK__={supportsFiber:true,renderers:new Map(),inject(renderer){this.renderers.set(1,renderer);return 1},onCommitFiberRoot:()=>m.commits++,onCommitFiberUnmount:()=>{}};try{new PerformanceObserver(list=>m.long.push(...list.getEntries().map(x=>x.duration))).observe({entryTypes:['longtask']})}catch{};m.glDrawCalls=0;m.pointVertices=0;m.uploadBytes=0;m.drawCpu=0;m.drawCalls=0;m.arcs=0;for(const method of ['fill','drawImage','stroke']){const fn=CanvasRenderingContext2D.prototype[method];CanvasRenderingContext2D.prototype[method]=function(...args){const start=performance.now();try{return fn.apply(this,args)}finally{m.drawCpu+=performance.now()-start;m.drawCalls++}}};const arc=CanvasRenderingContext2D.prototype.arc;CanvasRenderingContext2D.prototype.arc=function(...args){m.arcs++;return arc.apply(this,args)};const gc=HTMLCanvasElement.prototype.getContext;const seen=new WeakSet();HTMLCanvasElement.prototype.getContext=function(...args){const c=gc.apply(this,args);if(c&&String(args[0]).includes('webgl')&&!seen.has(c)){seen.add(c);m.gl++;for(const method of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){const fn=c[method]?.bind(c);if(fn)c[method]=(...a)=>{m.glDrawCalls++;if(method==='drawArrays'&&a[0]===c.POINTS)m.pointVertices+=a[2];return fn(...a)}};const upload=c.bufferSubData.bind(c);c.bufferSubData=(...a)=>{m.uploadBytes+=a[2]?.byteLength||0;return upload(...a)};const create=c.createTexture.bind(c);c.createTexture=()=>{m.textures++;return create()}}return c}})()`});
 await cdp('Emulation.setDeviceMetricsOverride',{width:1920,height:1080,deviceScaleFactor:2,mobile:false});
 await cdp('Page.navigate',{url:'http://127.0.0.1:5198/create'});await wait('Boolean(document.querySelector(".create-card"))');
 await evaluate('localStorage.setItem("respawn-preview-quality","balanced")');
 const ids=await evaluate(`(async()=>{const m=await import('/src/libraryStore.ts'),{editorDefaults}=await import('/src/projectSnapshot.ts'),{createLayer}=await import('/src/visualizerScene.ts'),{createMediaShape}=await import('/src/mediaShapes.ts');const canvas=document.createElement('canvas');canvas.width=1280;canvas.height=720;const ctx=canvas.getContext('2d');ctx.fillStyle='#6030a0';ctx.fillRect(0,0,1280,720);const image=await new Promise(r=>canvas.toBlob(r,'image/png'));const img={metadata:{id:crypto.randomUUID(),name:'bench.png',mimeType:'image/png',mediaType:'image',createdAt:Date.now()},blob:image};const wav=new ArrayBuffer(44+8000*120*2),d=new DataView(wav);const txt=(s,o)=>[...s].forEach((c,i)=>d.setUint8(o+i,c.charCodeAt(0)));txt('RIFF',0);d.setUint32(4,wav.byteLength-8,true);txt('WAVEfmt ',8);d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,1,true);d.setUint32(24,8000,true);d.setUint32(28,16000,true);d.setUint16(32,2,true);d.setUint16(34,16,true);txt('data',36);d.setUint32(40,wav.byteLength-44,true);for(let i=0;i<960000;i++)d.setInt16(44+i*2,Math.sin(i*Math.PI/40)*12000*(.5+.5*Math.sin(i/4000)),true);const audio={metadata:{id:crypto.randomUUID(),name:'benchmark.wav',mimeType:'audio/wav',mediaType:'audio',createdAt:Date.now()},blob:new Blob([wav],{type:'audio/wav'})};await m.putMedia(img);await m.putMedia(audio);const ids={};for(const complex of [0,32,128,512]){const settings=structuredClone(editorDefaults);settings.audioStudio={...settings.audioStudio,mediaId:audio.metadata.id,enabled:false};settings.scene.layers=[];settings.scene3D=true;settings.scene3DMode='particles';settings.particleCount=complex===0?45000:complex===32?5000:complex===128?15000:45000;for(const k of Object.keys(settings.effects))settings.effects[k]=false;settings.effects.audio=true;settings.effects.glow=false;settings.effects.neon=true;settings.effects.particles=!!complex;for(const e of Object.values(settings.concertStageSettings.effects))e.enabled=false;settings.concertStageSettings.composition.ringEnabled=false;const shapes=[];const p=await m.createProject('Benchmark '+complex,{version:1,settings,slots:{audio:audio.metadata.id,background:img.metadata.id},shapes,route:'create'});ids[String(complex)]=p.id}return ids})()`);
 const rows=[];
 for(const complex of [0,32,128,512]){
  await evaluate(`sessionStorage.setItem('respawn-active-project',${JSON.stringify(ids[String(complex)])})`);
  await cdp('Page.navigate',{url:'http://127.0.0.1:5198/create'});await wait('document.querySelector(".library-save-status")?.innerText.includes("Saved")');
  await wait('document.querySelector(".shared-audio")?.duration>0');await evaluate('document.querySelector(".content .transport button").click()');await wait('!document.querySelector(".shared-audio").paused');await evaluate('document.querySelector(".shared-audio").pause()');
  for(const route of ['create'])for(const fullscreen of [false,true])for(const playing of [false,true]){
   await evaluate('document.querySelectorAll(".benchmark-expanded").forEach(n=>n.classList.remove("benchmark-expanded"))');if(await evaluate('!!document.fullscreenElement'))await evaluate('document.exitFullscreen()');
   await navigate(route);await wait(`location.pathname==='/${route}'`);
   const selector=route==='concept-art'?'.concept-art:not([hidden]) .preview-screen':'.content:not([hidden]) .preview-screen';
   if(fullscreen)await evaluate(`(async()=>{const screen=document.querySelector(${JSON.stringify(selector)});await screen.requestFullscreen().catch(()=>{});if(!document.fullscreenElement){if(!document.getElementById('benchmark-style')){const style=document.createElement('style');style.id='benchmark-style';style.textContent='body .preview-screen.benchmark-expanded{position:fixed;inset:0;z-index:999999;background:#050507;display:grid;place-items:center}body .preview-screen.benchmark-expanded .preview-stage{width:100vw!important;height:56.25vw!important;max-width:100vw!important;max-height:100vh!important;aspect-ratio:16/9;margin:0}';document.head.append(style)}screen.classList.add('benchmark-expanded')}})()`);
   await evaluate(`(()=>{const a=document.querySelector('.shared-audio');if(${playing}){if(a.paused){const root=document.querySelector(${JSON.stringify(route==='concept-art'?'.concept-art':'.content:not([hidden])')});root.querySelector('.transport button').click()}}else a.pause()})()`);
   await new Promise(r=>setTimeout(r,200));
   const metricsBefore=await cdp('Performance.getMetrics');
   const row=await evaluate(`new Promise(resolve=>{const b=window.__bench,base={cpu:b.cpu,commits:b.commits,callbacks:b.callbacks,drawCpu:b.drawCpu,drawCalls:b.drawCalls,arcs:b.arcs,glDrawCalls:b.glDrawCalls,pointVertices:b.pointVertices,uploadBytes:b.uploadBytes},times=[];b.long=[];let previous=performance.now(),start=previous;const tick=now=>{times.push(now-previous);previous=now;if(now-start<1000){requestAnimationFrame(tick);return}times.sort((a,b)=>a-b);resolve({fps:times.length*1000/(now-start),frameMean:(now-start)/times.length,p95:times[Math.floor(times.length*.95)],p99:times[Math.floor(times.length*.99)],rafPending:b.pending.size,rafCallbacks:b.callbacks-base.callbacks,rafCpu:b.cpu-base.cpu,drawCpu:b.drawCpu-base.drawCpu,drawCalls:b.drawCalls-base.drawCalls,arcCalls:b.arcs-base.arcs,glDrawCalls:b.glDrawCalls-base.glDrawCalls,pointVertices:b.pointVertices-base.pointVertices,uploadBytes:b.uploadBytes-base.uploadBytes,reactCommits:b.commits-base.commits,longTasks:b.long.slice(),canvas:[...document.querySelectorAll('canvas')].map(c=>({w:c.width,h:c.height,cssW:c.getBoundingClientRect().width,visible:!!c.getClientRects().length&&!!c.closest('[hidden]')===false})),webglCreated:b.gl,texturesCreated:b.textures,heap:performance.memory?.usedJSHeapSize,fullscreen:!!document.fullscreenElement,filter:document.querySelector(${JSON.stringify(route==='concept-art'?'.concept-art .preview-stage':'.content .preview-stage')})?.style.filter})};requestAnimationFrame(tick)})`);
   const end=await cdp('Performance.getMetrics');const mb=Object.fromEntries(metricsBefore.metrics.map(x=>[x.name,x.value])),me=Object.fromEntries(end.metrics.map(x=>[x.name,x.value]));Object.assign(row,{route,complex,playing,requestedFullscreen:fullscreen,scriptMs:(me.ScriptDuration-mb.ScriptDuration)*1000,taskMs:(me.TaskDuration-mb.TaskDuration)*1000,layoutMs:(me.LayoutDuration-mb.LayoutDuration)*1000});rows.push(row);console.log(out,route,complex,fullscreen,playing,row.fps.toFixed(1),row.p95.toFixed(1));
  }
 }
 await writeFile(join(downloadDir,out+'.json'),JSON.stringify({userAgent:await evaluate('navigator.userAgent'),viewport:'1920x1080 DPR2',rows},null,2));
}finally{ws.close()}






