import {createLayer} from '../src/visualizerScene'
import {renderScene} from '../src/sceneRenderer'
import {renderScene as before} from './fixtures/targetedBefore'
import {glowRuntime,glowGain} from '../src/glowAutomation'
import {multiRuntime,targetKey,resolvedGlow} from '../src/multiReactivity'
export function targetedVisual(){
 const a={...createLayer('circular-spectrum','#ff77dd','bass',64),id:'a'},b={...createLayer('spectrum-bars','#77ddff','mid',64),id:'b'},p={...createLayer('particles','#bbaaee','all',128),id:'p'},fx={audio:true,particles:true,glow:true,neon:true,symmetry:true},data=new Uint8Array(256).fill(120)
 const scene={layers:[a,b,p],animationSettings:{speed:1,symmetry:true}},old={...glowRuntime},gains=[...multiRuntime.gains],tests=[...multiRuntime.testGains]
 const draw=(layers:typeof scene.layers,mode:'performance'|'balanced'|'quality',original=false)=>{const c=document.createElement('canvas');c.width=640;c.height=360;(original?before:renderScene)(c.getContext('2d')!,{...scene,layers},data,640,360,10000,fx,mode);return c}
 const pixels=(c:HTMLCanvasElement)=>c.getContext('2d')!.getImageData(0,0,640,360).data
 const diff=(a:Uint8ClampedArray,b:Uint8ClampedArray)=>a.reduce((n,v,i)=>n+(v!==b[i]?1:0),0)
 try{
  multiRuntime.gains.clear();multiRuntime.testGains.clear();Object.assign(glowRuntime,{enabled:true,scope:'global',value:.5,targets:new Set(['visualizer','particles','media','composition']),available:true})
  const quality=[]
  for(const mode of ['performance','balanced','quality'] as const){const globalDiff=diff(pixels(draw(scene.layers,mode)),pixels(draw(scene.layers,mode,true)));if(globalDiff)throw Error('Legacy global pixels changed: '+mode+' '+globalDiff);glowRuntime.enabled=false;const offDiff=diff(pixels(draw(scene.layers,mode)),pixels(draw(scene.layers,mode,true)));if(offDiff)throw Error('Disabled pixels changed');glowRuntime.scope='layer';glowRuntime.layerId='a';const baseA=pixels(draw([a],mode)),baseB=pixels(draw([b],mode)),baseP=pixels(draw([p],mode));glowRuntime.enabled=true;const selected=diff(pixels(draw([a],mode)),baseA),untouched=diff(pixels(draw([b],mode)),baseB);glowRuntime.layerId='p';const selectedParticle=diff(pixels(draw([p],mode)),baseP);if(!selected||untouched||!selectedParticle)throw Error('Scoped halo quality isolation failed: '+mode);quality.push({mode,globalChannelsDifferent:globalDiff,disabledChannelsDifferent:offDiff,scopedVisualizerChannelsChanged:selected,unselectedChannelsChanged:untouched,scopedParticleChannelsChanged:selectedParticle});glowRuntime.scope='global';glowRuntime.enabled=true}
  Object.assign(glowRuntime,{scope:'layer',layerId:'a',value:.1});const targeted=pixels(draw([a],'quality'));glowRuntime.enabled=false;const baselineA=pixels(draw([a],'quality')),baselineB=pixels(draw([b],'quality'));glowRuntime.enabled=true
  if(!diff(targeted,baselineA)||diff(pixels(draw([b],'quality')),baselineB))throw Error('Layer scope did not isolate pixels')
  glowRuntime.enabled=false;const baselineP=pixels(draw([p],'quality'));glowRuntime.enabled=true;glowRuntime.layerId='p';if(!diff(pixels(draw([p],'quality')),baselineP))throw Error('Selected particle halo did not change pixels');if(diff(pixels(draw([a],'quality')),baselineA)||diff(pixels(draw([b],'quality')),baselineB))throw Error('Particle scope leaked to visualizers');multiRuntime.gains.set(targetKey('particles.glow','','p'),1.5);if(resolvedGlow('particles','p')!==1.5)throw Error('Maximum failed')
  multiRuntime.testGains.set(targetKey('particles.glow','','p'),.2);glowRuntime.value=4;if(resolvedGlow('particles','p')!==.2)throw Error('Test priority failed');multiRuntime.testGains.clear();if(resolvedGlow('particles','p')!==4)throw Error('Test end restore failed')
  glowRuntime.layerId='a';if(resolvedGlow('particles','p')!==1.5)throw Error('Different objects interfere')
  glowRuntime.enabled=false;const disabled=pixels(draw([a],'quality'));if(diff(disabled,baselineA))throw Error('Automation off changed visual baseline')
  const sheet=document.createElement('canvas');sheet.width=1920;sheet.height=400;const ctx=sheet.getContext('2d')!;ctx.fillStyle='#110c1f';ctx.fillRect(0,0,1920,400);[false,true,true].forEach((enabled,i)=>{Object.assign(glowRuntime,{enabled,scope:'layer',layerId:i===2?'b':'a',value:.1});ctx.drawImage(draw([a,b],'quality'),i*640,40);ctx.fillStyle='white';ctx.fillText(['Original halos','Only A automated','Only B automated'][i],i*640+16,25)})
  return {quality,selectedLayerChannelsChanged:diff(targeted,baselineA),unselectedLayerChannelsChanged:0,selectedParticlePixels:true,maximum:true,testPriorityRestores:true,independentObjects:true,comparison:sheet.toDataURL()}
 }finally{Object.assign(glowRuntime,old);multiRuntime.gains.clear();for(const [k,v]of gains)multiRuntime.gains.set(k,v);multiRuntime.testGains.clear();for(const [k,v]of tests)multiRuntime.testGains.set(k,v)}
}
