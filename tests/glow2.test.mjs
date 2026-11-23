import assert from 'node:assert/strict'
import {compileGlow,glowDefaults,validateGlow} from '../src/glowAutomation.ts'
import {analyze} from '../src/audioDSP.ts'
const base={...structuredClone(glowDefaults),enabled:true,curve:'linear',attack:1,hold:1,release:2,source:'custom'}
const marker={id:'custom-1',time:2,kind:'custom',confirmed:true,confidence:1}
let t=compileGlow(base,[marker],'',120,0)
for(const [time,value] of [[0,0],[2,0],[2.5,.5],[3,1],[3.9,1],[4,1],[5,.5],[6,0],[2.5,.5],[0,0]])assert.equal(t.evaluate(time),value)
assert.equal(compileGlow({...base,combine:'sum'},[marker,{...marker,id:'two',time:2.5}],'',120,0).evaluate(3),1)
assert.equal(compileGlow({...base,base:.2,peak:1.5,limit:1.5,combine:'sum'},[marker,marker],'',120,0).evaluate(3),1.5)
assert.equal(compileGlow(base,[],'',120,0).evaluate(3),0)
assert.equal(compileGlow(base,[{...marker,time:8}],'',120,0).evaluate(3),0)
assert.equal(compileGlow({...base,allCustom:false,markerIds:['missing']},[marker],'',120,0).evaluate(3),0)
assert.equal(compileGlow({...base,source:'beat'},[{...marker,id:'old-grid',kind:'beat'}],'',120,0).events.length,0)
assert.equal(compileGlow({...base,source:'grid'},[],'',120,0).evaluate(3),1)
assert.equal(compileGlow({...base,source:'drop'},[{...marker,kind:'drop',confirmed:false}],'',120,0).events.length,0)
assert.equal(compileGlow({...base,source:'drop',includeUnconfirmedDrops:true},[{...marker,kind:'drop',confirmed:false}],'',120,0).events.length,1)
assert.equal(compileGlow({...base,source:'manual',manual:.4},[],'',0,0).evaluate(99),.4)
assert.throws(()=>validateGlow({...glowDefaults,peak:Infinity}))
assert.throws(()=>validateGlow({...glowDefaults,targets:['invalid']}))
assert.throws(()=>validateGlow({...glowDefaults,attack:-1}))
assert.equal(validateGlow(glowDefaults).enabled,false)
const samples=new Float32Array(8000*3);for(let i=8000;i<12000;i++)samples[i]=Math.sin(i*Math.PI/40)*.5
const a=analyze(samples,8000);assert.ok(a.frequencyEvents.some(e=>e.band===1&&e.time>=1&&e.time<1.15&&e.strength>0))
assert.equal(analyze(new Float32Array(8000),8000).frequencyEvents.length,0);assert.ok(a.frequencyEvents.every(e=>e.band!==5),'No frequencies above Nyquist')
const freq={...base,source:'frequency',frequencyMediaId:'audio',frequencyEvents:a.frequencyEvents,band:1,attack:.05,hold:.1,release:.2}
assert.ok(compileGlow(freq,[],'audio',0,0).evaluate(1.1)>0)
assert.equal(compileGlow(freq,[],'other-audio',0,0).evaluate(1.1),0)
for(const combine of ['sum','max'])for(const offset of [-.2,.3,600]){
 const step=60/137,markers=[];for(let k=Math.ceil(-offset/step);offset+k*step<10;k++)markers.push({...marker,id:'g'+k,time:offset+k*step})
 const grid=compileGlow({...base,source:'grid',combine},[],'',137,offset),equivalent=compileGlow({...base,combine},markers,'',137,offset)
 for(let time=0;time<5;time+=.01)assert.ok(Math.abs(grid.evaluate(time)-equivalent.evaluate(time))<1e-8)
}
assert.ok(Number.isFinite(compileGlow({...base,source:'grid'},[],'',137,-1e300).evaluate(1e300)))
console.log('Glow envelope: attack/hold/release, repeated seek/loop times, max/sum limits, edited/deleted/custom refs, independent grid, confirmed drops, real frequency transients and validation passed')
