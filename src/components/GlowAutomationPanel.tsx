import GlowTargetScope from './GlowTargetScope'
import { useEffect, useMemo, useRef } from 'react'
import type { RefObject } from 'react'
import type { AppShellProps } from './AppShell'
import { compileGlow, glowGridPhase } from '../glowAutomation'
import type { GlowConfig, GlowTarget } from '../glowAutomation'

export default function GlowAutomationPanel({props,zoom,waveformScroll}:{props:AppShellProps;zoom:number;waveformScroll:RefObject<HTMLDivElement|null>}) {
  const c=props.settings.glowAutomation,a=props.settings.audioStudio
  const set=(changes:Partial<GlowConfig>)=>props.onSetting(s=>({...s,glowAutomation:{...s.glowAutomation,...changes}}))
  const timeline=useMemo(()=>compileGlow(c,a.markers,props.library.snapshot.slots.audio||'',a.bpm,a.offset),[c,a.markers,a.bpm,a.offset,props.library.snapshot.slots.audio])
  const canvas=useRef<HTMLCanvasElement>(null)
  useEffect(()=>{
    const ctx=canvas.current?.getContext('2d');if(!ctx)return
    const duration=Math.max(.01,props.duration),w=Math.min(16000,Math.round(1200*zoom)),h=170
    canvas.current!.width=w
    ctx.clearRect(0,0,w,h);ctx.fillStyle='#100b1e';ctx.fillRect(0,0,w,h)
    ctx.strokeStyle='#b67aff';ctx.lineWidth=2;ctx.beginPath()
    const times=Array.from({length:w},(_,x)=>x/(w-1)*duration)
    const add=(time:number)=>{for(const delta of [0,c.attack/2,c.attack,c.attack+c.hold,c.attack+c.hold+c.release/2,c.attack+c.hold+c.release])if(time+delta>=0&&time+delta<=duration)times.push(time+delta)}
    for(const e of timeline.events)add(e.time)
    if(c.source==='grid'&&a.bpm>0){const step=60/a.bpm;for(let t=glowGridPhase(a.bpm,a.offset);t<duration;t+=step)add(t)}
    times.sort((x,y)=>x-y)
    times.forEach((time,i)=>{const x=time/duration*w,v=timeline.evaluate(time),y=h-12-v/Math.max(.01,c.limit)*(h-24);if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y)});ctx.stroke()
    ctx.fillStyle='#ffcf69';for(const e of timeline.events)ctx.fillRect(e.time/duration*w,0,1,12)
    if(c.source==='grid'&&a.bpm>0){ctx.fillStyle='#82768c';const step=60/a.bpm;for(let t=glowGridPhase(a.bpm,a.offset);t<duration;t+=step)ctx.fillRect(t/duration*w,0,1,12)}
  },[timeline,c.limit,c.source,c.attack,c.hold,c.release,a.bpm,a.offset,props.duration,zoom])
  const numeric=(key:'base'|'peak'|'limit'|'attack'|'hold'|'release'|'manual',label:string,max:number)=><label key={key}>{label}<input aria-label={`Glow ${label}`} type="number" min={0} max={max} step="0.01" value={c[key]} onChange={e=>{const value=Math.max(0,Math.min(max,+e.target.value));if(key==='limit')set({limit:value,peak:Math.min(c.peak,value),base:Math.min(c.base,value)});else if(key==='peak')set({peak:value,base:Math.min(c.base,value)});else set({[key]:value})}}/></label>
  return <section className="card glow-automation"><h2>Glow Automation</h2>
    <label><input aria-label="Enable Glow Automation" type="checkbox" checked={c.enabled} onChange={e=>set({enabled:e.target.checked})}/>Enable automation</label>
    <label>Event source<select aria-label="Glow event source" value={c.source} onChange={e=>set({source:e.target.value as GlowConfig['source']})}>{[['beat','Detected Beats'],['drop','Confirmed Drops'],['custom','Custom Markers'],['grid','BPM Grid (timing only)'],['frequency','Frequency transients'],['manual','Manual']].map(([v,label])=><option key={v} value={v}>{label}</option>)}</select></label>
    {c.source==='drop'&&<label><input type="checkbox" checked={c.includeUnconfirmedDrops} onChange={e=>set({includeUnconfirmedDrops:e.target.checked})}/>Include unconfirmed drop suggestions</label>}
    {c.source==='frequency'&&<><label>Frequency band<select aria-label="Glow frequency band" value={c.band} onChange={e=>set({band:+e.target.value})}>{['Sub','Bass','Low Mid','Mid','High Mid','Treble'].map((x,i)=><option key={x} value={i}>{x}</option>)}</select></label><p>Measured band-pass transients from the audio analysis, not kick classifications. {c.frequencyMediaId===props.library.snapshot.slots.audio?`${timeline.events.length} events in this band.`:'Analyze the current audio to create seekable frequency events.'}</p></>}
    {c.source==='custom'&&<details><summary>Custom marker references</summary><label><input type="checkbox" checked={c.allCustom} onChange={e=>set({allCustom:e.target.checked})}/>Use all custom markers</label>{!c.allCustom&&a.markers.filter(m=>m.kind==='custom').map(m=><label key={m.id}><input type="checkbox" checked={c.markerIds.includes(m.id)} onChange={e=>set({markerIds:e.target.checked?[...c.markerIds,m.id]:c.markerIds.filter(id=>id!==m.id)})}/>{m.time.toFixed(2)} s</label>)}</details>}
    <div className="glow-fields">{numeric('limit','Limit',4)}{numeric('peak','Peak',c.limit)}{numeric('base','Base',c.peak)}{numeric('attack','Attack (s)',10)}{numeric('hold','Hold (s)',10)}{numeric('release','Release (s)',10)}{c.source==='manual'&&numeric('manual','Manual level',1)}</div>
    <label>Curve<select aria-label="Glow curve" value={c.curve} onChange={e=>set({curve:e.target.value as GlowConfig['curve']})}><option value="smooth">Smoothstep</option><option value="linear">Linear</option></select></label>
    <label>Overlap<select aria-label="Glow overlap" value={c.combine} onChange={e=>set({combine:e.target.value as GlowConfig['combine']})}><option value="max">Maximum</option><option value="sum">Clamped sum</option></select></label>
    <GlowTargetScope props={props}/><fieldset hidden={(c.scope??'global')!=='global'}><legend>Global Destinations</legend>{(['visualizer','particles','media','composition','bloom'] as GlowTarget[]).map(t=><label key={t}><input type="checkbox" checked={c.targets.includes(t)} onChange={e=>set({targets:e.target.checked?[...c.targets,t]:c.targets.filter(x=>x!==t)})}/>{t}</label>)}</fieldset>
    <p>Envelope follows the shared playhead, including pause, seek and loop. Stop returns to time zero. Existing destination glow switches remain in control. The Audio diagnostic block demonstrates only Global Composition; view other destinations in Create, Concept Art or Elements. Composition glow and legacy Audio Reactivity share one halo filter.</p>
    <div className="glow-scroll audio-scroll" onScroll={e=>{const node=waveformScroll.current;if(node&&node.scrollLeft!==e.currentTarget.scrollLeft)node.scrollLeft=e.currentTarget.scrollLeft}}><div className="glow-curve-wrap" style={{width:`${zoom*100}%`}}><canvas className="glow-curve" aria-label="Glow envelope timeline: click to seek" ref={canvas} width={1200} height={170} onClick={e=>props.onSeek(Math.max(0,Math.min(props.duration,(e.clientX-e.currentTarget.getBoundingClientRect().left)/e.currentTarget.clientWidth*props.duration)))}/><i className="glow-playhead" style={{left:`${props.time/Math.max(.01,props.duration)*100}%`}}/></div></div>
    <output data-glow-envelope={timeline.evaluate(props.time)}>At {props.time.toFixed(2)} s: {timeline.evaluate(props.time).toFixed(3)} · {c.enabled?'Enabled':'Disabled (curve preview only)'} · {c.source==='manual'?'Manual level':c.source==='grid'?'Independent BPM grid':`${timeline.events.length} selected events`}</output>
    <p>Gold ticks are events used by this envelope. Edit marker times in Markers. PNG includes the current 2D visualizer/particles and static media glow automation. Composition glow and Bloom automation are not included in PNG. Export Studio offers real-time WebM for supported 2D scenes; check its coverage before recording.</p>
  </section>
}
