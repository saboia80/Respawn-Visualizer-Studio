import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
registerHooks({resolve(s,c,next){try{return next(s,c)}catch(e){if(s.startsWith('.')&&!/\.[a-z]+$/i.test(s))return next(s+'.ts',c);throw e}}})
const {audioDefaults}=await import('../src/audioDSP.ts')
const {glowDefaults,glowRuntime,glowGain,glowIsolationTest}=await import('../src/glowAutomation.ts')
const {createBinding,multiRuntime,targetKey}=await import('../src/multiReactivity.ts')
const {glowContributions}=await import('../src/glowContributions.ts')
Object.assign(glowRuntime,{enabled:true,scope:'layer',layerId:'A',available:true,value:.5})
assert.equal(glowGain('visualizer','B',0),0);assert.equal(glowGain('visualizer','B'),1);assert.equal(glowGain('visualizer','A',0),.5)
glowIsolationTest.target={scope:'layer',id:'A',until:performance.now()+8000};assert.ok(glowGain('visualizer','A',0)>1);assert.equal(glowGain('visualizer','B',0),0)
glowRuntime.layerId='B';assert.equal(glowGain('visualizer','A',0),0);glowRuntime.layerId='A';glowIsolationTest.target=null;assert.equal(glowGain('visualizer','A',0),.5)
const s={scene3D:false,scene:{layers:[{id:'A',type:'circular-spectrum',staticGlow:false},{id:'B',type:'particles',staticGlow:false}]},effects:{glow:true,particles:true},concertStageSettings:{effects:{lasers:{enabled:false},smoke:{enabled:false},fire:{enabled:false}}},audioStudio:{...audioDefaults},glowAutomation:{...glowDefaults,enabled:true,scope:'layer',layerId:'A',base:.2},multiReactivity:{version:1,bindings:[{...createBinding('shared'),target:'particles.glow',min:1,layerId:''},{...createBinding('stage'),target:'composition.glow'}]}}
let trace=glowContributions(s,[]);assert.equal(trace[0].automated,true);assert.equal(trace[1].automated,false);assert.match(trace[0].staticText,/off/);assert.match(trace[1].multi[0],/global/);assert.match(trace[0].global[0],/stage/)
multiRuntime.gains.set('particles.glow',1.5);trace=glowContributions(s,[]);assert.equal(trace[1].effectiveGain,1.5);assert.match(trace[1].multi[0],/Min 1/)
s.effects.glow=false;assert.equal(glowContributions(s,[])[1].effectiveGain,0)
console.log('Isolation: explicit static off, legacy default, exact transient scope/ID, restoration, configured global/individual contributors and master masking passed')

const {audioDiagnostics}=await import('../src/useAudioResponse.ts');s.audioStudio.destination='glow';const saved=JSON.stringify(s);audioDiagnostics.test=.8;const preview=glowContributions(s,[]);assert.ok(preview[0].global.some(x=>x.includes('temporary legacy test')));assert.equal(JSON.stringify(s),saved,'Diagnostics must never mutate the snapshot');audioDiagnostics.test=null;
