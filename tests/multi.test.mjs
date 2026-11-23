import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
registerHooks({resolve(s,c,next){try{return next(s,c)}catch(e){if(s.startsWith('.')&&!/\.[a-z]+$/i.test(s))return next(s+'.ts',c);throw e}}})
const {audioDefaults}=await import('../src/audioDSP.ts')
const {createBinding,validateMulti,legacyBinding,ReactivityEngine,multiRuntime,targetKey,availableTargets,MAX_BINDINGS}=await import('../src/multiReactivity.ts')
const a={...audioDefaults,mediaId:'audio',bpm:120,markers:[{id:'custom-1',time:1,kind:'custom',confirmed:true,confidence:1},{id:'drop-1',time:1,kind:'drop',confirmed:false,confidence:.8}]}
const make=(patch={})=>({...createBinding(),threshold:0,attack:0,release:.5,...patch})
const connections=new Set(['composition.brightness','composition.glow','particles.glow'])
const signals={bands:[.1,.5,.2,.3,.4,.6],rms:.25}
const step=(rows,playing=true,time=1.1,reset=true)=>{const e=new ReactivityEngine(rows,a,'audio');e.step(time,.016,playing,true,reset,signals,connections);return e}
const p=make({source:'bass',target:'composition.brightness',max:3}),q=make({source:'treble',target:'particles.glow',max:2})
step([p,q]);assert.equal(multiRuntime.gains.get(p.target),2);assert.equal(multiRuntime.gains.get(q.target),1.6)
for(const [mode,expected] of [['max',2],['add',2.5],['multiply',3]]){step([p,make({source:'bass',max:2,combine:mode})]);assert.equal(multiRuntime.gains.get(p.target),expected)}
const gated=step([make({sensitivity:2,threshold:.5,max:2})]);assert.equal(gated.rows[0].diagnostic.output,2)
const inverted=step([make({source:'rms',invert:true,max:2})]);assert.equal(inverted.rows[0].diagnostic.output,1.75)
const smooth=new ReactivityEngine([make({attack:1,release:1,max:2})],a,'audio');smooth.step(0,.1,true,true,false,signals,connections);const first=smooth.rows[0].diagnostic.output;smooth.step(.1,.1,true,true,false,signals,connections);assert.ok(smooth.rows[0].diagnostic.output>first)
smooth.step(5,.1,false,true,false,signals,connections);assert.equal(smooth.rows[0].diagnostic.output,1)
smooth.step(0,.1,true,true,true,{bands:[0,0,0,0,0,0],rms:0},connections);assert.equal(smooth.rows[0].diagnostic.output,1)
const continuity=new ReactivityEngine([p],a,'audio');continuity.step(1,.016,true,true,false,signals,connections);const continued=new ReactivityEngine([p,q],a,'audio',continuity);assert.equal(continued.rows[0].envelope,continuity.rows[0].envelope);assert.equal(new ReactivityEngine([{...p,source:'mid'}],a,'audio',continuity).rows[0].envelope,0)
const event=make({source:'custom',max:2}),e=step([event],false);const value=e.rows[0].diagnostic.output;e.step(1.1,.016,false,true,true,signals,connections);assert.equal(e.rows[0].diagnostic.output,value);e.step(0,.016,false,true,true,signals,connections);assert.equal(e.rows[0].diagnostic.output,1);e.step(1.1,.016,false,true,true,signals,connections);assert.equal(e.rows[0].diagnostic.output,value)
assert.equal(step([make({source:'drop',max:2})]).rows[0].diagnostic.output,1)
assert.ok(step([make({source:'grid',max:2})]).rows[0].diagnostic.output>1)
assert.equal(step([make({enabled:false})]).rows[0].diagnostic.connected,false)
const wrong=new ReactivityEngine([event],a,'other');wrong.step(1.1,.01,true,true,true,signals,connections,null,false);assert.equal(wrong.rows[0].diagnostic.connected,false)
const freeGrid=new ReactivityEngine([make({source:'grid'})],a,'other');freeGrid.step(1.1,.01,false,true,true,signals,connections,null,false);assert.equal(freeGrid.rows[0].diagnostic.connected,true)
const migrated=validateMulti(undefined,{...a,enabled:true});assert.equal(migrated.bindings.length,1);assert.equal(migrated.bindings[0].id,'legacy-audio-response');assert.deepEqual(validateMulti(migrated,{...a,enabled:true}),migrated)
assert.equal(validateMulti(undefined,a).bindings.length,0);assert.throws(()=>validateMulti({version:1,bindings:Array.from({length:MAX_BINDINGS+1},()=>make())},a));assert.throws(()=>validateMulti({version:1,bindings:[p,p]},a));assert.throws(()=>validateMulti({version:1,bindings:[make({source:'kick'})]},a));assert.throws(()=>validateMulti({version:1,bindings:[make({threshold:NaN})]},a))
const legacy=legacyBinding({...a,enabled:true});step([legacy]);assert.equal(multiRuntime.gains.size,1)
const scene={scene3D:true,scene:{layers:[{type:'particles'}]},concertStageSettings:{effects:{lasers:{enabled:true},smoke:{enabled:true},fire:{enabled:true}}}};assert.ok(availableTargets(scene,[],'create').every(x=>!x.target.startsWith('particles.')&&!x.target.startsWith('concert.')))
const {readByteSpectrum,readFloatSpectrum,readTimeSignal}=await import('../src/audioSampling.ts');globalThis.document={timeline:{currentTime:1}}
const counts={byte:0,float:0,time:0},node={frequencyBinCount:4,fftSize:8,getByteFrequencyData(out){counts.byte++;out.fill(123)},getFloatFrequencyData(out){counts.float++;out.fill(-20)},getFloatTimeDomainData(out){counts.time++;out.fill(.5)}}
for(let i=0;i<16;i++){readByteSpectrum(node,new Uint8Array(4));readFloatSpectrum(node,new Float32Array(4));readTimeSignal(node,new Float32Array(8))}assert.deepEqual(counts,{byte:1,float:1,time:1});document.timeline.currentTime=2;readFloatSpectrum(node,new Float32Array(4));assert.equal(counts.float,2)
console.log('Multi: independent mappings, all combine modes, thresholds/invert, smoothing, pause/seek/loop, timestamp events, confirmed drops/grid, migration idempotence, validation, scene contracts and one API read per analyser/frame passed')
