import { compileGlow, glowDefaults } from './glowAutomation'
import { smoothResponse } from './audioDSP'
import type { audioDefaults } from './audioDSP'
import type { MediaShape } from './mediaShapes'

export const MAX_BINDINGS=16
export const LEGACY_ID='legacy-audio-response'
export const sources=['sub','bass','lowmid','mid','highmid','treble','rms','beat','drop','custom','grid'] as const
export const targets=['composition.brightness','composition.glow','visualizer.scale','visualizer.intensity','particles.intensity','particles.glow','media.scale','media.opacity','media.glow','concert.lasers','concert.smoke','concert.fire'] as const
export type Source=typeof sources[number]
export type Target=typeof targets[number]
export type Binding={id:string;enabled:boolean;source:Source;target:Target;sensitivity:number;threshold:number;min:number;max:number;attack:number;release:number;invert:boolean;combine:'max'|'add'|'multiply';shapeId:string;legacy:boolean}
export const multiDefaults={version:1,bindings:[] as Binding[]}
export type MultiConfig=typeof multiDefaults
export type Legacy=typeof audioDefaults
export const createBinding=(id:string=crypto.randomUUID()):Binding=>({id,enabled:true,source:'bass',target:'composition.brightness',sensitivity:1,threshold:.1,min:1,max:1.8,attack:.03,release:.3,invert:false,combine:'max',shapeId:'',legacy:false})
export function legacyBinding(a:Legacy,old?:Binding):Binding{return {...createBinding(LEGACY_ID),combine:old?.combine??'max',enabled:a.enabled,source:a.source as Source,target:a.destination==='glow'?'composition.glow':'composition.brightness',sensitivity:a.sensitivity,threshold:a.threshold,min:a.min,max:a.max,attack:a.attack,release:a.release,invert:a.invert,legacy:true}}
export function syncLegacy(bindings:Binding[],a:Legacy){const found=bindings.find(b=>b.legacy);return found?bindings.map(b=>b.legacy?legacyBinding(a,b):b):a.enabled?[legacyBinding(a),...bindings]:bindings}
export function validateMulti(value:unknown,a:Legacy):MultiConfig{
 const c=value===undefined?structuredClone(multiDefaults):value as MultiConfig
 if(!c||typeof c!=='object'||c.version!==1||!Array.isArray(c.bindings)||c.bindings.length>MAX_BINDINGS)throw new Error('Invalid Multi-Reactivity configuration')
 const ids=new Set<string>();let legacyCount=0
 for(const b of c.bindings){
  const range=(n:number,l:number,h:number)=>Number.isFinite(n)&&n>=l&&n<=h
  if(!b||typeof b.id!=='string'||!b.id||b.id.length>120||ids.has(b.id)||typeof b.enabled!=='boolean'||typeof b.legacy!=='boolean'||typeof b.invert!=='boolean'||typeof b.shapeId!=='string'||
    !sources.includes(b.source)||!targets.includes(b.target)||!['max','add','multiply'].includes(b.combine)||
    !range(b.sensitivity,0,10)||!range(b.threshold,0,1)||!range(b.min,0,10)||!range(b.max,b.min,10)||!range(b.attack,0,10)||!range(b.release,0,10)||
    (b.target.startsWith('media.')&&!b.shapeId)||(!b.legacy&&b.id===LEGACY_ID)||
    (b.legacy&&(b.id!==LEGACY_ID||!['composition.glow','composition.brightness'].includes(b.target)||!['sub','bass','lowmid','mid','highmid','treble','beat','drop'].includes(b.source))))throw new Error('Invalid Multi-Reactivity binding')
  ids.add(b.id);if(b.legacy)legacyCount++
 }
 const bindings=syncLegacy(c.bindings,a)
 if(legacyCount>1||bindings.length>MAX_BINDINGS)throw new Error('Maximum 16 mappings, including the linked legacy mapping')
 return {version:1,bindings}
}
export const targetKey=(target:Target,shapeId='')=>target.startsWith('media.')?target+':'+shapeId:target
export function combineValue(previous:number|undefined,value:number,mode:Binding['combine']){
 const result=previous===undefined?value:mode==='max'?Math.max(previous,value):mode==='add'?previous+value-1:previous*value
 return Math.max(0,Math.min(10,result))
}
export type SceneContract={scene3D:boolean;scene:{layers:{type:string}[]};concertStageSettings:{effects:{lasers:{enabled:boolean};smoke:{enabled:boolean};fire:{enabled:boolean}}}}
export function availableTargets(s:SceneContract,shapes:MediaShape[],route:string='concept-art'){
 const options:{target:Target;shapeId:string;label:string}[]=[]
 const add=(target:Target,label:string,shapeId='')=>options.push({target,label,shapeId})
 add('composition.brightness','Composition · Brightness');add('composition.glow','Composition · Glow')
 if(!s.scene3D&&s.scene.layers.some(l=>l.type!=='particles')){add('visualizer.scale','2D visualizer · Scale');add('visualizer.intensity','2D visualizer · Intensity')}
 if(!s.scene3D&&s.scene.layers.some(l=>l.type==='particles')){add('particles.intensity','2D particles · Intensity');add('particles.glow','2D particles · Glow')}
 for(const shape of shapes.filter(x=>x.visible)){add('media.scale',shape.name+' · Scale',shape.id);add('media.opacity',shape.name+' · Opacity',shape.id);if(shape.glowIntensity>0||shape.animation.reaction==='glow')add('media.glow',shape.name+' · Glow',shape.id)}
 for(const name of ['lasers','smoke','fire'] as const)if((route==='concept-art'||route==='elements')&&s.concertStageSettings.effects[name]?.enabled)add(('concert.'+name) as Target,'Concert Stage · '+name)
 return options
}
export type Signals={bands:number[];rms:number}
export type Diagnostic={raw:number;gated:number;smoothed:number;output:number;connected:boolean}
export const multiRuntime={gains:new Map<string,number>(),diagnostics:new Map<string,Diagnostic>(),frames:0,updateMs:0,measure:false,fftReads:0,timeReads:0}
export const reactivityGain=(target:Target,shapeId='')=>multiRuntime.gains.get(targetKey(target,shapeId))??1
export class ReactivityEngine{
 readonly rows: {binding:Binding;evaluate:((time:number)=>number)|null;envelope:number;diagnostic:Diagnostic}[]
 readonly needsFrequency:boolean
 readonly needsRms:boolean
 constructor(bindings:Binding[],a:Legacy,mediaId:string,previous?:ReactivityEngine){
  this.rows=bindings.map(binding=>({binding,envelope:previous?.rows.find(r=>r.binding.id===binding.id&&r.binding.source===binding.source)?.envelope??0,diagnostic:{raw:0,gated:0,smoothed:0,output:1,connected:false},evaluate:['beat','drop','custom','grid'].includes(binding.source)?compileGlow({...glowDefaults,source:binding.source as 'beat'|'drop'|'custom'|'grid',attack:binding.attack,hold:binding.legacy ? .12 : 0,release:binding.release,curve:'linear'},binding.legacy&&binding.source==='beat'&&!a.automatic?a.markers.filter(m=>m.confirmed):a.markers,mediaId,a.bpm,a.offset).evaluate:null}))
  this.needsFrequency=this.rows.some(r=>r.binding.enabled&&sources.indexOf(r.binding.source)<6)
  this.needsRms=this.rows.some(r=>r.binding.enabled&&r.binding.source==='rms')
 }
 step(time:number,dt:number,playing:boolean,matching:boolean,reset:boolean,signals:Signals,connected:Set<string>,test:number|null=null,eventMatching=matching){
  multiRuntime.gains.clear()
  for(const row of this.rows){const b=row.binding,d=row.diagnostic;const live=b.enabled||b.legacy&&test!==null,key=targetKey(b.target,b.shapeId)
   d.connected=live&&connected.has(key);d.raw=0;d.gated=0;d.smoothed=0;d.output=1
   if(!d.connected||(!matching||((row.evaluate&&b.source!=='grid'||b.legacy)&&!eventMatching))&&!(b.legacy&&test!==null)){d.connected=false;row.envelope=0;continue}
   const active=row.evaluate?(!b.legacy||playing):playing
   if(active){d.raw=row.evaluate?row.evaluate(time):b.source==='rms'?signals.rms:signals.bands[sources.indexOf(b.source)]??0
    const scaled=Math.min(1,d.raw*b.sensitivity);d.gated=scaled>b.threshold?(scaled-b.threshold)/Math.max(.001,1-b.threshold):0
    const input=b.invert?1-d.gated:d.gated
    row.envelope=row.evaluate||reset?input:smoothResponse(input,row.envelope,dt,b.attack,b.release)
    d.smoothed=row.envelope;d.output=b.min+(b.max-b.min)*row.envelope
   }else row.envelope=0
   if(b.legacy&&test!==null)d.output=1+test*(b.max-1)
   multiRuntime.gains.set(key,combineValue(multiRuntime.gains.get(key),d.output,b.combine))
  }
 }
}
