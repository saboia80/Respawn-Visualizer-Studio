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
 instrument=(await cdp('Page.addScriptToEvaluateOnNewDocument',{source:`window.__playbackContexts=0;const AC=AudioContext;window.AudioContext=class extends AC{constructor(...a){super(...a);window.__playbackContexts++}};window.__glowStrokes={};const stroke=CanvasRenderingContext2D.prototype.stroke;CanvasRenderingContext2D.prototype.stroke=function(...a){if(this.canvas.matches('.scene-visualizer-canvas'))window.__glowStrokes[this.strokeStyle]=this.shadowBlur;return stroke.apply(this,a)}`})).identifier;
 await cdp('Page.navigate',{url:'http://127.0.0.1:5198/create'});await wait('Boolean(document.querySelector(".create-card"))');
  const id=await evaluate(`(async()=>{const m=await import('/src/libraryStore.ts'),{createMediaShape}=await import('/src/mediaShapes.ts'),{editorDefaults}=await import('/src/projectSnapshot.ts'),{glowDefaults}=await import('/src/glowAutomation.ts'),{createLayer}=await import('/src/visualizerScene.ts');const c=document.createElement('canvas');c.width=256;c.height=256;c.getContext('2d').fillRect(0,0,256,256);const blob=await new Promise(r=>c.toBlob(r,'image/png'));const record={metadata:{id:crypto.randomUUID(),name:'glow-fixture.png',mimeType:'image/png',mediaType:'image',createdAt:Date.now()},blob};const wav=new ArrayBuffer(320044),v=new DataView(wav);const text=(s,o)=>[...s].forEach((x,i)=>v.setUint8(o+i,x.charCodeAt(0)));text('RIFF',0);v.setUint32(4,320036,true);text('WAVEfmt ',8);v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,8000,true);v.setUint32(28,16000,true);v.setUint16(32,2,true);v.setUint16(34,16,true);text('data',36);v.setUint32(40,320000,true);for(let i=0;i<160000;i++)v.setInt16(44+i*2,Math.sin(i*Math.PI/40)*12000+Math.sin(i*Math.PI/2)*8000,true);const audio={metadata:{id:crypto.randomUUID(),name:'glow-test.wav',mimeType:'audio/wav',mediaType:'audio',createdAt:Date.now()},blob:new Blob([wav],{type:'audio/wav'})};const shape={...createMediaShape('circle',record.metadata.id),glowIntensity:100,shadow:false,animation:{source:'none',reaction:'none',sensitivity:200,intensity:100}};const {createBinding}=await import('/src/multiReactivity.ts');const bind=(id,source,target,min=1,max=2,shapeId='')=>({...createBinding(id),source,target,min,max,shapeId,threshold:0,sensitivity:2,attack:.2,release:.4});const event=(id,target,min=1,max=2,shapeId='')=>({...bind(id,'custom',target,min,max,shapeId),sensitivity:1});const bindings=[bind('brightness','bass','composition.brightness'),bind('particle-glow','rms','particles.glow',0,2),event('scale','visualizer.scale'),event('media-opacity','media.opacity',1,2,shape.id),event('media-glow','media.glow',0,2,shape.id),event('lasers','concert.lasers',0,2)];const p=await m.createProject('Multi lifecycle',{version:1,settings:{audioStudio:{...editorDefaults.audioStudio,mediaId:audio.metadata.id,markers:[{id:'custom-1',time:2,kind:'custom',confirmed:true,confidence:1}],bpm:120},multiReactivity:{version:1,bindings},scene:{layers:[createLayer('circular-spectrum','#aa66ff','bass',64),createLayer('particles','#aa66ff','bass',128)],animationSettings:{speed:1,symmetry:true}},concertStageSettings:{...editorDefaults.concertStageSettings,effects:{lasers:editorDefaults.concertStageSettings.effects.lasers,smoke:{...editorDefaults.concertStageSettings.effects.smoke,enabled:false},fire:{...editorDefaults.concertStageSettings.effects.fire,enabled:false}}}},shapes:[{...shape,opacity:50}],slots:{audio:audio.metadata.id},route:'create'},[record,audio]);return p.id})()`);


 const fixture=await evaluate(`(async()=>{const m=await import('/src/libraryStore.ts'),{createLayer}=await import('/src/visualizerScene.ts'),{createMediaShape}=await import('/src/mediaShapes.ts');const old=await m.loadProject(${JSON.stringify(id)}),a={...createLayer('circular-spectrum','#ff77dd','bass',64),name:'Glow A',position:{x:25,y:50},size:{width:25,height:25}},b={...createLayer('spectrum-bars','#77ddff','bass',64),name:'Glow B',staticGlow:false,position:{x:75,y:50},size:{width:25,height:25}},p={...createLayer('particles','#aaaaee','all',512),name:'Glow P'},one={...old.state.shapes[0],name:'Shape A',x:30,glowIntensity:0,shadow:true,blur:3,borderWidth:3},two={...createMediaShape('circle',one.assetId),name:'Shape B',x:70,glowIntensity:0,shadow:false,borderWidth:3};const state={...old.state,shapes:[one,two],settings:{...old.state.settings,audioStudio:{...old.state.settings.audioStudio,bpm:90,offset:.17,markers:[{id:'beat-1',kind:'beat',time:1,confirmed:true,confidence:.9},{id:'drop-1',kind:'drop',time:3,confirmed:true,confidence:.9},{id:'custom-1',kind:'custom',time:2,confirmed:true,confidence:1}]},effects:{...old.state.settings.effects,reflection:false,camera:false},multiReactivity:{version:1,bindings:[]},scene:{...old.state.settings.scene,layers:[a,b]},glowAutomation:{...old.state.settings.glowAutomation,enabled:true,scope:'layer',layerId:a.id,source:'custom',attack:.2,hold:.2,release:.4,peak:1,base:0,curve:'linear',targets:['visualizer','particles','media','composition','bloom']}}};const q=await m.createProject('Targeted Glow',state);return {id:q.id,a:a.id,b:b.id,p:p.id,one:one.id,two:two.id}})()`);
 await evaluate(`sessionStorage.setItem('respawn-active-project',${JSON.stringify(fixture.id)});window.__targetedReload=true`);await cdp('Page.navigate',{url:'http://127.0.0.1:5198/create'});await wait('!window.__targetedReload&&document.querySelector(".shared-audio").duration>0&&document.querySelector(".library-save-status").textContent.includes("Targeted Glow")');
 await evaluate('document.querySelector(".content .transport button").click()');await wait('window.__playbackContexts===1&&!document.querySelector(".shared-audio").paused');await evaluate('document.querySelector(".content .transport button").click()');await wait('document.querySelector(".shared-audio").paused');await new Promise(r=>setTimeout(r,350));
 const seek=async time=>{await evaluate(`new Promise((resolve,reject)=>{const a=document.querySelector('.shared-audio'),timer=setTimeout(()=>reject(Error('seek timeout')),5000),done=()=>requestAnimationFrame(()=>requestAnimationFrame(()=>{clearTimeout(timer);resolve(null)}));if(a.currentTime===${time}&&!a.seeking)done();else{a.addEventListener('seeked',done,{once:true});a.currentTime=${time}}})`)};
 const input=async(selector,value,event='input')=>evaluate(`(()=>{const n=document.querySelector(${JSON.stringify(selector)});Object.getOwnPropertyDescriptor(${event==='change'?'HTMLSelectElement':'HTMLInputElement'}.prototype,'value').set.call(n,${JSON.stringify(String(value))});n.dispatchEvent(new Event(${JSON.stringify(event)},{bubbles:true}))})()`);
 const glow=async()=>{await navigate('audio');await click('Glow Automation');await wait('document.querySelector("[data-glow-target-status]")')};
 const object=id=>'document.querySelector('+JSON.stringify('.content .media-shape-object[data-shape-id="'+id+'"]')+')';
 const mediaGain=id=>evaluate(object(id)+'.style.getPropertyValue("--automation-media-gain")').then(Number);
 const show=async()=>{await navigate('create');await wait('Boolean(document.querySelector(".scene-visualizer-canvas"))');await seek(2.1)};
 await seek(2.1);await wait('window.__glowStrokes["#ff77dd"]>0');const first=await evaluate('({...window.__glowStrokes})');assert.equal(await evaluate('getComputedStyle(document.querySelector(".preview-stage")).filter'),'none');assert.equal(await mediaGain(fixture.one),1);assert.equal(await mediaGain(fixture.two),1);


 // A legacy preview must not remain globally active after leaving its own tab.
 await glow();await click('Advanced');await input('[aria-label="Visual destination"]','glow','change');await input('[aria-label="Temporary visual test"]',.8);await wait('getComputedStyle(document.querySelector(".audio-response-preview")).filter.includes("drop-shadow")');await click('Glow Automation');await wait('getComputedStyle(document.querySelector(".audio-response-preview")).filter==="none"');await navigate('create');await wait('getComputedStyle(document.querySelector(".preview-stage")).filter==="none"');
 // Explicitly disable static halos on both Canvas controls, leaving the original master enabled.
 await click('Audio Routing','document.querySelector(".routing-dock")');
 for(const layerId of [fixture.a,fixture.b]){await input('[aria-label="Routing object"]','layer:'+layerId,'change');await evaluate(`(()=>{const n=document.querySelector('[aria-label="Routing static glow"]');if(n.checked)n.click()})()`)}
 await click('Close Audio Routing','document.querySelector(".routing-dock")');await seek(2.1);await wait('window.__glowStrokes["#77ddff"]===0');assert.ok(await evaluate('window.__glowStrokes["#ff77dd"]>0'));
 await glow();await wait('document.querySelector(".audio-studio [role=status]").textContent.includes("Analysis ready")');
 const sourceSamples={};
 for(const [source,time] of [['beat',1.1],['drop',3.1],['custom',2.1],['grid',.27]]){await input('[aria-label="Glow event source"]',source,'change');await navigate('create');await seek(time);await wait('window.__glowStrokes["#ff77dd"]>0&&window.__glowStrokes["#77ddff"]===0');sourceSamples[source]=await evaluate('({...window.__glowStrokes})');await glow();assert.equal(await evaluate(`document.querySelector('[aria-label="Glow target object"]').value`),fixture.a)}
 await input('[aria-label="Glow event source"]','custom','change');await navigate('create');await seek(1.1);await wait('window.__glowStrokes["#ff77dd"]===0&&window.__glowStrokes["#77ddff"]===0');
 await glow();await click('Test Glow Isolation');await navigate('create');await wait('window.__glowStrokes["#ff77dd"]>18&&window.__glowStrokes["#77ddff"]===0');assert.equal(await evaluate('getComputedStyle(document.querySelector(".preview-stage")).filter'),'none');await glow();await click('End Glow Test');await navigate('create');await wait('window.__glowStrokes["#ff77dd"]===0&&window.__glowStrokes["#77ddff"]===0');
 await wait('document.querySelector(".library-save-status").textContent.includes("Saved")');const flags=await evaluate(`(async()=>{const m=await import('/src/libraryStore.ts'),b=await import('/src/projectBackup.ts'),p=await m.loadProject(${JSON.stringify(fixture.id)}),d=await b.decodeBackup(b.encodeBackup('Isolated flags',p.state,await m.loadReferencedMedia(p.state)));return d.state.settings.scene.layers.filter(l=>l.type!=='particles').map(l=>l.staticGlow)})()`);assert.deepEqual(flags,[false,false]);
 await click('Audio Routing','document.querySelector(".routing-dock")');for(const layerId of [fixture.a,fixture.b]){await input('[aria-label="Routing object"]','layer:'+layerId,'change');await evaluate(`(()=>{const n=document.querySelector('[aria-label="Routing static glow"]');if(!n.checked)n.click()})()`)}await click('Close Audio Routing','document.querySelector(".routing-dock")');await seek(2.1);
 await glow();assert.equal(await evaluate('document.querySelector("[aria-label=\\"Glow Target Scope\\"]").value'),'layer');await input('[aria-label="Glow target object"]',fixture.b,'change');await show();const second=await evaluate('({...window.__glowStrokes})');assert.ok(second['#ff77dd']>first['#ff77dd']);assert.ok(second['#77ddff']>first['#77ddff']);
 // Shared selection: selecting a layer in Routing sets the same ID in Glow on explicit action.
 await click('Audio Routing','document.querySelector(".routing-dock")');await input('[aria-label="Routing object"]','layer:'+fixture.a,'change');await input('[aria-label="Routing object name"]','Glow A renamed');await click('Close Audio Routing','document.querySelector(".routing-dock")');await glow();await click('Use Audio Routing selection');await wait('document.querySelector("[data-glow-connection]").textContent.includes("Glow A renamed")');assert.equal(await evaluate('document.querySelector("[aria-label=\\"Glow target object\\"]").value'),fixture.a);
 // Delete preserves ID; reconnection and hide use the real editor controls.
 await show();await evaluate(`document.querySelector('[aria-label="Remover elemento circular-spectrum"]').click()`);await glow();await wait('document.querySelector("[data-glow-target-status]").textContent.includes("Object missing")');assert.equal(await evaluate('document.querySelector("[aria-label=\\"Glow target object\\"]").value'),fixture.a);
 await wait('document.querySelector(".library-save-status").textContent.includes("Saved")');const missing=await evaluate(`(async()=>{const m=await import('/src/libraryStore.ts'),b=await import('/src/projectBackup.ts'),p=await m.loadProject(${JSON.stringify(fixture.id)}),d=await b.decodeBackup(b.encodeBackup('Missing glow',p.state,await m.loadReferencedMedia(p.state)));return d.state.settings.glowAutomation})()`);assert.equal(missing.layerId,fixture.a);
 await input('[aria-label="Glow target object"]',fixture.b,'change');await show();await click('Audio Routing','document.querySelector(".routing-dock")');await input('[aria-label="Routing object"]','layer:'+fixture.b,'change');await evaluate(`document.querySelector('[aria-label="Routing object visible"]').click()`);await click('Close Audio Routing','document.querySelector(".routing-dock")');await glow();await wait('document.querySelector("[data-glow-target-status]").textContent.includes("Object hidden")');await show();await click('Audio Routing','document.querySelector(".routing-dock")');await evaluate(`document.querySelector('[aria-label="Routing object visible"]').click()`);await click('Close Audio Routing','document.querySelector(".routing-dock")');

 // Enable the selected media's existing halo only when beginning the media experiment.
 await navigate('elements');await evaluate(`Array.from(document.querySelectorAll('.media-layer-row')).find(n=>n.textContent.includes('Shape A')).querySelector('.media-layer-select').click()`);await evaluate(`(()=>{const n=[...document.querySelectorAll('.media-inspector .media-range')].find(l=>l.querySelector('span').firstChild.textContent==='Glow').querySelector('input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(n,'100');n.dispatchEvent(new Event('input',{bubbles:true}))})()`);
 // Media scope ignores checked global categories and preserves artistic blur/shadow.
 await glow();await input('[aria-label="Glow Target Scope"]','media','change');await input('[aria-label="Glow target object"]',fixture.one,'change');await show();await until(async()=>Math.abs(await mediaGain(fixture.one)-.5)<.01,'selected shape gain');assert.equal(await mediaGain(fixture.two),1);assert.equal(await evaluate('getComputedStyle(document.querySelector(".preview-stage")).filter'),'none');assert.match(await evaluate('getComputedStyle('+object(fixture.one)+'.querySelector(".media-shape-inner")).filter'),/blur\(3px\)/);assert.match(await evaluate('getComputedStyle('+object(fixture.one)+').filter'),/0px 5px 12px/);
 assert.match(await evaluate('getComputedStyle('+object(fixture.one)+'.querySelector(".media-shape-border")).filter'),/6px/);assert.equal(await evaluate('getComputedStyle('+object(fixture.two)+'.querySelector(".media-shape-border")).filter'),'none');
 await navigate('elements');await evaluate(`Array.from(document.querySelectorAll('.media-layer-row')).find(n=>n.textContent.includes('Shape A')).querySelector('.media-layer-select').click()`);await input('.media-inspector input','Shape A renamed');await glow();await wait('document.querySelector("[data-glow-connection]").textContent.includes("Shape A renamed")');assert.equal(await evaluate(`document.querySelector('[aria-label="Glow target object"]').value`),fixture.one);await show();

 // A media control with its own static halo off must remain unlit during the local test of A.
 const mediaGlow=async(value)=>{await navigate('elements');await evaluate(`Array.from(document.querySelectorAll('.media-layer-row')).find(n=>n.textContent.includes('Shape B')).querySelector('.media-layer-select').click()`);await evaluate(`(()=>{const n=[...document.querySelectorAll('.media-inspector .media-range')].find(l=>l.querySelector('span').firstChild.textContent==='Glow').querySelector('input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(n,${JSON.stringify(String(value))});n.dispatchEvent(new Event('input',{bubbles:true}))})()`)};
 await mediaGlow(0);await show();await wait('getComputedStyle('+object(fixture.two)+').filter==="none"');await glow();await click('Test Glow Isolation');await navigate('create');await until(async()=>await mediaGain(fixture.one)>1.2,'media isolation pulse');assert.equal(await evaluate('getComputedStyle('+object(fixture.two)+').filter'),'none');await glow();await click('End Glow Test');await show();await until(async()=>Math.abs(await mediaGain(fixture.one)-.5)<.01,'media isolation restore');assert.equal(await evaluate('getComputedStyle('+object(fixture.two)+').filter'),'none');await mediaGlow(100);await show();
 // Put an independent Multi glow on B, then reconnect it to A using the actual panel.
 await click('Audio Routing','document.querySelector(".routing-dock")');await input('[aria-label="Routing object"]','media:'+fixture.two,'change');await click('Add mapping');const row='document.querySelector(".multi-binding")';await input('.multi-binding select[aria-label="Mapping target"]','media.glow:'+fixture.two,'change');await input('.multi-binding select[aria-label="Mapping source"]','custom','change');await input('.multi-binding input[aria-label="Mapping Min"]',0);await input('.multi-binding input[aria-label="Mapping Max"]',3);await input('.multi-binding input[aria-label="Mapping Sensitivity"]',1);await input('.multi-binding input[aria-label="Mapping Threshold"]',0);await input('.multi-binding input[aria-label="Mapping Attack (s)"]',.2);await input('.multi-binding input[aria-label="Mapping Release (s)"]',.4);await seek(2.1);await until(async()=>Math.abs(await mediaGain(fixture.two)-1.5)<.01,'independent Multi B');assert.ok(Math.abs(await mediaGain(fixture.one)-.5)<.01);
 await input('.multi-binding select[aria-label="Mapping target"]','media.glow:'+fixture.one,'change');await until(async()=>Math.abs(await mediaGain(fixture.one)-1.5)<.01,'same object Maximum');assert.equal(await mediaGain(fixture.two),1);await wait(row+'.textContent.includes("Shared glow")');
 await click('Test Effect',row);await until(async()=>await mediaGain(fixture.one)>1.3,'temporary target override');await click('End test',row);await until(async()=>Math.abs(await mediaGain(fixture.one)-1.5)<.01,'test restores maximum');
 await click('Delete',row);await until(async()=>Math.abs(await mediaGain(fixture.one)-.5)<.01,'remove only Multi');await click('Close Audio Routing','document.querySelector(".routing-dock")');
 // Global mode remains global, then switch back without changing envelope timestamps.
 await glow();await input('[aria-label="Glow Target Scope"]','global','change');await show();await until(async()=>Math.abs(await mediaGain(fixture.two)-.5)<.01,'global shape B');assert.match(await evaluate('getComputedStyle(document.querySelector(".preview-stage")).filter'),/drop-shadow/);
 await glow();await input('[aria-label="Glow Target Scope"]','media','change');await input('[aria-label="Glow target object"]',fixture.one,'change');await input('[aria-label="Glow event source"]','manual','change');await input('[aria-label="Glow Manual level"]',.25);await show();await until(async()=>Math.abs(await mediaGain(fixture.one)-.25)<.01,'manual selected shape');assert.equal(await mediaGain(fixture.two),1);
 // Real Fullscreen API is attempted with user gesture; headless is not a physical fullscreen validation.
 const fullscreen=await evaluate(`(async()=>{try{await document.querySelector('.preview-stage').requestFullscreen();const active=!!document.fullscreenElement;await document.exitFullscreen();return {active,headless:true}}catch(e){return {active:false,reason:String(e),headless:true}}})()`);
 await glow();await input('[aria-label="Glow event source"]','custom','change');await show();await seek(3);await until(async()=>await mediaGain(fixture.one)===0,'seek after envelope');await seek(2.1);await until(async()=>Math.abs(await mediaGain(fixture.one)-.5)<.01,'seek back');await evaluate('document.querySelector(".shared-audio").play()');await wait('!document.querySelector(".shared-audio").paused');await evaluate('document.querySelector(".shared-audio").pause()');const held=await evaluate('document.querySelector(".shared-audio").currentTime');await seek(2.1);
 await glow();await click('Stop');await wait('document.querySelector(".shared-audio").currentTime===0');await show();await seek(0);await until(async()=>await mediaGain(fixture.one)===0,'Stop resets envelope');await evaluate('document.querySelector(".shared-audio").loop=true;document.querySelector(".shared-audio").currentTime=19.95;document.querySelector(".shared-audio").play()');await wait('document.querySelector(".shared-audio").currentTime<1');await evaluate('document.querySelector(".shared-audio").pause()');await seek(2.1);
 await wait('document.querySelector(".library-save-status").textContent.includes("Saved")');const restored=await evaluate(`(async()=>{const m=await import('/src/libraryStore.ts'),b=await import('/src/projectBackup.ts'),p=await m.loadProject(${JSON.stringify(fixture.id)}),d=await b.decodeBackup(b.encodeBackup('Targeted restored',p.state,await m.loadReferencedMedia(p.state)));if(JSON.stringify(d.state.settings.glowAutomation)!==JSON.stringify({...p.state.settings.glowAutomation,frequencyMediaId:d.state.settings.glowAutomation.frequencyMediaId}))throw Error('Scope backup changed');const next=await m.createProject('Targeted restored',d.state,d.media);const legacy={...p.state.settings.glowAutomation};delete legacy.scope;delete legacy.layerId;delete legacy.shapeId;const old=await m.createProject('Legacy global scope',{...p.state,settings:{...p.state.settings,glowAutomation:legacy}});const saved=await m.loadProject(old.id);if(saved.state.settings.glowAutomation.scope!==undefined)throw Error('Legacy global converted');return next.id})()`);
 await navigate('library');await click('Open',card('Targeted restored'));await wait('location.pathname==="/create"');await seek(2.1);await until(async()=>Math.abs(await mediaGain(fixture.one)-.5)<.01,'restored media ID hydration');assert.equal(await mediaGain(fixture.two),1);await glow();assert.equal(await evaluate('document.querySelector("[aria-label=\\"Glow target object\\"]").value'),fixture.one);
 await cdp('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:false});await wait('document.documentElement.scrollWidth<=innerWidth');await writeFile(join(downloadDir,'isolation-mobile.png'),Buffer.from((await cdp('Page.captureScreenshot',{format:'png',captureBeyondViewport:true})).data,'base64'));await cdp('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});await writeFile(join(downloadDir,'isolation-desktop.png'),Buffer.from((await cdp('Page.captureScreenshot',{format:'png',captureBeyondViewport:true})).data,'base64'));await cdp('Emulation.clearDeviceMetricsOverride');
 const visual=await evaluate('import("/tests/isolation.visual.ts").then(m=>m.isolationVisual())');await writeFile(join(downloadDir,'isolation-comparison.png'),Buffer.from(visual.comparison.split(',')[1],'base64'));delete visual.comparison;assert.equal(await evaluate('window.__playbackContexts'),1);assert.equal(await evaluate('document.querySelectorAll("audio.shared-audio").length'),1);await writeFile(join(downloadDir,'isolation-results.json'),JSON.stringify({visual,sourceSamples,staticFlagsBackup:flags,legacyTemporaryCleared:true,fullscreen,held,pauseStopSeekLoop:true,backupHydrated:true,legacyUnconverted:true,contexts:1,exceptions},null,2));assert.deepEqual(exceptions,[]);console.log('Isolation: distinct source events, static controls, local pulse, diagnosis and Canvas/DOM individual and global, IDs rename/delete/hide/reconnect, shared routing selection, artistic blur/shadow, same/different Multi targets, temporary test restore, transport, backup hydration, legacy, mobile and one context passed')
}finally{if(instrument)await cdp('Page.removeScriptToEvaluateOnNewDocument',{identifier:instrument});ws.close()}
