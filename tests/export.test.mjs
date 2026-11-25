import assert from 'node:assert/strict'
const { checkCoverage, checkMedia, safeFilename, validateOptions } = await import('../src/export/coverage.ts')
const settings = { scene3D: false, scene: { layers: [] }, effects: { reflection: false, camera: false } }
const snapshot = { route: 'create', shapes: [], slots: {} }
assert.equal(checkCoverage(settings, snapshot).blockers.length, 0)
for (const route of ['concept-art', 'elements']) assert.match(checkCoverage(settings, { ...snapshot, route }).blockers.join(), /Concert Stage/)
assert.match(checkCoverage({ ...settings, scene3D: true }, snapshot).blockers.join(), /WebGL/)
assert.match(checkCoverage({ ...settings, effects: { reflection: true } }, snapshot).blockers.join(), /Reflection/)
assert.match(checkCoverage({ ...settings, effects: { camera: true }, scene: { layers: [{ type: 'waveform' }] } }, snapshot).blockers.join(), /Camera Move/)
for (const feature of [{ borderWidth: 2 }, { glowIntensity: 30 }, { shadow: true }, { blur: 1 }, { blendMode: 'screen' }, { animation: { source: 'bass', reaction: 'scale' } }]) {
  assert.ok(checkCoverage(settings, { ...snapshot, shapes: [{ visible: true, assetId: 'a', name: 'Shape', blendMode: 'normal', animation: { source: 'none' }, ...feature }] }).blockers.length)
}
assert.equal(checkCoverage(settings, { ...snapshot, shapes: [{ visible: false, shadow: true }] }).blockers.length, 0)
for (const mediaType of ['gif', 'video']) assert.ok(checkMedia([{ metadata: { id: 'a', mediaType, name: 'Asset' } }], { ...snapshot, slots: { background: 'a' } }).length)
assert.equal(checkMedia([{ metadata: { id: 'a', mediaType: 'gif' } }], snapshot).length, 0)
const options = { height: 720, fps: 30, mbps: 4, start: 0, end: 3 }
validateOptions(options, 5)
for (const edit of [{ height: 480 }, { fps: 120 }, { mbps: 1 }, { start: -1 }, { end: 1001 }, { end: NaN }, { end: .1 }, { end: 601 }, { mbps: 12, end: 200 }]) assert.throws(() => validateOptions({ ...options, ...edit }, 1000))
assert.equal(safeFilename('../test.mp4'), '.._test.webm')
assert.equal(safeFilename(''), 'respawn-export.webm')
console.log('Export: coverage fail-closed, hidden content, GIF/video checks, codec settings, interval/memory bounds and file names passed')
const { readByteSpectrum, withAudioSamplingFrame } = await import('../src/audioSampling.ts')
let reads=0
const analyser={frequencyBinCount:4,fftSize:8,getByteFrequencyData(out){out.fill(++reads)}}
globalThis.document={timeline:{currentTime:123}}
const out=new Uint8Array(4)
readByteSpectrum(analyser,out);readByteSpectrum(analyser,out);assert.equal(reads,1)
withAudioSamplingFrame(()=>{readByteSpectrum(analyser,out);readByteSpectrum(analyser,out)});assert.equal(reads,2)
withAudioSamplingFrame(()=>readByteSpectrum(analyser,out));assert.equal(reads,3,'A throttled document timeline must not freeze export FFT')
readByteSpectrum(analyser,out);assert.equal(reads,4,'Return to the normal document cache after export sampling')
delete globalThis.document
console.log('Export sampling: coherent single read per frame, fresh FFT without document RAF, and default cache restoration passed')
