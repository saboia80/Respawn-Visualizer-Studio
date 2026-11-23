import {renderScene} from '../src/sceneRenderer'
import {renderScene as before} from './fixtures/multiBefore'
import {multiRuntime,targetKey} from '../src/multiReactivity'
import {glowRuntime} from '../src/glowAutomation'
import {createLayer} from '../src/visualizerScene'
import {createMediaShape,drawMediaShapesToCanvas} from '../src/mediaShapes'
export async function testMultiVisual(){
 const make=()=>{const c=document.createElement('canvas');c.width=640;c.height=360;return c}
 const data=new Uint8Array(256).fill(120),circle=createLayer('circular-spectrum','#aa66ff','bass',64),particle=createLayer('particles','#c977ff','all',128),scene={layers:[circle,particle],animationSettings:{speed:1,symmetry:true}},fx={audio:true,particles:true,glow:true,neon:true,symmetry:true},input=JSON.stringify(scene)
 const old=make(),neutral=make(),modulated=make(),gains=[...multiRuntime.gains],glow={...glowRuntime}
 const stage=document.createElement('div');stage.style.cssText='position:fixed;left:-9999px;width:640px;height:360px';document.body.append(stage)
 try{
  glowRuntime.enabled=false;multiRuntime.gains.clear()
  before(old.getContext('2d')!,scene,data,640,360,12000,fx)
  renderScene(neutral.getContext('2d')!,scene,data,640,360,12000,fx)
  const pixels=(c:HTMLCanvasElement)=>c.getContext('2d')!.getImageData(0,0,640,360).data
  const a=pixels(old),b=pixels(neutral);let difference=0;for(let i=0;i<a.length;i++)if(a[i]!==b[i])difference++
  if(difference)throw new Error('Neutral Quality pixels changed: '+difference)
  multiRuntime.gains.set('visualizer.scale',1.5);multiRuntime.gains.set('visualizer.intensity',1.5);multiRuntime.gains.set('particles.intensity',0)
  let arcs=0;const ctx=modulated.getContext('2d')!,arc=ctx.arc.bind(ctx);ctx.arc=(...args:Parameters<typeof arc>)=>{arcs++;arc(...args)}
  renderScene(ctx,scene,data,640,360,12000,fx)
  if(arcs!==1)throw new Error('Zero particle intensity still drew particles: '+arcs)
  const mod=pixels(modulated);if(!mod.some((v,i)=>v!==a[i]))throw new Error('Scale/intensity not applied')
  const zero=make();multiRuntime.gains.set('visualizer.scale',0);renderScene(zero.getContext('2d')!,{...scene,layers:[circle]},data,640,360,12000,fx);if(pixels(zero).some((v,i)=>i%4===3&&v))throw new Error('Zero visualizer scale retains pixels')
  multiRuntime.gains.clear();multiRuntime.gains.set('particles.glow',0)
  const off=make(),expected=make();renderScene(off.getContext('2d')!,{...scene,layers:[particle]},data,640,360,12000,fx,'balanced');before(expected.getContext('2d')!,{...scene,layers:[particle]},data,640,360,12000,{...fx,glow:false},'balanced');const op=pixels(off),ep=pixels(expected);if(op.some((v,i)=>v!==ep[i]))throw new Error('Zero particle glow changed bodies or retained halo')
  const tile=make();tile.getContext('2d')!.fillRect(0,0,640,360);const img=new Image();img.src=tile.toDataURL();await img.decode()
  const shape={...createMediaShape('circle','media'),opacity:50,borderWidth:4,glowIntensity:100,shadow:false},object=document.createElement('div');object.dataset.shapeId=shape.id;object.className='media-shape-object';img.dataset.mediaAsset='media';object.append(img);stage.append(object)
  glowRuntime.enabled=false;multiRuntime.gains.clear();multiRuntime.gains.set(targetKey('media.opacity',shape.id),1.5);multiRuntime.gains.set(targetKey('media.scale',shape.id),2);multiRuntime.gains.set(targetKey('media.glow',shape.id),0)
  const exported=make(),out=exported.getContext('2d')!,draw=out.drawImage.bind(out),stroke=out.stroke.bind(out),scale=out.scale.bind(out);let assetAlpha=0,blur=-1;const scales:number[]=[]
  out.drawImage=(...args:any[])=>{assetAlpha=out.globalAlpha;(draw as (...args:any[])=>void)(...args)};out.stroke=(path?:Path2D)=>{blur=out.shadowBlur;if(path)stroke(path);else stroke()};out.scale=(x,y)=>{scales.push(x);scale(x,y)}
  drawMediaShapesToCanvas(out,stage,[shape],640,360)
  if(assetAlpha!==.75||blur!==0||!scales.includes(2))throw new Error('PNG media multipliers not applied')
  const blob=await new Promise<Blob>(resolve=>exported.toBlob(b=>resolve(b!),'image/png')),bitmap=await createImageBitmap(blob);if(bitmap.width!==640||bitmap.height!==360)throw new Error('PNG size changed');bitmap.close()
  if(JSON.stringify(scene)!==input)throw new Error('Rendering mutated persisted scene')
  const panel=document.createElement('canvas');panel.width=1920;panel.height=400;const p=panel.getContext('2d')!;p.fillStyle='#080b18';p.fillRect(0,0,1920,400);[old,neutral,modulated].forEach((c,i)=>{p.drawImage(c,i*640,40);p.fillStyle='white';p.fillText(['Before Quality','Multi neutral: identical','Scale/intensity applied; particles zero'][i],i*640+15,24)});Object.assign(window,{glowVisual:panel.toDataURL()})
  return {neutralQualityChannelsDifferent:difference,zeroParticleDraws:true,zeroScalePixels:true,zeroGlowBodiesIdentical:true,pngMediaAlpha:assetAlpha,pngMediaScale:2,pngMediaBlur:blur,pngSize:[640,360],persistedSceneUnchanged:true}
 }finally{stage.remove();multiRuntime.gains.clear();for(const [k,v]of gains)multiRuntime.gains.set(k,v);Object.assign(glowRuntime,glow)}
}
