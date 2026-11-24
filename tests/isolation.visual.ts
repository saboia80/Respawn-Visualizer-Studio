import {renderScene} from '../src/sceneRenderer'
import {createLayer} from '../src/visualizerScene'
import {compileGlow,glowDefaults,glowRuntime,glowIsolationTest} from '../src/glowAutomation'
import {multiRuntime,targetKey} from '../src/multiReactivity'
export function isolationVisual(){
 const old={...glowRuntime},oldTest=glowIsolationTest.target,gains=[...multiRuntime.gains],data=new Uint8Array(256),a={...createLayer('circular-spectrum','#ff44aa','bass',32),id:'A',staticGlow:false,position:{x:25,y:50},size:{width:25,height:25}},b={...createLayer('circular-spectrum','#44ccff','bass',32),id:'B',staticGlow:false,position:{x:75,y:50},size:{width:25,height:25}},scene={layers:[a,b],animationSettings:{speed:1,symmetry:true}}
 const config={...glowDefaults,enabled:true,scope:'layer' as const,layerId:'A',source:'beat' as const,attack:.2,hold:.1,release:.2,curve:'linear' as const,frequencyMediaId:'audio',frequencyEvents:[{time:4,strength:1,band:1}]},markers=[{id:'beat-1',kind:'beat' as const,time:1,confirmed:true,confidence:.9},{id:'drop-1',kind:'drop' as const,time:2,confirmed:true,confidence:.9},{id:'custom-1',kind:'custom' as const,time:3,confirmed:true,confidence:1}]
 const draw=(layers=scene.layers)=>{const c=document.createElement('canvas');c.width=800;c.height=400;renderScene(c.getContext('2d',{willReadFrequently:true})!,{...scene,layers},data,800,400,10000,{audio:false,glow:true,particles:false,neon:true,symmetry:true});return c}
 const pixels=(c:HTMLCanvasElement,x=0,w=800)=>c.getContext('2d')!.getImageData(x,0,w,400).data
 const diff=(a:Uint8ClampedArray,b:Uint8ClampedArray)=>a.reduce((n,v,i)=>n+(v!==b[i]?1:0),0)
 try{
  multiRuntime.gains.clear();multiRuntime.testGains.clear();Object.assign(glowRuntime,{enabled:true,scope:'layer',layerId:'A',available:true,value:0});glowIsolationTest.target=null
  const baseline=draw(),off=pixels(baseline),right=pixels(baseline,480,320),traces:Record<string,number[]>={},changes:Record<string,number>={}
  for(const source of ['beat','drop','custom','grid','frequency'] as const){const compiled=compileGlow({...config,source},markers,'audio',90,.17),times=[.27,1.1,2.1,3.1,4.1];traces[source]=times.map(t=>compiled.evaluate(t));for(let i=0;i<times.length;i++){glowRuntime.value=traces[source][i];const c=draw(),region=pixels(c,480,320);if(diff(right,region))throw Error('Source leaked to B: '+source+' time='+times[i]+' value='+glowRuntime.value+' channels='+diff(right,pixels(c,480,320))+' maxDelta='+right.reduce((n,v,k)=>Math.max(n,Math.abs(v-region[k])),0));if(glowRuntime.value>0&&!diff(off,pixels(c)))throw Error('Source failed to render '+source)}changes[source]=traces[source].filter(v=>v>0).length}
  if(new Set(Object.values(traces).map(v=>JSON.stringify(v))).size!==5)throw Error('Distinct event sources reused one generic envelope')
  glowRuntime.value=1;const onlyA=draw();glowRuntime.layerId='B';const onlyB=draw();if(diff(pixels(onlyA),pixels(onlyB))===0)throw Error('Target identity had no visual effect')
  if(diff(pixels(baseline,0,320),pixels(onlyB,0,320)))throw Error('Target B changed A')
  glowRuntime.layerId='A';glowRuntime.value=0;const snapshot=JSON.stringify(scene);glowIsolationTest.target={scope:'layer',id:'A',until:performance.now()+8000};const pulse=draw();if(!diff(off,pixels(pulse))||diff(right,pixels(pulse,480,320)))throw Error('Isolation pulse failed');glowIsolationTest.target=null;if(diff(off,pixels(draw()))||JSON.stringify(scene)!==snapshot)throw Error('End isolation did not restore exact pixels/snapshot')
  const staticB=draw([a,{...b,staticGlow:true}]);if(!diff(right,pixels(staticB,480,320)))throw Error('Static lighting distinction failed')
  glowRuntime.scope='global';glowRuntime.targets=new Set(['visualizer']);glowRuntime.value=1;const global=draw();if(!diff(right,pixels(global,480,320)))throw Error('Explicit global lighting failed')
  const sheet=document.createElement('canvas');sheet.width=1600;sheet.height=800;const x=sheet.getContext('2d')!;x.fillStyle='#10091c';x.fillRect(0,0,1600,800);[baseline,onlyA,onlyB,staticB].forEach((c,i)=>{x.drawImage(c,i%2*800,Math.floor(i/2)*400);x.fillStyle='white';x.fillText(['Both static off / no event','Only target A event','Only target B event','B explicitly static on'][i],i%2*800+15,Math.floor(i/2)*400+25)})
  return {sourceTraces:traces,sourceChanges:changes,unselectedPixelChanges:0,temporaryTestRestoresExactPixels:true,explicitStaticAndGlobalVerified:true,comparison:sheet.toDataURL()}
 }finally{Object.assign(glowRuntime,old);glowIsolationTest.target=oldTest;multiRuntime.gains.clear();for(const [k,v]of gains)multiRuntime.gains.set(k,v)}
}
