import { mix, smooth, v } from '../shared.js'
import { snowSampler } from '../clearing.js'
import { forks, loaded } from './climb.js'
import { along, arc, ground, hold, path, pose } from './track.js'

// 双槽绞盘分别收球绳和脚蹬的两股吊绳。放绳、上蹬、吃力、卸载、落钩各有独立的节拍。
export const rigging={
  guide:v(-2.066,3.977,2.407),anchor:v(-1.328,4.103,2.474),pin:v(-1.292,3.948,2.523),
  width:.974,depth:.184,thick:.037,front:.046,
  enter:45.016,board:45.349,taut:45.707,rise:45.794,
  stop:47.238,step:47.251,land:47.549,hook:47.62,release:47.693,
}
const {guide,anchor,pin,front,enter,board,taut,rise,stop,step,land,hook,release}=rigging
const start=along(forks.ground.at,forks.ground.yaw,0,0,front)
start.y=.223
const end=along(v(-.961,2.462,2.603),4.712,0,0,front)
const globe=v(-2.295,.591,3.38)
const brace=ground(-2.837,3.24)
const liftFrom=ground(-3.081,2.853)

// 绞盘下的回簧摇臂把空球送到雪兔的第一处脚印。托圈先垂直卸重，再从玻璃下方摆开。
const offer=along(liftFrom,1.318,0,.432,.558)
const spindle=v(-2.681,0,3.499)
spindle.y=snowSampler()(spindle.x,spindle.z)
const dx=offer.x-spindle.x,dz=offer.z-spindle.z
export const socketArm={
  spindle,length:Math.hypot(dx,dz),reach:Math.atan2(dx,dz),park:-.36,
  rim:.126,axis:.224,offer,grasp:39.984,
}
export function offerBall(t,uncover) {
  const {park,reach,grasp}=socketArm
  const open=smooth(uncover,uncover+.85,t)
  const angle=mix(park,reach,hold(36.746,39.213,40.152,40.826,t))
  const drop=.047*smooth(grasp,40.171,t)
  // 空托回到原先的雪窝。木座竖直收回，和收篮、卷筒一样保留完整外形。
  const stow=smooth(40.816,41.471,t)
  return {angle,drop,open,stow}
}

export const wait=pin.clone().add(v(0,-.147,.093))
// 上方导轮的出绳点比轴心低 .03，脚蹬吊环在板上方 .018。
export const fulcrum=pin.clone().add(v(0,-.048,0))

// 分开的两只铜耳用横销连成一体。树上的闩销接左耳，活动吊钩从正面穿入右耳。
// 环坯取自原有挂件。闩销与钩背的上缘贴住内圆，吊钩卸力后先下移再退出。
const eyeScale=.28
export const hanger={
  eyeScale,eyeY:-.118,spacing:.072,bore:(.093-.022*Math.cos(Math.PI/7))*eyeScale,
  bolt:.0085,toe:.006,seat:.144,drum:.051,
}

// 支架从滑轮下方的轴座接住卷筒，留出绳端的垂直通道。
export const saddle=anchor.clone().addScaledVector(v(guide.x-anchor.x,0,guide.z-anchor.z).normalize(),hanger.drum)
saddle.y-=.019

export function catchLine(t,site,rig) {
  const {eyeY,spacing,bore,toe}=hanger
  const reach=hold(44.136,45.161,47.864,48.278,t)
  const inside=hold(45.332,45.547,47.743,47.864,t)
  const loaded=hold(45.547,taut,hook,47.743,t)
  const lock=t<5?1:smooth(47.535,hook,t)
  const seat=along(rig?.loop??site.anchor,site.angle,spacing,eyeY+(bore-toe-.000019)*loaded,.057*(1-inside))
  const parked=anchor.clone().add(v(-.097,-.139,.037))
  const grip=parked.lerp(seat,reach)
  const knot=along(grip,site.angle,0,.052,.028)
  const slack=reach*(1-(rig?.tension??0))
  const exit=anchor.clone().add(v(0,-.03,0))
  const bend=exit.clone().lerp(knot,.5)
  bend.x-=.052*slack
  bend.y-=.013*slack
  return {grip,knot,bend,exit,reach,lock}
}

// 雪兔拉的是带回簧的小卷筒。先从绳端与导向口求出受力线，再把两只肉垫贴在线的两侧。
const yaw=Math.atan2(anchor.x-guide.x,anchor.z-guide.z)
const offset=.088,radius=.024
export const drive={yaw,side:offset,radius,exit:along(guide,yaw,-offset,-.03,hanger.drum-radius)}
function hauling(t,rabbit,crank) {
  const first=hold(45.515,45.653,45.828,45.942,t)
  const tuck=hold(45.815,45.936,46.022,46.211,t)
  const back=hold(45.539,45.716,45.824,45.999,t)
  const low=along(rabbit,1.318,-.098-.009*first+.014*tuck,.295-.082*crank,.194-.023*crank-.053*back)
  const axis=drive.exit.clone().sub(low).normalize()
  const side=v(Math.cos(1.318),0,-Math.sin(1.318))
  side.addScaledVector(axis,-axis.dot(side)).normalize()
  const palm=v().crossVectors(axis,side)
  const high=low.clone().addScaledVector(axis,.112)
  // 腕心到掌垫截面 .038917，加上绳半径 .0074，沿各自的掌面法线外移。
  const wrists=[low,high].map((p,i)=>p.clone().addScaledVector(side,(i?1:-1)*.04633).addScaledVector(palm,.023))
  // 松绳先从左掌外侧荡入，卸重后向前摆开。绷紧期间三点共线。
  const tip=low.clone().addScaledVector(axis,-.115)
  tip.addScaledVector(side,-.137*(1-hold(45.704,45.776,47.724,47.841,t)))
  const sweep=hold(45.653,45.715,45.747,45.781,t)+hold(47.708,47.743,47.815,47.916,t)
  tip.addScaledVector(palm,-.055*sweep-.040*hold(47.716,47.748,47.834,47.937,t))
  return {low,high,tip,axis,side,palm,wrists}
}

export function globeLoad(t) {
  const age=t-hook
  return age<=0||age>1.393?0:.041*hold(0,.112,1.197,1.393,age)*Math.cos(9.4*age)*Math.exp(-3.7*age)
}

// 放出的绳长和偏摆决定悬点高度，演员的骨骼不参与定位横杆。
function suspended(pivot,from,to,q,dx=0,dz=0) {
  const at=from.clone().lerp(to,q)
  at.x+=dx
  at.z+=dz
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
  const settle=hold(47.238,47.391,47.409,hook,t)
  const unwind=path(t,[43.851,...wait],[44.367,-1.449,1.789,3.117],
    [44.563,-1.184,.914,3.181],
    [44.819,-1.123,.21,3.254],[45.061,-1.525,.208,3.275],[45.309,...start])
  // 在第三根低枝外侧摆过。偏摆先改变水平位置，收绳量仍唯一决定高度。
  const drift=hold(.163,.574,.676,.905,turn)
  const top=t<rise?unwind:suspended(fulcrum,start,end,turn,-.168*drift,.174*drift)
  // 到站先贴住叉枝下方，等第二脚离板后才开始横向收回。
  const dock=smooth(47.29,47.425,t)
  top.z-=.149*dock
  top.x-=.028*dock
  let yaw=mix(forks.landing.yaw,forks.ground.yaw,smooth(43.851,44.319,t)*(1-pull))
  // 双脚都落枝后，横板先侧转、略微放绳，绕到玻璃和金球前方再向上收。
  if(t>=land){
    top.copy(path(t,[land,...top],[47.84,-1.424,2.425,2.524],[47.998,-1.474,2.409,2.803],
      [48.104,-1.343,2.477,3.078],[48.21,-1.172,2.803,3.19],[48.321,-1.231,3.322,3.212],
      [48.405,-1.301,3.677,2.997],[48.51,...wait]))
    yaw=pose(t,[land,yaw],[47.84,4.187],[47.998,4.041],[48.104,4.19],[48.21,4.49],[48.321,4.63],[48.405,yaw])
  }
  const bar=along(top,yaw,0,0,-front)
  const landAt=loaded('landing',across)
  const rider=forks.ground.at.clone().lerp(bar,on).lerp(landAt,across)
  rider.y+=leap
  const drop=v(0,site.drop,0)
  const seat=site.anchor.clone().add(v(-.021*settle,.045*settle,.078*settle))
  seat.y-=globeLoad(t)
  const loop=suspended(anchor,globe.clone().add(drop),seat,turn,-.128*drift,.169*drift)
  const ball=loop.clone().sub(drop)
  const rabbit=braceStep(t).at
  if(t<41.326){
    const carry=along(rabbit,1.318,0,.432,.558)
    ball.lerp(carry,1-smooth(40.857,41.326,t))
    loop.copy(ball).add(drop)
  }
  // 空蹬放下时导轮先转向，松鼠仍在原来的雪地脚印上等它。
  const riderYaw=mix(forks.ground.yaw,forks.landing.yaw,pull)
  return {top,bar,yaw,pin,guide,anchor,loop,ball,rabbit,rider,riderYaw,on,across,leap,landAt,
    haul:hauling(t,rabbit,crank),turn,crank,tension,weight:hold(board,board+.079,step,land,t),length:top.distanceTo(fulcrum)}
}
