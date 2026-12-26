import { Vector4 } from 'three'
import { smooth, v } from '../shared.js'
import { goldLoad, GOLD, hold } from './blocking.js'
import { globeLoad } from './hoist.js'
import { forks } from './climb.js'

// 同一处细枝、针簇和托雪按世界坐标共同抬起。挂钩旁与树干保持原位。
export const pressureUniforms={
  uHatContact:{value:new Vector4(0,0,0,0)},
  uCrownContact:{value:new Vector4(0,0,0,0)},
  uEarContact:{value:new Vector4(0,0,0,0)},
  uBagContact:{value:new Vector4(0,0,0,0)},
  uGoldHook:{value:new Vector4(0,0,0,0)},
  uGlobeHook:{value:new Vector4(0,0,0,0)},
  uFixedHook:{value:[v(),v(),v()]},
  uHomeFork:{value:forks.home.at},
}

export const pressureGLSL=/* glsl */ `
  uniform vec4 uHatContact, uCrownContact, uEarContact, uBagContact;
  uniform vec4 uGoldHook, uGlobeHook;
  uniform vec3 uFixedHook[3];
  uniform vec3 uHomeFork;
  float branchLift(vec3 p,vec4 touch){
    vec3 d=(p-touch.xyz)*vec3(1.,.842,1.);
    return touch.w*(1.-smoothstep(.022,.355,dot(d,d)));
  }
  // 由下方顶过软枝时，帽檐和弯向一侧的帽顶是两块接触面。越低的枝头越早碰到、抬得越高。
  float crownLift(vec3 p){
    vec3 d=p-uCrownContact.xyz;
    float a=.443-.813*d.y;
    float reach=1.-smoothstep(.135,.467,dot(d.xz,d.xz));
    return uCrownContact.w*reach*.5*(a+sqrt(a*a+.017))*(1.-smoothstep(.565,.898,d.y));
  }
  vec3 giveWay(vec3 p){
    // 月光、天光的正交烘焙相机不记录这一刻的临时接触。
    if(projectionMatrix[3][3]>.5)return p;
    if(uStory<0.&&uHatContact.w==0.)return p;
    if(uGoldHook.w!=0.){
      vec3 d=p-uGoldHook.xyz;
      p.y-=uGoldHook.w*exp(-5.76*dot(d,d));
    }
    if(uGlobeHook.w!=0.){
      vec3 d=p-uGlobeHook.xyz;
      p.y-=uGlobeHook.w*exp(-6.3*dot(d,d));
    }
    if(uStory>=0.&&(uStory<64.6||uStory>74.8))return p;
    if(p.y>2.61||p.y<.76||p.z<.57)return p;
    float lift=max(branchLift(p,uHatContact),branchLift(p,uEarContact));
    if(uStory<0.) {
      vec3 d=(p-uHatContact.xyz)*vec3(1.,.687,1.);
      lift=uHatContact.w*(1.-smoothstep(.105,.574,dot(d,d)));
    }else if(uCrownContact.w>0.)lift=max(lift,crownLift(p));
    lift=max(lift,branchLift(p,uBagContact));
    if(lift>.0001) {
      float holdFast=1.;
      for(int j=0;j<3;j++) {
        vec3 d=p-uFixedHook[j];
        holdFast=min(holdFast,smoothstep(.009,.082,dot(d,d)));
      }
      if(uStory>70.864) {
        vec3 d=p-uHomeFork;
        holdFast=min(holdFast,mix(1.,smoothstep(.067,.18,dot(d,d)),smoothstep(70.864,71.414,uStory)));
      }
      p.y+=lift*holdFast;
    }
    return p;
  }
`

// 帽檐顶起下垂木枝时，让松鼠用的侧杈也从同一个受力点弯出，避免两段树皮断开。
export function capLift(p) {
  const hat=pressureUniforms.uHatContact.value
  if(!hat.w||p.y>2.61||p.y<.76||p.z<.57)return 0
  const r=(p.x-hat.x)**2+((p.y-hat.y)*.687)**2+(p.z-hat.z)**2
  let amount=1
  for(const hook of pressureUniforms.uFixedHook.value)amount=Math.min(amount,smooth(.009,.082,p.distanceToSquared(hook)))
  return amount*hat.w*(1-smooth(.105,.574,r))
}

// 递盒时让叉枝的根跟随母枝。松鼠回到该处时，和挂钩一样保留承重区。
export function parcelLift(p,t) {
  if(t<64.6||t>74.8||p.y>2.61||p.y<.76||p.z<.57)return 0
  const {uHatContact,uCrownContact,uEarContact,uBagContact,uFixedHook,uHomeFork}=pressureUniforms
  const lift=({value:c})=>c.w*(1-smooth(.022,.355,(p.x-c.x)**2+(.842*(p.y-c.y))**2+(p.z-c.z)**2))
  const cap=uCrownContact.value,dy=p.y-cap.y,a=.443-.813*dy
  const reach=1-smooth(.135,.467,(p.x-cap.x)**2+(p.z-cap.z)**2)
  const crown=cap.w*reach*.5*(a+Math.sqrt(a*a+.017))*(1-smooth(.565,.898,dy))
  let weight=1-smooth(70.864,71.414,t)*(1-smooth(.067,.18,p.distanceToSquared(uHomeFork.value)))
  for(const hook of uFixedHook.value)weight=Math.min(weight,smooth(.009,.082,p.distanceToSquared(hook)))
  return weight*Math.max(lift(uHatContact),lift(uEarContact),lift(uBagContact),crown)
}

export function makePressure(plan) {
  const hat=pressureUniforms.uHatContact.value
  const crown=pressureUniforms.uCrownContact.value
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
    crown.set(0,0,0,0)
    ear.set(0,0,0,0)
    bag.set(0,0,0,0)
    const {action}=f
    if(t<0&&action?.id==='santa'&&action.variant===2&&action.box&&action.box!=='red'){
      const w=hold(1.524,1.896,4.364,4.781,action.t)
      cap.set(.079,.089,-.009).applyMatrix4(actors.santa.crown.matrixWorld)
      // 绿盒前低梢比盒角低。弯过来时毛边先托住针束，第二次是抬头收手后的帽尖。
      const lift=action.box==='green'?
        .105*hold(1.926,2.091,2.22,2.396,action.t)+.281*hold(3.636,3.852,4.212,4.392,action.t):0
      hat.set(cap.x,cap.y-.302*lift,cap.z,(.532+lift)*w)
      return
    }
    if(t<64.6||t>74.8)return
    const pack=hold(64.672,65.221,66.53,66.996,t)+hold(68.17,68.707,70.066,70.407,t)+hold(71.407,71.82,74.227,74.732,t)
    const lower=hold(64.661,65.155,66.53,66.985,t)+hold(68.19,68.605,70.097,70.546,t)
      +hold(71.337,71.796,72.117,72.635,t)+hold(73.465,73.947,74.222,74.673,t)
    const inside=hold(68.397,68.694,70.32,70.708,t)
    // 减少动态下仍让出静态净空，只取消卸力时轻微的回弹。
    const rebound=f.reduced?0:.006*Math.sin(t*17.48)*4*lower*(1-lower)
    cap.set(0,.143,.015).applyMatrix4(actors.santa.hat.matrixWorld)
    tuft.set(0,.058,.013).applyMatrix4(actors.squirrel.head.matrixWorld)
    hat.set(cap.x,cap.y,cap.z,.214*lower+rebound)
    const arch=hold(64.725,65.035,66.588,66.941,t)+hold(68.075,68.493,70.193,70.583,t)
      +hold(71.254,71.521,74.248,74.694,t)
    cap.set(.083,.089,-.009).applyMatrix4(actors.santa.crown.matrixWorld)
    crown.set(cap.x,cap.y,cap.z,arch)
    ear.set(tuft.x,tuft.y,tuft.z,.218*inside)
    loop.set(0,.436,.025).applyMatrix4(actors.santa.sack.matrixWorld)
    bag.set(loop.x,loop.y,loop.z,.226*pack)
  }
}
