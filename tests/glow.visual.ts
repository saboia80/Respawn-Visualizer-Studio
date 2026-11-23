import { drawCircularSpectrum as oldRing } from './fixtures/glowBefore'
import { drawCircularSpectrum as candidate, renderScene } from '../src/sceneRenderer'
import { renderScene as oldScene } from './fixtures/glowBefore'
import { createLayer } from '../src/visualizerScene'
export async function testGlowVisual(){
 const calls:Record<string,number>={}
 const data=new Uint8Array(256).fill(160)
 for(const level of [0,.25,.6,1]) for(const glow of [false,true]) for(const mode of ['performance','balanced','quality'] as const){
  const c=document.createElement('canvas');c.width=640;c.height=360;const ctx=c.getContext('2d')!
  let strokes=0;const stroke=ctx.stroke.bind(ctx);ctx.stroke=()=>{strokes++;stroke()}
  candidate(ctx,{data,width:640,height:360,x:50,y:50,size:55,count:64,color:'#aa66ff',opacity:.65,sensitivity:1,symmetry:true,glow,level,thickness:2.5,previewQuality:mode})
  const expected=glow&&mode!=='quality'?2:65
  if(strokes!==expected)throw new Error(`${mode} glow=${glow}: ${strokes} strokes, expected ${expected}`)
  calls[`${mode}/${glow}/${level}`]=strokes
 }
 const scene={layers:[createLayer('spectrum-bars','#aa66ff','bass',32)],animationSettings:{speed:1,symmetry:true}}
 const original=JSON.stringify(scene)
 const effects={audio:true,glow:true,particles:true,neon:true,symmetry:true}
 const barCanvases=[document.createElement('canvas'),document.createElement('canvas')]
 for(const c of barCanvases){c.width=640;c.height=360}
 oldScene(barCanvases[0].getContext('2d')!,scene,data,640,360,0,effects)
 renderScene(barCanvases[1].getContext('2d')!,scene,data,640,360,0,effects)
 const barPixels=barCanvases.map(c=>c.getContext('2d')!.getImageData(0,0,640,360).data)
 if(barPixels[0].some((v,i)=>v!==barPixels[1][i]))throw new Error('Default/export bars changed')
 for(const mode of ['performance','balanced','quality'] as const)renderScene(barCanvases[1].getContext('2d')!,scene,data,640,360,0,effects,mode)
 if(JSON.stringify(scene)!==original)throw new Error('Rendering mutated persisted scene')
 const canvas=()=>{const c=document.createElement('canvas');c.width=640;c.height=360;return c}
 const a=canvas(),q=canvas(),b=canvas(),off=canvas()
 const opts={data:new Uint8Array(256).map((_,i)=>90+Math.round(70*Math.sin(i*.1)**2)),width:640,height:360,x:50,y:50,size:55,count:64,color:'#aa66ff',opacity:.65,sensitivity:1,symmetry:true,glow:true,level:.6,thickness:2.5,geometryScale:1.3}
 for(const c of [a,q,b,off])c.getContext('2d')!.globalCompositeOperation='screen'
 oldRing(a.getContext('2d')!,opts);candidate(q.getContext('2d')!,{...opts,previewQuality:'quality'});candidate(b.getContext('2d')!,{...opts,previewQuality:'balanced'});candidate(off.getContext('2d')!,{...opts,glow:false})
 const pixels=(c:HTMLCanvasElement)=>c.getContext('2d')!.getImageData(0,0,640,360).data
 const old=pixels(a),quality=pixels(q),batch=pixels(b),plain=pixels(off)
 let differing=0,haloOld=0,haloBatch=0,squared=0,premultipliedSquared=0
 for(let i=0;i<old.length;i++){if(old[i]!==quality[i])differing++;squared+=(old[i]-batch[i])**2}
 for(let i=0;i<old.length;i+=4){for(let k=0;k<3;k++)premultipliedSquared+=(old[i+k]*old[i+3]/255-batch[i+k]*batch[i+3]/255)**2;if(plain[i+3]<3){haloOld+=old[i+3];haloBatch+=batch[i+3]}}
 const panel=document.createElement('canvas');panel.width=1920;panel.height=400;const ctx=panel.getContext('2d')!;ctx.fillStyle='#080b18';ctx.fillRect(0,0,1920,400);[a,q,b].forEach((image,i)=>{ctx.drawImage(image,640*i,40);ctx.fillStyle='white';ctx.fillText(['Before','Quality / export unchanged','Balanced batched shadow'][i],640*i+20,24)})
 Object.assign(window,{glowVisual:panel.toDataURL()})
 if(differing!==0)throw new Error('Quality pixels changed: '+differing)
 if(haloBatch<haloOld*.7)throw new Error('Preview halo lost too much energy: '+haloBatch/haloOld)
 return {strokeCalls:calls,defaultBarsPixelsIdentical:true,persistedSceneUnchanged:true,differingQualityChannels:differing,haloRatio:haloBatch/haloOld,rawRgbaRms:Math.sqrt(squared/old.length)/255,premultipliedRms:Math.sqrt(premultipliedSquared/(old.length/4*3))/255}
}
