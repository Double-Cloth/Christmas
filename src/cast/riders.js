import * as T from 'three'
import { clamp, mix, smooth, TAU, v } from '../shared.js'
import { terrain } from '../clearing.js'
import { gifts } from '../layout.js'
import { along, arc, deerRoute, hold, path, pose, santaRoute } from './blocking.js'
import { bootPrint, plant, snowNormal } from './footing.js'
import { drawBag, handles, settle, straighten, supportBox } from './carry.js'
import { deerPrints, hoofArc, hoofPose } from './hooves.js'

const local=(node,x,y,z)=>node.localToWorld(v(x,y,z))

// 对角两蹄同相。落蹄后保持世界坐标，腾空时沿两次支撑点之间的缓弧迈步。
export const trot=.408
const support=.367
export function hoofContact(side,fore,start,aspect) {
  const {p,yaw}=deerRoute(start+trot*support*.5,aspect)
  const at=along(p,yaw,side*.18,0,fore?.368:-.386)
  at.y=terrain(at.x,at.z)
  return {at,yaw}
}
export const hoofOffset=(side,fore)=>53.099+(fore===(side>0)?0:.5)*trot
function hoofStep(leg,t,aspect) {
  const {side,fore}=leg
  const origin=hoofOffset(side,fore)
  const tic=origin+Math.floor((t-origin)/trot)*trot
  const phase=(t-tic)/trot
  const f=clamp((phase-support)/(1-support))
  const p=hoofContact(side,fore,tic,aspect)
  const next=hoofContact(side,fore,tic+trot,aspect)
  return hoofArc(p,next,f,fore)
}

function gait(t,aspect) {
  const pace=hold(53.194,54.441,59.39,60.768,t)
  const circle=aspect<.77?hold(74.084,74.692,77.146,77.88,t):0
  const walk=hold(65.192,66.683,71.713,72.427,t)+hold(73.093,73.61,74.22,75.77,t)
  const push=hold(72.071,72.702,73.213,73.812,t)
  const ease=hold(60.231,60.793,61.377,62.729,t)
  return {drive:pace+circle,walk,push,ease,phase:(t-53.099)*TAU/trot}
}

function incline([lf,lr,rf,rr]) {
  return {
    tilt:clamp(Math.atan2(lr+rr-lf-rf,1.5),-.479,.479),
    roll:clamp(Math.atan2(rf+rr-lf-lr,.648),-.231,.231),
    level:(lf+lr+rf+rr)*.25,
  }
}

// 先由四枚雪印求当前站立平面，再测每个肩、髋到目标踝的距离。四条腿都能
// 够到的最高位置才是负重时的脊背高度，下一步落在陡坡上也不用拉长小腿。
function trailPose(a,t,aspect,{p,yaw}=deerRoute(t,aspect)) {
  const {drive,walk,push,ease,phase}=gait(t,aspect)
  const goals=a.legs.map(leg=>({leg,...hoofStep(leg,t,aspect)}))
  const {tilt,roll,level}=incline(goals.map(g=>g.ground))
  const rotation=new T.Euler(
    (.035*Math.sin(phase-.321)+tilt)*drive+.124*push,
    .025*Math.cos(phase)*drive,
    (.048*Math.sin(phase)+roll)*drive)
  const lower=mix(p.y,level,drive)+a.body.position.y+.004*Math.sin(t*2.78)-.053*push-.036*ease
    -(.046*drive+.013*walk)*Math.sin(phase*2-.819)
  const q=new T.Quaternion().setFromEuler(new T.Euler(0,yaw,0)).multiply(new T.Quaternion().setFromEuler(rotation))
  let bend=0
  for(const {leg,aim} of goals){
    const d=leg.upper.position.clone().applyQuaternion(q).add(p).sub(aim)
    const reach=leg.fore?.849:.813
    const limit=Math.sqrt(Math.max(.16,reach*reach-d.x*d.x-d.z*d.z))
    const load=lower-p.y+d.y-limit
    const shared=Math.max(0,.049-Math.abs(bend-load))
    bend=Math.max(bend,load)+shared*shared/.196
  }
  return {rotation,goals,height:lower-bend*(1-smooth(77.997,78.467,t))}
}

// 胸肩会先压下再越过雪棱。对着地前后各 0.1 秒的可达高度做加权平均，并按
// 高差留出屈膝余量。只缓存固定雪径的高度，蹄印和动作始终按请求时刻精确求解。
function rideHeight(a,t,aspect) {
  const levels=a.trail[aspect<.77?1:0]
  const center=(t-52.8)*60
  let sum=0,squares=0,total=0
  for(let i=Math.ceil(center-6);i<=center+6;i++){
    const weight=(1-((i-center)/6)**2)**3
    if(!levels[i])levels[i]=trailPose(a,52.8+i/60,aspect).height
    sum+=levels[i]*weight
    squares+=levels[i]**2*weight
    total+=weight
  }
  const average=sum/total
  const ripple=Math.sqrt(Math.max(0,squares/total-average**2)+.006**2)-.006
  return average-.98*ripple
}

// 礼盒上是拱起的绒结，前面还垂着星签。先偏向盒盖右侧的空处，再落鼻。
// 颈根到颅骨、颅骨到鼻尖是两根定长杆，俯角取三角形中抬肘的那支解。
function sniff(a,b,t) {
  const turn=hold(72.099,72.469,73.446,73.886,t)
  if(!turn)return
  const touch=hold(72.331,72.739,73.221,73.594,t)
  const {h,yaw}=gifts[2]
  const target=along(b.boxes[2],yaw,.357,h+.071+.211*(1-touch),.187)
  const neck=a.head.position,nose=a.nose.position
  nose.z=mix(nose.z,.362-.002*touch,turn)
  const A=neck.length(),B=nose.length()
  const incl=Math.atan2(neck.z,neck.y),face=Math.atan2(nose.z,nose.y)
  const pitch=a.neck.rotation.clone(),look=a.head.rotation.clone()
  const up=v(),q=new T.Quaternion()
  let rise=.053
  for(let i=0;i<2;i++){
    const d=a.body.worldToLocal(target.clone().addScaledVector(up.set(0,1,0),rise)).sub(a.neck.position)
    const D=d.length()
    const lean=Math.atan2(Math.hypot(d.x,d.z),d.y)-incl
    const upper=lean-Math.acos(clamp((A*A+D*D-B*B)/(2*A*D),-1,1))
    const lower=incl-face+Math.acos(clamp((D*D-A*A-B*B)/(2*A*B),-1,1))
    a.neck.rotation.set(mix(pitch.x,upper,turn),mix(pitch.y,Math.atan2(d.x,d.z),turn),pitch.z*(1-turn),'YXZ')
    a.head.rotation.set(mix(look.x,lower,turn),look.y*(1-turn),look.z*(1-turn),'YXZ')
    if(i===0){
      // 鼻尖有厚度且左右压出鼻翼。按实际朝向测到软皮最低点，补偿凝视角和呼吸。
      up.applyQuaternion(a.nose.getWorldQuaternion(q).invert())
      rise=0
      for(const p of a.tip)rise=Math.max(rise,-p.dot(up))
      rise+=.00017
    }
  }
}

export function animateDeer(a,f,b) {
  const {clock,idle,look}=f
  const t=f.story==null||f.story<5?80:f.story,e=f.action?.id==='deer'?f.action.t:-1
  const nuzzle=f.action?.id==='deer'&&f.action.variant?hold(.761,1.9,2.952,3.866,e):0
  const paw=hold(.49,.761,1.291,1.688,e)
  const shelter=nuzzle?0:hold(1.523,2.029,2.429,2.819,e)
  const listen=hold(.018,.409,3.127,3.791,e)
  const shake=b.visit?0:hold(2.463,2.761,3.256,3.712,e)
  const {drive,push,ease,phase:stride}=gait(t,f.aspect)
  const meeting=b.visit?hold(.27,.627,1.671,2.057,e)+hold(2.969,3.313,4.644,5.098,e):0
  const glance=b.visit&&f.aspect>=.77?hold(3.222,3.662,4.127,4.664,e):0
  // 鼻尖靠近手套前换到动作自身的节拍。点击前的等待时长不再改变接触面。
  const synch=b.visit?hold(.107,.637,4.349,5.066,e):0
  const pulse=(rate,phase=0)=>mix(Math.sin(clock*rate+phase),Math.sin(e*rate+phase),synch)
  // 横屏时老人挨在左前方。刨雪先让肩，待机俯首先侧过外角，最低处再顺着颈线探鼻。
  const room=f.aspect>=.77&&!b.visit
  const aside=room?Math.max(hold(.891,1.623,2.761,3.538,e),1-(1-idle)**2):0
  const dip=room?Math.max(idle,shelter):0
  const watch=look*(1-synch)*(1-aside)
  const passage=f.aspect<.77?meeting:.37*meeting
  const movement=drive+passage
  const tap=b.yieldStep?.time??-1
  const shift=b.yieldStep?.progress||0
  const step=Math.sin(shift*2*TAU)**2
  const beat=tap<3?shift:2-shift
  const phase=b.visit?(e<2.67?(e-1.141)/.547:(e-2.859)/.322)*TAU:stride
  const photo=b.photo??0,snap=b.snap??0
  const shakeYaw=Math.sin(e*19.751)*shake*.224
  const seated=hold(53.05,53.051,60.844,61.223,t)
  a.cushion.position.y=seated*(-.017+.0034*drive*Math.sin(2*phase-1.742))
    +.0026*arc(61.222,61.466,t)
  const trail=t>=53.051&&t<78.467
  if(trail){
    const pose=trailPose(a,t,f.aspect,{p:b.deer,yaw:b.deerYaw})
    a.body.position.y=rideHeight(a,t,f.aspect)-b.deer.y
    a.body.rotation.copy(pose.rotation)
    b.deerFeet=pose.goals
  }else{
    a.body.position.y+=.004*pulse(2.78)-.049*shelter-.055*idle-.046*passage*Math.sin(phase*2-.819)
    a.body.rotation.set(.035*passage*Math.sin(phase-.321)+.088*idle+.11*shelter+.036*paw,
      .025*passage*Math.cos(phase)+.153*aside,.048*Math.sin(phase)*passage-.023*nuzzle+.03*paw)
    b.deerFeet=[]
  }
  if(b.yieldStep){
    a.body.rotation.x+=.013*step
    a.body.rotation.z+=.022*step*Math.sin(shift*2*TAU)
  }
  a.tail.rotation.set(-.118+.066*step+.228*Math.sin(clock*4.637)*movement+.177*idle,
    .551*listen+.394*Math.sin(clock*1.411),-.157*Math.sin(phase+.711)*movement)
  const bow=b.visit?.14*movement:movement
  const lower=b.visit?hold(2.119,2.476,2.943,3.477,e):0
  a.neck.rotation.set(.08+.221*bow+.092*Math.sin(phase*2-.14)*bow
    +.684*ease+1.54*shelter+1.564*idle+1.091*push+.292*nuzzle+.234*photo+.043*pulse(1.648)+.192*lower,
    -.089*idle+.084*pulse(1.33)+.251*listen+.197*watch-.21*push-.274*nuzzle+shakeYaw
    +.275*glance+(f.aspect<.77?0:.048*lower),
    .066*Math.sin(phase+.61)*movement+.087*snap+.077*listen+.041*idle,'YXZ')
  a.neck.rotation.x-=.135*dip
  a.neck.rotation.y=mix(a.neck.rotation.y,.736+.028*pulse(1.33)+shakeYaw,aside)
  a.head.rotation.set(-.102+.026*pulse(1.478,Math.PI*.5)-.331*shelter-.351*idle-.433*push-.137*ease
    -.172*bow+.136*photo+.104*nuzzle+.078*Math.sin(e*8.41)*nuzzle-.115*lower,
    .049+.133*movement+.223*watch+.202*listen+shakeYaw+.091*pulse(1.187)-.115*nuzzle+.12*glance,
    -.117*listen+.156*nuzzle+.096*watch+.228*snap+.089*shake*Math.sin(e*23.827),'YXZ')
  a.head.rotation.x+=.101*dip
  a.head.rotation.y=mix(a.head.rotation.y,.411+.043*pulse(1.187)+shakeYaw,aside)
  if(room)a.head.rotation.z-=.315*Math.sin(Math.PI*idle)
  if(b.yieldStep){
    // 先向礼袋外侧偏颈，随两声轻叩低头，等老人起身再目送他回来。
    const pass=hold(.014,.454,1.758,2.631,tap)
    const lower=hold(2.725,3.089,3.211,3.822,tap)
    const see=hold(3.266,4.074,5.452,6.16,tap)
    const lead=pass+see
    a.neck.rotation.x=mix(a.neck.rotation.x,0,lead)-.32*pass-.195*see+.023*pulse(3.09)*lead+.091*lower
    a.neck.rotation.y=mix(a.neck.rotation.y,0,lead)+.557*pass+.348*see+.026*pulse(2.87)*lead
    a.head.rotation.x=mix(a.head.rotation.x,0,lead)+.287*pass+.161*see+.027*pulse(2.01)*lead+.162*lower
    a.head.rotation.y=mix(a.head.rotation.y,0,lead)+(-.176+.091*smooth(.988,1.736,tap))*pass
      +(-.147+.231*smooth(4.42,5.461,tap))*see-.071*lower
    a.head.rotation.z-=.349*pass+.216*see
  }
  a.nose.position.z+=.012*Math.sin(clock*11.667)*(idle+push+shelter)+(.007+.004*pulse(11.667))*nuzzle
  sniff(a,b,t)
  const pivot=v(0,.094,.363)
  a.sternum.quaternion.slerp(a.neck.quaternion,.373)
  a.sternum.position.copy(pivot).sub(pivot.applyQuaternion(a.sternum.quaternion))
  const melt=hold(2.844,3.073,3.668,4,e)*(1-nuzzle)
  a.hornSnow.scale.y=1-.072*melt
  a.hornSnow.position.y-=.004*melt
  for(const [i,ear] of a.ears.entries()){
    const side=i*2-1
    const twitch=arc(.112,.476,e-.167*i)+arc(75.744,76.154,t-.249*i)
      +.68*hold(2.743,2.878,2.908,3.096,tap-.074*i)+.46*hold(3.171,3.3,3.326,3.61,tap-.062*(1-i))
    ear.rotation.set(-.321*twitch+.091*Math.sin(clock*1.613+i)+.14*movement,side*(.357*listen+.28*idle),
      side*(.492*twitch+.163*listen-.213*idle+.073*Math.cos(clock*1.474+i)+.174*shake))
  }
  // 用重力在扣环局部坐标里的方向控制下垂。甩头和收蹄稍后传到三只铃，
  // 最内侧的铃唇由皮袢托住，低头时不随胸带一起翻入皮毛。
  const down=v(0,-1,0).applyQuaternion(a.collar.getWorldQuaternion(new T.Quaternion()).invert())
  for(const [i,bell] of a.bells.entries()){
    const lag=.086+i*.043,yaw=bell.rotation.y
    const radial=down.x*Math.sin(yaw)+down.z*Math.cos(yaw)
    const tangent=down.x*Math.cos(yaw)-down.z*Math.sin(yaw)
    const decay=hold(2.611,2.934,3.321,3.986,e)
    const tide=Math.sin(2*phase-TAU*lag/trot)*movement
    const swing=.162*tide+.058*Math.sin(clock*4.19+i*.37)+.091*paw+.083*Math.sin((t-lag)*9.62)*ease
      +.123*Math.sin(beat*4*TAU-18.3*lag)*hold(0,.181,.83,1,shift)
    const pitch=Math.atan2(-Math.max(0,radial),-down.y)-.103+swing
    const stop=i===1?-.709:-.559,slack=stop-pitch
    bell.rotation.x=Math.max(-2.493,stop-.5*(slack+Math.sqrt(slack*slack+.027)))
    const bank=Math.asin(clamp(tangent,-1,1))*.533+.137*Math.sin(phase-3.02*lag)*movement
      +.214*decay*Math.sin((e-lag)*19.47)+.117*paw+.096*nuzzle*Math.sin(clock*9.054)
    bell.rotation.z=.319*Math.tanh(bank/.319)
    // 横摆时环沿扣底滚动，给两根金属丝留出管径。
    bell.position.add(v(0,.0069*bell.rotation.z**2,0).applyQuaternion(bell.quaternion))
  }
  const goals=b.deerFeet
  if(!trail)for(const leg of a.legs) {
    const {side,fore}=leg
    if(b.deerStep||b.step){
      const walk=b.deerStep??b.step
      const stride=clock*18.647+(fore===(side>0)?0:Math.PI)
      const aim=along(b.deer,b.deerYaw,side*.18,0,(fore?.368:-.386)+.141*walk*Math.sin(stride))
      aim.y=terrain(aim.x,aim.z)+.137+.105*walk*Math.max(0,Math.cos(stride))
      goals.push({leg,...hoofPose(aim,b.deerYaw,0)})
    }else goals.push({leg,...deerPrints(leg,b,e)})
  }
  // 林缘雪坡很陡。用肩胛和后胯下方四个地表样本估算站立平面，躯干先随坡倾斜。
  const balance=b.yieldStep?hold(0,.189,6.014,6.19,tap):b.visit?hold(.153,.433,4.956,5.129,e):0
  if(balance>0) {
    const heights=goals.map(({leg})=>{
      const p=along(b.deer,b.deerYaw,.162*leg.side,0,leg.fore?.361:-.389)
      return terrain(p.x,p.z)
    })
    const {tilt,roll,level}=incline(heights)
    a.body.position.y+=(level-b.deer.y)*balance
    a.body.rotation.x+=tilt*balance
    a.body.rotation.z+=roll*balance
    let bend=0
    if(b.yieldStep){
      // 落蹄前先压低重心，四条腿在斜坡上仍有屈伸余量。
      const load=hold(0,.228,.79,1,shift)
      const footfall=hold(.281,.492,.598,.962,shift)
      bend=.038*load+.019*footfall+.007*smooth(.694,1,shift)-.008*step
    }else for(const {leg,aim} of goals){
      const d=leg.upper.getWorldPosition(v()).sub(aim)
      const reach=leg.fore?.871:.856
      const h=Math.sqrt(Math.max(.16,reach*reach-d.x*d.x-d.z*d.z))
      bend=Math.max(bend,d.y-h)
    }
    a.body.position.y-=Math.min(.263,bend)*balance
  }
  const floorRotation=a.body.getWorldQuaternion(new T.Quaternion()).invert()
  for(const {leg,aim,rotation} of goals) {
    const ankle=leg.reach(aim,v(.057*leg.side,0,leg.fore?.72:-1),true,1.225)
    // 关节展开到极限时会保留极小弯度。把这点余量还到球节，承重蹄不沿坡滑移。
    if(leg.upper.userData.stretch<1.225)ankle.position.copy(ankle.parent.worldToLocal(aim.clone()))
    ankle.quaternion.multiply(floorRotation).multiply(rotation)
  }
}

const palm=new T.Quaternion(),euler=new T.Euler()
function grasp(arm,i,rest,target,f,rotation,limit=1.17,open=0,clearance=0) {
  const side=i*2-1
  const hand=rest.clone()
  if(target&&f>0)hand.lerp(arm.parent.worldToLocal(target.clone()),f)
  palm.setFromEuler(euler.set(...rotation,'YXZ'))
  hand.sub(arm.grip.position.clone().applyQuaternion(palm))
  const elbow=v(side*(.982+.109*open),-.671+.42*open,-.39+.204*open)
  elbow.lerp(v(side,.024,.442),clearance)
  const end=arm.reach(hand,elbow,false,limit)
  end.quaternion.multiply(palm)
}

// 沿脚步方向转胯，胸前的盒子仍朝原方向。经过树根时先迈外侧脚，再从内侧并步。
const march=t=>pose(t,[62.38,0],[62.516,.652],[62.799,.16],[63.244,0],[63.516,.16],[63.871,.729],
  [64.23,.31],[64.439,.266],[64.97,-.36],[65.355,-.438],[65.711,-.793],[66.274,.958],
  [66.516,.013],[66.908,-1.389],[67.344,0],[67.697,.077],[68.61,.998],
  [69.93,1.153],[70.242,1.094],[70.715,.041],[71.016,.124],[71.614,.901],[71.744,.68],
  [72.091,-.82],[72.277,-1.188],[72.857,-.513],[73.279,0],[73.649,.047],[74.144,-.904],
  [74.363,.042],[74.989,.265],[75.32,-.374],[75.668,.173],[75.971,.374],[76.361,0])
// 腰胯给礼盒留出一掌的余地，脚印跟随重心。已经握住的提耳仍由上身维持原位。
function sidestep(t) {
  const carry=hold(63.132,63.429,66.041,66.357,t)+hold(67.134,67.558,69.666,70.011,t)
    +hold(70.536,70.997,72.115,72.327,t)+.818*hold(72.123,72.314,72.58,72.781,t)
    +.64*hold(72.901,73.167,73.922,74.253,t)
  // 绕过红盒时雪坡在身后升高，先抬髋，保持肩膀和手上的星签原位。
  const rise=.038*hold(72.029,72.14,72.683,72.851,t)
  return v(-.1*hold(71.598,71.934,72.168,72.439,t),rise,-.094*carry)
}
const strideTime=.317
// 放下白盒后回身、绕到红盒前方时各多走三次短步。落脚点用同一个时钟反算真实时间。
function pace(t,reverse=false) {
  const span=reverse?strideTime*1.5:0
  const steps=clamp((t-69.542)/(.7925+span))+clamp((t-72.078-span)/(.317+span))
  return t+steps*1.5*(reverse?-strideTime:strideTime)
}
// 先落右靴再收左靴。落地扬起的粉雪使用和靴底同一组固定足印。
const touchdown=[62.289,62.058]
function bootStep(side,t,aspect,low=0) {
  t=pace(t)
  const origin=61.934+(side>0?.5:0)*strideTime
  const first=touchdown[side>0?1:0]
  const next=origin+(side>0?1:2)*strideTime
  const start=t<next?first:origin+Math.floor((t-origin)/strideTime)*strideTime
  const end=t<next?next:start+strideTime
  const phase=(t-start)/(end-start)
  const support=t<next&&side>0?.689:.527
  const ease=clamp((phase-support)/(1-support))
  const contact=time=>{
    const mid=pace(time+strideTime*.263,true)
    const r=santaRoute(mid,aspect)
    const yaw=r.yaw+march(mid)
    const heading=yaw+side*.152
    // 提盒低身时靴尖略向前，脚放稳后再弯膝，留出毛边下方的空间。
    const reach=.188*hold(64.386,64.681,65.327,65.624,mid)+.177*hold(68.138,68.44,68.857,69.221,mid)
      +.218*hold(71.104,71.335,71.504,71.872,mid)+.188*hold(73.787,74.047,74.311,74.578,mid)
    const settle=hold(65.231,65.857,66.327,66.611,mid)+hold(68.644,69.292,70.223,70.581,mid)
      +hold(71.686,72.071,73.997,74.505,mid)
    const offset=sidestep(mid)
    const base=along(r.p,r.yaw,offset.x,0,-.091*settle+offset.z)
    const walk=hold(62.39,62.574,75.992,76.309,mid)
    const toe=mix(.039,.058,smooth(76,76.31,mid))+.004*walk+.206*settle+reach*(1-settle)
      +.026*hold(66.01,66.133,66.149,66.266,mid)
      +.03*hold(69.577,69.865,70.331,70.449,mid)+.021*hold(70.188,70.283,70.31,70.39,mid)
      +.053*hold(72.094,72.168,72.193,72.267,mid)+.039*hold(73.927,74.012,74.074,74.216,mid)
    const spread=mix(.187,.189,smooth(76,76.31,mid))+.024*walk
      +.073*hold(65.789,65.968,66.091,66.292,mid)+.064*hold(71.76,71.941,72.328,72.489,mid)
      +.088*hold(73.927,74.012,74.074,74.216,mid)
    const at=along(base,yaw,side*spread,0,toe)
    return {p:along(at,heading,0,0,.071),heading}
  }
  const from=contact(start),to=contact(end)
  const distance=from.p.distanceTo(to.p)+.18*Math.abs(to.heading-from.heading)
  const moving=distance>1e-7?.033+.967*smooth(0,.459,distance):0
  const up=ease>0&&ease<1?Math.sin(ease*Math.PI)*moving*(1-.812*low):0
  const p=from.p.lerp(to.p,smooth(0,1,ease))
  const follow=side<0?.157*clamp((first-t)/.211):.087*clamp((first-t)/.148)
  return bootPrint(p,mix(from.heading,to.heading,smooth(0,1,ease)),.385*Math.cos(ease*Math.PI)*up+.377*follow,.159*up+follow)
}

function snowWalk(a,b,t,aspect) {
  const turn=march(t)
  a.hip.rotateY(turn)
  a.body.rotateOnWorldAxis(v(0,1,0),-turn)
  const offset=sidestep(t)
  a.hip.position.add(offset)
  a.body.position.copy(offset).negate().applyQuaternion(a.hip.quaternion.clone().invert())
  let lower=0
  const low=1-smooth(.31,.56,a.hip.position.y)
  b.santaFeet=a.legs.map((leg,i)=>{
    const mark=bootStep(i*2-1,t,aspect,low)
    const {point,normal,heading,angle}=mark
    const q=new T.Quaternion().setFromUnitVectors(v(0,1,0),normal)
    q.multiply(new T.Quaternion().setFromEuler(new T.Euler(angle,heading,0,'YXZ')))
    const diff=leg.upper.getWorldPosition(v()).sub(point).add(leg.pad.clone().applyQuaternion(q))
    lower=Math.max(lower,diff.y-Math.sqrt(Math.max(.008,.595**2-diff.x**2-diff.z**2)))
    return mark
  })
  a.hip.position.y-=lower
  const bend=1-smooth(.305,.517,a.hip.position.y)
  for(const [i,leg] of a.legs.entries())plant(leg,i*2-1,b.santaFeet[i],1,bend)
}

function approach(a,b) {
  const {time,period,route}=b.santaStride??{time:0,period:1,route:()=>({p:b.santa,yaw:b.santaYaw})}
  const running=b.visit&&period<.3
  let lower=0
  b.santaFeet=a.legs.map((leg,i)=>{
    const side=i*2-1
    const phase=time/period-.5*i
    const start=Math.floor(phase)
    const support=running?.439:.532
    const f=clamp((phase-start-support)/(1-support))
    const at=cycle=>{
      const when=period*(cycle+.5*i+support*.5)
      const {p,yaw}=route(when)
      const heading=yaw+side*.152
      const run=running?hold(.213,.569,1.663,2.058,when)+hold(2.978,3.418,4.706,5.066,when):0
      const foot=along(along(p,yaw,side*.189,0,.058-.058*run),heading,0,0,leg.pad.z)
      return {foot,heading}
    }
    const from=at(start),to=at(start+1)
    const amount=smooth(.001,.291,from.foot.distanceTo(to.foot))
    const swing=Math.sin(Math.PI*f)*amount
    const step=smooth(0,1,f)
    const point=from.foot.lerp(to.foot,step)
    const heading=mix(from.heading,to.heading,step)
    const mark=bootPrint(point,heading,.347*Math.cos(Math.PI*f)*swing,.159*swing)
    const ankle=along(point,heading,0,.104,-leg.pad.z)
    const diff=leg.upper.getWorldPosition(v()).sub(ankle)
    const span=.567+.022*(running?hold(.091,.428,4.746,5.124,time):0)
    lower=Math.max(lower,diff.y-Math.sqrt(Math.max(.036,span**2-diff.x**2-diff.z**2)))
    return mark
  })
  a.hip.position.y-=lower
  for(const [i,leg] of a.legs.entries())plant(leg,2*i-1,b.santaFeet[i])
}

function rideLegs(a,b,f,t,ride,walk,beat,deer) {
  if(b.santaStride||t>=76.881&&!walk)return approach(a,b)
  if(t>=touchdown[1]&&t<76.881)return snowWalk(a,b,t,f.aspect)
  if(t>=76.881){
    for(const [i,leg] of a.legs.entries()) {
      const side=i*2-1
      const stride=beat+i*Math.PI
      const p=along(b.santa,b.santaYaw,side*.189,0,.058+Math.cos(stride)*walk*.131)
      p.y=terrain(p.x,p.z)+.099+.161*walk*Math.max(0,Math.sin(stride))
      const ankle=leg.reach(p,v(side*.108,.032,1),true,1.131)
      ankle.rotateY(.152*side)
      ankle.rotateX(.39*walk*Math.sin(stride))
    }
    return
  }
  const crossing=hold(60.839,61.237,61.519,61.827,t)
  const approachSnow=smooth(61.788,touchdown[1],t)
  for(const [i,leg] of a.legs.entries()) {
    const side=i*2-1
    const line=v(side*.447,-.449+.008*Math.sin(beat+i),.078)
    if(i===0&&t>60.839){
      // 左踝在鞍后通过，先抬膝再送靴跟，脚尖避开鞍桥和鹿尾。
      const over=path(t,[60.839,-.447,-.257,-.006],[60.979,-.459,-.174,-.139],
        [61.128,-.409,-.018,-.308],[61.271,-.325,.177,-.412],
        [61.4,-.04,.24,-.451],[61.54,.246,.259,-.397],
        [61.606,.391,.209,-.357],[61.65,.459,.113,-.273],[61.78,.537,-.162,-.137],[62,.668,-.481,.106])
      line.lerp(leg.parent.worldToLocal(deer.saddle.localToWorld(over)),smooth(60.839,60.968,t))
    }
    if(i===1)line.lerp(v(.338,-.538,.057),smooth(61.044,61.794,t))
    const swing=i===0?crossing:0
    const knee=v(side*4.999,.032,1)
    if(i===0){
      knee.lerp(v(-1,-.216,.457),smooth(60.882,61.21,t))
      knee.lerp(v(-.161,-.922,.796),smooth(61.497,61.727,t))
    }
    knee.lerp(v(side*.23,.04,1),smooth(61.744,61.992,t))
    const ankle=leg.reach(line,knee,false,1)
    ankle.rotateY(.352*side-.983*swing*(1-smooth(61.464,61.629,t)))
    ankle.rotateX(.17+.231*swing)
    if(approachSnow){
      const {point,normal,heading,angle}=bootStep(side,t,f.aspect)
      const q=new T.Quaternion().setFromUnitVectors(v(0,1,0),normal)
      q.multiply(new T.Quaternion().setFromEuler(new T.Euler(angle,heading,0,'YXZ')))
      q.slerp(ankle.getWorldQuaternion(new T.Quaternion()),1-approachSnow)
      point.lerp(ankle.localToWorld(leg.pad.clone()),1-approachSnow)
      leg.reach(point.sub(leg.pad.clone().applyQuaternion(q)),knee,true,1)
      ankle.quaternion.copy(ankle.parent.getWorldQuaternion(new T.Quaternion()).invert()).multiply(q)
    }
  }
}

export function animateSanta(a,f,b,deer) {
  const {clock,look,idle}=f
  const t=f.story==null||f.story<5?80:f.story
  const action=f.action?.id==='santa'?f.action:null
  const variant=action?.variant,e=action?.t??-1
  const border=f.action?.id==='deer'&&f.action.variant?f.action.t:-1
  const petHand=f.aspect<.77?1:0
  const pet=hold(1.236,1.971,3.028,3.597,border)
  const stroke=hold(2.114,2.457,3.141,3.411,border)
  const tip=variant===0?e:-1,blow=variant===1?e:-1,note=variant===2?e:-1
  const hat=hold(.646,1.106,3.867,4.803,tip)
  const salute=hold(.079,.701,4.922,5.713,tip)
  const courtesy=hold(1.367,2.268,2.893,3.824,tip)
  const dust=hold(.182,1.053,3.069,4.013,blow)
  const pocket=hold(.058,.514,.772,1.482,blow)
  const puff=hold(1.183,2.086,2.711,3.449,blow)
  const point=action?.box?0:hold(.613,1.793,3.931,5.819,note)
  const hush=action?.box?hold(3.923,4.664,5.389,6.165,note):0
  const knock=action?.box?hold(1.957,2.432,3.621,4.018,note):0
  const high=action?.box==='ivory'?knock:0
  // 收回叩盖的手臂时先屈膝，再迈步穿过上方两排灯。
  const retreat=action?.box==='ivory'?hold(3.458,3.887,4.381,4.645,note):hold(3.806,4.183,4.381,4.645,note)
  const lowWire=action?.box==='ivory'?hold(1.72,1.946,2.087,2.28,note)+hold(3.941,4.143,4.339,4.516,note):0
  const pass=action?.box&&action.box!=='red'?hold(1.663,1.918,2.141,2.409,note)+retreat:0
  const rap=arc(2.542,2.938,note)+arc(2.982,3.358,note)
  if(t>=touchdown[1]&&t<touchdown[0]+.543){
    b.santaPrints=touchdown.map((start,i)=>({start,...bootStep(i*2-1,start,f.aspect)}))
  }
  const ride=1-smooth(61.563,62.169,t)
  const trot=hold(53.122,54.147,59.265,60.632,t)
  const shift=hold(60.679,61.141,61.497,61.989,t)
  const support=hold(60.528,60.889,61.94,62.294,t)
  const land=arc(62.031,62.254,t)+.46*arc(62.281,62.476,t)
  const push=hold(72.997,73.311,73.856,74.066,t)
  const finger=hold(72.059,72.089,72.723,72.872,t)
  const nod=hold(72.703,73.008,73.35,73.891,t)
  const after=hold(73.892,74.211,74.789,75.166,t)
  const wave=hold(75.114,75.62,77.26,77.88,t)
  const wiggle=Math.sin(TAU*(t-75.666)/.886)*wave
  const photo=b.photo??0,snap=b.snap??0
  const boxes=[hold(62.827,63.262,66.049,66.577,t),hold(66.745,67.291,69.639,70.032,t),
    hold(70.123,70.73,72.124,72.403,t)]
  const take=hold(62.748,63.014,63.274,64.156,t)+hold(66.717,66.994,67.337,67.979,t)
    +hold(70.07,70.394,70.616,71.217,t)
  const carry=boxes[0]+boxes[1]+boxes[2]
  const duck=hold(65.233,65.588,66.265,66.685,t)+hold(68.566,68.966,69.883,70.327,t)
  const crouch=hold(64.983,65.966,66.211,66.894,t)+hold(68.683,69.621,69.887,70.551,t)
    +hold(71.254,72.107,73.795,74.487,t)
  const walk=hold(62.188,62.638,65.821,66.138,t)+hold(66.363,66.624,69.471,69.673,t)
    +hold(69.994,70.271,71.893,72.188,t)+hold(73.383,73.689,75.99,76.526,t)
    +(action?.box?hold(.245,.637,2.071,2.441,note)+hold(3.842,4.171,5.696,6.058,note):0)
    +arc(.344,2.034,border)+arc(2.922,4.911,border)+(b.santaStep??b.step??0)
  const beat=b.santaStride?TAU*b.santaStride.time/b.santaStride.period:f.story!=null?(t-61.934)*TAU/strideTime:clock*16.057
  const astride=1-smooth(61.578,61.874,t)
  const stride=(t-53.099)*TAU/.408
  const hips=a.hip
  hips.position.y+=(b.santaStride?.017:.036)*walk*Math.sin(2*beat-.58)-.119*land-.19*crouch-.089*knock-.065*courtesy+.019*high-.165*pass
  hips.position.y+=.005*Math.sin(clock*2.194)-.093*duck-.105*lowWire
  hips.position.z=-.139*ride-.119*crouch-.054*knock
  if(pet)hips.position.z+=.076*stroke*pet
  hips.rotation.z=.036*walk*Math.cos(beat)+.064*shift
  if(astride){
    // 坐稳时裤座锁在鞍垫最低处。收缰后先抬髋，再把重心移到鞍座右方。
    const seat=path(t,[60.844,0,.196,-.0837],[61.053,.036,.279,-.063],
      [61.219,.144,.343,-.036],[61.425,.336,.351,-.008],[61.578,.598,.286,.026],
      [61.791,.817,.055,.145],[61.879,.862,-.151,.205])
    hips.position.lerp(a.base.worldToLocal(deer.saddle.localToWorld(seat)),astride)
    const q=a.base.getWorldQuaternion(new T.Quaternion()).invert().multiply(deer.saddle.getWorldQuaternion(new T.Quaternion()))
    hips.quaternion.slerp(q,astride)
  }
  const rest=idle*(.5+.5*Math.sin(clock*.371))
  const farewell=f.ending!=null?hold(3.645,4.862,5.894,7.407,f.ending):0
  const watch=f.gift?.id==='letter'?hold(1.337,2.013,2.897,3.681,f.gift.elapsed??0)
    *(1-smooth(0,.965,f.gift.close??0)):0
  a.body.rotation.set(.033+.054*trot*Math.sin(2*stride-.93)-.098*ride+.31*shift+.261*land
    +.051*walk+.4*crouch+.352*knock-.128*high+.118*take+.623*courtesy+.122*puff+.092*pet+.111*photo-.138*duck,
    -.054*take-.124*pocket+.131*salute-.231*point+.081*walk*Math.cos(beat)+(b.homeTurn??0),
    .25*shift+.051*walk*Math.cos(beat-.26)-.082*pet-.079*wave-.085*photo+(b.knockHand===1?-.092:.092)*knock,'YXZ')
  if(pet){
    const side=petHand*2-1
    a.body.rotation.x+=.018*pet
    a.body.rotation.y-=side*.45*pet
    a.body.rotation.z+=(side*.086+.082)*pet
    a.head.position.z-=.057*pet
    a.head.position.x-=side*.047*pet
  }
  if(carry){
    const index=boxes.findIndex(n=>n>0), box=b.boxes[index]
    const device=handles(gifts[index],index,t)
    const low=clamp((.982+b.santa.y-box.y-device.bar.y)/.446)
    const high=smooth(.739,1.288,box.y)
    const weight=device.carry
    hips.position.y=mix(hips.position.y,.61-.446*low+.037*high+.009*walk*Math.sin(2*beat-.58),weight)
    hips.position.z=mix(hips.position.z,-.128*low,weight)
    hips.rotation.z*=1-.674*weight
    a.body.rotation.x=mix(a.body.rotation.x,.073+.336*low+.014*Math.sin(beat*2),weight)
    a.body.rotation.y*=1-.921*weight
    a.body.rotation.z*=1-.818*weight
  }
  if(finger) {
    hips.position.y=mix(hips.position.y,.236,hold(72.132,72.276,72.597,72.863,t))
    a.body.rotation.x=mix(a.body.rotation.x,.491,hold(72.132,72.276,72.597,72.863,t))
  }
  if(push) {
    hips.position.y=mix(hips.position.y,.184,push)
    hips.position.z=mix(hips.position.z,-.101,push)
    a.body.rotation.x=mix(a.body.rotation.x,.431,push)
    a.body.rotation.z*=1-push
    a.body.rotation.y*=1-push
  }
  a.head.rotation.set(.011+.019*Math.sin(clock*1.932)-.053*ride+.079*walk-.042*crouch+.124*take
    +.171*courtesy-.249*hat+.209*pocket+.079*puff+.151*watch-.527*point-.214*idle+.155*rest+.194*pet-.166*photo,
    .087+.116*Math.sin(clock*1.296)+.36*look-.48*idle-.161*watch-.114*puff+.318*take
      +.139*wave-.232*hush-.32*hold(67.277,67.547,67.946,68.42,t)+knock*(b.knockHand===0?-.515:.53)
      +.315*nod*Math.sin((t-72.712)*11.042)-.13*photo+.14*pet+duck*(t<67?.664:-.561),
    -.061*Math.sin(clock*.98)-.288*hush-.086*wave-.173*photo+.101*nod+.091*salute+.069*high,'YXZ')
  a.head.rotation.x+=.16*knock+.033*rap*knock+.103*lowWire
  if(pet)a.head.rotation.y+=(petHand*2-1)*.422*pet
  // 提盒经过低枝时小步屈膝。退回取下一份礼物时略侧肩，让出已经垂在树下的球饰。
  const bent=hold(64.541,64.97,65.232,65.697,t)+hold(68.107,68.551,68.857,69.295,t)
    +hold(69.865,70.023,70.147,70.446,t)
  const firstTurn=hold(66.132,66.383,66.568,66.892,t)
  const under=hold(71.151,71.479,71.722,71.999,t)
  const settleLow=hold(72.521,72.85,73.1,73.355,t)+hold(73.697,73.931,74.222,74.589,t)
  hips.position.y=mix(hips.position.y,.262,bent+under+settleLow)-.031*settleLow-.043*bent*hold(67.952,68.412,70.25,70.579,t)
  a.body.rotation.x=mix(a.body.rotation.x,.173,bent+under)+.122*settleLow
  a.body.rotation.z-=.249*firstTurn+.253*bent+.171*under
  a.head.rotation.x+=.09*bent+.11*under+.207*settleLow
  a.head.rotation.z-=.492*bent+.39*under+.047*settleLow
  a.beard.forEach((node,i)=>{
    const delay=.061*i
    node.rotation.x=-.113*courtesy-.118*crouch+.053*trot*Math.sin(stride*2-2.023-i*.773)
      -.088*land+.033*Math.cos((clock-delay)*5.004)*walk
    const gather=hold(64.995,65.553,66.263,66.582,t)+hold(68.969,69.306,69.959,70.259,t)
      +hold(71.146,71.358,72.638,72.994,t)+.621*push
    node.rotation.x+=(i===0?.526:.177)*gather
    node.rotation.z=.071*walk*Math.cos(beat-i*.89)+.057*nod*Math.sin((t-delay)*11.042)
  })
  a.brows.forEach((brow,i)=>{
    brow.position.y+=.012*(hush+salute+wave)+.014*nod*i+.009*look
    brow.rotation.z=(i===1?1:-1)*(-.059+.162*nod-.213*hush+.213*salute)
  })
  const laden=hold(61.765,62.204,74.102,75.117,t)
  a.sack.position.x-=.162*hold(74.735,75.569,76.081,76.684,t)
  a.sack.position.x+=.171*hold(60.739,61.244,61.812,62.267,t)
  a.sack.position.y+=.087*hold(60.812,61.343,61.782,62.205,t)
  a.sack.position.z+=.043+.059*knock-.126*laden
  a.sack.rotation.set(-.136*ride+.118*trot*Math.sin(stride*2-2.18)-.121*crouch+.076*knock+.17*land-.112*take+.171*laden,
    .072*Math.cos(beat-.685)*walk+.42*take,.178*shift+.113*trot*Math.sin(stride-1.916)-.074*take)
  a.sack.scale.y=1-.08*smooth(63.867,73.37,t)
  a.sack.scale.z=1-.15*laden
  rideLegs(a,b,f,t,ride,walk,beat,deer)
  a.crown.rotation.set(-.054*walk*Math.cos(beat-.72)+.066*land-.071*wave,.031*trot*Math.sin(stride-.949),
    .031*Math.sin(clock*2.77)+.052*walk*Math.sin(beat-.76)-.271*bent-.236*under)
  a.cord.rotation.set(.181*Math.sin(2*stride-2.32)*trot+.212*walk*Math.cos(beat-1.079)
    +.498*hat*Math.sin((tip-1.239)*4.781)+.261*land+.104*Math.cos(clock*1.97),.189*hat,
    .147*trot*Math.cos(stride-.841)+.088*walk*Math.sin(beat-.979)-.34*shift+.297*hat+.21*wave)
  if(hat) {
    // 帽檐越过头顶后再移向身侧，鞠躬时用躯干空间把帽子稳在手里。
    const remove=path(tip,[.642,0,.954,.024],[1.16,.069,1.286,.081],[1.669,.496,1.029,.261],
      [2.192,.614,.559,.406],[2.981,.614,.559,.406],[3.718,.482,1.017,.202],
      [4.172,.051,1.277,.051],[4.794,0,.954,.024])
    a.hat.position.lerp(a.head.worldToLocal(a.body.localToWorld(remove)),hat)
    a.hat.rotation.set(.178*hat-.682*courtesy,.247*hat,-.129*hat-.669*courtesy+.039*arc(4.594,5.069,tip))
  }
  // 膝盖向前弯曲时托住前襟，只有腰带以下的呢料和毛边随前膝让开。
  const knees=a.legs.map(l=>a.body.worldToLocal(l.lower.getWorldPosition(v())))
  const bend=smooth(.158,.296,Math.max(knees[0].z,knees[1].z))
  a.hem.scale.set(1+.071*bend,1-.13*bend,1+.127*bend)
  a.hem.position.z=.041*bend
  a.hem.rotation.z=(knees[1].y-knees[0].y)*.147*bend
  if(t>62.31&&t<76.876&&!b.santaStride){
    // 弯膝托住前襟，腰带下侧和白绒边沿雪坡堆起，让膝盖在布面以内屈伸。
    const high=Math.max(...a.legs.map(l=>l.lower.getWorldPosition(v()).y))-a.hip.getWorldPosition(v()).y
    const tuck=1-smooth(.276,.562,a.hip.position.y)
    const fold=tuck+.809*(1-tuck)*smooth(-.301,.027,high)
    if(fold){
      const p=a.hip.getWorldPosition(v())
      const n=snowNormal(p.x,p.z,.318).lerp(v(0,1,0),.623).normalize()
      const level=new T.Quaternion().setFromUnitVectors(v(0,1,0),n)
      const turn=level.multiply(a.base.getWorldQuaternion(new T.Quaternion()))
      const target=a.body.getWorldQuaternion(new T.Quaternion()).invert().multiply(turn)
      a.hem.quaternion.slerp(target,fold)
      a.hem.position.lerp(v(0,.248,.019).applyQuaternion(target),fold)
      a.hem.scale.lerp(v(1.376,.541,1.32),fold)
      a.waist.quaternion.slerp(target,.839*fold)
      a.waist.position.lerp(v(0,.112,.019).applyQuaternion(target),fold)
      a.waist.scale.lerp(v(1.225,.771,1.305),fold)
      const shift=sidestep(t).applyQuaternion(target)
      a.hem.position.add(shift)
      a.waist.position.add(shift)
    }
  }
  if(ride){
    // 骑坐时绒边堆在两膝上，腰带以上继续跟躯干前倾。
    a.hem.scale.lerp(v(1.063,.608,.869),ride)
    a.hem.position.lerp(v(0,.085,-.014),ride)
    a.hem.quaternion.slerp(a.body.quaternion.clone().invert(),ride)
  }
  const gather=hold(60.889,61.197,62.367,62.686,t)
  if(gather){
    // 靴跟绕过后鞍桥时，左后侧毛边卷到腰下。先放后摆，再落前襟。
    const roll=hold(60.938,61.273,61.675,61.952,t)
    const fold=new T.Quaternion().setFromEuler(new T.Euler(.153*roll,0,-.053*roll))
    a.hem.scale.lerp(v(1.148,.401,1.18),gather)
    a.hem.position.lerp(v(-.023*roll,.094,-.042*roll),gather)
    a.hem.quaternion.slerp(a.body.quaternion.clone().invert().multiply(fold),gather)
  }
  const sweep=drawBag(a,b,t)
  for(const [i,arm] of a.arms.entries()) {
    const side=2*i-1
    const restPos=v(side*.461,.023-.036*walk*Math.cos(beat+i*Math.PI),.21+.154*walk*Math.cos(beat+i*Math.PI))
    const free=hold(62.312,62.723,76.084,76.739,t)
    const release=free*(1-carry)
    arm.upper.position.x+=side*.073*release
    restPos.lerp(v(side*.511,.223-.043*walk*Math.cos(beat+i*Math.PI),.331+.087*walk*Math.cos(beat+i*Math.PI)),free)
    if(b.visit){
      const swing=Math.cos(beat+i*Math.PI)*walk
      restPos.lerp(v(side*.562,.13-.033*swing,.237+.102*swing),hold(.064,.311,4.757,5.108,border))
    }
    if(side*sweep>0){
      restPos.lerp(v(side*.313,.596,.53),Math.abs(sweep)**.61)
    }
    let f=0,aim,rx=-.29,ry=side*-.39,rz=.211*side
    if(ride){
      restPos.lerp(v(side*(.348+.033*smooth(60.357,60.589,t)),.367+.024*trot*Math.sin(stride*2-1.43),.44),ride)
      rx=mix(rx,-1.018,ride)
    }
    const balance=hold(60.882,61.433,62.296,62.644,t)
    if(balance)restPos.lerp(v(side*.65,.296,.244),balance)
    if(support) {
      // 右手先松开向外平衡，左手仍握稳靠近颈侧的皮缰。两臂收回时先绕过腰带。
      const holdFast=i?support*(1-smooth(61.037,61.446,t)):support
      const left=path(t,[60.885,-.481,.567,.411],[61.161,-.434,.562,.406],
        [61.402,-.273,.539,.422],[61.551,-.099,.477,.415])
      const drift=path(t,[61.513,-.597,.421,.331],[61.748,-.555,.675,.234],
        [61.866,-.547,.692,.217],[62.105,-.589,.394,.303],[62.279,-.617,.292,.248])
      aim=i?local(deer.saddle,.482,.57,.432):deer.saddle.localToWorld(left)
        .lerp(a.body.localToWorld(drift),smooth(61.454,61.752,t))
      f=holdFast
      rx=mix(rx,-.926,holdFast)
      ry=mix(ry,-side*.22,holdFast)
    }
    for(const [k,amount] of boxes.entries())if(amount>0) {
      if(k===2&&i===1){
        // 侧身时右肩在送礼的手上方略沉，握到盒底接触积雪为止。
        const follow=hold(72.027,72.119,72.16,72.281,t)
        arm.upper.position.x+=.018*follow
        arm.upper.position.z+=.051*follow
        arm.upper.position.y-=.024*follow
      }
      const lift=supportBox(a,arm,k,b,t,i)
      aim=lift.aim
      f=k===2&&i===1?amount*(1-smooth(72.124,72.247,t)):amount
      // 手还没托住短柄时先转腕，松开时沿同一路径回正。避免切换目标时腕部跳动。
      const weight=smooth(0,.795,amount)
      const rest=new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz,'YXZ'))
      const target=new T.Quaternion().setFromEuler(lift.angle)
      const angle=new T.Euler().setFromQuaternion(rest.slerp(target,weight),'YXZ')
      rx=angle.x
      ry=angle.y
      rz=angle.z
      arm.finger.rotation.x=-.309*lift.grip
    }
    if(i===0&&finger){
      // 伸手扶正星签时肩胛也向前送，掌心落在星签上，肘部仍保留弯曲。
      const extend=hold(72.169,72.319,72.563,72.76,t)
      arm.upper.position.x-=.021*extend
      arm.upper.position.z+=.048*extend
      const target=straighten(a,b,t,aim,rx,ry,rz)
      aim=target.p
      f=mix(f,1,finger)
      rx=target.angle.x
      ry=target.angle.y
      rz=target.angle.z
      arm.finger.rotation.x=mix(arm.finger.rotation.x,-.199,finger)
    }
    if(push) {
      const target=settle(a,b,i,push,rx,ry,rz)
      aim=target.aim
      f=push
      rx=target.angle.x
      ry=target.angle.y
      rz=target.angle.z
    }
    if(after||rest) {
      const clap=after*(.057+.052*Math.cos((t-74.224)*22.38))
      restPos.lerp(v(side*(.063+clap),.351+.047*side,.477),Math.max(after,rest))
      rx-=1.293*Math.max(after,rest)
      ry-=.718*side*Math.max(after,rest)
    }
    if(i===0&&farewell) {
      restPos.lerp(v(-.418,.511,.543),farewell)
      rx-=1.667*farewell
      arm.finger.rotation.x=-.36*farewell
    }
    if(i===1&&(wave||photo)) {
      const move=clamp(wave+.243*photo+.757*snap)
      restPos.lerp(v(.62+.126*wiggle+.089*snap*Math.sin(clock*15.29),.934+.092*wiggle+.047*snap,.178),move)
      rx-=2.474*move
      rz-=.458*wiggle
    }
    if(i===0&&photo) {
      aim=local(a.hat,-.235,.004,.022)
      f=photo
      rx=-2.57
    }
    if(i===1&&salute) {
      aim=local(a.hat,.191-.249*courtesy,-.024,.126+.073*courtesy)
      f=salute
      rx=-2.23
      ry=-.35
    }else if(i===0&&courtesy) {
      restPos.lerp(v(-.091,.388,.464),courtesy)
      rx-=.962*courtesy
    }
    if(dust||pocket){
      const put=v(side*.277,.166,.391)
      put.lerp(v(side*.053,.382+.198*puff,.508+.067*puff),dust)
      if(i===1)put.lerp(v(.293,.105,.34),pocket)
      restPos.lerp(put,clamp(pocket+dust))
      rx-=1.119*dust
      ry-=side*.694*dust
    }
    if(i===b.knockHand&&knock&&b.lid){
      // 指节朝下，腕部沿掌心法线后收。最高点和纸盖回弹相连，敲下时不再拉长前臂。
      const direction=Math.atan2(b.lid.x-b.santa.x,b.lid.z-b.santa.z)
      const q=new T.Quaternion().setFromEuler(new T.Euler(-.51-.396*(1-rap),direction,side*.34,'YXZ'))
      const palm=a.body.getWorldQuaternion(new T.Quaternion()).invert().multiply(q)
      const start=new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz,'YXZ'))
      const turn=new T.Euler().setFromQuaternion(start.slerp(palm,knock),'YXZ')
      rx=turn.x
      ry=turn.y
      rz=turn.z
      aim=b.lid.clone()
      aim.y+=.0701+.151*(1-rap)+.56*(1-knock)
      f=knock
      arm.finger.rotation.x=-.56*knock
    }
    if(i===0&&hush) {
      aim=local(a.head,-.083,-.164,.338)
      f=hush
      rx=-2.789
      arm.finger.rotation.x=-.576*hush
      a.blink.x=Math.max(a.blink.x,hold(4.747,4.877,4.969,5.111,note))
    }
    if(i===0&&point) {
      restPos.lerp(v(-.489,1.141,.031),point)
      rx-=2.637*point
      arm.finger.rotation.x=-.596*point
    }
    if(i===petHand&&pet) {
      // 先让鼻尖碰到拇指内缘，手套绕鼻梁上方翻到额头。手掌法线跟随鼻尖和眉心。
      const brush=.008*Math.sin((border-2.457)*14.181)
      const p=path(stroke,[0,0,-.054,deer.nose.position.z+.07802],
        [.285,0,.03,.462],[.521,0,.139,.366],[.791,0,.192,.207],[1,0,.17345-.324*brush,.093+brush])
      // 收回时不再追已经转身的小鹿。手腕先向外翻，绕开自己的胡须和领口。
      const reach=hold(1.291,1.922,3.056,3.572,border)
      const touch=hold(1.799,1.998,2.886,3.141,border)
      const open=4*stroke*(1-stroke)*smooth(.093,.326,stroke)
      restPos.lerp(v(side*.613,.576,.336),reach)
      const press=a.body.worldToLocal(deer.head.localToWorld(p))
      press.x+=side*.082*open
      if(border>2.886){
        press.x+=side*.337*(1-touch)
        press.y+=.263*(1-touch)
      }
      aim=a.body.localToWorld(press).addScaledVector(deer.head.getWorldDirection(v()),.319*(1-touch))
      const pitch=pose(stroke,[0,.25],[.368,.66],[.688,1.31],[1,1.86])
      const x=v(0,side*Math.sin(pitch),side*Math.cos(pitch))
      const y=v(0,-Math.cos(pitch),Math.sin(pitch))
      const q=a.body.getWorldQuaternion(new T.Quaternion()).invert().multiply(deer.head.getWorldQuaternion(new T.Quaternion()))
      q.multiply(new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,x.clone().cross(y))))
      const rest=new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz,'YXZ'))
      const ready=new T.Quaternion(-.779,.162*side,.58*side,.036).normalize()
      const angle=new T.Euler().setFromQuaternion(rest.slerp(ready,reach).slerp(q,touch),'YXZ')
      rx=angle.x
      ry=angle.y
      rz=angle.z
      arm.upper.position.z+=.034*stroke*pet
      f=touch
    }
    const work=hold(62.784,63.051,74.062,74.448,t)
    const relax=smooth(arm.release,arm.release+.12,t)
    // 抚额时拇指翻向指端，先把柔软的掌面送向鹿鼻。
    const spread=i===petHand?pet:0
    arm.thumb.rotation.set(-.83*relax+1.81*spread,-side*(.42*relax+.818*spread),0)
    grasp(arm,i,restPos,aim,f,[rx,ry,rz],b.santaStride?1:1.169-.169*work,Math.max(ride,balance),release)
  }
}
