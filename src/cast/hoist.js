import { mix, smooth, v } from '../shared.js'
import { forks, loaded } from './climb.js'
import { along, arc, ground, hold, path } from './track.js'

// 双槽绞盘分别收球绳和脚蹬的两股吊绳。放绳、上蹬、吃力、卸载、落钩各有独立的节拍。
export const rigging={
  guide:v(-2.066,3.977,2.407),anchor:v(-1.5,4.103,2.39),pin:v(-.997,3.948,2.472),
  width:.528,depth:.184,thick:.037,front:.046,
  enter:45.016,board:45.349,taut:45.707,rise:45.794,
  stop:47.238,step:47.251,land:47.549,hook:47.62,release:47.693,
}
const {guide,anchor,pin,front,enter,board,taut,rise,stop,step,land,hook,release}=rigging
const start=along(forks.ground.at,forks.ground.yaw,0,0,front)
start.y=.223
const end=along(v(-.961,2.481,2.655),4.712,0,0,front)
const globe=v(-2.295,.591,3.38)
const brace=ground(-2.837,3.24)
const liftFrom=ground(-3.081,2.853)
const wait=pin.clone().add(v(0,-.147,.093))
// 上方导轮的出绳点比轴心低 .03，脚蹬吊环在板上方 .018。
const fulcrum=pin.clone().add(v(0,-.048,0))

export function globeLoad(t) {
  const age=t-hook
  return age<=0||age>1.393?0:.041*hold(0,.112,1.197,1.393,age)*Math.cos(9.4*age)*Math.exp(-3.7*age)
}

// 放出的绳长和偏摆决定悬点高度，演员的骨骼不参与定位横杆。
function suspended(pivot,from,to,q) {
  const at=from.clone().lerp(to,q)
  const length=mix(pivot.distanceTo(from),pivot.distanceTo(to),q)
  const radial=(pivot.x-at.x)**2+(pivot.z-at.z)**2
  at.y=pivot.y-Math.sqrt(Math.max(0,length*length-radial))
  return at
}

export function braceStep(t,side=0) {
  const step=(t-39.984)/.192
  let travel=smooth(39.984,41.326,t),lift=0
  if(side) {
    const parity=side>0?1:0
    const f=step<parity?-1:Math.floor((step-parity)/2)*2+parity
    if(f<0)travel=0
    else if(f>=7)travel=1
    else {
      travel=mix(Math.max(0,(f-.5)/7),f>=5?1:(f+1.5)/7,smooth(f,f+1,step))
      lift=.061*arc(f,f+1,step)
    }
  }
  const p=liftFrom.clone().lerp(brace,travel)
  return {at:ground(p.x,p.z),lift}
}

export function hoist(t,site) {
  const on=smooth(enter,board,t)
  const leap=.104*arc(enter,board,t)
  const tension=hold(45.258,taut,release,47.944,t)
  const pull=smooth(rise,stop,t)
  const beat=(t-rise)*Math.PI*3.993
  const crank=hold(45.641,rise,stop,47.714,t)*(.5-.5*Math.cos(beat))
  const turn=pull-.032*Math.sin(beat)*4*pull*(1-pull)
  const across=smooth(step,land,t)
  const off=smooth(48.133,48.51,t)
  const settle=hold(47.238,47.391,47.409,hook,t)
  const unwind=path(t,[43.851,...wait],[44.457,-1.239,1.373,3.135],
    [44.819,-1.123,.21,3.254],[45.061,-1.525,.208,3.275],[45.309,...start])
  const top=t<rise?unwind:suspended(fulcrum,start,end,turn)
  // 到站先把横杆滑到叉枝下方，第二脚抬过外杈后才收完余下的侧向行程。
  top.z-=.168*smooth(step,47.423,t)+.069*smooth(47.442,47.521,t)
  top.lerp(wait,off)
  const yaw=mix(forks.ground.yaw,forks.landing.yaw,pull)
  const bar=along(top,yaw,0,0,-front)
  const landAt=loaded('landing',across)
  const rider=forks.ground.at.clone().lerp(bar,on).lerp(landAt,across)
  rider.y+=leap
  const drop=v(0,site.drop,0)
  const seat=site.anchor.clone().add(v(-.021*settle,.045*settle,.078*settle))
  seat.y-=globeLoad(t)
  const loop=suspended(anchor,globe.clone().add(drop),seat,turn)
  const ball=loop.clone().sub(drop)
  const rabbit=braceStep(t).at
  if(t<41.326){
    const carry=along(rabbit,1.318,0,.432,.558)
    ball.lerp(carry,1-smooth(40.857,41.326,t))
    loop.copy(ball).add(drop)
  }
  return {top,bar,yaw,pin,guide,anchor,loop,ball,rabbit,rider,on,across,leap,landAt,
    turn,crank,tension,weight:hold(board,board+.079,step,land,t),length:top.distanceTo(fulcrum)}
}
