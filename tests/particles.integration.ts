import { renderScene } from '../src/sceneRenderer'
import { renderScene as before } from './fixtures/particleBefore'
import { createLayer } from '../src/visualizerScene'
import { particleDiagnostics, clearParticleDiagnostics, previewParticleCount } from '../src/particleRendering'
function check(value:unknown,message:string):asserts value {if(!value)throw new Error(message)}
export function testParticles(){
 const layer=createLayer('particles','#c977ff','all',512),scene={layers:[layer],animationSettings:{speed:1,symmetry:true}},effects={audio:true,particles:true,glow:true,neon:true,symmetry:true},data=new Uint8Array(256).fill(100)
 const make=()=>{const c=document.createElement('canvas');c.width=640;c.height=360;return c}
 const a=make(),b=make(),c=make(),input=JSON.stringify(layer)
 before(a.getContext('2d')!,scene,data,640,360,12000,effects)
 renderScene(b.getContext('2d')!,scene,data,640,360,12000,effects)
 const oldPixels=a.getContext('2d')!.getImageData(0,0,640,360).data,newPixels=b.getContext('2d')!.getImageData(0,0,640,360).data
 let different=0;for(let i=0;i<oldPixels.length;i++)if(oldPixels[i]!==newPixels[i])different++
 check(different===0,'Quality/export pixels differ from frozen previous renderer: '+different)
 particleDiagnostics.enabled=true
 for(const count of [32,128,512])for(const quality of ['performance','balanced','quality'] as const){layer.animationSettings.count=count;clearParticleDiagnostics();renderScene(c.getContext('2d')!,scene,data,640,360,12000,effects,quality);check(particleDiagnostics.drawn===previewParticleCount(count,quality),'Incorrect preview count')}
 layer.animationSettings.count=512;check(JSON.stringify(layer)===input,'Preview changed saved layer parameters')
 clearParticleDiagnostics();renderScene(c.getContext('2d')!,scene,data,640,360,12000,{...effects,particles:false},'balanced');check(particleDiagnostics.updates===0&&particleDiagnostics.drawn===0,'Disabled particle processing remained')
 clearParticleDiagnostics();for(let frame=0;frame<20;frame++)renderScene(c.getContext('2d')!,scene,data,640,360,12000+frame*16,effects,'balanced')
 const cpu={simulationMs:particleDiagnostics.simulationMs,submissionMs:particleDiagnostics.submissionMs,frames:particleDiagnostics.updates}
 renderScene(c.getContext('2d')!,scene,data,640,360,12000,effects,'balanced');particleDiagnostics.enabled=false
 const visual=document.createElement('canvas');visual.width=1920;visual.height=400;const ctx=visual.getContext('2d')!;ctx.fillStyle='#090b17';ctx.fillRect(0,0,1920,400);[a,b,c].forEach((image,i)=>{ctx.drawImage(image,i*640,40);ctx.fillStyle='white';ctx.fillText(['Quality before','Quality after / export','Balanced preview: 75% density'][i],i*640+20,24)})
 Object.assign(window,{particleVisual:visual.toDataURL('image/png')})
 return {differentPixelChannels:different,disabledUpdates:0,cpu,originalCount:512,balancedCount:384,performanceCount:205}
}
