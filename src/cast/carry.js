import * as T from 'three'
import { mix, smooth, TAU, v } from '../shared.js'
import { gifts } from '../layout.js'
import { terrain } from '../clearing.js'
import { landTime } from '../wrapping.js'
import { along, hold, path } from './track.js'

export const uncover=[63.15,67.15,70.55]
export const handoff=[.417,.432,.365]
export const tagAdjustment=t=>hold(72.338,72.536,72.713,73.912,t)
const length=.103
const angle=2.178

// 手背从短边的两处提耳下方穿入，托住同一根握杆。收起的提耳垂在卷边与缎带之间。
export function handles(spec,index,t) {
  const {w,d,yaw}=spec
  const side=index===0?1:-1
  const pivot=v(side*(w*.5+.017),[.496,.578,.451][index],d*.5-.144)
  const lift=t-uncover[index],drop=t-landTime[index]
  const release=index===2?.152:.221
  const start=handoff[index]
  const raised=smooth(.062,start-.079,lift)*(1-smooth(release,release+.218,drop))
  const turn=angle*raised
  const bar=pivot.clone()
  bar.x+=side*length*Math.sin(turn)
  bar.y-=length*Math.cos(turn)
  const grip=smooth(start-.137,start,lift)*(1-smooth(.011,release,drop))
  const carry=hold(start-.466,start-.099,.044+landTime[index]-uncover[index],.336+landTime[index]-uncover[index],lift)
  return {side,yaw,pivot,length,bar,turn,grip,carry,raised}
}

// 从短边正对提耳。进入与退步的重心沿雪地插值，持盒期间双肩保持在两根短柄之间。
export function portage(t,spec,index) {
  const take=t-uncover[index],land=t-landTime[index]
  if(take<-.706||land>.396)return
  const lift=smooth(-.694,-.238,take)*(1-smooth(.042,index===2?.234:.396,land))
  const {side}=handles(spec,index,t)
  const heading=spec.yaw-side*Math.PI*.5
  const forward=index===2?.093*smooth(-.861,-.052,land):.025
  // 先退让袋口展开，再由近肩带领凑到提耳下方。
  const space=.568*(1-smooth(.159,handoff[index]-.028,take))
  return {heading,lift,x:side*(spec.w*.5+.576+space),z:forward}
}

function localPalm(a,world,rx,ry,rz,f) {
  const turn=a.body.getWorldQuaternion(new T.Quaternion()).invert().multiply(world)
  const angle=new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz,'YXZ')).slerp(turn,f)
  return new T.Euler().setFromQuaternion(angle,'YXZ')
}

// 手掌绕握杆下缘转动。在托举开始前先到达耳下，只有掌面压实后袋内的承托才回落。
export function supportBox(a,arm,index,b,t,i) {
  const spec=gifts[index],box=b.boxes[index]
  const {bar,side,yaw,grip,carry}=handles(spec,index,t)
  const hand=2*i-1
  const low=1-smooth(-.193,.307,box.y)
  const high=smooth(.739,1.288,box.y)
  const tilt=-1.662+.385*low-.25*high
  const turn=new T.Quaternion().setFromAxisAngle(v(0,1,0),yaw-side*Math.PI*.5)
    .multiply(new T.Quaternion().setFromEuler(new T.Euler(tilt,.091*hand,0,'YXZ')))
  const angle=localPalm(a,turn,-1.129,-.133*hand,.187*hand,carry)
  const offset=.0947+.0057*low-.0042*high
  // 红盒的交接时间最短，手背早一些穿过提耳下方，给肘部留下展开的空间。
  const approach=1-smooth(uncover[index]+(index===2?.174:.246),uncover[index]+handoff[index]-.051,t)
  const x=side*(spec.w*.5+.0806+(.181+.401*approach)*(1-grip))
  const aim=along(box,yaw,x,bar.y-offset-.092*4*grip*(1-grip),hand*side*(bar.z-.026))
  aim.y=mix(arm.upper.getWorldPosition(v()).y-.313,aim.y,carry)
  return {aim,angle,grip}
}

// 近侧手沿提耳下方绕到星签，另一掌留在短柄直到盒脚落稳。
export function straighten(a,b,t,aim,rx,ry,rz) {
  const p=path(t,[72.061,-.55,.409,.218],[72.113,-.652,.344,.346],
    [72.156,-.611,.358,.498],[72.201,-.457,.392,.627],[72.262,-.133,.41,.648],
    [72.335,.217,.456,.5419],[72.562,.217,.456,.5419],[72.688,.12,.414,.676],
    [72.766,-.167,.413,.829],[72.872,-.317,.551,.911])
  // 拨动悬在绳端的星签，指尖随下端向右推，离开后沿手腕原来的弧线收回。
  p.x+=.022*tagAdjustment(t)*(1-smooth(72.562,72.706,t))
  const reach=along(b.boxes[2],gifts[2].yaw,p.x,p.y,p.z)
  const seat=smooth(72.059,72.079,t)
  if(aim)reach.lerp(aim,1-seat)
  const world=new T.Quaternion().setFromEuler(new T.Euler(-.74,2.837+gifts[2].yaw,-.021,'YXZ'))
  const angle=localPalm(a,world,rx,ry,rz,hold(72.095,72.253,72.566,72.876,t))
  return {p:reach,angle}
}

// 鹿鼻把盒子拱歪后，近掌推正面，另一掌抵住垂下的提耳。
export function settle(a,b,i,push,rx,ry,rz) {
  const {yaw}=gifts[2]
  const aim=i===0?along(b.boxes[2],yaw,-.5137,.398,.4367):along(b.boxes[2],yaw,-.5757,.381,.232)
  const facing=yaw+Math.PI*(i?.5:.75)-.115*(2*i-1)
  const world=new T.Quaternion().setFromEuler(new T.Euler(-.51,facing,0,'YXZ'))
  return {aim,angle:localPalm(a,world,rx,ry,rz,push)}
}

export function drawBag(a,b,t) {
  const {sack,drawstring,mouth,bellows,tray}=a
  drawstring.scale.set(.224,1,.228)
  mouth.scale.set(.396,1,.387)
  b.bagWeight=0
  let loose=0,top=-.341,width=.772,clear=0
  for(const [index,release] of uncover.entries()) {
    const f=t-release
    loose+=hold(-.861,-.677,1.07,1.209,f)
    if(f<-.678||f>1.07)continue
    b.bagWeight=hold(-.317,-.204,.514,.69,f)
    const expand=hold(-.672,-.213,.519,1.061,f)
    const open=hold(-.318,-.047,.371,.614,f)
    const span=hold(-.321,-.018,index===2?.169:.204,index===2?.338:.436,f)
    const collapse=smooth(.047,.339,f)
    const {w,h,d,yaw}=gifts[index]
    const height=(h+.533)*(1-.486*collapse-.149*smooth(.467,.619,f))
    const contact=b.boxes[index]
    const floor=terrain(contact.x,contact.z)
    const bottom=Math.min(floor-.014,contact.y-.063*height)
    const position=v(contact.x,bottom+.431*height,contact.z)
    const center=sack.getWorldPosition(v()).lerp(position,smooth(.155,.847,expand))
    // 绕过身体，从侧后摆到胸前。回摆略滞后，先让托盒的手掌通过。
    const swing=Math.sin(Math.PI*expand)
    const side=index===0?1:-1
    clear=side*swing
    center.addScaledVector(v(Math.cos(b.santaYaw),0,-Math.sin(b.santaYaw)),side*1.326*swing)
    center.y+=.164*swing
    sack.position.copy(a.body.worldToLocal(center))
    const angle=a.body.getWorldQuaternion(new T.Quaternion()).invert()
      .multiply(new T.Quaternion().setFromAxisAngle(v(0,1,0),yaw))
    sack.quaternion.slerp(angle,expand)
    sack.scale.set(mix(1,(w+.483)/.732,span),
      mix(sack.scale.y,height,hold(-.275,-.061,.817,1.061,f)),mix(sack.scale.z,(d+.478)/.534,span))
    drawstring.scale.set(mix(.224,1.081,open),1,mix(.228,1.131,open))
    mouth.scale.set(mix(.396,1.112,open),1,mix(.387,1.163,open))
    const raise=hold(-.052,0,handoff[index],.516,f)
    top=mix(top,(contact.y-bottom)/height-.431,raise)
    width=mix(width,.814,hold(-.029,.135,.464,.616,f))
  }
  tray.position.y=top
  tray.scale.set(width,1,width)
  bellows.position.y=-.411
  bellows.scale.y=top-.036+.411
  // 皮革沿肩到袋颈的实际长度弯曲，袋子摆动时扣眼始终连在一起。
  sack.updateMatrix()
  const {reel,lead,eyelet,slider}=a.harness
  const direction=Math.atan2(sack.position.x,sack.position.z-.023)
  reel.rotation.y=direction
  reel.position.set(.463*Math.sin(direction),.153,.023+.417*Math.cos(direction))
  a.waist.updateMatrix()
  reel.position.applyMatrix4(a.waist.matrix)
  reel.quaternion.premultiply(a.waist.quaternion)
  const axis=reel.position.clone().applyMatrix4(sack.matrix.clone().invert())
  const around=Math.atan2(axis.x/.383,axis.z/.286)/TAU
  eyelet.position.copy(slider(around)).multiply(drawstring.scale).applyMatrix4(sack.matrix)
  const d=eyelet.position.clone().sub(reel.position)
  lead.position.copy(reel.position)
  lead.scale.y=d.length()/.25
  lead.quaternion.setFromUnitVectors(v(0,1,0),d.normalize())
  for(const {strap,ring,side} of a.straps){
    ring.position.copy(slider(side*.139)).multiply(drawstring.scale)
    const d=ring.position.clone().applyMatrix4(sack.matrix).sub(strap.position)
    if(loose)d.lerp(v(side*.029,-.224,-.065),loose)
    strap.scale.y=d.length()/.253
    strap.quaternion.setFromUnitVectors(v(0,1,0),d.normalize())
  }
  return clear
}
