import { Quaternion } from 'three'
import { mix, smooth, up, v } from '../shared.js'
import { terrain } from '../clearing.js'
import { gifts } from '../layout.js'
import { along, ground, hold, hopRoute, lidTap } from './track.js'

const green=gifts[0]
const sides=[-1,1]
const front=.149,sideways=.304
const vertical=yaw=>new Quaternion().setFromAxisAngle(up,yaw)

// 横屏从短边拍盖。竖屏不能穿过驯鹿，先绕到长边，在竖带与右侧燕尾之间落掌。
export function greetRabbit(b,f){
  const {t,variant}=f.action
  const wide=f.aspect>=.77
  const start=b.rabbit,home=b.rabbitYaw
  const first=variant?ground(start.x-.192,start.z+.194)
    :wide?ground(-3.031,1.877):ground(-2.312,2.329)
  const stand=wide?along(b.boxes[0],green.yaw,-1.058,0,.154):along(b.boxes[0],green.yaw,.021,0,.817)
  const land=variant?start:ground(stand.x,stand.z)
  const angle=variant?home:green.yaw+(wide?.5:.961)*Math.PI
  const steps=[
    [.565,1.154,first,mix(home,angle,.48),.206],
    [1.323,2.063,land,angle,.285,wide&&!variant?-.094:0],
  ]
  if(!variant)steps.push([2.967,3.444,start,home,.097,wide?-.282:-.063,wide?.096:.114])
  const hop=hopRoute(t,start,home,steps)
  if(hop.air){
    const p=hop.position
    const rise=t<1.154?.206:t<2.063?.285:.097
    // 减动保持低步高度，回身越过外侧雪脊时仍需抬起后趾。
    p.y=terrain(p.x,p.z)+(f.reduced?.053:rise)*hop.air
    if(f.reduced)hop.air*=.193
  }
  b.rabbitHop=hop
  b.pawPrints=steps.slice(0,2)
  if(!variant)b.forage=along(b.boxes[0],green.yaw,wide?-green.w*.5-.011:front,.675,wide?sideways:green.d*.5+.01)
  b.rabbit=hop.position
  b.rabbitYaw=hop.yaw
}

function coneAt(b,t){
  const lift=hold(2.209,2.363,3.056,3.214,t)
  const show=hold(2.363,2.598,2.767,3.056,t)
  const aim=along(b.rabbit,b.rabbitYaw,0,0,.243+.018*show)
  aim.y=terrain(aim.x,aim.z)+mix(-.086,.087,lift)+.111*show
  return aim
}

// 松果从雪窝里升起，掌垫从两侧接住。先放回雪中，指尖才放开。
export function findCone(a,b,t){
  const aim=coneAt(b,t)
  const weight=hold(1.933,2.096,3.174,3.428,t)
  const lift=hold(2.363,2.611,2.752,3.056,t)
  const shake=hold(2.71,2.766,2.822,2.962,t)
  const turn=vertical(b.rabbitYaw).multiply(new Quaternion().setFromAxisAngle(v(1,0,0),.127*lift-.296*shake))
  a.cone.position.copy(a.body.worldToLocal(aim.clone()))
  a.cone.quaternion.copy(a.body.getWorldQuaternion(new Quaternion()).invert()).multiply(turn)
  b.forage=a.cone.localToWorld(v(0,.066,0))
  b.forage.y=Math.max(b.forage.y,terrain(aim.x,aim.z))
  if(t>=2.802)b.powder=coneAt(b,2.802)
  return {aim,weight,turn}
}

function touchSnow(b,i,z) {
  const p=along(b.rabbit,b.rabbitYaw,(2*i-1)*.105,0,z)
  p.y=terrain(p.x,p.z)
  for(const offset of sides){
    const q=along(p,b.rabbitYaw,0,0,.021*offset)
    p.y=Math.max(p.y,terrain(q.x,q.z))
  }
  p.y+=.0705
  return p
}

// 落地时掌垫朝下、指尖朝前，按每只爪所在的坡面定腕高。翻掌抱松果前先提腕给趾尖让路。
function pressSnow(target,angle,yaw,flat){
  const {x,z}=target,d=.026
  const normal=v(terrain(x-d,z)-terrain(x+d,z),d*2,terrain(x,z-d)-terrain(x,z+d)).normalize()
  const pose=new Quaternion().setFromUnitVectors(up,normal).multiply(vertical(yaw+Math.PI))
    .multiply(new Quaternion().setFromAxisAngle(v(1,0,0),Math.PI*.5))
  angle.slerp(pose,flat)
  target.y=mix(target.y,terrain(x,z)+.041,flat)+.098*flat*(1-flat)
}

export function touchRabbit(a,b,f,i,tap,settle,cone){
  const side=2*i-1
  const wide=f.aspect>=.77
  const paw=touchSnow(b,i,.171)
  let target=paw,contact=settle,angle=vertical(b.rabbitYaw-side*Math.PI*.5)
  if(cone?.weight){
    const t=f.action.t
    const open=.021*(1-smooth(2.153,2.318,t))+.011*smooth(3.056,3.094,t)
    const p=v((.0964+open)*side,.018,0).applyQuaternion(cone.turn).add(cone.aim)
    angle=cone.turn.clone().multiply(vertical(-side*Math.PI*.5))
    const under=touchSnow(b,i,.243)
    p.y=Math.max(p.y,under.y)
    target=paw.lerp(p,cone.weight)
    contact=Math.max(settle,cone.weight)
  }else if(tap&&i===0){
    const hit=lidTap(f.action,0),off=1-hit
    const y=.659-.028*hit+.035*off
    const x=wide?-green.w*.5-.0508-.047*off:front
    const z=wide?sideways:green.d*.5+.0498+.056*off
    target=along(b.boxes[0],green.yaw,x,y,z)
    angle=vertical(green.yaw+(wide?.5:1)*Math.PI)
    contact=tap
  }
  const arm=a.arms[i]
  if(settle>0)pressSnow(target,angle,b.rabbitYaw,1-smooth(2.096,2.214,f.action.t))
  if(settle>0)target.y+=.067*contact*(1-contact)
  const delta=arm.parent.worldToLocal(target.clone()).sub(arm.upper.position)
  const reach=.035*contact*smooth(.199,.243,delta.length())
  arm.upper.position.addScaledVector(delta.normalize(),reach)
  return {target,contact,angle}
}

export function facePalm(arm,grip){
  if(!grip?.contact)return
  const turn=arm.end.parent.getWorldQuaternion(new Quaternion()).invert().multiply(grip.angle)
  arm.end.quaternion.slerp(turn,smooth(0,.68,grip.contact))
}
