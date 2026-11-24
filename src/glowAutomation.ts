import type { SceneLayer } from './visualizerScene'
import type { MediaShape } from './mediaShapes'
import type { Marker } from './audioDSP'

export type GlowTarget = 'visualizer' | 'particles' | 'media' | 'composition' | 'bloom'
export type FrequencyEvent = { time: number; strength: number; band: number }
export const glowDefaults = {
  enabled: false, source: 'beat' as 'beat' | 'drop' | 'custom' | 'grid' | 'frequency' | 'manual',
  peak: 1, base: 0, limit: 2, attack: .08, hold: .1, release: .45,
  curve: 'smooth' as 'linear' | 'smooth', combine: 'max' as 'max' | 'sum',
  includeUnconfirmedDrops: false, allCustom: true, markerIds: [] as string[],
  band: 1, manual: 1, frequencyMediaId: '', frequencyEvents: [] as FrequencyEvent[],
  targets: ['visualizer', 'particles', 'media'] as GlowTarget[],
}
export type GlowScope = 'global' | 'layer' | 'media'
// Absent fields retain the exact global contract of older projects.
export type GlowConfig = typeof glowDefaults & {scope?:GlowScope;layerId?:string;shapeId?:string}
export const isLegacyGridMarker = (m: Marker) => m.kind === 'beat' && !m.id.startsWith('beat-') && m.confidence === 1 && m.confirmed
export function validateGlow(value: unknown): GlowConfig {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid Glow Automation settings')
  const c = value as GlowConfig
  if(c.scope!==undefined&&!['global','layer','media'].includes(c.scope) || [c.layerId,c.shapeId].some(id=>id!==undefined&&(typeof id!=='string'||id.length>120)))throw new Error('Invalid Glow Automation target reference')
  const range = (n: number, low: number, high: number) => typeof n === 'number' && Number.isFinite(n) && n >= low && n <= high
  if (typeof c.enabled !== 'boolean' || !['beat','drop','custom','grid','frequency','manual'].includes(c.source) ||
    !range(c.limit,0,4) || !range(c.base,0,c.peak) || !range(c.peak,0,c.limit) ||
    ![c.attack,c.hold,c.release].every(n => range(n,0,10)) ||
    !['linear','smooth'].includes(c.curve) || !['max','sum'].includes(c.combine) ||
    typeof c.includeUnconfirmedDrops !== 'boolean' || typeof c.allCustom !== 'boolean' ||
    !range(c.band,0,5) || !Number.isInteger(c.band) || !range(c.manual,0,1) ||
    typeof c.frequencyMediaId !== 'string' || !Array.isArray(c.markerIds) || c.markerIds.length > 20000 || c.markerIds.some(id => typeof id !== 'string') ||
    !Array.isArray(c.targets) || c.targets.length > 5 || new Set(c.targets).size !== c.targets.length || c.targets.some(t => !['visualizer','particles','media','composition','bloom'].includes(t)) ||
    !Array.isArray(c.frequencyEvents) || c.frequencyEvents.length > 60000 || c.frequencyEvents.some(e => !e || !range(e.time,0,86400) || !range(e.strength,0,1) || !Number.isInteger(e.band) || !range(e.band,0,5))) throw new Error('Invalid Glow Automation parameters')
  return c
}
export type GlowEvent = { time: number; strength: number; id: string }
export function glowGridPhase(bpm:number,offset:number) {
  const step=60/bpm,phase=((offset%step)+step)%step
  return Math.min(phase,step-phase)<1e-9?0:phase
}
export function compileGlow(c: GlowConfig, markers: Marker[], mediaId: string, bpm: number, offset: number) {
  const selected = new Set(c.markerIds)
  const events: GlowEvent[] = c.source === 'frequency'
    ? (c.frequencyMediaId === mediaId ? c.frequencyEvents.filter(e => e.band === c.band).map((e,i) => ({...e,id:`frequency-${i}`})) : [])
    : markers.filter(m => !isLegacyGridMarker(m) && (c.source === 'beat' ? m.kind === 'beat' : c.source === 'drop' ? m.kind === 'drop' && (m.confirmed || c.includeUnconfirmedDrops) : c.source === 'custom' ? m.kind === 'custom' && (c.allCustom || selected.has(m.id)) : false)).map(m => ({time:m.time,strength:1,id:m.id}))
  events.sort((a,b) => a.time-b.time)
  const duration = c.attack+c.hold+c.release
  const shape = (age: number) => {
    if (age < 0 || age >= duration) return 0
    let v = age < c.attack ? age / c.attack : age < c.attack+c.hold ? 1 : c.release ? 1-(age-c.attack-c.hold)/c.release : 0
    v = Math.max(0,Math.min(1,v))
    return c.curve === 'smooth' ? v*v*(3-2*v) : v
  }
  const upper = (time:number) => {let low=0,high=events.length;while(low<high){const mid=(low+high)>>>1;if(events[mid].time<=time)low=mid+1;else high=mid}return low}
  const evaluate = (time:number) => {
    if (!Number.isFinite(time)) return c.base
    let signal = 0
    const add = (v:number) => {signal = c.combine === 'sum' ? Math.min(1,signal+v) : Math.max(signal,v)}
    if(c.source === 'manual') signal=c.manual
    else if(c.source === 'grid' && bpm>0 && bpm<=400){
      const step=60/bpm,phase=glowGridPhase(bpm,offset),elapsed=time-phase
      if(elapsed>=0){const age=elapsed%step,count=Math.min(Math.ceil(duration/step)+1,Math.floor(elapsed/step)+1);for(let i=0;i<count;i++)add(shape(age+i*step))}
    }
    else for(let i=upper(time-duration);i<events.length && events[i].time<=time;i++)add(shape(time-events[i].time)*events[i].strength)
    return Math.min(c.limit,c.base+(c.peak-c.base)*signal)
  }
  return {events,evaluate}
}

// One transient clock, written by the existing shared audio-response loop; never serialized.
export const glowRuntime = { enabled:false, value:0, targets:new Set<GlowTarget>(), time:0, scope:'global' as GlowScope, layerId:'', shapeId:'', available:true, stageRadius:0, stageFilter:'', inheritedFilter:'', source:'beat' as GlowConfig['source'], base:0 }
export function glowApplies(target:GlowTarget,id='') {
 if(!glowRuntime.enabled)return false
 if(glowRuntime.scope==='global')return glowRuntime.targets.has(target)
 if(!glowRuntime.available||!id)return false
 return glowRuntime.scope==='layer'?(target==='visualizer'||target==='particles')&&glowRuntime.layerId===id:target==='media'&&glowRuntime.shapeId===id
}
export const glowIsolationTest={target:null as {scope:'layer'|'media';id:string;until:number}|null}
export function isolationGlowGain(target:GlowTarget,id:string){
 const test=glowIsolationTest.target
 if(!test||!glowRuntime.available||test.until<=performance.now()||test.id!==id||test.scope!==glowRuntime.scope||(test.scope==='layer'?glowRuntime.layerId:glowRuntime.shapeId)!==id)return undefined
 if(test.scope==='media'?target!=='media':target!=='visualizer'&&target!=='particles')return undefined
 return 1.2+.8*(.5+.5*Math.sin(performance.now()/160))
}
export function glowGain(target:GlowTarget,id='',staticGain=1) { return isolationGlowGain(target,id)??(glowApplies(target,id) ? glowRuntime.value : staticGain) }
export function glowTargetsObject(c:GlowConfig,target:GlowTarget,id='') {
 return (c.scope??'global')==='global'?c.targets.includes(target):c.scope==='layer'?(target==='visualizer'||target==='particles')&&!!id&&c.layerId===id:target==='media'&&!!id&&c.shapeId===id
}
export function glowDestination(c:GlowConfig,s:{scene3D:boolean;scene:{layers:SceneLayer[]};effects:{glow:boolean;particles:boolean}},shapes:MediaShape[]){
 const scope=c.scope??'global'
 if(scope==='global')return {available:true,status:'Global Composition · checked destination categories',id:'',name:'Global Composition',type:'global'}
 const object=scope==='layer'?s.scene.layers.find(l=>l.id===c.layerId):shapes.find(x=>x.id===c.shapeId)
 const id=(scope==='layer'?c.layerId:c.shapeId)||''
 if(!object)return {available:false,status:'Object missing · select a destination to reconnect',id,name:'Missing object',type:scope}
 const layer=scope==='layer'?object as SceneLayer:null,shape=scope==='media'?object as MediaShape:null
 const status=object.visible===false?'Object hidden':layer&&s.scene3D?'Unavailable in current scene · 2D only':layer&&!['circular-spectrum','spectrum-bars','waveform','particles'].includes(layer.type)?'Unavailable · layer has no glow adapter':layer&&(!s.effects.glow||layer.type==='particles'&&!s.effects.particles)?'Object hidden · enable original glow/particles':shape&&!(shape.glowIntensity>0||shape.animation.reaction==='glow'&&shape.animation.source!=='none')?'Unavailable · enable object glow':shape&&s.scene3D?'Available in 3D · Media overlay':'Available in 2D'
 return {available:status.startsWith('Available'),status,id,name:object.name||(layer?.type??'Media Shape'),type:layer?.type??shape!.shape}
}

