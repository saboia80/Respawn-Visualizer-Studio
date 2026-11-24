import {audioDiagnostics} from './useAudioResponse'
import type {editorDefaults} from './projectSnapshot'
import type {MediaShape} from './mediaShapes'
import {glowDestination,glowTargetsObject,glowRuntime,glowGain,glowIsolationTest} from './glowAutomation'
import {multiRuntime,syncLegacy,targetKey,resolvedGlow,routingRuntime,legacyBinding} from './multiReactivity'

// Evaluated by the existing diagnostic refresh, never by each drawing operation.
export function glowContributions(s:typeof editorDefaults,shapes:MediaShape[]){
 const c=s.glowAutomation,destination=glowDestination(c,s,shapes),bindings=[...syncLegacy(s.multiReactivity.bindings,s.audioStudio)]
 if(audioDiagnostics.test!==null&&!bindings.some(b=>b.legacy))bindings.push(legacyBinding(s.audioStudio))
 const running=(b:typeof bindings[number])=>b.enabled||(routingRuntime.tests.get(b.id)??0)>performance.now()||b.legacy&&audioDiagnostics.test!==null
 const stage=bindings.filter(b=>running(b)&&(b.target==='composition.glow'||b.target==='composition.brightness'))
 const objects=[...s.scene.layers.map(l=>({id:l.id,name:l.name||l.type,type:l.type,category:l.type==='particles'?'particles' as const:'visualizer' as const,staticText:!s.effects.glow?'Master glow off':l.staticGlow===false?'Static glow off':`Static glow on (${l.staticGlow===undefined?'legacy default':'explicit'})`,visible:l.visible!==false&&!s.scene3D&&(l.type!=='particles'||s.effects.particles),staticGain:l.staticGlow===false?0:1,reaction:s.effects.audio?'Original Audio FX ('+l.audioBand+')':'none'})),...shapes.map(x=>({id:x.id,name:x.name,type:x.shape,category:'media' as const,staticText:`Static halo ${x.glowIntensity} / 100`,visible:x.visible,staticGain:1,reaction:x.animation.reaction==='glow'?`Object reaction: ${x.animation.source}`:'none'}))]
 return objects.map(o=>{
  const property=o.category==='particles'?'particles.glow':o.category==='media'?'media.glow':null
  const local=bindings.filter(b=>running(b)&&property&&b.target===property&&(o.category==='media'?b.shapeId===o.id:!b.layerId||b.layerId===o.id))
  const automated=c.enabled&&destination.available&&glowTargetsObject(c,o.category,o.id)
  const describe=(b:typeof bindings[number])=>{const key=targetKey(b.target,b.shapeId,b.layerId),active=multiRuntime.gains.has(key);return `${b.id} (${b.target}; ${b.legacy&&audioDiagnostics.test!==null?'temporary legacy test':(routingRuntime.tests.get(b.id)??0)>performance.now()?'temporary Test Effect':b.legacy?'linked legacy':b.layerId||b.shapeId?'individual':'global'}; ${b.source}; Min ${b.min}; ${active?'active output '+(multiRuntime.diagnostics.get(b.id)?.output??1).toFixed(3):'configured, inactive'})`}
  const gain=o.category==='visualizer'?glowGain('visualizer',o.id,o.staticGain):resolvedGlow(o.category,o.id,o.staticGain)
  return {...o,automated,automation:automated?`${(c.scope??'global')==='global'?'Global':'Individual'} ${c.source}; envelope ${glowRuntime.value.toFixed(3)}; Base ${c.base}`:'No Glow Automation on this ID',multi:local.map(describe),global:stage.map(describe),stageAutomation:c.enabled&&(c.scope??'global')==='global'&&c.targets.includes('composition')?`Global Glow Automation: ${c.source}; Base ${c.base}`:'No global composition envelope',stageRadius:glowRuntime.stageRadius,stageFilter:glowRuntime.stageFilter,inheritedFilter:glowRuntime.inheritedFilter,effectiveGain:o.visible&&(o.category==='media'||s.effects.glow)?gain:0,test:glowIsolationTest.target?.id===o.id&&glowIsolationTest.target.until>performance.now()}
 })
}
