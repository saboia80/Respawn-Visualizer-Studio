// Cached API reads per analyser and document animation epoch; buffers survive frames.
type Entry={byte:Uint8Array<ArrayBuffer>;float:Float32Array<ArrayBuffer>;time:Float32Array<ArrayBuffer>;byteEpoch:number;floatEpoch:number;timeEpoch:number}
const entries=new WeakMap<AnalyserNode,Entry>()
export const samplingStats={byte:0,float:0,time:0}
let exportEpoch:number|null=null,exportSequence=0
// A timer-driven export frame needs a fresh coherent sample even if presentation RAF is throttled.
export function withAudioSamplingFrame<T>(read:()=>T):T{const previous=exportEpoch;exportEpoch=--exportSequence;try{return read()}finally{exportEpoch=previous}}
const epoch=()=>exportEpoch??(typeof document==='undefined'?Math.floor(performance.now()):Number(document.timeline.currentTime??performance.now()))
function cache(a:AnalyserNode){let e=entries.get(a);if(!e||e.byte.length!==a.frequencyBinCount||e.time.length!==a.fftSize){e={byte:new Uint8Array(a.frequencyBinCount),float:new Float32Array(a.frequencyBinCount),time:new Float32Array(a.fftSize),byteEpoch:NaN,floatEpoch:NaN,timeEpoch:NaN};entries.set(a,e)}return e}
export function readByteSpectrum(a:AnalyserNode,out:Uint8Array<ArrayBuffer>){const e=cache(a),t=epoch();if(e.byteEpoch!==t){a.getByteFrequencyData(e.byte);e.byteEpoch=t;samplingStats.byte++}out.set(out.length===e.byte.length?e.byte:e.byte.subarray(0,out.length))}
export function readFloatSpectrum(a:AnalyserNode,out:Float32Array<ArrayBuffer>){const e=cache(a),t=epoch();if(e.floatEpoch!==t){a.getFloatFrequencyData(e.float);e.floatEpoch=t;samplingStats.float++}out.set(out.length===e.float.length?e.float:e.float.subarray(0,out.length))}
export function readTimeSignal(a:AnalyserNode,out:Float32Array<ArrayBuffer>){const e=cache(a),t=epoch();if(e.timeEpoch!==t){a.getFloatTimeDomainData(e.time);e.timeEpoch=t;samplingStats.time++}out.set(out.length===e.time.length?e.time:e.time.subarray(0,out.length))}
