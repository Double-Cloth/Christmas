import { Vector4 } from 'three'
import { v } from '../shared.js'
import { goldLoad, GOLD, hold } from './blocking.js'
import { globeLoad } from './hoist.js'

// 同一处细枝、针簇和托雪按世界坐标共同抬起。挂钩旁与树干保持原位。
export const pressureUniforms={
  uHatContact:{value:new Vector4(0,0,0,0)},
  uEarContact:{value:new Vector4(0,0,0,0)},
  uBagContact:{value:new Vector4(0,0,0,0)},
  uGoldHook:{value:new Vector4(0,0,0,0)},
  uGlobeHook:{value:new Vector4(0,0,0,0)},
  uFixedHook:{value:[v(),v(),v()]},
}

export const pressureGLSL=/* glsl */ `
  uniform vec4 uHatContact, uEarContact, uBagContact;
  uniform vec4 uGoldHook, uGlobeHook;
  uniform vec3 uFixedHook[3];
  float branchLift(vec3 p,vec4 touch){
    vec3 d=(p-touch.xyz)*vec3(1.,.842,1.);
    return touch.w*(1.-smoothstep(.022,.355,dot(d,d)));
  }
  vec3 giveWay(vec3 p){
    // 月光、天光的正交烘焙相机不记录这一刻的临时接触。
    if(projectionMatrix[3][3]>.5||uStory<0.)return p;
    if(uGoldHook.w!=0.){
      vec3 d=p-uGoldHook.xyz;
      p.y-=uGoldHook.w*exp(-5.76*dot(d,d));
    }
    if(uGlobeHook.w!=0.){
      vec3 d=p-uGlobeHook.xyz;
      p.y-=uGlobeHook.w*exp(-6.3*dot(d,d));
    }
    if(uStory<64.6||uStory>74.8)return p;
    if(p.y>2.61||p.y<.76||p.z<.57)return p;
    float lift=max(branchLift(p,uHatContact),branchLift(p,uEarContact));
    lift=max(lift,branchLift(p,uBagContact));
    if(lift>.0001) {
      float holdFast=1.;
      for(int j=0;j<3;j++) {
        vec3 d=p-uFixedHook[j];
        holdFast=min(holdFast,smoothstep(.009,.082,dot(d,d)));
      }
      p.y+=lift*holdFast;
    }
    return p;
  }
`

export function makePressure(plan) {
  const hat=pressureUniforms.uHatContact.value
  const ear=pressureUniforms.uEarContact.value
  const bag=pressureUniforms.uBagContact.value
  const hook=pressureUniforms.uGoldHook.value
  const globe=pressureUniforms.uGlobeHook.value
  const cap=v(),tuft=v(),loop=v()
  for(const [j,i] of [20,21,25].entries()){
    pressureUniforms.uFixedHook.value[j].copy(plan.ornaments[i].anchor)
  }
  return (f,actors)=>{
    const t=f.story??-1
    hook.set(...plan.ornaments[GOLD].anchor,goldLoad(t))
    globe.set(...plan.ornaments[0].anchor,globeLoad(t))
    hat.set(0,0,0,0)
    ear.set(0,0,0,0)
    bag.set(0,0,0,0)
    if(t<64.6||t>74.8)return
    const pack=hold(64.672,65.221,66.53,66.996,t)+hold(68.17,68.707,70.066,70.407,t)+hold(71.407,71.82,74.227,74.732,t)
    const lower=hold(64.661,65.155,66.53,66.985,t)+hold(68.19,68.605,70.097,70.546,t)
      +hold(71.337,71.796,72.117,72.635,t)+hold(73.465,73.947,74.222,74.673,t)
    const inside=hold(68.421,68.742,69.364,69.774,t)
    // 减少动态下仍让出静态净空，只取消卸力时轻微的回弹。
    const rebound=f.reduced?0:.006*Math.sin(t*17.48)*4*lower*(1-lower)
    cap.set(0,.143,.015).applyMatrix4(actors.santa.hat.matrixWorld)
    tuft.set(0,.058,.013).applyMatrix4(actors.squirrel.head.matrixWorld)
    hat.set(cap.x,cap.y,cap.z,.214*lower+rebound)
    ear.set(tuft.x,tuft.y,tuft.z,.218*inside)
    loop.set(0,.436,.025).applyMatrix4(actors.santa.sack.matrixWorld)
    bag.set(loop.x,loop.y,loop.z,.226*pack)
  }
}
