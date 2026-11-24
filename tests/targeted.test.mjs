import assert from 'node:assert/strict'
import {compileGlow,glowDefaults,glowRuntime,glowGain,glowApplies,glowTargetsObject,glowDestination,validateGlow} from '../src/glowAutomation.ts'
const c={...structuredClone(glowDefaults),enabled:true},a={id:'a',type:'circular-spectrum',name:'Ring',visible:true},b={id:'b',type:'particles'},s={scene3D:false,scene:{layers:[a,b]},effects:{glow:true,particles:true}}
assert.equal(validateGlow(c).scope,undefined)
for(const patch of [{scope:'bad'},{layerId:42},{shapeId:[]},{layerId:'x'.repeat(121)}])assert.throws(()=>validateGlow({...c,...patch}))
for(const scope of ['global','layer','media'])assert.equal(validateGlow({...c,scope,layerId:'missing',shapeId:'missing'}).scope,scope)
Object.assign(glowRuntime,{enabled:true,value:.25,scope:'global',targets:new Set(['visualizer','particles','media','composition','bloom']),available:true})
assert.equal(glowGain('visualizer','a'),.25);assert.equal(glowGain('composition'),.25)
Object.assign(glowRuntime,{scope:'layer',layerId:'a'});assert.equal(glowGain('visualizer','a'),.25);assert.equal(glowGain('visualizer','b'),1);assert.equal(glowGain('composition'),1);assert.equal(glowGain('bloom'),1);assert.equal(glowGain('visualizer'),1)
Object.assign(glowRuntime,{scope:'media',shapeId:'shape'});assert.equal(glowGain('media','shape'),.25);assert.equal(glowGain('media','other'),1);assert.equal(glowApplies('particles','shape'),false)
const layer={...c,scope:'layer',layerId:'a'};assert.equal(glowTargetsObject(layer,'visualizer','a'),true);assert.equal(glowTargetsObject(layer,'composition'),false)
assert.equal(glowDestination(layer,s,[]).available,true);assert.equal(glowDestination({...layer,layerId:'missing'},s,[]).status.startsWith('Object missing'),true)
assert.equal(glowDestination(layer,{...s,scene3D:true},[]).available,false);assert.equal(glowDestination(layer,{...s,scene:{layers:[{...a,visible:false}]}},[]).status,'Object hidden')
const markers=[{id:'m',time:2,kind:'custom',confirmed:true,confidence:1}]
const env={...c,source:'custom',attack:.2,hold:.2,release:.4,curve:'linear'}
const reference=compileGlow(env,markers,'audio',120,0)
for(const scope of ['global','layer','media'])for(const t of [0,2,2.1,2.3,2.5,3,0,2.1])assert.equal(compileGlow({...env,scope,layerId:'a',shapeId:'shape'},markers,'audio',120,0).evaluate(t),reference.evaluate(t))
console.log('Targeted Glow: legacy optional fields, scope validation, exact per-ID matching, global/Bloom isolation, missing/hidden/3D and identical envelope timestamps passed')
