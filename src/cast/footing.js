import { Quaternion } from 'three'
import { mix, smooth, up, v } from '../shared.js'
import { terrain } from '../clearing.js'
import { along, arc, goldBeat, ground } from './blocking.js'
import { forks, loaded, perchWidth } from './climb.js'
import { braceStep, rigging } from './hoist.js'
import { pickup } from './tow.js'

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

export function plant(leg,side,mark,brace=1,bend=0,knee=null,foldUp=0) {
  const {point,normal,heading,angle}=mark
  const q=new Quaternion().setFromUnitVectors(up,normal)
  q.multiply(new Quaternion().setFromAxisAngle(up,heading))
  if(angle)q.multiply(new Quaternion().setFromAxisAngle(v(1,0,0),angle))
  if(brace<1){
    // 从这一帧的待机姿势把重心移到前掌，退回时仍能落到同一处。
    point.lerp(leg.end.localToWorld(leg.pad.clone()),1-brace)
    q.slerp(leg.end.getWorldQuaternion(new Quaternion()),1-brace)
    mark.weight=brace
  }
  const end=point.clone().sub(leg.pad.clone().applyQuaternion(q))
  const pole=v(side*.23,.04,1)
  if(bend){
    // 把直立时膝盖的朝向沿腿轴转到当前弯曲平面。脚踝经过髋下时，屈膝方向仍然连续。
    const axis=leg.parent.worldToLocal(end.clone()).sub(leg.upper.position).normalize()
    const turn=new Quaternion().setFromUnitVectors(v(0,-1,0),axis)
    pole.lerp(v(side*.17,0,1).applyQuaternion(turn),bend)
  }
  const ankle=leg.reach(end,knee??pole,true,1,foldUp?v(0,foldUp-1,foldUp).normalize():null)
  ankle.quaternion.copy(ankle.parent.getWorldQuaternion(new Quaternion()).invert()).multiply(q)
  return mark
}

// 靴底相对厚且长。前后跟与左右两缘各采一点，沿这一小块坡面的平均法线落脚。
export function bootPrint(point,heading,angle=0,rise=0) {
  const sample=(x,z)=>{
    const p=along(point,heading,x,0,z)
    return terrain(p.x,p.z)
  }
  const left=sample(-.092,0),right=sample(.092,0),front=sample(0,.169),back=sample(0,-.169)
  const normal=v((left-right)/.184,1,(back-front)/.338).normalize().applyAxisAngle(up,heading)
  let height=-Infinity
  for(let i=0;i<12;i++){
    const a=Math.PI*i/6,x=.088*Math.sin(a),z=.178*Math.cos(a)
    height=Math.max(height,sample(x,z)+x*(left-right)/.184+z*(back-front)/.338)
  }
  point.y=height-.004+rise
  return {point,normal,heading,angle,kind:'snow',weight:rise?0:1}
}

export function basketSteps(a,b,t) {
  const {jump,land,depart,snow}=goldBeat
  const {standing,angle,toe,exit}=b.lift
  const weight=1-Math.min(1,b.lift.on+b.lift.off)
  // 最后一跳的屈膝反应贯穿扶球交接点，避免切换支撑表时骨盆突然回弹。
  a.base.position.y+=.038*toe-.021*arc(25.538,25.665,t)
  const soles=[]
  for(const [i,leg] of a.legs.entries()){
    const side=i*2-1
    const contact=footTarget(leg,standing,angle,side,'deck',.094,.37*toe)
    if(t<land){
      const start=25.571+i*.211,end=start+.185
      const step=smooth(start,end,t)
      const p=pickup.clone().lerp(ground(-3.223,2.591),step)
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
    if(!air){
      const trail=to==='bow'?i:1-i
      const push=.223+.04*trail
      const heel=.578+.088*trail
      const pole=smooth(.164,.326,step)*(1-smooth(.653,.8,step))
      const aim=point=>{
        const diff=leg.parent.worldToLocal(point.clone()).sub(leg.upper.position)
        return v(side*.23,.04,1).lerp(v(side*.026,diff.z,-diff.y).normalize(),pole)
      }
      const pivot=id=>along(loaded(id,loads[id]),forks[id].yaw,side*perchWidth,-leg.pad.y,0)
      if(step<=push)return plant(leg,side,at,1,0,aim(pivot(from)),pole)
      if(step>=heel)return plant(leg,side,next,1,0,aim(pivot(to)),pole)
      const u=(step-push)/(heel-push)
      const lift=Math.sin(Math.PI*u)**2
      const goal=pivot(to)
      const delta=next.heading-at.heading
      const sock=along(b.squirrel,b.squirrelYaw,side*perchWidth,-leg.pad.y,0)
      const path=pivot(from).lerp(sock,smooth(0,.445,u)).sub(goal).applyAxisAngle(up,-forks[to].yaw)
      path.x*=1-smooth(.333,.889,u)
      path.y=(path.y+(.163-.051*trail)*smooth(.093,.735,u))*(1-smooth(.731,1,u))
      path.z=(path.z+.021*lift)*(1-smooth(.591,1,u))
      at.heading+=Math.atan2(Math.sin(delta),Math.cos(delta))*smooth(.068,.863,u)
      at.angle=-.77*lift
      const q=new Quaternion().setFromAxisAngle(up,at.heading)
      q.multiply(new Quaternion().setFromAxisAngle(v(1,0,0),at.angle))
      const target=along(goal,forks[to].yaw,...path)
      at.point.copy(target).add(leg.pad.clone().applyQuaternion(q))
      at.kind='step'
      at.weight=0
      return plant(leg,side,at,1,0,aim(target),pole)
    }
    const move=travel
    if(move<=0)return plant(leg,side,at)
    if(move>=1)return plant(leg,side,next)
    const lift=4*move*(1-move)
    const p=footTarget(leg,b.squirrel,b.squirrelYaw,side,'air',perchWidth)
    p.point.y+=.039*lift
    if(to==='ground'){
      p.point.y+=(next.point.y-forks.ground.at.y)*move
      p.normal=p.normal.clone().lerp(next.normal,move).normalize()
    }
    at.point.copy(p.point)
    at.normal=p.normal
    const delta=next.heading-at.heading
    at.heading+=Math.atan2(Math.sin(delta),Math.cos(delta))*move
    at.angle=lift*.663
    at.kind='air'
    at.weight=0
    return plant(leg,side,at)
  })
}

export function braceFeet(a,b,t) {
  b.rabbitFeet=a.legs.map((leg,i)=>{
    const side=2*i-1
    const {at,lift}=braceStep(t,side)
    const mark=footTarget(leg,at,b.rabbitYaw,side,'snow',.094)
    if(lift>0) {
      mark.point.y+=lift
      mark.weight=0
      mark.kind='step'
      mark.angle=lift*6.8
    }
    return plant(leg,side,mark)
  })
}

export function leapFeet(a,b,hop) {
  const {from,to,position,yaw,travel,air}=hop
  const width=a.name==='rabbit'?.094-.009*(b.rail??0):perchWidth-.012*(b.parcel?.narrow??0)
  const shift=hop.offset
  if(shift)a.base.position.add(shift)
  const center=shift?along(position,yaw,shift.x,shift.y,shift.z):position
  a.base.position.y-=.021*hop.press
  b[a.name+'Feet']=a.legs.map((leg,i)=>{
    const side=2*i-1
    if(b.parcel&&a.name==='squirrel')leg.upper.position.x-=side*.019*b.parcel.narrow
    const target=step=>footTarget(leg,step.at,step.yaw,side,step.kind,width)
    const takeoff=target(!air&&shift?{...from,at:center}:from)
    if(!air&&!hop.gripping)return plant(leg,side,takeoff)
    const landing=target(to)
    const mark=footTarget(leg,center,yaw,side,'air',width,.512*air)
    mark.normal=takeoff.normal.clone().lerp(landing.normal,travel).normalize()
    mark.point.y+=mix(takeoff.point.y-from.at.y,landing.point.y-to.at.y,travel)+air*.033
    mark.weight=0
    return plant(leg,side,mark)
  })
}

export function stirrupSteps(a,b,t) {
  const {enter,board,step,land}=rigging
  const {bar,yaw,landAt,on,leap}=b.rig
  b.squirrelFeet=a.legs.map((leg,i)=>{
    const side=2*i-1
    const stirrup=footTarget(leg,bar,yaw,side,'stirrup',perchWidth)
    const snow=footTarget(leg,forks.ground.at,forks.ground.yaw,side,'snow',perchWidth)
    const branch=footTarget(leg,landAt,forks.landing.yaw,side,'branch',perchWidth)
    branch.id='landing'
    if(t<=enter)return plant(leg,side,snow)
    if(t<board){
      snow.point.lerp(stirrup.point,on)
      snow.point.y+=leap
      snow.normal.lerp(up,on).normalize()
      snow.angle=leap*3.17
      snow.kind='air'
      snow.weight=0
      return plant(leg,side,snow)
    }
    const half=(land-step)*.5,start=step+half*i
    if(t<=start)return plant(leg,side,stirrup)
    if(t>=start+half)return plant(leg,side,branch)
    const swing=smooth(start+(i?.016:.035),start+half,t)
    stirrup.point.lerp(branch.point,swing)
    stirrup.point.y+=(i?.141:.182)*arc(start,start+half,t)
    stirrup.weight=0
    stirrup.kind='step'
    return plant(leg,side,stirrup)
  })
}
