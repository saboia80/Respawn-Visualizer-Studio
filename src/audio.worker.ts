import { analyze } from './audioDSP'
self.onmessage = (event: MessageEvent<{samples:Float32Array;rate:number}>) => {
  try { self.postMessage({ result: analyze(event.data.samples,event.data.rate) }) } catch(error){self.postMessage({error:String(error)})}
}
