import { Quaternion } from 'three'
import { mix, smooth, up, v } from '../shared.js'
import { arc, hold } from './track.js'

// 坐标指脚下的承重平面。鸟爪抓住的是横向短杈，腿和翼的摆动不会带动着力点。
export const talon={radius:.023,width:.041,offset:.019,pad:.0055,sag:.012}
export const boughs={
  watch:{at:v(-2.609,2.171,2.39),yaw:1.083},
  spire:{at:v(-.901,8.003,.341),yaw:.793},
  nest:{at:v(2.36,5.474,1.418),yaw:-.451},
}
export const hornRest=v(.486,.488,-.147)

function land(a,b,id,settle,load,grasp,crouch) {
  const {at,yaw}=boughs[id]
  const p=at.clone()
  p.y+=talon.sag*(1-load)
  a.root.position.lerp(p,settle)
  const d=yaw-a.root.rotation.y
  a.root.rotation.y+=settle*Math.atan2(Math.sin(d),Math.cos(d))
  if(settle===1)b.robinRest={id,load,grasp,crouch}
}

// 脚先送到枝头再扣趾。离开时先打开趾，直到脚掌抬离支点，才把脚缩到腹下。
function ankleEase(t,arrive,leave=90){
  return 1-smooth(arrive-.14,arrive,t)+smooth(leave,leave+.124,t)
}

export function perchRobin(a,b,f,deer) {
  const t=f.story??80,act=f.action?.id==='robin'?f.action.t:null
  let flight=1,brake=0
  if(t>=5&&t<58.35){
    const high=t>52.4
    const id=high?'spire':'watch'
    const arrive=high?53.19:41.85,leave=high?55:45.537
    const settle=hold(arrive-.193,arrive,leave,leave+.225,t)
    const load=hold(arrive,arrive+.113,leave-.074,leave,t)
    const grasp=hold(arrive,arrive+.081,leave-.089,leave,t)
    const crouch=arc(arrive,arrive+.194,t)+arc(leave-.224,leave,t)
    b.ankleEase=ankleEase(t,arrive,leave)
    if(settle)land(a,b,id,settle,load,grasp,crouch)
    // 沿卸载后的支点起落。腾空头两拍先蹬起，趾尖越过横枝才收进腹下。
    a.root.position.y+=.019*arc(arrive-.18,arrive,t)+.046*arc(leave,leave+.212,t)
    flight=1-hold(arrive-.119,arrive+.238,leave-.063,leave+.193,t)
    brake=hold(arrive-.374,arrive-.167,arrive+.013,arrive+.21,t)
    if(t>57.78){
      b.ankleEase=ankleEase(t,58.35)
      land(a,b,'nest',smooth(58.042,58.35,t),0,0,0)
      a.root.position.y+=.016*arc(58.174,58.35,t)
      flight=1-smooth(58.215,58.604,t)
      brake=hold(57.991,58.178,58.367,58.56,t)
    }
  }else if(b.perch||b.lidPerch){
    const rail=b.lidPerch
    const x=rail?.progress??b.perch
    const local=rail?.at??deer.head.localToWorld(hornRest.clone())
    const surface=rail?.rotation??deer.head.getWorldQuaternion(new Quaternion())
    const end=local.clone().add(v(0,0,-talon.offset).applyQuaternion(surface))
    a.root.position.lerp(end,smooth(.43,1,x))
    a.root.position.y+=.232*arc(.764,1,x)
    b.ankleEase=1-smooth(.874,1,x)
    b.ankleRail={surface,align:smooth(.824,.988,x),flat:!!rail}
    if(x===1)b.robinRest={id:rail?'lid':'horn',load:1,grasp:rail?1:.96*b.hornGrip,crouch:0,surface,point:local}
    flight=hold(0,.064,.937,1,x)
    brake=hold(.72,.884,.966,1,x)
  }else{
    const lift=act!=null&&act>.19&&act<4.091
    const u=act??(t<5?5:t-58.35+4.091)
    const load=hold(.116,.19,4.091,4.204,u)
    const grasp=hold(.101,.19,4.091,4.172,u)
    const crouch=arc(-.006,.19,u)+arc(4.091,4.285,u)
    b.ankleEase=lift?hold(.19,.314,3.951,4.091,u):0
    land(a,b,'nest',lift?0:1,1-load,1-grasp,crouch)
    if(lift)a.root.position.y+=talon.sag*(1-hold(.19,.312,3.968,4.091,u))
    flight=hold(.117,.383,3.956,4.345,u)
    brake=hold(3.732,3.919,4.108,4.301,u)
  }
  return {flight,brake}
}

export function robinFeet(a,b,flight,brake) {
  const support=b.robinRest
  const rotation=support?.surface??a.root.getWorldQuaternion(new Quaternion())
  if(!support&&b.ankleRail)rotation.slerp(b.ankleRail.surface,b.ankleRail.align)
  // 接角时脚掌的前向偏移也随鹿角倾斜，停稳前后共享同一个接触面。
  const point=support?.point??a.root.localToWorld(v(0,0,talon.offset))
  if(!support&&b.ankleRail&&!b.ankleRail.flat){
    a.root.getWorldPosition(point).add(v(0,0,talon.offset).applyQuaternion(rotation))
  }
  const flat=b.ankleRail?.flat?b.ankleRail.align:0
  const grip=support?.grasp??0
  const reach=support?0:b.ankleEase??1
  const tuck=reach*flight*(1-brake)
  b.robinFeet=a.legs.map((leg,i)=>{
    const side=i*2-1
    const at=point.clone().add(v(side*talon.width,0,0).applyQuaternion(rotation))
    const end=at.clone().add(v(0,talon.pad+.037*tuck,-.063*tuck+.013*brake*reach).applyQuaternion(rotation))
    const ankle=leg.reach(end,v(.147*side,-.188,-1),true,1)
    const q=rotation.clone().multiply(new Quaternion().setFromAxisAngle(v(1,0,0),1.146*tuck))
    ankle.quaternion.copy(ankle.parent.getWorldQuaternion(new Quaternion()).invert()).multiply(q)
    const open=1-Math.max(grip,.63*tuck)
    leg.front.rotation.x=mix(-.769*open,-.428,flat)
    leg.rear.rotation.x=mix(.763*open,.428,flat)
    leg.fingers.rotation.x=mix(-.954*open,-1.032,flat)
    leg.hallux.rotation.x=mix(.978*open,1.032,flat)
    return {at,kind:support?.id??'air',weight:support?.load??0,grip,normal:up.clone().applyQuaternion(rotation)}
  })
}
