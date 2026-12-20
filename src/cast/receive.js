import { Quaternion } from 'three'
import { clamp, mix, smooth, up, v } from '../shared.js'
import { gifts } from '../layout.js'
import { along, ground, hold, hopRoute, path } from './track.js'

const g=gifts[0]
const face=g.yaw+Math.PI*.5
export const greenAt=t=>path(t,[63.15,2.519,.131,2.783],[63.369,2.508,.641,2.796],[63.696,2.291,1.289,2.902],
  [64.103,1.518,.628,3.39],[64.603,.211,.464,3.41],[65.06,-.805,.317,2.719],
  [65.26,-1.18,.247,2.418],[65.59,-1.74,.265,1.74],
  [65.96,g.x,-.086,g.z],[66.04,g.x,-.152,g.z],[66.19,g.x,-.137,g.z])

// 先绕到短边守住，再跟着礼盒退四小跳。落脚以后，即使盒子还在移动也不挪脚。
function wait(t){
  const p=along(greenAt(t),g.yaw,-1.033,0,0)
  return ground(p.x,p.z)
}
const start=ground(-2.879,2.499)
const hops=[
  [63.731,64.138,ground(-2.277,2.791),1.078,.171],
  [64.351,64.782,wait(65.117),face,.141],
  [65.125,65.288,wait(65.299),face,.043],
  [65.309,65.471,wait(65.482),face,.046],
  [65.493,65.681,wait(65.694),face,.043],
  [65.706,65.927,wait(65.976),face,.042],
  [66.949,67.332,ground(-3.026,1.603),.812,.137,-.117,.018],
  [67.451,67.851,ground(-2.78,1.78),.461,.123,-.046,.057],
]
export function receive(t){
  if(t>=63.46&&t<=69)return hopRoute(t,start,.641,hops)
}

export function braceGreen(rabbit,b,i,t,w){
  const side=2*i-1
  const box=b.boxes[0]
  const arm=rabbit.arms[i]
  const h=arm.upper.getWorldPosition(v()).y-box.y
  const y=clamp(h-.026,.094,.486)
  // 近掌轻拍盖沿。另一只掌停在盒壁。两掌都避开正中的活动缎带。
  const tap=i===0?hold(66.096,66.37,66.689,66.823,t):0
  const press=Math.exp(-(((t-66.57)*16)**2))
  const x=-(g.w*.5+.0398)-tap*(.011+.051*(1-press))-.04*(1-w)
  const p=along(box,g.yaw,x,mix(y,.669-.021*press,tap),-.161*side)
  const dir=arm.parent.worldToLocal(p.clone()).sub(arm.upper.position)
  const reach=.033*smooth(.196,.238,dir.length())*w
  arm.upper.position.addScaledVector(dir.normalize(),reach)
  return p
}
export function palmGreen(arm,weight){
  const q=arm.end.parent.getWorldQuaternion(new Quaternion()).invert()
  q.multiply(new Quaternion().setFromAxisAngle(up,face))
  arm.end.quaternion.slerp(q,weight)
}
