import assert from 'node:assert/strict'
import {analyze,normalizeBand} from '../src/audioDSP.ts'
const rate=8000,samples=new Float32Array(rate*16)
for(let beat=0;beat<32;beat++)for(let k=0;k<100;k++)samples[beat*rate/2+k]=Math.sin(k*.4)*Math.exp(-k/20)
const result=analyze(samples,rate)
assert.equal(result.bpm,120);assert.ok(result.markers.length>=28);assert.equal(analyze(new Float32Array(8000),8000).bpm,0)
assert.equal(normalizeBand(new Float32Array(1024).fill(-70),44100,2048,60,250,-70,1),0)
assert.equal(normalizeBand(new Float32Array(1024).fill(0),44100,2048,60,250,-70,1),1)
assert.ok(result.bpm/2===60&&result.bpm*2===240)
console.log('DSP silence, 120 BPM impulses, transients and frequency normalization passed')
const {smoothResponse}=await import('../src/audioDSP.ts')
assert.ok(smoothResponse(1,0,.1,.01,.5)>smoothResponse(1,0,.1,1,.5))
assert.ok(smoothResponse(0,1,.1,.01,1)>smoothResponse(0,1,.1,.01,.01))
console.log('Attack/release envelope monotonicity passed')
