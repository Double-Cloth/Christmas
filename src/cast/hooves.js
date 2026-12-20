import { Euler, Quaternion } from 'three'
import { clamp, mix, smooth, TAU, up, v } from '../shared.js'
import { terrain } from '../clearing.js'
import { along, hold } from './track.js'

const first=1.141,second=1.688
const pad=v(0,-.143,.047)

// 蹄底中心是接触点。把两瓣蹄尖的共同切面顺到坡面，再逆推真正的踝关节。
export function hoofPose(aim,heading,angle){
  const point=along(aim,heading,0,0,.047)
  const lift=aim.y-terrain(aim.x,aim.z)-.137
  // 直接取两趾各自的蹄尖、蹄跟。遇到雪棱时由高的一条对角线承重。
  const c=Math.cos(heading),s=Math.sin(heading)
  const at=(x,z)=>terrain(point.x+c*x+s*z,point.z+c*z-s*x)
  const lf=at(-.039,.058),rf=at(.039,.058),lh=at(-.039,-.058),rh=at(.039,-.058)
  point.y=Math.max(at(0,0),(lf+rh)*.5,(rf+lh)*.5)-.006+lift
  const normal=v((lf+lh-rf-rh)/.156,1,(lh+rh-lf-rf)/.232).normalize().applyAxisAngle(up,heading)
  const rotation=new Quaternion().setFromUnitVectors(up,normal)
  rotation.multiply(new Quaternion().setFromEuler(new Euler(angle,heading,0,'YXZ')))
  return {point,aim:point.clone().sub(pad.clone().applyQuaternion(rotation)),rotation,heading,lift}
}

// 跑动时先定好起蹄、落蹄两端的脚印和坡向。中途沿弧线越过雪棱，脚腕不会追着蹄下凹凸抖动。
export function hoofArc(from,to,f,fore){
  const pose=({at,yaw})=>hoofPose(at.clone().addScaledVector(up,.137),yaw,0)
  const mark=pose(from)
  if(!f)return {...mark,ground:mark.point.y+.006}
  const next=pose(to)
  const speed=smooth(.01,.489,from.at.distanceTo(to.at))
  const wave=Math.sin(Math.PI*f)
  const swing=wave*wave*(2-wave)*speed
  const tilt=(fore?.91:.824)*Math.sin(f*TAU-.37)*swing
  const u=smooth(0,1,f)
  const {point,rotation}=mark
  point.lerp(next.point,u)
  mark.ground=point.y+.006
  rotation.slerp(next.rotation,u).multiply(new Quaternion().setFromAxisAngle(v(1,0,0),tilt))
  const floor=terrain(point.x,point.z)-.006
  const high=point.y+swing*(fore?.206:.184),clearance=floor+.111*swing
  point.y=.5*(high+clearance+Math.hypot(high-clearance,.048*swing))
  mark.heading=mix(from.yaw,to.yaw,u)
  mark.aim.copy(point).sub(pad.clone().applyQuaternion(rotation))
  mark.lift=point.y-floor
  return mark
}

function stance(leg,center,yaw,reach=0) {
  const p=along(center,yaw,leg.side*.18-.173*reach,0,(leg.fore?.368:-.386)+reach)
  p.y=terrain(p.x,p.z)+.137
  return {p,yaw}
}

function between(from,to,t,lift,angle) {
  const p=from.p.clone().lerp(to.p,t)
  p.y=terrain(p.x,p.z)+.137+lift
  return hoofPose(p,mix(from.yaw,to.yaw,t),angle)
}

// 听见铃声后，前蹄向前探，落下略停，再收回原来的脚印。两声落雪间留一段承重。
function scratch(leg,b,t) {
  const home=stance(leg,b.deer,b.deerYaw)
  const fore=stance(leg,b.deer,b.deerYaw,.116)
  const lift=.193*hold(.49,.864,.892,first,t)+.16*hold(1.234,1.446,1.462,second,t)
  const curl=.438*hold(.549,.832,.859,first,t)+.357*hold(1.264,1.396,1.449,second,t)
  return between(home,fore,hold(.571,1.051,1.234,1.629,t),lift,curl)
}

function stride(leg,b,t){
  // 前行时把两次左前蹄着地放在原来的两声拟音上。返回时改为更短的步幅。
  const turning=t>2.67
  const period=turning?.322:second-first
  const offset=leg.fore===(leg.side<0)?0:.5
  const origin=(turning?2.859:first)+period*offset
  const start=origin+Math.floor((t-origin)/period)*period
  const support=turning?.334:.294
  const contact=age=>{
    // 最后一小步先放稳蹄尖，再把肩胛送回正上方。
    const {p,yaw}=b.visit(age+period*support*(age>=4.46?.84:.5))
    return stance(leg,p,yaw)
  }
  const from=contact(start),to=contact(start+period)
  const leave=Math.max(.056,start+support*period)
  const step=t<=leave?0:clamp((t-leave)/(start+period-leave))
  const speed=smooth(.002,.426,from.p.distanceTo(to.p))
  const paw=leg.fore&&leg.side<0&&!turning&&start>0&&start<second-.076
  const swing=Math.sin(Math.PI*step)*(paw?.784+.216*speed:speed)
  const rise=paw?.208:leg.fore?.164:.149
  const press=paw?.382:.437*Math.sin(step*Math.PI*2)
  return between(from,to,smooth(0,1,step),swing*rise,swing*press)
}

export function deerPrints(leg,b,t){
  const left=leg.fore&&leg.side<0
  if(b.yieldStep){
    const {origin,back,progress}=b.yieldStep
    // 对角两蹄成对起落，迈步时另一对锁在上一处雪印。
    const early=leg.fore===(leg.side<0)
    const phase=4*progress-(early?0:1)
    const stage=phase<=1?0:1,f=clamp(phase-2*stage)
    const place=u=>stance(leg,origin.clone().lerp(back,u),b.deerYaw)
    const middle=early?.332:.668
    const from=place(stage?middle:0),to=place(stage?1:middle)
    const full=early?stage===1:stage===0
    const lift=Math.sin(Math.PI*f)**2*(full?1:.724)
    return between(from,to,smooth(0,1,f),lift*(leg.fore?.071:.066),lift*.189*Math.sin(f*TAU))
  }
  if(b.visit){
    if(left)b.scrapes=[first,second].map(time=>({time,...stride(leg,b,time)}))
    return stride(leg,b,t)
  }
  if(left&&t>=0){
    b.scrapes=[first,second].map(time=>({time,...scratch(leg,b,time)}))
    return scratch(leg,b,t)
  }
  const {p,yaw}=stance(leg,b.deer,b.deerYaw)
  return hoofPose(p,yaw,0)
}
