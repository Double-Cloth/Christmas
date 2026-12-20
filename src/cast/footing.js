import { Quaternion } from 'three'
import { mix, smooth, up, v } from '../shared.js'
import { terrain } from '../clearing.js'
import { along, arc, goldBeat, ground } from './blocking.js'
import { forks, loaded, perchWidth } from './climb.js'

// 先锁定前掌的世界坐标，再绕前掌抬跟。每次从当前秒重算，暂停逆拖都不依赖上一帧。
export function snowNormal(x,z,h=.016) {
  return v(terrain(x-h,z)-terrain(x+h,z),2*h,terrain(x,z-h)-terrain(x,z+h)).normalize()
}

export function footTarget(leg,origin,yaw,side,kind,offset,angle=0) {
  const heading=yaw+side*.103
  const ankle=along(origin,yaw,side*offset,0,0)
  const point=along(ankle,heading,0,0,leg.pad.z)
  let normal=up
  if(kind==='snow'){
    point.y=terrain(point.x,point.z)
    const middle=along(ankle,heading,0,0,.044)
    normal=snowNormal(middle.x,middle.z,leg.pad.z-.044)
  }
  return {point,normal,heading,angle,kind,weight:1}
}

export function plant(leg,side,mark) {
  const {point,normal,heading,angle}=mark
  const q=new Quaternion().setFromUnitVectors(up,normal)
  q.multiply(new Quaternion().setFromAxisAngle(up,heading))
  if(angle)q.multiply(new Quaternion().setFromAxisAngle(v(1,0,0),angle))
  const end=point.clone().sub(leg.pad.clone().applyQuaternion(q))
  const ankle=leg.reach(end,v(side*.23,.04,1),true,1)
  ankle.quaternion.copy(ankle.parent.getWorldQuaternion(new Quaternion()).invert()).multiply(q)
  return mark
}

export function basketSteps(a,b,t) {
  const {jump,land,depart,snow}=goldBeat
  const {standing,angle,toe,exit}=b.lift
  const weight=1-Math.min(1,b.lift.on+b.lift.off)
  a.base.position.y+=.038*toe
  const soles=[]
  for(const [i,leg] of a.legs.entries()){
    const side=i*2-1
    const contact=footTarget(leg,standing,angle,side,'deck',.094,.37*toe)
    if(t<land){
      const start=25.571+i*.211,end=start+.185
      const step=smooth(start,end,t)
      const p=ground(-3.055,2.587).lerp(ground(-3.223,2.591),step)
      const mark=footTarget(leg,p,mix(1.637,1.771,step),side,'snow',.094)
      if(t>start&&t<end){
        mark.point.y+=.048*arc(start,end,t)
        mark.kind='step'
        mark.weight=0
      }
      soles.push(mark)
    }else if(t<depart)soles.push(contact)
    else soles.push(footTarget(leg,exit,.965,side,'snow',.094))
    const mark=soles[i]
    if(t>jump&&t<land||t>depart&&t<snow) {
      const leaving=t>depart
      const f=smooth(leaving?depart:jump,leaving?snow:land,t)
      const move=leaving?1-f:f
      mark.point.lerp(contact.point,move)
      mark.point.y+=b.lift.on*.313+b.lift.off*.243+.034*(1-weight)
      mark.normal.lerp(up,move).normalize()
      mark.heading=mix(mark.heading,contact.heading,move)
      mark.angle=.519*(1-weight)
      mark.weight=0
      mark.kind='air'
    }
    plant(leg,side,mark)
  }
  b.rabbitFeet=soles
}

export function forkSteps(a,b) {
  const {from,to,loads,step,air,travel}=b.perchStep
  const swinging=from!==to
  b.squirrelFeet=a.legs.map((leg,i)=>{
    const side=2*i-1
    const target=id=>{
      const mark=footTarget(leg,loaded(id,loads[id]),forks[id].yaw,side,id==='ground'?'snow':'branch',perchWidth)
      mark.id=id
      return mark
    }
    const at=target(from)
    if(!swinging)return plant(leg,side,at)
    const next=target(to)
    const move=air?travel:smooth(.223+.063*i,.587+.079*i,step)
    if(move<=0)return plant(leg,side,at)
    if(move>=1)return plant(leg,side,next)
    const lift=4*move*(1-move)
    at.point.lerp(next.point,move)
    if(air)at.point.y=b.squirrel.y+.039*lift
    else at.point.y+=.027*lift
    const delta=next.heading-at.heading
    at.heading+=Math.atan2(Math.sin(delta),Math.cos(delta))*move
    at.angle=lift*(air?.663:.399)
    at.kind=air?'air':'step'
    at.weight=0
    return plant(leg,side,at)
  })
}
