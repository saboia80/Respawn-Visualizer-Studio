import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
registerHooks({resolve(s,c,next){try{return next(s,c)}catch(e){if(s.startsWith('.')&&!/\.[a-z]+$/i.test(s))return next(s+'.ts',c);throw e}}})
const {audioDefaults}=await import('../src/audioDSP.ts')
const {glowRuntime}=await import('../src/glowAutomation.ts')
const {createBinding,validateMulti,ReactivityEngine,multiRuntime,targetKey,availableTargets,destinationOptions,destinationInfo,resolvedGlow,routingRuntime}=await import('../src/multiReactivity.ts')
const config={...audioDefaults,mediaId:'track'},scene={scene3D:false,effects:{glow:true,particles:true},scene:{layers:[{id:'a',name:'Ring',type:'circular-spectrum'},{id:'b',type:'circular-spectrum'},{id:'p',type:'particles'}]},concertStageSettings:{effects:{lasers:{enabled:false},smoke:{enabled:false},fire:{enabled:false}}}}
const rows=[{...createBinding('a'),target:'visualizer.scale',layerId:'a',threshold:0,attack:.4},{...createBinding('b'),target:'visualizer.scale',layerId:'b',threshold:0,attack:.4}]
const connections=new Set(availableTargets(scene,[]).map(o=>targetKey(o.target,o.shapeId,o.layerId))),signals={bands:[0,.5,0,0,0,0],rms:.2}
const engine=new ReactivityEngine(rows,config,'track');engine.step(0,.1,true,true,false,signals,connections)
assert.equal(multiRuntime.gains.size,2)
const before=engine.rows[1].envelope,next=new ReactivityEngine([{...rows[0],max:3},rows[1]],config,'track',engine)
assert.equal(next.rows[1].envelope,before);next.step(.1,.1,true,true,false,signals,connections);assert.ok(next.rows[1].envelope>before)
for(const row of validateMulti({version:1,bindings:rows},config).bindings)assert.equal(row.layerId,row.id)
const old={...createBinding('global'),target:'visualizer.scale'};assert.equal(validateMulti({version:1,bindings:[old]},config).bindings[0].layerId,undefined)
assert.ok(availableTargets(scene,[]).some(o=>o.target==='visualizer.scale'&&!o.layerId))
assert.equal(destinationInfo(rows[0],destinationOptions({...scene,scene:{layers:scene.scene.layers.filter(l=>l.id!=='a')}},[])).available,false)
assert.equal(destinationInfo(rows[0],destinationOptions({...scene,scene:{layers:scene.scene.layers.map(l=>({...l,visible:false}))}},[])).available,false)
assert.equal(availableTargets({...scene,scene:{layers:scene.scene.layers.map(l=>({...l,visible:false}))}},[]).some(o=>o.target.startsWith('visualizer.')),false)
glowRuntime.enabled=true;glowRuntime.targets=new Set(['particles']);glowRuntime.value=0
const glow={...createBinding('glow'),target:'particles.glow',layerId:'p',threshold:0,min:1,max:3};const light=new ReactivityEngine([glow],config,'track')
light.step(0,.1,true,true,true,signals,connections);assert.equal(resolvedGlow('particles','p'),2)
light.step(0,.1,false,true,true,signals,connections);assert.equal(resolvedGlow('particles','p'),0,'Paused continuous contribution must not erase original timeline')
routingRuntime.tests.set(glow.id,performance.now()+8000);const frozen=JSON.stringify(glow);light.step(0,.1,false,false,true,signals,connections);assert.ok(resolvedGlow('particles','p')>1.3);glowRuntime.value=4;multiRuntime.gains.set('particles.glow',10);assert.ok(resolvedGlow('particles','p')<2.01,'Temporary test must override stronger automation/global gain');glowRuntime.value=0;routingRuntime.tests.set(glow.id,performance.now()-1);light.step(0,.1,false,false,true,signals,connections);assert.equal(resolvedGlow('particles','p'),0);assert.equal(JSON.stringify(glow),frozen)
assert.throws(()=>validateMulti({version:1,bindings:[{...glow,layerId:123}]},config));assert.throws(()=>validateMulti({version:1,bindings:[{...glow,target:'media.glow',shapeId:'shape',layerId:'p'}]},config))
console.log('Routing: per-ID keys, compatible globals, continuous envelope preservation, missing/hidden/3D contracts, paused glow composition, temporary expiry and validation passed')
