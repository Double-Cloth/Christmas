import { clamp, mix, smooth, v } from '../shared.js'
import { ground, hold, hopRoute, path } from './track.js'

const route=[
  [24.12,-3.53,0,-.48],[24.92,-3.359,0,1.45],[25.54,-2.59,0,2.5],
  [29.73,-2.59,0,2.5],[33,-3.47,0,.64],
]
export function basketAt(t) {
  const p=path(t,...route)
  return ground(p.x,p.z)
}

export const drawbar={length:.119,pin:v(-.306,.205,.132),radius:.0113}
export const bank=t=>.037*Math.sin(t*17.821)*hold(24.11,24.347,25.49,25.896,t)
export const pickup=ground(-3.151,2.587)

// 两对等长摇杆平行摆动，带托圈从篮心抬到近侧。金球在原槽里落稳后才和掌垫交接。
export const cup={radius:.063,wire:.01,base:v(-.13,.098,.053),sweep:1.702}
cup.height=Math.sqrt((.153+cup.wire)**2-cup.radius**2)
const rest=v(.038,.295-cup.height,.053).sub(cup.base)
cup.length=rest.length()
cup.begin=Math.atan2(rest.y,rest.x)
export function carrier(t) {
  const angle=mix(cup.begin,cup.sweep,hold(25.302,25.55,25.765,26.118,t))
  const center=cup.base.clone().add(v(cup.length*Math.cos(angle),cup.length*Math.sin(angle),0))
  return {angle,center}
}
export function inCup(t,basket){
  const p=carrier(t).center.add(basket)
  p.y+=cup.height
  return p
}
const lean=-1.432
const yaw=1.77
const start=ground(-4.236,-.403)
const footing=(t,dx,dz)=>{
  const p=basketAt(t)
  return ground(p.x+dx,p.z+dz)
}
const steps=[
  [24.117,24.472,footing(24.489,-.722,.039),1.726,.076,0,-.118],
  [24.513,24.695,footing(24.712,-.666,.049),1.728,.048],
  [24.731,24.912,footing(24.931,-.678,.059),1.71,.056],
  [24.954,25.244,footing(25.274,-.68,.032),1.806,.063],
  [25.298,25.538,pickup,1.637,.073],
]
export function drawBasket(t,basket) {
  const hop=hopRoute(t,start,yaw,steps)
  const contact=hold(23.607,23.937,25.244,25.329,t)
  const load=hold(23.943,24.137,25.245,25.418,t)
  const dy=hop.position.y-basket.y
  const duck=(.069+.17*hop.press)*(1-smooth(0,.063,dy))
  const swing=mix(.349,clamp(.388+3.08*dy,.276,1.251),load)-duck*contact
  const angle=mix(swing,lean,smooth(25.245,25.436,t))
  const arms=[-1,1].map(side=>{
    const {length,pin}=drawbar
    const p=v(pin.x-length*Math.cos(angle),pin.y+length*Math.sin(angle),-side*pin.z)
    return p.applyAxisAngle(v(0,0,1),bank(t)).add(basket)
  })
  return {hop,contact,load,angle,arms}
}
