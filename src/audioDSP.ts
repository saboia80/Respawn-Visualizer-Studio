import type { FrequencyEvent } from './glowAutomation'
// Offline biquad band-pass analysis in the existing worker. Events are persisted,
// so frequency envelopes can be evaluated after seeks without a live FFT history.
export function frequencyDetector(rate:number) {
  const ranges=[[20,60],[60,250],[250,500],[500,2000],[2000,6000],[6000,20000]]
  const filters=ranges.map(([lo,upper])=>{
    const hi=Math.min(upper,rate*.48),low=Math.min(lo,hi*.8),center=Math.sqrt(low*hi),q=center/(hi-low)
    const w=2*Math.PI*center/rate,a=Math.sin(w)/(2*q),d=1+a
    return {b0:a/d,b2:-a/d,a1:-2*Math.cos(w)/d,a2:(1-a)/d,x1:0,x2:0,y1:0,y2:0,sum:0,prior:0,average:0,last:-Infinity}
  })
  const events:FrequencyEvent[]=[]
  return {events,sample(x:number){for(const f of filters){const y=f.b0*x+f.b2*f.x2-f.a1*f.y1-f.a2*f.y2;f.x2=f.x1;f.x1=x;f.y2=f.y1;f.y1=y;f.sum+=y*y}},hop(time:number,count:number){filters.forEach((f,band)=>{const rms=Math.sqrt(f.sum/Math.max(1,count));f.sum=0;if(events.length<60000 && rms>.008 && rms>f.average*1.7 && rms-f.prior>.004 && time-f.last>.18){events.push({time,strength:Math.max(0,Math.min(1,(20*Math.log10(rms)+70)/70)),band});f.last=time}f.average=f.average*.9+rms*.1;f.prior=rms})}}
}

export type Marker = { id: string; time: number; kind: 'beat' | 'drop' | 'custom'; confidence: number; confirmed: boolean }
export const audioDefaults = { mediaId: '', bpm: 0, confidence: 0, offset: 0, automatic: true, sensitivity: 1, floor: -70, smoothing: 0.7, markers: [] as Marker[], enabled: false, source: 'bass', destination: 'brightness', threshold: 0.1, attack: 0.03, release: 0.3, min: 1, max: 1.8, invert: false }
export const bands = [[20,60],[60,250],[250,500],[500,2000],[2000,6000],[6000,20000]]
export function normalizeBand(db: Float32Array, rate: number, fft: number, low: number, high: number, floor: number, sensitivity: number) {
  let total=0, n=0
  for(let i=Math.max(1,Math.ceil(low*fft/rate));i<Math.min(db.length,Math.ceil(high*fft/rate));i++){ total+=Math.max(0,Math.min(1,(db[i]-floor)/-floor)); n++ }
  return Math.min(1,(n?total/n:0)*sensitivity)
}
export function analyze(samples: Float32Array, rate: number) {
  const detector=frequencyDetector(rate)
  const hop=Math.max(1,Math.round(rate*.01)), energies:number[]=[], peaks:number[][]=[]
  for(let start=0;start<samples.length;start+=hop){let e=0,min=0,max=0;for(let i=start;i<Math.min(samples.length,start+hop);i++){const x=samples[i];detector.sample(x);e+=x*x;min=Math.min(min,x);max=Math.max(max,x)}detector.hop(start/rate,Math.min(hop,samples.length-start));energies.push(Math.sqrt(e/hop));peaks.push([min,max])}
  const events:number[]=[], drops:number[]=[]
  for(let i=1;i<energies.length;i++){let baseline=0;const begin=Math.max(0,i-100);for(let k=begin;k<i;k++)baseline+=energies[k];baseline/=i-begin
    if(energies[i]>.015 && energies[i]>baseline*1.7 && energies[i]-energies[i-1]>.012 && (!events.length||i-events.at(-1)!>18))events.push(i)
    if(i>400&&events.at(-1)===i){let before=0,after=0;for(let k=i-200;k<i;k++)before+=energies[k];for(let k=i;k<Math.min(i+100,energies.length);k++)after+=energies[k];if(after/100>Math.max(.04,before/200*2.5)&&(!drops.length||i-drops.at(-1)!>800))drops.push(i)}
  }
  const votes=new Map<number,number>();for(let i=0;i<events.length;i++)for(let j=i+1;j<Math.min(i+5,events.length);j++){let bpm=6000/(events[j]-events[i]);while(bpm<70)bpm*=2;while(bpm>180)bpm/=2;const b=Math.round(bpm);votes.set(b,(votes.get(b)||0)+1/(j-i))}
  const ranked=[...votes].sort((a,b)=>b[1]-a[1]);const bpm=ranked[0]?.[0]||0;const confidence=ranked.length?Math.min(1,ranked[0][1]/Math.max(1,[...votes.values()].reduce((a,b)=>a+b,0))):0
  return { frequencyEvents:detector.events, peaks, bpm, confidence, markers:[...events.map(i=>({id:`beat-${i}`,time:i*.01,kind:'beat' as const,confidence:Math.min(1,Math.max(0,(energies[i]-energies[i-1])/(energies[i]+.001))),confirmed:false})),...drops.map(i=>({id:`drop-${i}`,time:i*.01,kind:'drop' as const,confidence:Math.min(1,energies[i]/(.001+energies[i]+Math.max(...energies.slice(Math.max(0,i-200),i)))),confirmed:false}))] }
}


export function smoothResponse(input: number, previous: number, dt: number, attack: number, release: number) {
  return previous + (input - previous) * (1 - Math.exp(-dt / Math.max(.001, input > previous ? attack : release)))
}
