import type { AppShellProps } from './AppShell'
import { availableTargets, createBinding, MAX_BINDINGS, multiRuntime, syncLegacy, targetKey } from '../multiReactivity'
import type { Binding, Source, Target } from '../multiReactivity'
const labels:Record<Source,string>={sub:'Sub Bass',bass:'Bass',lowmid:'Low Mid',mid:'Mid',highmid:'High Mid',treble:'Treble',rms:'RMS energy',beat:'Detected Beats',drop:'Confirmed Drops',custom:'Custom Markers',grid:'BPM Grid (timing)'}
export default function MultiReactivityPanel({props}:{props:AppShellProps}){
 const c=props.settings.audioStudio,rows=syncLegacy(props.settings.multiReactivity.bindings,c),options=availableTargets(props.settings,props.library.snapshot.shapes,props.library.snapshot.route)
 const change=(id:string,patch:Partial<Binding>)=>props.onSetting(s=>{
  const list=syncLegacy(s.multiReactivity.bindings,s.audioStudio).map(b=>b.id===id?{...b,...patch}:b),b=list.find(x=>x.id===id)!
  const audio=b.legacy?{...s.audioStudio,enabled:b.enabled,source:b.source,destination:b.target==='composition.glow'?'glow':'brightness',sensitivity:b.sensitivity,threshold:b.threshold,min:b.min,max:b.max,attack:b.attack,release:b.release,invert:b.invert}:s.audioStudio
  return {...s,audioStudio:audio,multiReactivity:{version:1,bindings:list}}
 })
 const add=(copy?:Binding)=>props.onSetting(s=>{const list=syncLegacy(s.multiReactivity.bindings,s.audioStudio);return list.length>=MAX_BINDINGS?s:{...s,multiReactivity:{version:1,bindings:[...list,copy?{...copy,id:crypto.randomUUID(),legacy:false}:createBinding()]}}})
 const remove=(b:Binding)=>props.onSetting(s=>({...s,audioStudio:b.legacy?{...s.audioStudio,enabled:false}:s.audioStudio,multiReactivity:{version:1,bindings:syncLegacy(s.multiReactivity.bindings,s.audioStudio).filter(x=>x.id!==b.id)}}))
 const number=(b:Binding,key:'sensitivity'|'threshold'|'min'|'max'|'attack'|'release',label:string,max=10)=><label key={key}>{label}<input aria-label={`Mapping ${label}`} type="number" min={0} max={max} step="0.01" value={b[key]} onChange={e=>{const value=Math.max(0,Math.min(max,+e.target.value||0));change(b.id,key==='min'?{min:value,max:Math.max(value,b.max)}:key==='max'?{max:value,min:Math.min(value,b.min)}:{[key]:value})}}/></label>
 return <section className="card multi-reactivity"><div className="multi-heading"><h2>Multi-Reactivity</h2><button onClick={()=>add()} disabled={rows.length>=MAX_BINDINGS}>Add mapping</button><span>{rows.length} / {MAX_BINDINGS}</span></div>
 <p>Independent mappings share the same audio samples. Continuous sources return to neutral on pause; timestamped events hold at the playhead. Detected Beats, confirmed Drops and BPM Grid remain separate.</p>
 <p>1 keeps the original amount. Additive combines changes around 1; Maximum and Multiply combine mapping outputs in list order. Glow Automation keeps its timeline gate; composition glow uses a single shared halo.</p>
 <p>Original effect switches still apply. Destinations reflect the last editor route and its visible layers. Visit Concept Art or Elements to configure Concert Stage. The Audio preview shows composition destinations; inspect other effects in the editor.</p>
 {!rows.length&&<div className="multi-empty">No mappings yet. Add a source and an available destination to start.</div>}
 {rows.map((b,i)=>{const d=multiRuntime.diagnostics.get(b.id),key=targetKey(b.target,b.shapeId),choices=b.legacy?options.filter(o=>o.target.startsWith('composition.')):options,connected=!!d?.connected
 return <details className="multi-binding" data-binding-id={b.id} key={b.id} open={i===0}><summary>{i+1}. {labels[b.source]} → {options.find(o=>targetKey(o.target,o.shapeId)===key)?.label||'Unavailable destination'} <span>{b.enabled?(connected?'Connected':'Disconnected'):'Disabled'}</span></summary>
 <div className="multi-actions"><label><input aria-label="Mapping enabled" type="checkbox" checked={b.enabled} onChange={e=>change(b.id,{enabled:e.target.checked})}/>Enabled</label><button onClick={()=>add(b)} disabled={rows.length>=MAX_BINDINGS}>Duplicate mapping</button><button onClick={()=>remove(b)}>Delete mapping</button></div>
 {b.legacy&&<p>Linked to the existing Reactivity controls; applied once. Duplicate for an independent mapping with more sources/destinations.</p>}
 <label>Source<select aria-label="Mapping source" value={b.source} onChange={e=>change(b.id,{source:e.target.value as Source})}>{Object.entries(labels).filter(([s])=>!b.legacy||!['rms','custom','grid'].includes(s)).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
 <label>Target<select aria-label="Mapping target" value={key} onChange={e=>{const o=options.find(x=>targetKey(x.target,x.shapeId)===e.target.value)!;change(b.id,{target:o.target as Target,shapeId:o.shapeId})}}>{!choices.some(o=>targetKey(o.target,o.shapeId)===key)&&<option value={key} disabled>Unavailable destination (preserved)</option>}{choices.map(o=><option value={targetKey(o.target,o.shapeId)} key={targetKey(o.target,o.shapeId)}>{o.label}</option>)}</select></label>
 {b.source==='grid'&&c.bpm<=0&&<p>Set BPM in Markers to drive the grid.</p>}
 {b.source==='drop'&&!c.markers.some(m=>m.kind==='drop'&&m.confirmed)&&<p>No confirmed drops. Confirm suggestions in Markers to use this source.</p>}
 {b.source==='custom'&&!c.markers.some(m=>m.kind==='custom')&&<p>No custom markers yet. Add them in Markers.</p>}
 <div className="multi-fields">{number(b,'sensitivity','Sensitivity')}{number(b,'threshold','Threshold',1)}{number(b,'min','Min')}{number(b,'max','Max')}{number(b,'attack','Attack (s)')}{number(b,'release','Release (s)')}</div>
 <label><input aria-label="Mapping invert" type="checkbox" checked={b.invert} onChange={e=>change(b.id,{invert:e.target.checked})}/>Invert</label>
 <label>Combine<select aria-label="Mapping combine" value={b.combine} onChange={e=>change(b.id,{combine:e.target.value as Binding['combine']})}><option value="max">Maximum</option><option value="add">Additive (clamped)</option><option value="multiply">Multiply</option></select></label>
 <div className="multi-diagnostics"><label>Input <meter min={0} max={1} value={d?.raw??0}/><output data-multi-input>{(d?.raw??0).toFixed(3)}</output></label><label>Output <meter min={0} max={10} value={d?.output??1}/><output data-multi-output>{(d?.output??1).toFixed(3)}</output></label><span data-multi-connected>{b.enabled?(connected?'Connected to configured editor destination':'No matching audio or supported destination'):'Disabled'}</span></div>
 </details>})}
 <p>2D Canvas scale/intensity and Media Shapes are supported. 3D scale/particle intensity are deferred; use the existing Glow Automation Bloom destination. PNG preserves supported 2D/Media multipliers; composition filters and Concert Stage are not part of the current PNG export. No video export.</p>
 </section>
}
