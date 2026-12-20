import { group, random, smooth, uniforms, v } from './shared.js'
import { windPhase } from './snow.js'
import { starDust } from './sparks.js'

// 远屋、纪念球和手中的物件使用同一组窗格信号。绝对时间采样，倒拖时烟和雪也能回到原处。
const rise=(t,a,b,c,d)=>smooth(a,b,t)*(1-smooth(c,d,t))
const cycle=x=>x-Math.floor(x)
export function makeAtmosphere(scene,house,plan,entries,banks) {
  const root=group(scene)
  const light=starDust(root,18),mist=starDust(root,98,true)
  const chimney=house.localToWorld(v(.649,2.349,-.263))
  const p=v(),q=v()
  const rand=random(2216)
  const snow=Array.from({length:48},()=>({
    x:rand(-.12,.12),z:rand(-.08,.08),d:rand(.01,.211),speed:rand(.4,1.2),r:rand(.013,.048),
  }))
  function fall(at,t,count,drift) {
    if(!at||t<0||t>1.15)return
    for(let i=0;i<count;i++) {
      const a=snow[i],age=t-a.d
      if(age<0)continue
      p.copy(at)
      p.x+=a.x*(1+2.46*age)+drift*age
      p.z+=a.z*(1+3.17*age)
      p.y+=.045+age*(a.speed*.313-2.62*age)
      mist.add(p,a.r,.67*rise(age,0,.08,.29,.9),.81)
    }
  }
  function windows(home,far){
    uniforms.uHearth.value=Math.max(uniforms.uHearth.value,far)
    uniforms.uHome.value=Math.max(uniforms.uHome.value,home)
  }
  function update(f){
    const {time:t,story,ending,gift:g,effects,feedback,action,reduced}=f
    root.visible=effects
    if(!effects)return
    const air=uniforms.uForest.value
    const phase=uniforms.uVariant.value
    if(!reduced) {
      // 多团薄雾在不同高度错开，相邻烟团使用相同流场，风尾略滞后。
      for(let i=0;i<26;i++){
        const u=cycle(i/26+t*.183)
        p.copy(chimney)
        p.y+=u*3.47
        p.x+=u*(1.819+.36*Math.sin(u*8-t*1.75)+air*1.195)+.086*Math.sin(i*4.917)
        p.z+=.416*u*Math.cos(t*1.36-u*4)
        mist.add(p,.307+1.819*u,.014*rise(u,0,.099,.226,1)*(.8+.2*Math.sin(i*15.934)),.912)
      }
      for(let i=0;i<2;i++){
        const side=i?1:-1
        const u=cycle((t+phase+i*11.62)/26.83)
        p.set(side*(8.12+13.6*u),1.58+.53*Math.sin(6*u)+.22*i,-27.63+2.46*Math.cos(u*8))
        light.add(p,.39,rise(u,.05,.17,.461,.54)*.643,.078,.4)
      }
      if((story==null||story<5||story>24)&&banks.length) {
        const a=windPhase(t-.42)+5.77
        const i=Math.floor(a/23)
        const n=(Math.floor(phase)+i*7)%banks.length
        fall(banks[n],a-23*i-11.466,19,.48)
        fall(banks[(n+5)%banks.length],a-23*i-11.725,14,.32)
      }
    }
    if(story==null&&ending==null) {
      const u=cycle((t+phase)/26.741)
      if(!reduced)windows(0,.348*rise(u,.43,.49,.52,.599))
      if(feedback) {
        const {key,n,type}=feedback
        const age=t-feedback.at
        if(key==='house')windows(rise(age,.4,1.47,2.08,3.14),rise(age,0,.79,1.47,2.89))
        if(String(key).startsWith('snow:'))fall(banks[n],age,reduced?9:39,.081)
        if(type==='ice'){
          const e=entries[n],r=e.item.radius
          e.body.localToWorld(p.set(.034,(2.73-2.61*smooth(.028,.711,age))*r,.194*r))
          const power=rise(age,0,.17,.41,.79)
          uniforms.uGlint.value.set(p.x,p.y,p.z,power*1.12)
          light.add(p,.22,power,.86,1)
        }
      }
      if(action?.id==='robin'){
        q.copy(f.work.robin)
        let best=Infinity,target
        for(const bulb of plan.lights){
          const d=q.distanceToSquared(bulb.center)
          if(d<best){target=bulb.center;best=d}
        }
        const power=rise(action.t,.177,.61,4.09,4.57)
        p.lerpVectors(q,target,.681)
        uniforms.uGlint.value.set(p.x,p.y,p.z,power)
        light.add(target,.19,power*.63,.08,.52)
      }
      if(g?.action){
        const a=g.elapsed,k=1-g.close
        if(g.action==='wind')windows(k*rise(a,6.27,7.47,8.06,9.267),k*rise(a,7.019,7.95,8.528,9.66))
        if(g.action==='cups')windows(0,k*rise(a,.32,1.64,2.561,3.55))
        if(g.action==='moon')windows(0,.351*k*rise(a,4.762,5.725,6.771,8.18))
      }
    }
    light.flush()
    mist.flush()
  }
  return {root,update}
}

