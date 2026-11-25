import { compileGlow, glowRuntime, glowApplies, glowDestination, glowIsolationTest } from './glowAutomation'
import { availableTargets, legacyBinding, LEGACY_ID, ReactivityEngine, multiRuntime, reactivityGain, syncLegacy, targetKey, routingRuntime } from './multiReactivity'
import { readFloatSpectrum, readTimeSignal, samplingStats } from './audioSampling'
import { useEffect, useMemo, useState, useRef } from 'react'
import type { AppShellProps } from './components/AppShell'
import { bands, normalizeBand } from './audioDSP'

export const audioSignals={bands:[0,0,0,0,0,0],rms:0}
export const audioDiagnostics={source:'',raw:0,thresholded:0,smoothed:0,final:1,connected:false,test:null as number|null,monitorFrequency:false}
// The export scheduler advances this same engine; it never instantiates a second one.
export const audioResponseClock={update:null as (()=>void)|null,analyser:null as AnalyserNode|null}
export const audioResponseReadyEvent='respawn-audio-response-ready'
export function useAudioResponse(props:AppShellProps){
 const [studio,setStudio]=useState<AnalyserNode|null>(null)
 useEffect(()=>{
  if(!props.analyser){setStudio(null);return}
  const node=props.analyser.context.createAnalyser();node.fftSize=4096
  const silent=props.analyser.context.createGain();silent.gain.value=0
  props.analyser.connect(node);node.connect(silent);silent.connect(props.analyser.context.destination);setStudio(node)
  return()=>{props.analyser?.disconnect(node);node.disconnect();silent.disconnect()}
 },[props.analyser])
 const c=props.settings.audioStudio,g=props.settings.glowAutomation,m=props.settings.multiReactivity,mediaId=props.library.snapshot.slots.audio||''
 const automation=useMemo(()=>compileGlow(g,c.markers,mediaId,c.bpm,c.offset),[g,c.markers,c.bpm,c.offset,mediaId])
 const bindings=useMemo(()=>{const rows=syncLegacy(m.bindings,c);return rows.some(b=>b.legacy)?rows:[...rows,legacyBinding(c)]},[m,c])
 const projectId=props.library.session.project?.id||''
 useEffect(()=>{glowIsolationTest.target=null;routingRuntime.tests.clear();routingRuntime.highlight={id:'',until:0}},[projectId])
 useEffect(()=>{glowIsolationTest.target=null},[g.scope,g.layerId,g.shapeId])
 const clock=useRef<{engine:ReactivityEngine|null;projectId:string;mediaId:string;time:number}>({engine:null,projectId:'',mediaId:'',time:0})
 const engine=useMemo(()=>new ReactivityEngine(bindings,c,mediaId,clock.current.projectId===projectId&&clock.current.mediaId===mediaId?clock.current.engine??undefined:undefined),[bindings,c,mediaId,projectId])
 const glowAvailable=glowDestination(g,props.settings,props.library.snapshot.shapes).available
 const connectionKeys=JSON.stringify(availableTargets(props.settings,props.library.snapshot.shapes,props.library.snapshot.route).map(x=>targetKey(x.target,x.shapeId,x.layerId)))
 const connections=useMemo(()=>new Set<string>(JSON.parse(connectionKeys)),[connectionKeys])
 useEffect(()=>{
  glowRuntime.source=g.source;glowRuntime.base=g.base;glowRuntime.targets=new Set(g.targets);glowRuntime.scope=g.scope??'global';glowRuntime.layerId=g.layerId??'';glowRuntime.shapeId=g.shapeId??'';glowRuntime.available=glowAvailable;multiRuntime.diagnostics.clear()
  for(const row of engine.rows)multiRuntime.diagnostics.set(row.binding.id,row.diagnostic)
  let frame=0,last=performance.now(),previousTime=clock.current.time,reset=!clock.current.engine||clock.current.projectId!==projectId||clock.current.mediaId!==mediaId,targetNode:HTMLElement|null=null,previousFilter=''
  const fft=new Float32Array(studio?.frequencyBinCount||0),wave=new Float32Array(studio?.fftSize||0)
  clock.current={engine,projectId,mediaId,time:previousTime}
  const usable=engine.rows.filter(r=>r.binding.enabled&&connections.has(targetKey(r.binding.target,r.binding.shapeId,r.binding.layerId))&&(!r.binding.legacy||c.mediaId===mediaId))
  const hasFrequency=usable.some(r=>['sub','bass','lowmid','mid','highmid','treble'].includes(r.binding.source)),hasRms=usable.some(r=>r.binding.source==='rms')
  if(studio)studio.smoothingTimeConstant=c.smoothing
  const audio=props.audioRef.current,seek=()=>{reset=true};audio?.addEventListener('seeking',seek)
  const releaseTarget=()=>{if(targetNode){targetNode.style.filter=previousFilter;delete targetNode.dataset.audioValue;delete targetNode.dataset.glowValue;delete targetNode.dataset.multiBrightness;delete targetNode.dataset.multiGlow}targetNode=null}
  const update=()=>{
   const start=multiRuntime.measure?performance.now():0,now=performance.now(),dt=Math.min(.1,(now-last)/1000);last=now
   const node=props.stageRef.current,time=audio?.currentTime||0,matching=c.mediaId===mediaId
   const playing=!!audio&&!audio.paused&&!audio.ended&&!!mediaId&&!!node?.isConnected
   const beforeFft=samplingStats.float,beforeTime=samplingStats.time
   const needFft=playing&&studio&&(hasFrequency||audioDiagnostics.monitorFrequency)
   if(needFft){readFloatSpectrum(studio,fft);for(let i=0;i<6;i++)audioSignals.bands[i]=normalizeBand(fft,studio.context.sampleRate,studio.fftSize,bands[i][0],bands[i][1],c.floor,1)}else audioSignals.bands.fill(0)
   audioSignals.rms=0
   if(playing&&studio&&hasRms){readTimeSignal(studio,wave);let sum=0;for(let i=0;i<wave.length;i++)sum+=wave[i]*wave[i];audioSignals.rms=Math.min(1,Math.sqrt(sum/wave.length))}
   glowRuntime.enabled=g.enabled;glowRuntime.time=time;glowRuntime.value=g.enabled?(matching||g.source==='manual'?automation.evaluate(time):g.base):0
   engine.step(time,dt,playing,!!mediaId,reset||time<previousTime-.01||Math.abs(time-previousTime)>.25,audioSignals,connections,audioDiagnostics.test,matching)
   reset=false;previousTime=time;clock.current.time=time
   if(node!==targetNode){releaseTarget();targetNode=node;previousFilter=node?.style.filter||'';glowRuntime.inheritedFilter=node?getComputedStyle(node).filter:'none'}
   const brightness=reactivityGain('composition.brightness'),value=multiRuntime.diagnostics.get(LEGACY_ID),glowValue=reactivityGain('composition.glow')
   const radius0=Math.max(0,Math.round(glowValue*500)/500-1)*30
   const radius=Math.round(Math.max(radius0,!multiRuntime.testGains.has('composition.glow')&&glowApplies('composition')?12*glowRuntime.value:0)*20)/20
   glowRuntime.stageRadius=radius
   if(glowIsolationTest.target&&glowIsolationTest.target.until<=now)glowIsolationTest.target=null
   if(node){const q=Math.round(brightness*500)/500,filter=`${previousFilter}${Math.abs(q-1)>.001?` brightness(${q})`:''}${radius>0?` drop-shadow(0 0 ${radius}px #a855f7)`:''}`.trim();if(node.style.filter!==filter)node.style.filter=filter;glowRuntime.stageFilter=node.style.filter||'none'
    for(const [key,v] of [['audioValue',value?.output??1],['glowValue',glowRuntime.value],['multiBrightness',brightness],['multiGlow',glowValue]] as const){const text=String(v);if(node.dataset[key]!==text)node.dataset[key]=text}
   }
   Object.assign(audioDiagnostics,{source:c.source,raw:value?.raw??0,thresholded:value?.gated??0,smoothed:value?.smoothed??0,final:value?.output??1,connected:value?.connected??false})
   multiRuntime.frames++;multiRuntime.fftReads+=samplingStats.float-beforeFft;multiRuntime.timeReads+=samplingStats.time-beforeTime;if(multiRuntime.measure)multiRuntime.updateMs+=performance.now()-start
  }
  const draw=()=>{if(!props.stageRef.current?.dataset.exportTarget)update();frame=requestAnimationFrame(draw)}
  audioResponseClock.update=update
  audioResponseClock.analyser=studio?props.analyser:null
  if(studio)window.dispatchEvent(new Event(audioResponseReadyEvent))
  draw()
  return()=>{if(audioResponseClock.update===update){audioResponseClock.update=null;audioResponseClock.analyser=null}cancelAnimationFrame(frame);audio?.removeEventListener('seeking',seek);releaseTarget();multiRuntime.gains.clear();multiRuntime.testGains.clear();multiRuntime.diagnostics.clear();glowRuntime.enabled=false;glowRuntime.value=0;glowRuntime.stageRadius=0;glowRuntime.stageFilter='';glowRuntime.inheritedFilter='';audioDiagnostics.connected=false}
 },[engine,connections,c,g,automation,studio,mediaId,projectId,glowAvailable])
 return studio
}
export function isLegacyGrid(m:{kind:string;id:string;confidence:number;confirmed:boolean}){return m.kind==='beat'&&!m.id.startsWith('beat-')&&m.confidence===1&&m.confirmed}
