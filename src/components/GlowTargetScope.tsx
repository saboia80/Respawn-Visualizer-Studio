import {audioDiagnostics} from '../useAudioResponse'
import GlowContributions from './GlowContributions'
import type { AppShellProps } from './AppShell'
import { glowDestination, glowTargetsObject, glowIsolationTest } from '../glowAutomation'
import type { GlowConfig, GlowScope } from '../glowAutomation'
import { highlightTarget, routingRuntime } from '../multiReactivity'
import { showRoutingEditor } from './MultiReactivityPanel'

export default function GlowTargetScope({props}:{props:AppShellProps}){
 const c=props.settings.glowAutomation,scope=c.scope??'global',destination=glowDestination(c,props.settings,props.library.snapshot.shapes)
 const set=(patch:Partial<GlowConfig>)=>props.onSetting(s=>({...s,glowAutomation:{...s.glowAutomation,...patch}}))
 const selected=props.routingSelection||'',selectionExists=selected.startsWith('layer:')?props.settings.scene.layers.some(l=>l.id===selected.slice(6)):selected.startsWith('media:')&&props.library.snapshot.shapes.some(s=>s.id===selected.slice(6))
 const objects=scope==='layer'?props.settings.scene.layers.map(l=>({id:l.id,name:l.name||l.type,type:l.type})):props.library.snapshot.shapes.map(s=>({id:s.id,name:s.name,type:s.shape}))
 const id=scope==='layer'?c.layerId||'':c.shapeId||''
 const testing=glowIsolationTest.target?.scope===scope&&glowIsolationTest.target.id===id&&glowIsolationTest.target.until>performance.now()
 const conflicts=props.settings.multiReactivity.bindings.filter(b=>b.enabled&&(
  b.target==='composition.glow'&&glowTargetsObject(c,'composition')||
  b.target==='media.glow'&&glowTargetsObject(c,'media',b.shapeId)||
  b.target==='particles.glow'&&(glowTargetsObject(c,'particles',b.layerId)||!b.layerId&&scope==='layer'&&props.settings.scene.layers.some(l=>l.id===c.layerId&&l.type==='particles'))
 ))
 return <fieldset className="glow-target-scope"><legend>Target Scope</legend>
 <label>Target Scope<select aria-label="Glow Target Scope" value={scope} onChange={e=>set({scope:e.target.value as GlowScope})}><option value="global">Global Composition</option><option value="layer">Selected 2D Layer</option><option value="media">Selected Media Shape</option></select></label>
 <button disabled={!selectionExists} onClick={()=>set(selected.startsWith('layer:')?{scope:'layer',layerId:selected.slice(6)}:{scope:'media',shapeId:selected.slice(6)})}>Use Audio Routing selection</button>
 {scope==='global'?<p className="routing-conflict">Global scope: automation affects every object in the checked destination categories. Composition adds a stage halo. Select an individual scope to automate only one object. Original destination checkboxes are preserved when changing scope.</p>:<>
 <label>Object<select aria-label="Glow target object" value={id} onChange={e=>{set(scope==='layer'?{layerId:e.target.value}:{shapeId:e.target.value});props.onRoutingSelection?.((scope==='layer'?'layer:':'media:')+e.target.value)}}>{!objects.some(o=>o.id===id)&&<option value={id} disabled>Object missing · {id||'choose a destination'}</option>}{objects.map(o=><option key={o.id} value={o.id}>{o.name} · {o.type} · {o.id}</option>)}</select></label>
 <p><strong>{destination.name}</strong> · {destination.type} · ID <code>{destination.id||'not selected'}</code></p>
 <button disabled={!destination.available} onClick={()=>{props.onRoutingSelection?.((scope==='layer'?'layer:':'media:')+id);highlightTarget(id);showRoutingEditor(props.library.snapshot.route)}}>Locate Glow Target</button>
 </>}
 {scope!=='global'&&<div><button disabled={!destination.available} onClick={()=>{audioDiagnostics.test=null;routingRuntime.tests.clear();glowIsolationTest.target={scope:scope as 'layer'|'media',id,until:performance.now()+8000};highlightTarget(id)}}>Test Glow Isolation</button><button onClick={()=>{glowIsolationTest.target=null}}>End Glow Test</button><span data-glow-isolation-test>{testing?'Only this ID receives a temporary pulse (8 seconds)':'Snapshot is not changed by the test'}</span></div>}
 <p role="status" data-glow-target-status>{destination.status}{!c.enabled?' · Automation disabled':''}</p>
 <p className="routing-wire" data-glow-connection>{c.source} → {destination.name} → Glow {destination.id&&<code>{destination.id}</code>}</p>
 {conflicts.length>0&&<p className="routing-conflict">Shared glow with {conflicts.length} Multi/legacy mapping(s): Maximum. Test Effect temporarily has priority; ending it restores this envelope.</p>}
 <p>Only this selected ID receives the Glow Automation envelope. Source changes events, never the target ID. Other lighting contributions are listed below; other objects retain their original static glow. Individual 3D meshes are unsupported. Layer glow requires the original glow switch; Media Shapes keep their own artistic blur and shadow.</p>
 <GlowContributions props={props}/>
 </fieldset>
}
