import * as T from 'three'
import { clamp, common, group, mesh, mix, polar, random, shader, smooth, TAU, uniforms, up, v } from './shared.js'
import { starPoint, ring } from './craft.js'
import { worldVertex } from './materials.js'
import { terrain } from './clearing.js'
import { span } from './layout.js'
import { ascentProgress, wishBeat as beat } from './beats.js'
import { lightSilk, pinLights } from './lumens.js'

const colors=[[1,.572,.19],[1,.441,.106],[1,.84,.558],[1,.643,.197],[.365,.68,1]]
const heart=v(0,9.442,.237)
const crown=v(.003,9.442,0)
export const starTips=Array.from({length:5},(_,i)=>starPoint(i*2,.56,.034).applyAxisAngle(up,-.087).add(crown))
function snowStar(center) {
  return Array.from({length:5},(_,i)=>{
    const p=polar(.94,Math.PI-i*TAU/5).add(center)
    p.y=terrain(p.x,p.z)+.034
    return p
  })
}
export const groundTips=snowStar(v(0,0,2.08))

// 下降线经过冰晶、结翼和球肩。主线上升时刻与灯芯的归一化弧长由同一函数给出。
export function makePaths(plan,landing=v(0,0,2.08)) {
  const snow=v(0,.022,2.08)
  const fall=new T.CatmullRomCurve3([
    heart, v(.372,8.851,.994), v(-.731,7.21,1.352), v(.013,6.384,2.113),
    v(1.32,5.186,2.01), v(.51,4.188,2.752), v(-1.448,3.112,2.804),
    v(-1.226,2.12,3.48), v(.358,.816,3.06), snow,
  ])
  const base=plan.ascent.getPoint(0)
  const turn=Math.atan2(landing.x,landing.z)
  const tips=turn?snowStar(landing):groundTips
  // 主光仍然落到第一个灯座前。侧后方另有一缕光沿树冠外缘落到雪地，升起后汇回同一颗星。
  const center=landing.clone()
  center.y=terrain(center.x,center.z)+.028
  const reflected=turn&&new T.CatmullRomCurve3([
    crown,polar(.92,turn,8.86),polar(1.83,turn-.32,7.21),polar(2.54,turn+.36,5.31),
    polar(3.47,turn+.15,4.17),polar(4.04,turn-.32,2.67),polar(4.13,turn-.03,1.04),center,
  ])
  const peak=v()
  function route(i,t,out=v()) {
    const foot=i?tips[i]:groundTips[0], tip=starTips[i]
    if(t<beat.land) {
      const f=clamp((t-beat.release)/(beat.land-beat.release))
      const curve=i&&reflected?reflected:fall
      return curve.getPointAt(mix(f,smooth(0,1,f),.69),out)
    }
    if(t<beat.lift) {
      const q=smooth(3.13,3.76,t)
      out.lerpVectors(i&&reflected?center:snow,foot,q)
      const hover=terrain(out.x,out.z)+.028+.046*q+.026*Math.sin(i*4+t*9)*q
      out.y=mix(out.y,hover,smooth(beat.land,3.06,t)*(1-smooth(3.78,beat.lift,t)))
      return out
    }
    if(t>=beat.points)return out.lerpVectors(tip,heart,smooth(beat.inward,beat.chord,t))
    if(i===0) {
      if(t<beat.join) {
        const f=(t-beat.lift)/(beat.join-beat.lift)
        out.lerpVectors(foot,base,smooth(0,1,f))
        out.y+=.236*Math.sin(f*Math.PI)**2
        return out
      }
      if(t>=beat.arrive)return out.lerpVectors(heart,tip,smooth(beat.arrive,beat.points,t))
      return plan.ascent.getPoint(ascentProgress(t),out)
    }
    let q=clamp((t-beat.lift)/(beat.points-beat.lift))
    const bell=Math.sin(Math.PI*q)
    q+=bell*(i===3?-.094:.052*Math.sin(q*9.31+i*2.7))
    const altitude=9.47*q+.216*Math.sin(i*2+q*14.8)*bell
    const throwOut=i===4?2.19*Math.exp(-(((q-.256)/.118)**2)):0
    const r=span(altitude)+.55+.206*i+.371*Math.sin(i*1.8+q*13.)+throwOut
    const loop=i===1?2.51:i===2?2.06:i===3?2.92:1.78
    const a=Math.PI-i*TAU/5+q*TAU*loop+.22*Math.sin(11*q+i)
    peak.set(Math.sin(a)*r,altitude+.092,Math.cos(a)*r)
    const s=smooth(0,.164,q)
    out.lerpVectors(foot,peak,s)
    out.y=mix(foot.y,peak.y,Math.sqrt(s))
    return out.lerp(tip,smooth(.818,1.,q))
  }
  route.tips=tips
  return route
}

function starFoil() {
  const outline=new T.Shape()
  for(let i=0;i<10;i++){
    const p=starPoint(i,1)
    if(!i)outline.moveTo(p.x,p.y)
    else outline.lineTo(p.x,p.y)
  }
  outline.closePath()
  return new T.ExtrudeGeometry(outline,{depth:.052,bevelEnabled:false})
}

function foilField(root) {
  const foil=shader(worldVertex, common+/* glsl */`
    varying vec3 p,n;
    void main(){
      vec3 N=normalize(n),eye=normalize(cameraPosition-p);
      float key=sat(dot(N,normalize(vec3(-.43,.51,.76))));
      float rim=pow(sat(dot(reflect(-eye,N),moon)),6.);
      float flash=pow(abs(dot(N,eye)),9.);
      vec3 c=mix(vec3(.43,.18,.043),vec3(1.76,1.23,.45),key);
      gl_FragColor=vec4(c+vec3(3.1,2.4,1.54)*(flash+.71*rim),1.);
    }
  `,{},{side:T.DoubleSide})
  const snow=new T.Shape()
  for(let i=0;i<12;i++){
    const a=TAU*i/12,r=i%2?.18:1
    if(!i)snow.moveTo(0,1)
    else snow.lineTo(r*Math.sin(a),r*Math.cos(a))
  }
  const sheets=[new T.OctahedronGeometry(1),starFoil(),new T.ShapeGeometry(snow)].map(geo=>{
    const obj=new T.InstancedMesh(geo,foil,140)
    obj.instanceMatrix.setUsage(T.DynamicDrawUsage)
    obj.frustumCulled=false
    root.add(obj)
    return obj
  })
  const part=new T.Object3D(), rnd=random(59218)
  const pieces=Array.from({length:128},(_,i)=>{
    const a=i*2.39996+rnd(-.16,.16), pitch=rnd(-.78,1.09)
    const speed=rnd(1.41,3.59)
    return {velocity:polar(speed*Math.cos(pitch),a,speed*Math.sin(pitch)),a,
      delay:rnd(0,.39),size:rnd(.011,.043),type:i%8===2?1:i%13===0?2:0}
  })
  return (t,dust,quality)=>{
    for(const sheet of sheets)sheet.count=0
    const n=quality<.85?84:128
    if(t>beat.chord)for(let i=0;i<n;i++){
      const {velocity,a,delay,size,type}=pieces[i]
      const age=t-beat.chord-delay
      if(age<=0)continue
      const f=1-Math.exp(-2.73*age)
      const weight=smooth(.0,.082,age)*(1-smooth(12.51+delay,13.83,t))
      if(weight<=0)continue
      const p=part.position.copy(crown).addScaledVector(velocity,f)
      p.y+=age*(1.81-1.77*age)
      p.x+=.19*Math.sin(age*3.8+a)*age
      const len=size*Math.sqrt(weight)
      part.rotation.set(a+age*6.24,age*4.73+velocity.z,age*3.7+a*.31)
      part.scale.set(len*(type?1:.58),len,len*.12)
      part.updateMatrix()
      const sheet=sheets[type]
      sheet.setMatrixAt(sheet.count++,part.matrix)
      dust.put(p,size*6.2,weight*(.15+.42*Math.cos(age*6.3+a)**8),colors[i%4])
    }
    for(const sheet of sheets){
      sheet.visible=sheet.count>0
      if(sheet.visible)sheet.instanceMatrix.needsUpdate=true
    }
  }
}

export function makeMagic(scene,plan) {
  const root=group(scene)
  const landing=v(0,0,2.08)
  let path=makePaths(plan)
  const dust=pinLights(root,1536)
  const foil=foilField(root)
  const trails=colors.map(c=>lightSilk(root,148,c))
  const rays=starTips.map(()=>lightSilk(root,36,[1,.73,.335]))
  const strands=Array.from({length:150},()=>v())
  const haloes=[0,1].map(()=>{
    const tone=new T.MeshBasicMaterial({color:0xffce80,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
    const halo=mesh(root,ring(1,.0068,112),tone,crown)
    halo.renderOrder=9
    return halo
  })
  const tmp=v(),sweep=v()
  const emit=(p,sz,energy=1,c=0)=>dust.put(p,sz,energy,colors[c])
  function drawTrail(i,t,quality) {
    const falls=i===0||(i===1&&landing.z<0)
    const start=falls?beat.release:beat.lift
    const ribbon=trails[i]
    ribbon.obj.visible=false
    if(t<start||t>11.56)return
    const life=t<beat.lift?.454:[.356,1.517,1.07,.924,1.28][i]
    const n=Math.round((i===0?144:106)*(quality<.85?.69:1))
    const ending=1-smooth(10.8,11.22,t)
    const rising=t>beat.lift
    const w=rising?[.096,.128,.074,.041,.102][i]:.097
    let k=0
    for(let j=0;j<n;j++) {
      const u=j/(n-1), age=t-life*u
      if(age<start||(falls&&age<beat.lift&&t>=beat.lift))break
      const p=path(i,age,strands[k++])
      if(!j) {
        const appear=falls?smooth(1.19,1.33,t):smooth(4,4.14,t)
        const gain=appear*(1-smooth(11.24,11.52,t))
        emit(p,i===0?.98:.64,1.21*gain,i)
        emit(p,i===0?.303:.22,2.3*gain,2)
        if(i===0||(falls&&t<beat.lift))uniforms.uSpark.value.copy(p)
      }else if(i===3||j%2===0){
        const radius=(i===3?.144:.074)*u
        const f=.4+.6*Math.cos(j*7.375+age*2.11)**6
        tmp.copy(p)
        tmp.x+=Math.sin(j*11.73+age)*radius
        tmp.y+=Math.cos(j*4.913+age)*radius-.13*u*u
        tmp.z+=Math.sin(j*9.21-age)*radius
        emit(tmp,(.048+.146*f)*(1-.62*u),f*(1-u)*ending*(i===3?1.52:.57),i)
        if(i===3&&j%3===0){
          tmp.x+=.427*u*Math.sin(u*3.24+age)
          tmp.z+=.297*u
          emit(tmp,.118*(1-u),.74*(1-u)*ending,2)
        }
      }
    }
    const dim=rising?1:1-smooth(beat.land,3.31,t)
    ribbon.set(strands,k,w,(i===3?.087:i===0?.742:.556)*ending*dim)
  }
  function drawRays(t,burst) {
    for(const [i,ray] of rays.entries()) {
      const pulse=smooth(beat.chord,11.61,t)*(1-smooth(12.27,13.51,t))
      ray.obj.visible=false
      if(!pulse)continue
      const tip=starTips[i]
      sweep.subVectors(tip,crown).normalize()
      for(let j=0;j<36;j++)strands[j].copy(tip).addScaledVector(sweep,1.57*pulse*j/35)
      ray.set(strands,36,.18*pulse,burst*.815)
      emit(strands[1],.498,pulse*.65)
      for(let j=2;j<36;j+=3)emit(strands[j],.142,pulse*.28*(1-j/36))
    }
    if(t<11.32||t>12.94)return
    const q=clamp((t-11.32)/1.62),r=2.93*(1-(1-q)**2)
    for(let i=0;i<90;i++){
      const a=TAU*i/90+.062*q
      const k=r*(1+.086*Math.sin(i*61.3))
      tmp.set(k*Math.cos(a),9.45+.46*k*Math.sin(a)+.243*Math.sin(a*3.91+q*1.2),k*Math.sin(a))
      emit(tmp,.109+.063*Math.sin(i*6.73),.712*smooth(0,.14,q)*(1-smooth(.44,1,q)),i%3)
    }
  }
  function update(t,enabled,reduced,quality) {
    const story=uniforms.uStory.value
    const burst=smooth(beat.chord,11.56,t)*(1-smooth(beat.quiet,13.88,t))
    uniforms.uRadiance.value=burst*(reduced?.42:1)+.37*smooth(75.03,75.72,story)*(1-smooth(75.81,77.18,story))
    uniforms.uChase.value=ascentProgress(t)
    uniforms.uBreath.value=smooth(0,1.04,t)*(1-smooth(10.44,11.22,t))
    uniforms.uSpark.value.set(0,-20,0)
    root.visible=enabled&&!reduced&&t>=0&&t<beat.end
    if(!root.visible)return
    if(!landing.equals(uniforms.uLanding.value)){
      landing.copy(uniforms.uLanding.value)
      path=makePaths(plan,landing)
    }
    for(const [i,halo] of haloes.entries()) {
      halo.visible=t<1.22
      const f=smooth(.02,.42,t)*(1-smooth(.86,1.18,t))
      halo.scale.setScalar(.065+f*(i?.802:.691))
      halo.rotation.set(.937+i*.315,i*.82+.125,(i?-1:1)*t*2.617,'ZXY')
      halo.material.opacity=.77*f
    }
    for(let i=0;i<5;i++)drawTrail(i,t,quality)
    if(t>beat.land&&t<4.2){
      const w=smooth(3.22,3.88,t)*(1-smooth(4,4.2,t))
      for(const p of path.tips)emit(p,.529,w)
      for(let i=0;i<46;i++){
        const age=t-2.79-(i%13)*.048
        if(age<0||age>1)continue
        const a=i*2.3999,r=.11+.734*age+.151*Math.sin(i*12.1)
        tmp.set(landing.x+r*Math.sin(a),.471*(1-age)*age*(2+Math.sin(i*63.8))+.039,landing.z+r*Math.cos(a))
        tmp.y+=terrain(tmp.x,tmp.z)
        emit(tmp,.102,.81*Math.sin(age*Math.PI),i%3)
      }
    }
    drawRays(t,burst)
    foil(t,dust,quality)
    if(t>=12.47)for(let i=0;i<45;i++){
      const age=t-12.47-(i%17)*.063
      if(age<0||age>.41)continue
      const p=i%4?plan.lights[(i*157)%300].center:path.tips[i%5]
      tmp.copy(p).addScaledVector(up,.51*(1-clamp(age/.277)))
      emit(tmp,.117+.114*smooth(.23,.278,age),.827*smooth(.04,.28,age)*(1-smooth(.28,.41,age)))
    }
    dust.flush()
  }
  return {root,get path(){return path},update}
}

