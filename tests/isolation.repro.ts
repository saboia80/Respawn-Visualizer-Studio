import {renderScene} from '../src/sceneRenderer'
import {createLayer} from '../src/visualizerScene'
import {glowRuntime,glowDefaults,compileGlow} from '../src/glowAutomation'
import {multiRuntime} from '../src/multiReactivity'
export function reproduce(){
 const old={...glowRuntime},g=[...multiRuntime.gains],data=new Uint8Array(256),a={...createLayer('circular-spectrum','#ff44aa','bass',32),id:'A',position:{x:25,y:50},size:{width:25,height:25}},b={...createLayer('circular-spectrum','#44ccff','bass',32),id:'B',position:{x:75,y:50},size:{width:25,height:25}},scene={layers:[a,b],animationSettings:{speed:1,symmetry:true}}
 const draw=(value:number,glow:boolean)=>{Object.assign(glowRuntime,{enabled:true,scope:'layer',layerId:'A',available:true,value});const c=document.createElement('canvas');c.width=800;c.height=400;const x=c.getContext('2d')!,stroke=x.stroke.bind(x),blurs:Record<string,number>={};x.stroke=(...args:any[])=>{blurs[String(x.strokeStyle)]=x.shadowBlur;return (stroke as any)(...args)};renderScene(x,scene,data,800,400,10000,{audio:false,glow,particles:false,neon:true,symmetry:true});return {blurs,right:Array.from(x.getImageData(480,0,320,400).data),url:c.toDataURL()}}
 try{multiRuntime.gains.clear();const zero=draw(0,true),one=draw(1,true),off=draw(1,false);let difference=0;zero.right.forEach((v,i)=>difference+=Number(v!==one.right[i]));return {unselectedPixelChanges:difference,noEventBlur:zero.blurs,eventBlur:one.blurs,masterOffBlur:off.blurs,images:[zero.url,one.url,off.url]}}finally{Object.assign(glowRuntime,old);multiRuntime.gains.clear();for(const [k,v]of g)multiRuntime.gains.set(k,v)}
}
