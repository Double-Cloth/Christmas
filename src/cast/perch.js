import { Quaternion } from 'three'
import { smooth, up, v } from '../shared.js'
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
    if(settle)land(a,b,id,settle,load,grasp,crouch)
    flight=1-hold(arrive-.119,arrive+.238,leave-.063,leave+.193,t)
    brake=hold(arrive-.374,arrive-.167,arrive+.013,arrive+.21,t)
    if(t>57.78){
      land(a,b,'nest',smooth(58.042,58.35,t),0,0,0)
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
    if(x===1)b.robinRest={id:rail?'lid':'horn',load:1,grasp:1,crouch:0,surface,point:local}
    flight=hold(0,.064,.937,1,x)
    brake=hold(.72,.884,.966,1,x)
  }else{
    const lift=act!=null&&act>.19&&act<4.091
    const u=act??(t<5?5:t-58.35+4.091)
    const load=hold(.116,.19,4.091,4.204,u)
    const grasp=hold(.101,.19,4.091,4.172,u)
    const crouch=arc(-.006,.19,u)+arc(4.091,4.285,u)
    land(a,b,'nest',lift?0:1,1-load,1-grasp,crouch)
    flight=hold(.117,.383,3.956,4.345,u)
    brake=hold(3.732,3.919,4.108,4.301,u)
  }
  return {flight,brake}
}

export function robinFeet(a,b,flight,brake) {
  const support=b.robinRest
  const rotation=support?.surface??a.root.getWorldQuaternion(new Quaternion())
  const point=support?.point??a.root.localToWorld(v(0,0,talon.offset))
  const flat=support?.id==='lid'
  const grip=support?.grasp??0
  const tuck=support?0:flight*(1-brake)
  b.robinFeet=a.legs.map((leg,i)=>{
    const side=i*2-1
    const at=point.clone().add(v(side*talon.width,0,0).applyQuaternion(rotation))
    const end=at.clone().add(v(0,talon.pad+.037*tuck,-.063*tuck+.013*brake*(support?0:1)).applyQuaternion(rotation))
    const ankle=leg.reach(end,v(.147*side,-.188,-1),true,1)
    const q=rotation.clone().multiply(new Quaternion().setFromAxisAngle(v(1,0,0),1.146*tuck))
    ankle.quaternion.copy(ankle.parent.getWorldQuaternion(new Quaternion()).invert()).multiply(q)
    const open=flat?1:1-Math.max(grip,.63*tuck)
    leg.front.rotation.x=flat?-.428:-.769*open
    leg.rear.rotation.x=flat?.428:.763*open
    leg.fingers.rotation.x=flat?-1.032:-.954*open
    leg.hallux.rotation.x=flat?1.032:.978*open
    return {at,kind:support?.id??'air',weight:support?.load??0,grip,normal:up.clone().applyQuaternion(rotation)}
  })
}
