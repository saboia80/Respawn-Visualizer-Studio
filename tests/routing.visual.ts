import {createLayer} from '../src/visualizerScene'
import {renderScene} from '../src/sceneRenderer'
import {audioDefaults} from '../src/audioDSP'
import {glowRuntime} from '../src/glowAutomation'
import {createBinding,ReactivityEngine,multiRuntime,targetKey,availableTargets,destinationOptions,destinationInfo,resolvedGlow,routingRuntime,validateMulti} from '../src/multiReactivity'
export async function routingVisual(){
 const a={...createLayer('circular-spectrum','#ff00ff','bass',32),id:'ring-a',name:'Ring A',position:{x:25,y:50}},b={...createLayer('circular-spectrum','#00ffff','bass',32),id:'ring-b',name:'Ring B',position:{x:75,y:50}},p={...createLayer('particles','#f4aaff','all',128),id:'particles-c'}
 const fx={audio:true,particles:true,glow:true,neon:true,symmetry:true},scene={layers:[a,b,p],animationSettings:{speed:1,symmetry:true}}
 const settings={scene3D:false,effects:fx,scene,concertStageSettings:{effects:{lasers:{enabled:false},smoke:{enabled:false},fire:{enabled:false}}}}
 const rows=[{...createBinding('a'),source:'bass' as const,target:'visualizer.scale' as const,layerId:a.id,threshold:0,attack:0,max:3},{...createBinding('b'),source:'treble' as const,target:'visualizer.intensity' as const,layerId:b.id,threshold:0,attack:0,min:0,max:2},{...createBinding('p'),source:'rms' as const,target:'particles.glow' as const,layerId:p.id,threshold:0,attack:0,min:0,max:3}]
 const connected=new Set(availableTargets(settings,[],'create').map(o=>targetKey(o.target,o.shapeId,o.layerId)))
 const signals={bands:[0,.5,0,0,0,.15],rms:.5},legacy={...audioDefaults,mediaId:'audio'}
 const render=(layer:typeof a)=>{const c=document.createElement('canvas');c.width=640;c.height=360;renderScene(c.getContext('2d')!,{...scene,layers:[layer]},new Uint8Array(256).fill(100),640,360,10000,fx);return c}
 const pixels=(c:HTMLCanvasElement)=>c.getContext('2d')!.getImageData(0,0,640,360).data
 const diff=(x:Uint8ClampedArray,y:Uint8ClampedArray)=>x.reduce((n,v,i)=>n+(v!==y[i]?1:0),0)
 const oldGains=[...multiRuntime.gains],oldGlow={...glowRuntime}
 try{
  multiRuntime.gains.clear();glowRuntime.enabled=false
  const baseline=[a,b,p].map(l=>pixels(render(l)))
  const engine=new ReactivityEngine(rows,legacy,'audio');engine.step(1,.016,true,true,true,signals,connected)
  const applied=[a,b,p].map(l=>pixels(render(l))),differences=applied.map((v,i)=>diff(v,baseline[i]));if(differences.some(n=>n===0))throw Error('One of three mappings did not render a visible change')
  const changed=new ReactivityEngine(rows.map(r=>r.id==='a'?{...r,max:1}:r),legacy,'audio',engine);changed.step(1,.016,true,true,false,signals,connected)
  if(diff(applied[1],pixels(render(b)))||diff(applied[2],pixels(render(p))))throw Error('Editing A changed other object pixels')
  if(!diff(applied[0],pixels(render(a))))throw Error('Editing A had no visual impact')
  const two=new ReactivityEngine([rows[0],{...rows[0],id:'second',combine:'multiply',max:2}],legacy,'audio');two.step(1,.016,true,true,true,signals,connected)
  if(multiRuntime.gains.get(targetKey('visualizer.scale','',a.id))!==3)throw Error('Same object composition failed')
  const off=new ReactivityEngine(rows.map(r=>r.id==='a'?{...r,enabled:false}:r),legacy,'audio');off.step(1,.016,true,true,true,signals,connected)
  if(diff(baseline[0],pixels(render(a)))||diff(applied[1],pixels(render(b)))||diff(applied[2],pixels(render(p))))throw Error('Disable changed other contributions')
  glowRuntime.enabled=true;glowRuntime.targets=new Set(['particles','media']);glowRuntime.value=0
  if(resolvedGlow('particles',p.id)!==1.5||!pixels(render(p)).some((v,i)=>v!==baseline[2][i]))throw Error('Timeline zero erased Multi')
  multiRuntime.gains.clear();if(resolvedGlow('particles',p.id)!==0)throw Error('Original Glow zero changed without Multi')
  const renamed={...settings,scene:{...scene,layers:[{...a,name:'Renamed'},b,p]}}
  if(!destinationInfo(rows[0],destinationOptions(renamed,[])).available)throw Error('Rename disconnected ID')
  const missing={...settings,scene:{...scene,layers:[b,p]}}
  if(!destinationInfo(rows[0],destinationOptions(missing,[])).status.startsWith('Object missing'))throw Error('Deleted target redirected')
  if(destinationInfo(rows[0],destinationOptions({...settings,scene3D:true},[])).available)throw Error('2D target connected to 3D')
  if(destinationInfo(rows[0],destinationOptions({...settings,scene:{...scene,layers:[{...a,visible:false},b,p]}},[])).available)throw Error('Hidden target connected')
  const hidden=pixels(render({...a,visible:false}));if(hidden.some((v,i)=>i%4===3&&v))throw Error('Hidden layer rendered')
  const before=JSON.stringify(rows);routingRuntime.tests.set('a',performance.now()+8000);off.step(1,.016,false,false,true,signals,connected)
  if((multiRuntime.gains.get(targetKey('visualizer.scale','',a.id))??1)<=1.3)throw Error('Test Effect did not work without audio')
  routingRuntime.tests.clear();off.step(1,.016,false,false,true,signals,connected)
  if(multiRuntime.gains.size||JSON.stringify(rows)!==before)throw Error('Test mutated snapshot or left a gain')
  for(const layerId of [1,{},'x'.repeat(121)]){let threw=false;try{validateMulti({version:1,bindings:[{...rows[0],layerId}]},legacy)}catch{threw=true}if(!threw)throw Error('Invalid layer reference accepted')}
  glowRuntime.enabled=true;glowRuntime.targets=new Set(['particles']);glowRuntime.value=4;multiRuntime.gains.clear();multiRuntime.testGains.clear();const strong=pixels(render(p));routingRuntime.tests.set('p',performance.now()+8000);engine.step(1,.016,false,false,true,signals,connected);const testPixels=pixels(render(p));if(!diff(strong,testPixels))throw Error('Strong timeline hid temporary test');routingRuntime.tests.clear();engine.step(1,.016,false,false,true,signals,connected);if(diff(strong,pixels(render(p))))throw Error('End test failed to restore strong timeline pixels');
  const sheet=document.createElement('canvas');sheet.width=1920;sheet.height=400;const ctx=sheet.getContext('2d')!;ctx.fillStyle='#10091c';ctx.fillRect(0,0,1920,400)
  glowRuntime.enabled=false;engine.step(1,.016,true,true,true,signals,connected);[a,b,p].forEach((l,i)=>{ctx.drawImage(render(l),i*640,40);ctx.fillStyle='white';ctx.fillText(['Bass → Ring A Scale','Treble → Ring B Intensity','RMS → Particle C Glow'][i],i*640+15,25)})
  return {threeIndependentPixelChanges:differences,editIsolation:true,disableIsolation:true,sameObjectMultiply:3,glowTimelineZeroKeepsMulti:true,hiddenMissing3D:true,testWithoutAudioRestores:true,strongAutomationTestPixelOverrideRestores:true,comparison:sheet.toDataURL()}
 }finally{multiRuntime.gains.clear();for(const [k,v]of oldGains)multiRuntime.gains.set(k,v);Object.assign(glowRuntime,oldGlow);routingRuntime.tests.clear()}
}
