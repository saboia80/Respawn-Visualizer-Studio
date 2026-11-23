import {renderScene as old} from './fixtures/glow2Before'
import {renderScene} from '../src/sceneRenderer'
import {glowRuntime} from '../src/glowAutomation'
import {createMediaShape,drawMediaShapesToCanvas} from '../src/mediaShapes'
import {createLayer} from '../src/visualizerScene'
export async function testGlow2Visual(){
 const l=createLayer('particles','#c977ff','all',512),scene={layers:[l],animationSettings:{speed:1,symmetry:true}},fx={audio:true,particles:true,glow:true,neon:true,symmetry:true},data=new Uint8Array(256).fill(100)
 const make=()=>{const c=document.createElement('canvas');c.width=640;c.height=360;c.getContext('2d')!.globalCompositeOperation='screen';return c}
 const a=make(),b=make(),q=make(),off=make();let oldDraws=0,newDraws=0
 const count=(c:HTMLCanvasElement,onFill:()=>void)=>{const ctx=c.getContext('2d')!,fill=ctx.fill.bind(ctx);ctx.fill=()=>{onFill();fill()}}
 count(a,()=>oldDraws++);count(b,()=>newDraws++)
 old(a.getContext('2d')!,scene,data,640,360,12000,fx,'balanced');renderScene(b.getContext('2d')!,scene,data,640,360,12000,fx,'balanced');renderScene(q.getContext('2d')!,scene,data,640,360,12000,fx,'quality');old(off.getContext('2d')!,scene,data,640,360,12000,{...fx,glow:false},'balanced')
 let sumA=0,sumB=0,squared=0,haloA=0,haloB=0;const pix=[a,b,off].map(c=>c.getContext('2d')!.getImageData(0,0,640,360).data)
 for(let i=0;i<pix[0].length;i+=4){sumA+=pix[0][i+3];sumB+=pix[1][i+3];if(pix[2][i+3]<3){haloA+=pix[0][i+3];haloB+=pix[1][i+3]}for(let k=0;k<3;k++)squared+=(pix[0][i+k]*pix[0][i+3]/255-pix[1][i+k]*pix[1][i+3]/255)**2}
 const panel=document.createElement('canvas');panel.width=1920;panel.height=400;const ctx=panel.getContext('2d')!;ctx.fillStyle='#080b18';ctx.fillRect(0,0,1920,400);[a,b,q].forEach((c,i)=>{ctx.drawImage(c,i*640,40);ctx.fillStyle='white';ctx.fillText(['Before Balanced','After Balanced','Quality unchanged (full count)'][i],i*640+16,24)})
 Object.assign(window,{glowVisual:panel.toDataURL()})
 if(newDraws!==1||oldDraws!==384)throw new Error('Batch draw counts differ')
 if(haloB/haloA<.9 || sumB/sumA<.9 || Math.sqrt(squared/(640*360*3))/255>.04)throw new Error('Particle preview glow changed beyond tolerance')
 const snapshot={...glowRuntime,targets:new Set(glowRuntime.targets)}
 const stage=document.createElement('div');stage.style.cssText='position:fixed;left:-9999px;width:640px;height:360px';document.body.append(stage)
 try {
   glowRuntime.enabled=true;glowRuntime.targets=new Set(['particles','media']);glowRuntime.value=0
   const neutral=make();renderScene(neutral.getContext('2d')!,scene,data,640,360,12000,fx,'balanced')
   const np=neutral.getContext('2d')!.getImageData(0,0,640,360).data
   if(np.some((v,i)=>v!==pix[2][i]))throw new Error('Zero envelope retains particle halo')
   const image=document.createElement('canvas');image.width=16;image.height=16;image.getContext('2d')!.fillRect(0,0,16,16)
   const shape={...createMediaShape('circle','media'),glowIntensity:100,shadow:false,borderWidth:4}
   const object=document.createElement('div');object.className='media-shape-object';object.dataset.shapeId=shape.id
   const img=new Image();img.dataset.mediaAsset='media';img.src=image.toDataURL();await img.decode();object.append(img);stage.append(object)
   const radii:number[]=[]
   for(const gain of [0,1]){glowRuntime.enabled=true;glowRuntime.targets=new Set(['media']);glowRuntime.value=gain;const c=make(),ctx=c.getContext('2d')!,stroke=ctx.stroke.bind(ctx);ctx.stroke=(...args:Parameters<typeof stroke>)=>{radii.push(ctx.shadowBlur);stroke(...args)};drawMediaShapesToCanvas(ctx,stage,[shape],640,360)}
   if(radii[0]!==0||radii[1]!==12)throw new Error('PNG media automation not applied: '+radii)
 }finally{stage.remove();Object.assign(glowRuntime,snapshot)}
 return {pngMediaGainApplied:true,zeroParticleHaloPixelsIdentical:true,oldDraws,newDraws,haloRatio:haloB/haloA,alphaRatio:sumB/sumA,premultipliedRms:Math.sqrt(squared/(640*360*3))/255}
}
