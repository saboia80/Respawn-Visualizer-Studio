import { compileGlow, glowDefaults, glowGain, glowApplies, isolationGlowGain } from './glowAutomation'
import { smoothResponse } from './audioDSP'
import type { audioDefaults } from './audioDSP'
import type { MediaShape } from './mediaShapes'

export const MAX_BINDINGS=16
export const LEGACY_ID='legacy-audio-response'
export const sources=['sub','bass','lowmid','mid','highmid','treble','rms','beat','drop','custom','grid'] as const
export const targets=['composition.brightness','composition.glow','visualizer.scale','visualizer.intensity','particles.intensity','particles.glow','media.scale','media.opacity','media.glow','concert.lasers','concert.smoke','concert.fire'] as const
export type Source=typeof sources[number]
export type Target=typeof targets[number]
export type Binding={id:string;enabled:boolean;source:Source;target:Target;sensitivity:number;threshold:number;min:number;max:number;attack:number;release:number;invert:boolean;combine:'max'|'add'|'multiply';shapeId:string;layerId?:string;legacy:boolean}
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
    (b.layerId!==undefined&&(typeof b.layerId!=='string'||b.layerId.length>120||b.layerId!==''&&!/^(visualizer|particles)\./.test(b.target)))||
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
export const targetKey=(target:Target,shapeId='',layerId='')=>target.startsWith('media.')?target+':'+shapeId:layerId?target+':layer:'+layerId:target
export function combineValue(previous:number|undefined,value:number,mode:Binding['combine']){
 const result=previous===undefined?value:mode==='max'?Math.max(previous,value):mode==='add'?previous+value-1:previous*value
 return Math.max(0,Math.min(10,result))
}
export type SceneContract={scene3D:boolean;effects?:{particles:boolean;glow:boolean};scene:{layers:{id?:string;name?:string;visible?:boolean;type:string}[]};concertStageSettings:{effects:{lasers:{enabled:boolean};smoke:{enabled:boolean};fire:{enabled:boolean}}}}
export type Destination={target:Target;shapeId:string;layerId:string;label:string;status:string;available:boolean}
export function destinationOptions(s:SceneContract,shapes:MediaShape[],route:string='concept-art'){
 const options:Destination[]=[]
 const add=(target:Target,label:string,shapeId='',layerId='',status='Available in 2D / 3D')=>options.push({target,label,shapeId,layerId,status,available:status.startsWith('Available')})
 add('composition.brightness','Composition · Brightness');add('composition.glow','Composition · Glow')
 for(const category of ['visualizer','particles'] as const){
  const layers=s.scene.layers.filter(l=>category==='particles'?l.type==='particles':l.type!=='particles')
  const properties=category==='particles'?['intensity','glow']:['scale','intensity']
  const status=s.scene3D?'Unavailable in current scene · 2D only':!layers.length?'Object missing':layers.every(l=>l.visible===false)?'Object hidden':category==='particles'&&s.effects?.particles===false?'Object hidden · Particles disabled':'Available in 2D'
  for(const property of properties){const target=(category+'.'+property) as Target
   add(target,'Legacy global '+category+' · '+property,'','',property==='glow'&&s.effects?.glow===false?'Object hidden · Glow disabled':status)
   for(const layer of layers)if(layer.id)add(target,(layer.name||layer.type)+' · '+property,'',layer.id,layer.visible===false?'Object hidden':property==='glow'&&s.effects?.glow===false?'Object hidden · Glow disabled':status)
  }
 }
 for(const shape of shapes)for(const property of ['scale','opacity','glow'])add(('media.'+property) as Target,shape.name+' · '+property,shape.id,'',!shape.visible?'Object hidden':property==='glow'&&!(shape.glowIntensity>0||shape.animation.reaction==='glow')?'Unavailable in current scene · Enable object glow':'Available in 2D / 3D')
 for(const name of ['lasers','smoke','fire'] as const)add(('concert.'+name) as Target,'Concert Stage · '+name,'','',route!=='concept-art'&&route!=='elements'?'Unavailable in current scene · Concept Art / Elements only':!s.concertStageSettings.effects[name]?.enabled?'Object hidden · Effect disabled':route==='elements'?'Available in Elements':'Available in Concept Art')
 return options
}
export function availableTargets(s:SceneContract,shapes:MediaShape[],route?:string){return destinationOptions(s,shapes,route).filter(o=>o.available)}
export function destinationInfo(b:Binding,options:Destination[]){return options.find(o=>targetKey(o.target,o.shapeId,o.layerId)===targetKey(b.target,b.shapeId,b.layerId))??{label:'Missing object',status:'Object missing · Reconnect manually',available:false}}
export type Signals={bands:number[];rms:number}
export type Diagnostic={raw:number;gated:number;smoothed:number;output:number;connected:boolean}
export const routingRuntime={tests:new Map<string,number>(),highlight:{id:"",until:0}}
export const multiRuntime={testGains:new Map<string,number>(),gains:new Map<string,number>(),diagnostics:new Map<string,Diagnostic>(),frames:0,updateMs:0,measure:false,fftReads:0,timeReads:0}
export function reactivityGain(target:Target,id=''){
 const key=targetKey(target,target.startsWith('media.')?id:'',target.startsWith('media.')?'':id)
 const test=multiRuntime.testGains.get(key)??(!target.startsWith('media.')?multiRuntime.testGains.get(target):undefined)
 if(test!==undefined)return test
 return target.startsWith('media.')?multiRuntime.gains.get(key)??1:(multiRuntime.gains.get(target)??1)*(id?multiRuntime.gains.get(key)??1:1)
}
// All renderers resolve lighting here. A timeline at zero cannot erase a live Multi contribution.
export function resolvedGlow(target:'media'|'particles',id:string,staticGain=1){
 const isolation=isolationGlowGain(target,id);if(isolation!==undefined)return isolation
 const property=target==='media'?'media.glow':'particles.glow',key=targetKey(property,target==='media'?id:'',target==='particles'?id:'')
 if(multiRuntime.testGains.has(key)||target==='particles'&&multiRuntime.testGains.has(property))return Math.min(4,reactivityGain(property,id))
 const has=multiRuntime.gains.has(key)||target==='particles'&&multiRuntime.gains.has(property)
 return has?Math.max(glowApplies(target,id)?glowGain(target,id):0,Math.min(4,reactivityGain(property,id))):glowGain(target,id,staticGain)
}
export const highlightTarget=(id:string)=>{routingRuntime.highlight={id,until:performance.now()+2500}}
export const isHighlighted=(id:string)=>routingRuntime.highlight.id===id&&routingRuntime.highlight.until>performance.now()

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
  multiRuntime.gains.clear();multiRuntime.testGains.clear()
  for(const row of this.rows){const b=row.binding,d=row.diagnostic;const live=b.enabled||b.legacy&&test!==null,key=targetKey(b.target,b.shapeId,b.layerId),testing=(routingRuntime.tests.get(b.id)??0)>performance.now()
   d.connected=(live||testing)&&connected.has(key);d.raw=0;d.gated=0;d.smoothed=0;d.output=1
   if(!d.connected||!testing&&(!matching||((row.evaluate&&b.source!=='grid'||b.legacy)&&!eventMatching))&&!(b.legacy&&test!==null)){d.connected=false;row.envelope=0;continue}
   const active=row.evaluate?(!b.legacy||playing):playing
   if(active){d.raw=row.evaluate?row.evaluate(time):b.source==='rms'?signals.rms:signals.bands[sources.indexOf(b.source)]??0
    const scaled=Math.min(1,d.raw*b.sensitivity);d.gated=scaled>b.threshold?(scaled-b.threshold)/Math.max(.001,1-b.threshold):0
    const input=b.invert?1-d.gated:d.gated
    row.envelope=row.evaluate||reset?input:smoothResponse(input,row.envelope,dt,b.attack,b.release)
    d.smoothed=row.envelope;d.output=b.min+(b.max-b.min)*row.envelope
   }else row.envelope=0
   if(testing){const pulse=.5+.5*Math.sin(performance.now()/150);d.output=b.target.endsWith('opacity')||b.target.endsWith('intensity')?.15+.45*pulse:1.4+.6*pulse;d.smoothed=pulse;d.raw=0;multiRuntime.testGains.set(key,d.output)}
   else if(routingRuntime.tests.has(b.id))routingRuntime.tests.delete(b.id)
   if(b.legacy&&test!==null)d.output=1+test*(b.max-1)
   if(!active&&!testing&&!(b.legacy&&test!==null))continue
   multiRuntime.gains.set(key,combineValue(multiRuntime.gains.get(key),d.output,b.combine))
  }
 }
}
