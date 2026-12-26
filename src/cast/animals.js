import * as T from 'three'
import { clamp, mix, smooth, TAU, v } from '../shared.js'
import { trainHead } from '../treasures/train.js'
import { bowLoops, wrapBounce } from '../wrapping.js'
import { terrain } from '../clearing.js'
import { homeBeat } from '../beats.js'
import { gifts } from '../layout.js'
import { along, arc, goldBeat, hold, parcelBeat, path, pose } from './blocking.js'
import { basketSteps, braceFeet, footTarget, forkSteps, leapFeet, plant, stirrupSteps } from './footing.js'
import { rigging, socketArm } from './hoist.js'
import { pressHandle, pushHandle } from './reel.js'
import { braceGreen, palmGreen } from './receive.js'
import { facePalm, findCone, touchRabbit } from './forage.js'
import { starBeat } from './star.js'
import { perchRobin, robinFeet } from './perch.js'
import { descentSeat, forks, gripAt, lace } from './climb.js'

function paws(a,index,target,rest,contact=0,palm=0,limit=1.175,hint=null,axis=null) {
  const arm=a.arms[index],side=index*2-1
  if(contact>0&&target) {
    const pick=arm.parent.worldToLocal(target.clone())
    rest.lerp(pick,contact)
  }
  const tip=arm.reach(rest,hint??v(.557*side,-1,-.35),false,limit,axis)
  tip.rotateX(-.198-.886*contact)
  tip.rotateZ(palm+side*(.26-.273*contact))
  tip.rotateY(-side*(.81+.576*contact))
}

// 弯曲的掌面朝向球心，指尖贴着球面延伸。腕关节落在表面之外，避免指尖穿进玻璃。
function cradle(arm,center,yaw,weight) {
  const wrist=arm.end
  const z=center.clone().sub(wrist.getWorldPosition(v())).normalize()
  const x=v(-Math.sin(yaw),0,-Math.cos(yaw)).cross(z).normalize()
  const y=v().crossVectors(z,x)
  const q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z))
  wrist.quaternion.slerp(wrist.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(q),weight)
}

// 两次击掌由肉垫接触，指尖向前上方。掌面平行后才合拢，手肘留在各自一侧。
export const clapTime=[29.102,29.284]
function clap(arm,side,weight,beat) {
  const y=v(0,-.729,-.684).normalize()
  const z=v(-side,0,0)
  const pose=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(v().crossVectors(y,z),y,z))
  const q=arm.end.parent.getWorldQuaternion(new T.Quaternion()).invert()
  q.multiply(arm.parent.getWorldQuaternion(new T.Quaternion())).multiply(pose)
  arm.end.quaternion.slerp(q,weight)
  arm.end.rotateY(side*(.163*(1-beat)-.032)*weight)
}

function animalFeet(a,rabbit,wave,moving,air,tuck,stage) {
  const root=a.root
  for(const [i,leg] of a.legs.entries()) {
    const sign=i*2-1
    const x=(rabbit?.101:.069)*sign
    const swing=wave+(i===0?0:Math.PI)
    const z=(rabbit?.024:.009)+Math.cos(swing)*.056*moving-.044*tuck
    const floor=along(root.position,root.rotation.y,x,0,z)
    const rise=stage?0:clamp(terrain(floor.x,floor.z)-root.position.y,-.039,.039)
    const reach=leg.reach(v(x,(rabbit?.036:.027)+rise+.051*moving*Math.max(0,Math.sin(swing))+.028*air,z),
      v(.23*sign,.04,1))
    reach.rotation.y+=sign*.214
    reach.rotation.x+=air*.94+tuck*.189
  }
}

export function animateRabbit(a,f,b) {
  const {clock,idle=0,look=0}=f
  const t=f.story??80, act=f.action?.id==='rabbit'?f.action:null
  const e=act?.t??-1
  const alt=!!act?.variant
  const turn=hold(.0,.429,2.895,3.44,e)
  const prod=hold(8.678,9.153,9.29,9.501,t)
  const flinch=hold(9.382,9.621,9.817,10.326,t)
  const growth=hold(10.344,14.791,18.839,21.54,t)
  const pull=b.tow?.contact??0
  const catchGold=hold(25.329,25.548,28.046,28.22,t)
  const first=b.lift.on,leap=b.lift.off
  const facing=hold(25.217,25.536,25.556,25.828,t)
  const raise=hold(27.482,27.756,27.811,28.107,t)
  const cheer=hold(28.825,29.046,29.353,29.568,t)
  const clapBeat=clapTime.reduce((hit,at)=>hit+hold(at-.081,at-.005,at+.006,at+.088,t),0)
  const spindle=hold(33.625,33.88,38.633,38.79,t)
  const globe=hold(39.752,socketArm.grasp,45.684,45.921,t)
  const lift=hold(45.644,45.781,47.708,47.965,t)
  const heave=lift*(b.rig?.crank??0)
  const brace=t>=39.84&&t<=47.811
  const support=hold(64.943,65.117,66.096,66.296,t)
  const pat=hold(66.096,66.372,66.713,66.878,t)
  const watch=hold(45.429,46.621,53.664,54.489,t)
  const turnRight=hold(53.542,53.918,57.191,60.573,t)
  const clean=idle*smooth(-.1,.29,Math.sin(clock*.68))
  const dig=alt?hold(1.915,2.082,2.358,2.544,e)+hold(2.715,2.99,3.196,3.438,e):0
  const acorn=alt?hold(2.118,2.363,3.078,3.263,e):0
  const tap=alt?0:hold(2.209,2.627,2.853,2.986,e)
  const jump=arc(7.774,8.172,t)
    +arc(8.274,8.721,t)+arc(9.431,9.742,t)+leap+first+(b.rabbitHop?.air??0)
  const compress=arc(.352,.613,e)+arc(1.075,1.36,e)+arc(1.989,2.263,e)
    +arc(7.591,7.812,t)+arc(8.097,8.319,t)+arc(8.604,8.86,t)+arc(9.281,9.483,t)
    +arc(9.668,9.973,t)+arc(25.942,26.231,t)+b.lift.landing+arc(28.384,28.547,t)+arc(28.926,29.144,t)
  const settle=hold(.972,1.148,1.182,1.314,e)+hold(1.872,2.058,2.097,2.305,e)
  const stride=hold(14.829,15.448,24.813,25.496,t)+hold(25.572,25.666,25.868,25.99,t)
    +hold(39.806,39.984,41.081,41.667,t)
    +hold(63.413,63.761,65.883,66.219,t)+tap*.267+(alt?0:hold(2.913,3.026,3.396,3.499,e))
  const gait=clock*17.392
  const photo=b.photo??0, snap=b.snap??0
  a.body.position.y+=jump*.028-compress*(act?.02:.058)+.012*Math.sin(clock*2.361)*.331+photo*.047-.016*settle-.024*dig
    +.023*Math.abs(Math.sin(gait))*stride+.051*tap+.033*pat
  a.body.position.y-=.041*heave
  a.body.position.y+=.047*raise-.024*facing
  a.body.position.y-=(.033*jump+.012*Math.abs(Math.sin(gait))*stride)*pull
  a.body.rotation.set(.087+prod*.331+jump*.176-.118*catchGold+.276*facing-.163*raise+dig*.231+pull*.058-.197*support-.097*growth-tap*.08+.08*settle-.176*heave,
    0,-.051*Math.cos(gait)*stride-.199*support+.03*Math.sin(clock*1.24),'YXZ')
  a.head.rotation.set(.128*idle+.27*prod-.35*flinch-.924*growth-.874*watch+.177*dig
    -.283*(jump+first)-.211*(tap+pat)+.114*pull-.226*catchGold+.041*Math.sin(clock*1.873)-.11*turn,
    -.187*idle-.411*turn-.229*catchGold-.16*globe+look*.4+.211*growth-.31*turnRight-.37*cheer,
    -.296*hold(8.268,8.627,9.044,9.513,t)+.161*idle-.168*turn+.167*acorn+.083*Math.sin(clock*1.11),'YXZ')
  // 先回头再松柄，侧跳回绞盘时让耳梢和围巾晚半拍落下。
  const retreat=hold(38.573,38.973,39.282,39.604,t)
  a.head.rotation.y-=1.043*retreat
  a.body.rotation.y-=.216*retreat
  a.body.rotation.z+=.172*retreat
  // 球已经坐在摇臂上。沿侧后方落脚，下巴先收起，再探出两掌托住球底。
  const collect=hold(39.442,39.635,39.706,40.024,t)
  a.body.rotation.x-=.239*collect
  a.head.position.z-=.029*collect
  if(spindle){
    a.body.rotation.x+=.106*spindle
    a.body.position.y-=.029*spindle*jump
    a.head.rotation.x+=.143*spindle
    a.head.position.z-=.021*spindle
  }
  a.head.position.z-=.023*catchGold+.052*globe+.038*(jump+first)*catchGold+.024*raise
  a.head.rotation.x-=.119*raise+.136*facing
  const loose=hold(25.244,25.331,25.391,25.506,t)
  if(pull){
    // 雪坡两侧不一样高。爪心仍朝着横柄，肩线向握把中点转，双脚保留各自的承重点。
    const center=b.tow.arms[0].clone().lerp(b.tow.arms[1],.5).sub(b.rabbit)
    const twist=Math.atan2(center.x-.0495,center.z)-b.rabbitYaw
    a.body.rotation.y+=clamp(twist*.68,-.157,.246)*pull
    a.body.rotation.x-=.108*(1-smooth(.052,.188,b.rabbit.y-b.basket.y))*pull
    a.body.rotation.x-=.065*hold(25.17,25.216,25.248,25.348,t)
  }
  a.head.position.y+=.026*loose
  const recoil=hold(25.424,25.527,25.653,25.798,t)
  a.body.rotation.x-=.102*recoil
  if(act){
    if(!alt){
      a.body.position.y-=.029*settle
      a.body.rotation.x+=.108*settle
    }
    const near=alt?0:hold(1.704,1.992,3.225,3.462,e)
    const lower=alt?hold(1.746,2.08,3.203,3.451,e):hold(1.774,1.992,2.881,3.076,e)
    // 低头时略伸颈，围巾的前沿被下颌压低。挖雪先坐向脚跟，再探肩拢住松果。
    a.head.position.z-=.018*near
    a.head.position.y+=(alt?.039:.031)*lower
    a.tie.parent.position.y-=(alt?.021:.017)*lower
    a.tie.parent.scale.y-=(alt?.141:.109)*lower
    a.tie.parent.rotation.x+=(alt?.283:.184)*lower
    if(alt){
      a.body.rotation.x+=.177*lower+.016*dig
      a.body.position.z-=.082*lower
      a.tie.parent.position.z-=.017*lower
      const gather=hold(1.961,2.073,2.156,2.299,e)
      a.head.position.x+=.018*gather
      a.head.position.z-=.009*gather
    }else if(f.aspect>=.77){
      a.body.rotation.x+=.184*tap
      a.body.position.z-=.044*tap
    }
    if(f.aspect<.77){
      a.body.position.y+=.024*tap
      a.head.position.x+=.031*tap
    }
    a.body.rotation.x-=.131*near*(1-tap)
    a.head.rotation.y+=.331*dig
  }
  const helping=hold(63.422,63.703,67.918,68.406,t)
  if(helping){
    a.body.rotation.x+=.136*support-.157*jump
    a.body.rotation.z+=.181*support
    a.head.position.z-=.046*support+.018*pat+.045*hold(66.689,66.959,67.407,67.71,t)
  }
  a.head.position.z-=.047*loose+.029*pull+.021*recoil
  // 从玻璃背面换到牵绳时先向后收颏，再顺着绳向抬头。
  const lean=hold(45.03,45.255,47.987,48.273,t)
  const braceBack=hold(45.537,45.708,47.867,48.112,t)
  const rock=hold(45.615,45.726,45.885,46.107,t)
  a.body.position.z-=.039*rock
  a.body.rotation.x-=(.285-.124*heave)*braceBack+.058*rock
  a.head.rotation.x+=.178*braceBack
  a.head.position.z-=.062*lean-.047*braceBack
  a.head.position.x+=.062*lean
  a.head.rotation.y+=.263*lift
  a.body.rotation.x-=.184*(b.cheer??0)
  if(f.ending!=null){
    // 星光越过兔耳时把重心移回脚跟，分担颈部的仰角。
    a.body.rotation.x-=.234*hold(homeBeat.lift+.362,5.834,homeBeat.arrive+.079,8.398,f.ending)
    a.body.rotation.y+=.117*hold(2.81,3.533,5.208,6.127,f.ending)
  }
  a.nose.position.z+=.0044*Math.sin(clock*28.233)*(.19+.75*idle+.76*prod)
  a.nose.position.y+=.0053*Math.cos(clock*27.377)*(.15+.8*idle+.61*turn)
  const settleHop=u=>arc(38.859,39.108,u)+arc(39.166,39.433,u)+arc(39.488,39.759,u)
  const delayed=arc(26.267,26.71,t)+arc(28.599,29.021,t)+.433*settleHop(t)
  a.tie.rotation.x=.047*Math.sin(clock*2.83)-.082-.136*stride-.314*jump-.211*(first+leap)-.384*delayed
  if(alt)a.tie.rotation.x+=.426*acorn
  a.tie.rotation.z=.134*Math.sin(gait-.29)*stride+clean*.134
  const perk=hold(53.48,53.689,54.563,55.067,t)
  for(let i=0;i<2;i++){
    const ear=a.ears[i],side=i*2-1
    const x=e-.073*i,y=t-.116*i
    const spring=arc(.534,1.18,x)+arc(1.263,2.082,x)+arc(7.742,8.164,y)
      +arc(8.253,8.687,y)+arc(9.41,9.84,y)+arc(26.224,26.696,y)+arc(28.557,29.031,y)+.561*settleHop(y)
    const free=hold(.105,.367,.508,.77,x)
    const bob=y>9.34&&y<10.6?Math.sin((y-9.4)*15.7)*Math.exp(-(y-9.4)*2.88):0
    ear.rotation.set(-.047-.155*idle-.564*spring-.191*compress-.142*growth-.316*flinch+.206*prod
      +.22*free+.161*perk+.071*Math.sin(clock*.91+i)-bob*.61+snap*.131,
      side*(.224-.208*growth-.194*prod+.275*perk),
      -side*(.135+.042*i+.053*Math.sin(clock*2.3+i)+.214*jump-.144*(free+perk+snap)+.155*idle))
  }
  a.cone.scale.setScalar(Math.max(.0001,acorn))
  const onLift=t>=25.55&&t<=goldBeat.snow+.476
  if(onLift){
    a.body.position.y+=.044*compress
    a.head.position.y-=.021*compress
    basketSteps(a,b,t)
  }
  else if(b.rabbitHop)leapFeet(a,b,b.rabbitHop)
  else if(brace)braceFeet(a,b,t)
  else {
    // 坡上的待机脚踩在前掌处。离地后逐渐收脚，让自由站姿、合影和听琴共用起跳点。
    const rise=f.story==null?Math.abs(b.rabbit.y-terrain(b.rabbit.x,b.rabbit.z)):1
    let support=1-smooth(0,.069,rise+.112*(jump+stride+compress+settle))
    if(b.tow)support=smooth(23.327,23.581,t)
    if(t>=29.421&&t<30.72)support=1
    if(t>63.234&&t<69.237)support=hold(63.234,63.46,69,69.237,t)
    if(support<1)animalFeet(a,true,gait,stride,jump+.711*settle,compress+prod,jump>0||photo>.29)
    if(support)b.rabbitFeet=a.legs.map((leg,i)=>{
      const side=i*2-1
      const yaw=t>=29.421&&t<30.72?.965:b.rabbitYaw
      return plant(leg,side,footTarget(leg,b.rabbit,yaw,side,'snow',.094),support)
    })
  }
  const cone=alt?findCone(a,b,e):null
  const train=f.gift?.id==='train'?f.gift:null
  if(train?.root) {
    const p=train.root.localToWorld(trainHead(train))
    // 眼睛跟着车头，脖子稍后跟转。两次都从轨道里程重算，允许从中间直接定位。
    const prior={...train,elapsed:Math.max(0,(train.elapsed??0)-.092),show:train.show-.092}
    const local=a.root.worldToLocal(train.root.localToWorld(trainHead(prior)))
    const w=b.rail??0
    b.engine={aim:p,weight:w}
    a.head.rotation.y+=clamp(Math.atan2(local.x,local.z),-.992,.992)*w
    a.head.rotation.x+=clamp(Math.atan2(.504-local.y,Math.hypot(local.x,local.z)),-.864,.641)*w
  }
  for(const [i] of a.arms.entries()) {
    const side=2*i-1
    const reach=mix(.073,mix(.112,.03891,clapBeat),cheer)
    const rest=v(side*reach,.138+.026*stride*Math.sin(gait+i*Math.PI)+.076*jump+.077*cheer+.008*clapBeat,
      .179+.046*clean+.026*turn+.041*cheer+.018*clapBeat)
    rest.y+=(i===1?.151:.056)*clean
    rest.y+=.217*(b.cheer??0)+.096*snap
    rest.z+=.049*snap-.019*(b.cheer??0)
    rest.x+=side*.057*(b.cheer??0)
    rest.y+=.069*loose
    rest.x+=(.087*loose+(.046+.029*jump)*helping)*side
    rest.y-=.047*jump*helping
    rest.z+=.014*loose-.038*collect
    if(b.rail){
      rest.z-=.064*b.rail
      rest.y+=.031*b.rail
    }
    let target, contact=0
    if(prod&&i===0){target=v(-.175,.386,.153);contact=prod}
    if(pull){
      const release=smooth(25.244,25.329,t)
      target=b.tow.arms[i].clone().add(v(-.0495-.067*release,.023+.072*release,0))
      // 推到远侧的肩胛顺着推力前送，肘部仍留弯曲余量。
      const arm=a.arms[i]
      const guide=arm.parent.worldToLocal(target.clone()).sub(arm.upper.position)
      const forward=.024*pull*smooth(.212,.254,guide.length())
      arm.upper.position.addScaledVector(guide.normalize(),forward)
      contact=pull
    }
    if(catchGold) {
      const bend=hold(25.332,25.533,25.751,25.89,t)
      a.arms[i].upper.position.z+=.032*bend
      a.arms[i].upper.position.y+=.031*catchGold+.031*raise-.023*bend
      target=along(b.gold,b.rabbitYaw,.1142*side,-.0887,-.12445)
      target.y+=.115*loose
      contact=catchGold
    }
    if(spindle) {
      target=along(pushHandle(b.reel,side),b.reel.yaw,-.05027,.023,0)
      contact=spindle
    }
    if(globe){
      target=along(b.globe,b.rabbitYaw,.101*side,-.147,-.34168)
      contact=globe
    }
    if(lift) {
      const grip=b.rig.haul.wrists[i]
      if(target)target.lerp(grip,lift)
      else target=grip.clone()
      target.addScaledVector(v(Math.sin(b.rabbitYaw),0,Math.cos(b.rabbitYaw)),-(i?.036:.054)*arc(45.644,45.781,t)**2)
      if(!i)target.addScaledVector(b.rig.haul.side,-.026*arc(45.678,45.781,t)**2)
      target.addScaledVector(b.rig.haul.side,side*.036*arc(47.708,47.842,t)**2)
      contact=t<45.781?1:lift
    }
    const steady=hold(64.943,65.117,i===0?66.691:66.123,i===0?66.872:66.331,t)
    if(steady) {
      target=braceGreen(a,b,i,t,steady)
      contact=steady
    }
    const held=act?touchRabbit(a,b,f,i,tap,settle,cone):null
    if(held){
      target=held.target
      contact=held.contact
      rest.x+=.046*side*turn
      if(!alt&&i===1)rest.z-=.035*hold(1.91,2.049,2.929,3.231,e)
      rest.y+=.054*settle-.043*jump-.024*tap+.024*hold(1.166,1.239,1.307,1.421,e)
    }
    const pushing=hold(23.431,23.789,25.581,25.806,t)+turn
    const bend=pushing||helping?v((.557+.84*pushing+.625*helping)*side,-1+.43*catchGold,-.35+.416*pushing+.384*helping):null
    // 收肘时给围巾和膝盖让位，右肘前送，左肘向外。保持肩肘腕在同一弯曲面。
    const elbow=braceBack?v(.557*side,-1,-.35).lerp(i?v(.72,-.741,2.41):v(-1.45,-.44,.389),braceBack):bend
    paws(a,i,target,rest,contact,0,onLift||brace||b.rabbitHop||cheer?1:1.175,elbow)
    const grip=hold(23.607,23.937,25.335,25.446,t)
    if(grip){
      const wrist=a.arms[i].end
      const q=wrist.parent.getWorldQuaternion(new T.Quaternion()).invert()
      q.multiply(new T.Quaternion().setFromAxisAngle(v(0,1,0),Math.PI*.5))
      wrist.quaternion.slerp(q,grip)
    }
    if(spindle)pressHandle(a.arms[i],spindle)
    if(steady)palmGreen(a.arms[i],steady)
    facePalm(a.arms[i],held)
    if(cheer)clap(a.arms[i],side,cheer,clapBeat)
    if(catchGold)cradle(a.arms[i],b.gold,b.rabbitYaw,catchGold)
    if(globe)cradle(a.arms[i],b.globe,b.rabbitYaw,globe*(1-lift))
    if(lift){
      const {axis,side,palm}=b.rig.haul
      const basis=new T.Matrix4().makeBasis(axis.clone().multiplyScalar(i?1:-1),palm,side.clone().multiplyScalar(i?-1:1))
      const wrist=a.arms[i].end
      const local=wrist.parent.getWorldQuaternion(new T.Quaternion()).invert()
      local.multiply(new T.Quaternion().setFromRotationMatrix(basis))
      wrist.quaternion.slerp(local,lift)
    }
  }
}

const parcelFold=bowLoops(gifts[1])[3]
// 尾根方向、抬升和尾腹的侧摆分别控制。攀枝的前两步把尾巴让到背包外侧，
// 上层转向时从两根承重杈之间绕出，停稳时只回弹一次。
const balance=[
  [29,-.774,.343,2.899],[29.258,-.646,.103,2.77],[29.488,-.392,.057,2.323],
  [29.825,-.323,-.119,.155],[30.137,-.186,-.017,.093],[30.503,.337,-.092,.338],
  [30.819,.116,.025,.298],[31.137,.454,.361,.987],[31.315,.807,.268,1.103],
  [31.862,.584,.594,.932],[32.884,.697,.365,1.017],[33.643,.766,.232,.977],
  [34.13,.118,-.057,.364],[34.521,.142,.079,.482],[34.958,.194,.118,.535],
  [35.374,.782,.134,.712],[35.665,1.08,.091,1.14],[36.297,.986,.106,1.25],
  [36.887,.972,.183,1.117],[37.267,.53,.391,.896],[37.462,.814,.206,1.102],
  [37.674,1.243,.274,1.21],[37.851,.991,.342,1.149],[38.136,.828,.223,1.022],[38.57,1.467,.279,1.216],[38.847,.978,.406,1.156],[39.291,.587,.309,1.1],
  [39.604,.64,.516,.859],[40.042,1.111,.733,1.911],[40.463,.22,.315,2.283],
  [40.892,.372,.452,1.507],[41.457,1.057,.306,1.393],[42.42,1.33,.23,1.408],
  [43.843,1.416,.165,1.181],[44.493,1.332,.727,1.298],[44.783,1.378,.627,1.328],[44.989,1.434,.321,1.534],
  [45.476,1.326,.265,1.305],[46.16,1.351,.29,1.531],[46.489,1.222,.157,1.769],[46.565,1.251,.628,1.53],[46.88,1.257,.636,1.539],
  [47.213,1.242,.635,1.539],[47.451,.701,.316,1.826],[47.598,.86,.144,1.578],
  // 跃离脚蹬时尾根先下压，尾尖追随身体掠过横杈。到顶前再向外扫开，给套筒让路。
  [47.801,.949,.039,2.246],[47.888,.71,-.397,2.559],[47.999,.029,-.707,2.568],
  [48.22,-.673,.196,1.945],[48.658,-.812,.122,2.009],[49.488,-.283,.176,2.092],
  [50.019,-.461,.183,2.384],[50.329,.037,.107,2.481],[50.583,.251,-.969,1.287],
  [50.864,.618,.134,.337],[51.084,.487,.186,.62],[51.317,.527,.238,.524],
  [52.166,.372,.111,.752],[52.528,-.018,.174,.951],[54.716,-.17,.198,1.166],
  [55.395,-.349,.472,.673],[56.016,-.311,.513,.476],[56.671,-.304,.458,.897],
  [57.076,.046,.527,.474],[57.476,.778,.572,.514],[57.841,1.343,.298,1.522],
  [58.122,1.613,.273,2.117],[58.273,1.803,.139,1.541],[58.537,2.378,.177,1.315],
  [69.721,1.384,.239,.026],[70.213,1.464,.184,.301],[70.797,2.201,.192,1.28],
  [70.956,2.141,.201,1.372],[71.248,1.675,.051,2.112],[71.592,1.619,.196,.794],[71.749,1.562,.112,.569],
  [72.137,1.961,.193,.742],
]
function tailFrame(axis,face) {
  const x=axis.normalize(),z=v().crossVectors(x,face).normalize()
  return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,v().crossVectors(z,x),z))
}
function counterweight(a,t) {
  const weight=hold(29.001,29.013,58.224,58.577,t)+hold(69.865,70.291,71.826,72.152,t)
  if(!weight)return
  const turn=hold(47.267,47.341,47.72,47.836,t)
  a.tail[0].position.z-=.034*weight-.024*turn-.017*hold(44.241,44.572,44.685,44.898,t)
  a.tail[0].position.y+=.023*turn+.022*hold(44.67,44.936,45.182,45.47,t)
  a.tail[0].position.y-=.024*hold(40.307,40.481,40.548,40.716,t)
  const stem=a.tail[1].position
  const rest=tailFrame(stem.clone(),stem.clone().add(a.tail[2].position).add(a.tail[3].position)).invert()
  let prev=a.body.getWorldQuaternion(new T.Quaternion())
  for(const [i,k] of a.tail.entries()){
    const h=t-.042*i
    const {x:yaw,y:lift,z:roll}=path(h,...balance)
    const swing=.031*Math.sin(h*18.311)*hold(29,29.1,30.921,31.103,h)
    const pivot=v(Math.sin(yaw),Math.tan(lift+swing),Math.cos(yaw)).normalize()
    const face=v(Math.cos(yaw),0,-Math.sin(yaw)).applyAxisAngle(pivot,roll)
    const aim=tailFrame(pivot,face).multiply(rest)
    k.quaternion.slerp(prev.invert().multiply(aim),weight)
    prev=aim
  }
}

export function animateSquirrel(a,f,b) {
  const t=f.story??80,e=f.action?.id==='squirrel'?f.action.t:-1
  const {clock,idle,look}=f
  const grab=hold(1.231,1.542,2.644,2.99,e)
  const peek=hold(1.643,1.95,2.313,2.58,e)
  const hide=hold(2.16,2.393,2.641,2.929,e)
  const leap=arc(.617,1.175,e)+arc(3.052,3.585,e)+(b.squirrelHop?.air??0)
  const climb=hold(29.017,29.292,30.979,31.192,t)+hold(34.219,34.443,35.081,35.51,t)
    +hold(37.12,37.277,38.886,39.218,t)+hold(39.39,39.62,40.43,40.844,t)
    +hold(45.609,45.873,47.254,47.612,t)+hold(47.844,48.199,50.819,51.064,t)
    +hold(54.907,55.066,58.138,58.434,t)
  const run=hold(.257,.479,.806,1.082,e)+hold(2.748,3.059,3.612,3.94,e)
  const reel=hold(29.09,29.233,31.181,31.45,t)
  const flick=hold(31.389,31.609,32.126,32.525,t)
  const bow=hold(31.104,31.402,33.418,33.84,t)
  const tug=arc(32.288,33.332,t)
  const red=hold(35.453,35.608,36.95,37.134,t)
  const faceRed=hold(35.389,35.59,37.218,37.359,t)
  const passRed=hold(57.264,57.443,57.567,57.737,t)
  const ice=hold(37.611,37.743,39.35,39.554,t)
  const holding=hold(37.321,37.572,39.749,39.975,t)
  const liftIce=hold(38.856,39.076,39.174,39.348,t)
  const globe=hold(41.219,41.507,rigging.release,47.928,t)
  const riding=t>=41.284&&t<=47.763
  const lift=hold(45.482,45.929,47.436,47.768,t)
  const star=hold(48.298,48.645,52.112,52.324,t)
  const assist=hold(67.832,68.16,70.099,70.38,t)
  const duck=hold(68.548,68.86,69.382,69.677,t)
  const tumble=arc(69.493,69.927,t)
  const recover=hold(69.696,69.963,70.362,70.684,t)
  const perk=hold(53.64,53.912,54.863,55.681,t)
  const route=b.perchStep
  const seat=descentSeat(t)
  a.base.position.y+=seat
  const stride=climb+run, gait=clock*21.754
  const cozy=idle*(1-smooth(.31,.93,Math.sin(clock*.94)))
  const photo=b.photo??0
  a.cone.position.set(0,.16,.183)
  a.cone.scale.setScalar(Math.max(.0001,cozy))
  a.cone.rotation.y=clock*.92
  const bearing=Math.max(holding,red,globe,star)
  a.head.position.z-=.024*ice+.067*hold(41.042,41.235,47.854,48.003,t)+.064*grab+.021*peek
  a.head.position.y+=.024*peek
  a.body.rotation.set(.061+.38*stride*(1-.966*bearing)+.318*tumble+.011*ice-.047*globe-.253*star+.12*tug+.156*grab-.117*peek-.119*recover,
    .062*Math.sin(gait)*stride+.071*bow-.127*idle,
    .049*Math.sin(gait+.23)*climb-.109*flick*Math.sin((t-31.452)*10.13)-.113*assist,'YXZ')
  a.body.position.y+=.008*Math.abs(Math.sin(gait))*stride+.023*cozy-.009*tumble-.017*flick+.048*photo+.048*recover
  const climbing=hold(29.001,29.013,30.993,31.123,t)+hold(33.792,33.958,35.033,35.193,t)
  if(climbing){
    const pull=route?.grip?arc(.044,.861,route.step):0
    // 身体先在爪下悬住，再由前臂抬高，髋部稍后才越过横杈，避免迎面撞到上一层枝条。
    a.body.rotation.x=mix(a.body.rotation.x,-.259-.036*pull,climbing)
    a.body.rotation.y+=.125*Math.sin(route.step*TAU)
    a.body.rotation.z+=.087*Math.sin(route.step*TAU-.214)*pull
    a.body.position.y+=.005*pull+.015*arc(.585,.857,route.step)
    a.body.position.z-=(.019+.049*hold(.369,.54,.602,.791,route.step))*climbing
    a.head.position.z-=.059*climbing
    if(route?.grip){
      const early=hold(0,.146,.246,.479,route.step)
      const yaw=forks[route.limb].yaw
      const local=route.grip.clone().sub(b.squirrel).applyAxisAngle(v(0,1,0),-b.squirrelYaw)
      a.body.position.x+=early*local.x*.725
      a.body.rotation.y+=early*(yaw-b.squirrelYaw)*.62
    }
  }
  a.head.rotation.set(.018+.089*idle+.106*grab-.279*tug-.159*tumble-.438*star-.272*climb+.297*assist
    -.197*perk-.231*photo+.054*Math.sin(clock*2.12)-.157*recover+.123*peek,
    .361*look-.194*peek+.418*perk+.322*ice+.18*globe+.546*red+.839*bow+.085*flick*Math.sin((t-31.612)*9.427)+.161*idle,
    .312*peek+.112*idle+.25*photo-.183*bow-.059*Math.cos(clock*1.377)-.117*recover,'YXZ')
  // 换爪时肩膀先扭，视线沿下一根横杈前移，避免每次抓握都把脸甩向手背。
  const reach=hold(28.836,29.017,30.946,31.307,t)+hold(33.645,33.975,34.928,35.273,t)
  a.head.rotation.y+=(.247-.345*a.body.rotation.y)*reach-.171*bow
  a.head.rotation.x+=.071*reach
  // 松手后先收颏退出结面，再垂眼寻找下一根横枝。
  const back=hold(33.251,33.5,33.781,33.84,t)
  a.head.position.z-=.057*bow
  a.head.rotation.y+=.066*hold(33.201,33.427,33.537,33.79,t)
  a.head.rotation.x+=.156*bow
  a.body.rotation.x-=.079*back
  // 从肩胛处抬起上身，捧球和回程落脚时都让鼻尖避开玻璃。
  const guide=hold(35.747,36.174,36.78,37.046,t)
  const bendRed=hold(35.048,35.259,37.237,37.447,t)
  a.head.position.x+=.055*guide
  a.head.position.y+=.019*guide
  a.head.position.z-=.029*faceRed+.021*guide+.021*passRed
  a.body.rotation.x-=.061*faceRed+.164*guide+.469*passRed
  const follow=hold(35.624,36.206,36.69,37.208,t)
  a.head.rotation.y-=.657*follow+.281*red
  a.head.rotation.x+=(.031-.288*hold(36.18,36.54,36.65,36.976,t))*faceRed+.051*passRed
  // 从高处回跳时先看下一杈，落脚转身时留一点反向余量，头随肩膀回正。
  a.head.rotation.y+=pose(t,[57.156,0],[57.392,-.418],[57.467,-.477],[57.601,-.245],
    [57.764,-.515],[58.064,0])
  a.head.position.z+=.009*hold(57.309,57.394,57.437,57.544,t)
  a.body.rotation.x-=.159*tug
  // 提起冰晶前略收颏。回身跳下时先把头和肩退出吊杆，再探向下一处落脚点。
  a.head.position.z-=.035*holding
  a.body.rotation.x-=.119*holding+.178*hold(39.372,39.593,39.749,39.967,t)
  a.head.rotation.y-=.274*ice+.518*hold(39.283,39.645,39.832,40.284,t)
  a.head.rotation.x+=.072*ice-.168*liftIce
  if(e>=0){
    const spring=arc(.39,.617,e)+arc(1.175,1.373,e)+arc(2.821,3.052,e)+arc(3.585,3.792,e)
    const draw=hold(.946,1.169,1.288,1.529,e)+hold(2.651,2.933,3.103,3.271,e)
    a.body.position.y-=.016*spring
    a.body.rotation.x-=.229*draw
    a.body.position.z-=.027*draw
    a.head.position.z-=.021*draw
    a.body.rotation.y-=.281*hold(.21,.607,.766,1.103,e)+.33*hold(2.726,3.016,3.264,3.513,e)
    a.head.rotation.y-=.441*hold(.078,.458,.709,1.114,e)+.349*hide
    a.head.rotation.z+=.14*hide
  }
  // 头比手稍晚离开套筒，松爪后一小段仍沿同一条弧线回正。
  a.head.rotation.y+=.531*hold(50.781,51.132,52.091,52.416,t)
  if(star){
    // 先向后收颏，再抬肩抵住套筒。落座时只屈肘，不让足下的叉枝跟着金星升降。
    const high=hold(50.914,51.122,51.177,51.442,t)
    const recoil=hold(51.473,51.76,52.09,52.278,t)
    a.head.position.z-=.054*star+.021*recoil
    a.head.rotation.y+=.118*recoil
    a.body.rotation.x-=.092*recoil
    a.head.rotation.x+=.233*star
    a.body.rotation.x+=.111*star
    for(const arm of a.arms){
      arm.upper.position.z+=(.042+.011*high)*star
      arm.upper.position.y+=(.016+.064*high)*star
    }
  }
  a.body.rotation.y+=.197*bow
  // 大步先抬髋越过杈尖，换重时屈膝，后掌贴着踏板直到前掌落定。
  a.body.position.y+=.077*hold(47.258,47.336,47.385,47.506,t)
  a.base.position.y+=.022*hold(47.254,47.311,47.346,47.397,t)-.006*hold(47.347,47.391,47.401,47.454,t)
  // 离开踏板前先看向左肩，身体越过空中最高点后，视线落回接脚的木杈。
  a.head.rotation.y+=pose(t,[47.602,0],[47.849,-.437],[48.055,.299],[48.241,0])
  if(globe){
    const bearing=Math.atan2(b.globe.x-b.squirrel.x,b.globe.z-b.squirrel.z)-b.squirrelYaw
    a.body.rotation.y+=globe*Math.atan2(Math.sin(bearing),Math.cos(bearing))
  }
  const close=f.gift?.id==='musicBox'?f.gift:null
  const touch=b.listen?.touch??0
  if(b.listen) {
    const {lean}=b.listen
    const small=close.slot==='red'
    a.body.rotation.x+=(small?.012:.056)*lean
    a.body.rotation.y+=.303*touch
    a.body.position.y+=(small?.004:.034)*touch
    a.head.rotation.x+=.157*lean-.171*touch
    a.head.rotation.z+=.146*lean
    a.head.rotation.y+=.475*lean-.303*touch
    a.head.position.z-=.062*lean
    a.arms[0].upper.position.y+=(small?.014:.044)*touch
    a.arms[0].upper.position.z+=(small?.019:.04)*touch
  }
  const edge=b.parcel?.grip??0
  if(edge){
    const pull=1-smooth(parcelBeat.catch,parcelBeat.stand,t)
    a.body.position.y-=.004*edge
    a.body.rotation.x+=.447*pull*edge
    a.head.rotation.x-=.238*pull*edge

  }
  // 盒子穿过最底层松枝时，先贴住外侧的软结，尾巴顺着盖沿放平。
  if(duck) {
    a.body.position.y-=.007*duck
    a.body.rotation.x+=.251*duck
    a.body.rotation.z-=.211*duck
  }
  // 爪子守住绒结，肩膀从枝下钻过。先收下巴，再随着盒子落稳抬头看老人。
  const tuck=hold(68.338,68.881,69.256,69.816,t)
  a.head.position.z-=.043*tuck+.022*hold(69.409,69.626,69.758,70.009,t)
  a.head.position.y-=.012*tuck
  a.head.rotation.x-=.28*tuck
  a.head.rotation.z+=.179*tuck
  a.head.rotation.y+=pose(t,[67.584,0],[68.16,-.312],[68.934,-.368],[69.29,-.3],[69.718,.057],
    [70.312,.374],[70.588,.22],[70.972,0])
  for(const [i,ear] of a.ears.entries()) {
    ear.rotation.set(.074*Math.sin(clock*1.943+i)-.15*climb,-.422+.747*i,(i?-.164:.137)-flick*.172)
    ear.rotation.x-=.921*hold(68.565,68.845,69.181,69.507,t-i*.039)
    // 右耳先避过针尖，回跳时两耳依次伏向后颈。
    if(i){
      ear.rotation.x-=.233*hold(35.274,35.391,35.45,35.614,t)+.945*hold(48.058,48.241,48.313,48.532,t)
    }
    ear.rotation.x-=(.546-.16*i)*hold(57.658,57.781,57.829,57.967,t-i*.009)
    ear.rotation.z+=i?.177*hold(57.304,57.398,57.437,57.545,t):-.536*hold(57.663,57.783,57.826,57.953,t)
  }
  const tailLift=b.cheer??0
  a.body.rotation.x-=.099*tailLift
  for(const [i,k] of a.tail.entries()) {
    const h=clock-.059*i
    const flutter=Math.sin(h*2.94+i*.38)*.063+.064*Math.sin(h*16.201)*stride
    k.rotation.x=flutter+.122*idle-.242*leap+.112*run+.071*tailLift
    k.rotation.z=-.183*stride+.153*leap+.026*Math.sin(h*3.16)+.051*grab-.131*tailLift
    k.rotation.y=.041*Math.sin(1.93*h)+.127*climb
  }
  a.tail[0].rotation.y+=-.742*cozy-.39*tumble+.826*assist
  a.tail[0].rotation.x+=.628*cozy
  a.tail[1].rotation.x+=.194*cozy
  a.tail[0].rotation.z+=-.84*cozy-.194*grab


  const sideSweep=hold(68.451,68.663,71.629,72.073,t)
  const toss=hold(66.167,66.492,66.874,67.273,t)
  if(hide||sideSweep||toss) {
    const local=v(.324,.54,-.134).normalize()
    const aim=hide?v(.013,.57,.091):toss?v(.526,.153,.352):v(.571,.133,.165)
    if(sideSweep){
      // 落雪时已由整链承重，收回肩后的摆幅随后淡出。
      aim.lerp(v(.464,.079,.413),smooth(70.939,71.258,t))
    }
    aim.applyQuaternion(a.body.getWorldQuaternion(new T.Quaternion()).invert())
    const offset=new T.Quaternion().setFromUnitVectors(local,aim.normalize())
    a.tail[0].quaternion.slerp(offset,Math.max(hide,sideSweep,toss))
  }
  counterweight(a,t)
  if(b.squirrelHop)leapFeet(a,b,b.squirrelHop)
  else if(route)forkSteps(a,b)
  else if(riding)stirrupSteps(a,b,t)
  else animalFeet(a,false,gait,stride*(1-.84*lift),leap+climb*(1-.86*lift),tumble+.49*lift,true)
  const support=b.starGrip?b.starRig.sleeve.clone().add(v(0,.0072,0)):null
  for(const [i] of a.arms.entries()){
    const side=i*2-1
    const rest=v(side*(.069-.024*cozy),.131+.051*cozy+.097*stride*Math.sin(gait+i*Math.PI),.155+.044*climb)
    rest.y+=.19*tailLift+.042*(b.snap??0)-Math.min(0,seat)
    rest.x+=side*.069*hold(37.16,37.325,41.438,41.507,t)
    rest.z-=.014*holding
    rest.y+=.023*hold(37.198,37.437,39.766,40.019,t)
    rest.x+=.054*side*tailLift
    rest.x+=.057*side*hold(33.681,33.791,33.823,33.978,t)
    let target,contact=0
    if(grab){
      const yaw=Math.atan2(b.catch.x-b.squirrel.x,b.catch.z-b.squirrel.z)
      target=along(b.catch,yaw,.097*side,-.016,-.213)
      contact=grab
    }
    if(reel){rest.y=.201+.021*Math.sin(t*17+i);rest.z=.18}
    const wrap=bow?lace(t,i):null
    if(wrap?.tie) {
      target=along(b.squirrel,b.squirrelYaw,wrap.x,wrap.y,wrap.z)
      contact=wrap.tie
    }
    if(red){
      // 挂环高过枝尖时双掌移向球底，屈肘托住重量。
      const raise=hold(36.161,36.498,36.681,36.934,t)
      const low=hold(36.269,36.501,36.74,36.934,t)
      const at=v(.074*side,-.043,-.081).lerp(v(.081*side,-.072,-.045),low).setLength(.1177)
      // 伸爪时拇指先绕过玻璃，翻掌后再贴紧。
      if(i===1)at.z-=.0032*hold(35.486,35.548,35.566,35.603,t)
      target=along(b.red,b.squirrelYaw,...at)
      a.arms[i].upper.position.y+=.048*raise
      a.arms[i].upper.position.z+=.042*raise+.027*red
      contact=red
    }
    if(ice){
      // 七个晶面左右不对称，按各自掌垫到棱面的距离收拢。
      const reach=i===1?.9928:.9952
      target=along(b.ice,b.squirrelYaw,(.0911*reach+.029*(1-ice))*side,-.0213*reach,-.0882*reach-.048*(1-ice))
      a.arms[i].upper.position.z+=.046*ice+.039*liftIce
      a.arms[i].upper.position.y+=.023*ice+.086*liftIce
      contact=ice
    }
    if(climbing)rest.lerp(v(side*.142,.156+.01*Math.sin(gait+i*Math.PI),.103),climbing)
    if(route?.grip){
      const {step,limb,grip}=route
      const lead=.018*i
      const amount=hold(.003+lead,.173+lead,.581,.819,step)
      const press=hold(.11+lead,.22+.006*i,.579,.706,step)
      const {back,below,radius,palm,width}=gripAt(limb)
      target=along(grip,forks[limb].yaw,side*width,
        below+radius+palm-.00234+.047*(1-press),back-(step<.5?.093:.049)*(1-press))
      contact=amount
      const shoulder=a.arms[i].upper.position
      // 绒结下的一步侧翻上枝，先收近侧肩再把前爪翻到横杈上。
      const tuck=limb==='bow'&&i===1?hold(.063,.164,.248,.388,step):0
      shoulder.x+=side*(.05-.032*tuck)*amount
      shoulder.z+=amount*(.084-.077*smooth(.316,.557,step))
      shoulder.y+=amount*(.047*hold(0,.152,.228,.419,step)-.018*smooth(.347,.557,step))
    }
    if(globe){
      const yaw=Math.atan2(b.globe.x-b.squirrel.x,b.globe.z-b.squirrel.z)
      const height=clamp(.309+b.squirrel.y-b.globe.y,-.171,-.047)
      const reach=Math.sqrt(.374**2-.093**2-height**2)
      // 吊钩接力以后先把掌心收向胸前，避开刚卸重的球摆。
      const u=clamp((t-rigging.release)/.035)
      const letGo=.013*mix(smooth(0,1,u),u*(2-u),.25)
      target=along(b.globe,yaw,.093*side,height,-reach-letGo)
      a.arms[i].upper.position.z+=.029*globe
      contact=globe
    }
    if(star){
      rest.y+=.056*star-.069*star*(route?.air??0)
      rest.z-=.054*star
      if(support){
        // 指腹先让开下沿的两道金箍。最后一扶向胸口收掌，绕过右下星角。
        const spread=1-b.starGrip
        const drop=smooth(51.51,51.671,t)*spread
        target=along(support,b.squirrelYaw,side*(.0699+.104*spread),-.056*drop,-.0311-.072*drop)
        contact=b.starGrip
      }
    }
    let palm
    if(wrap?.tie)palm=new T.Quaternion().setFromEuler(
      new T.Euler(wrap.tilt,b.squirrelYaw+wrap.turn,.147*side,'YXZ'))
    if(assist&&i===0){
      const u=35/62,s=5/18,shake=wrapBounce(1,t)
      const across=parcelFold(u,s+.01,shake).sub(parcelFold(u,s-.01,shake)).normalize()
      const normal=parcelFold(u+.01,s,shake).sub(parcelFold(u-.01,s,shake)).cross(across).normalize()
      if(normal.x<0)normal.negate()
      const point=parcelFold(u,s,shake).addScaledVector(normal,.0495)
      target=along(b.boxes[1],gifts[1].yaw,point.x,point.y,point.z)
      normal.applyAxisAngle(v(0,1,0),gifts[1].yaw)
      across.applyAxisAngle(v(0,1,0),gifts[1].yaw)
      palm=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(across,normal,v().crossVectors(across,normal)))
      a.arms[i].upper.position.z+=.027*assist
      a.arms[i].upper.position.y-=.031*assist
      contact=assist
    }
    if(assist&&i===1){
      rest.z-=.061*assist
      rest.y+=.038*assist+.067*recover
    }
    if(edge){
      const raised=arc(parcelBeat.clear,parcelBeat.clear+.157,t)
      target=b.parcel.on(.525,.049+.056*raised,.306+(.163+.011*raised)*side)
      rest.x+=side*.137*raised
      rest.y+=.083*raised
      rest.z+=.045*raised
      a.arms[i].upper.position.x+=.049*side*edge
      a.arms[i].upper.position.z-=.026*smooth(parcelBeat.catch,parcelBeat.stand,t)*edge
      a.arms[i].upper.position.y-=(.039+.036*arc(parcelBeat.catch,parcelBeat.stand+.032,t))*edge
      contact=edge
    }
    let hint=edge?v(side*(.557+1.116*edge),-1+1.58*edge,-.35-.29*edge):null
    const reachOut=hold(40.63,40.887,41.317,41.507,t)
    if(reachOut)hint=v(side*(.557+1.63*reachOut),-1,-.35+.61*reachOut)
    if(climbing)hint=v(.557*side,-1,-.35).lerp(v(1.34*side,.769+(route?.grip?1.31*hold(.12,.198,.354,.451,route.step):0),-1.542),climbing)
    if(bendRed)hint=(hint??v(.557*side,-1,-.35)).lerp(v(2.526*side,-.708,-.85),bendRed)
    const high=i===0?b.listen?.elbow:0
    if(high)hint=v(-.557-1.016*high,-1+2.15*high,-.35+1.5*high)
    if(touch&&i===0){
      const touchAt=v(.233,.078,.071).setLength(.259+.0259/close.root.scale.x)
      // 先绕过刻度盘的黄铜外缘，再翻掌，以指腹贴住展开后的第二片弧窗。
      touchAt.x+=.197*(1-touch)
      touchAt.y+=.132*(1-touch)
      target=close.root.localToWorld(touchAt.add(v(0,.311,0)))
      contact=touch
    }
    const axis=climbing?v(side*climbing,-1+.9*climbing,0).normalize():null
    paws(a,i,target,rest,contact,0,route||riding||b.squirrelHop?1:1.175,hint,axis)
    if(edge||palm){
      const wrist=a.arms[i].end
      const q=palm??new T.Quaternion().setFromAxisAngle(v(0,1,0),b.squirrelYaw)
      wrist.quaternion.slerp(wrist.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(q),contact)
    }
    if(route?.grip){
      const wrist=a.arms[i].end
      const down=new T.Quaternion().setFromEuler(new T.Euler(Math.PI/2,forks[route.limb].yaw,0,'YXZ'))
      const open=a.body.getWorldQuaternion(new T.Quaternion())
      open.multiply(new T.Quaternion().setFromEuler(new T.Euler(-.198,-side*.81,side*.26,'XZY')))
      const q=open.slerp(down,contact)
      wrist.quaternion.copy(wrist.parent.getWorldQuaternion(new T.Quaternion()).invert()).multiply(q)
    }
    if(red)cradle(a.arms[i],b.red,b.squirrelYaw,red)
    if(ice)cradle(a.arms[i],b.ice,b.squirrelYaw,ice)
    if(globe)cradle(a.arms[i],b.globe,b.squirrelYaw,globe)
    if(grab)cradle(a.arms[i],b.catch,b.squirrelYaw,grab)
    if(touch&&i===0){
      // 以接触点的法向定掌心。若直接用移动的腕心，经过球心切面时会突然翻腕。
      const wrist=a.arms[i].end
      const z=v(-.233,-.078,-.071).normalize().applyQuaternion(close.root.getWorldQuaternion(new T.Quaternion()))
      const x=v(0,1,0).cross(z).normalize(),y=v().crossVectors(z,x)
      const q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z))
      wrist.quaternion.slerp(wrist.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(q),touch)
      wrist.rotateX(.219*touch)
    }
    if(support)cradle(a.arms[i],support,b.squirrelYaw,b.starGrip)
  }
}

export function animateRobin(a,f,b,deer) {
  const t=f.story??80, e=f.action?.id==='robin'?f.action.t:-1
  const {clock,idle,look}=f
  const wire=hold(32.979,33.183,41.442,41.901,t)
  const {flight:flying,brake}=perchRobin(a,b,f,deer)
  const flutter=hold(4.107,4.162,4.298,4.491,e)
  const glide=hold(.994,1.39,1.833,2.331,e)+hold(2.683,2.956,3.139,3.327,e)
    +hold(33.836,34.028,34.35,34.542,t)+hold(38.756,39.071,39.359,39.597,t)
  const bank=.283*Math.sin(clock*2.624)+.21*wire
  const fall=brake
  const sky=hold(41.427,41.991,45.792,46.072,t)
  const hear=hold(53.47,53.968,54.889,55.413,t)
  const whale=f.gift?.action==='moon'?hold(4.956,5.337,5.709,6.124,f.gift.elapsed)
    *(1-smooth(0,.965,f.gift.close??0)):0
  const trill=arc(4.036,4.172,e)+arc(4.244,4.472,e)
  a.body.rotation.set(.052*Math.sin(clock*6.049)*idle+.331*flying-.426*fall,.123*idle,bank*flying+.078*flutter)
  a.body.position.y+=.005*Math.sin(clock*4.109)+.009*flutter-.023*(b.robinRest?.crouch??0)
  if(f.ending!=null){
    a.body.rotation.x+=.217*hold(2.975,3.706,homeBeat.lift+.257,5.894,f.ending)
    a.body.rotation.y-=.087*hold(3.171,3.826,homeBeat.arrive,8.389,f.ending)
  }
  a.head.rotation.set(-.143*flying+.179*idle-.269*sky-.189*trill,
    -.778*idle+.397*look+.836*sky+.83*hear-.24*whale,-.124*idle-.037*trill+.429*whale+.274*look)
  a.tail.rotation.set(-.153+.139*idle+.177*Math.sin(clock*8.88)*flying-.211*fall,-bank*flying,.156*idle)
  const catchWire=hold(34.566,34.65,39.8,39.957,t)
  a.lower.rotation.x=.45*trill+.094*flying+.09*idle+.032*catchWire
    +.194*arc(34.464,34.65,t)+.165*arc(39.8,40.035,t)
  // 喙尖夹住铜线时，把受力点送到上下喙接触面的正中。
  a.bill.position.y-=.0039*catchWire
  a.bill.position.z-=.0047*catchWire
  if(t>46.637&&t<52.273){
    // 先看向提耳再转身。抵住重量时颈部稍向下，起飞和卸力时先张开下喙。
    const {catch:grasp,enter,clear,release}=starBeat
    const rise=hold(46.639,46.997,47.217,47.445,t)
    const face=hold(46.637,47.185,47.586,47.848,t)
    const turn=hold(47.658,47.927,48.111,48.558,t)
    const lift=hold(grasp,enter,release,52.273,t)
    a.head.rotation.y+=.333*turn-.226*face
    a.head.rotation.x+=.152*lift+.111*face-.496*rise
    a.body.rotation.z+=.134*face-.159*turn
    a.body.rotation.x-=.345*rise+.189*hold(grasp,enter,clear,48.366,t)
    a.lower.rotation.x+=.256*arc(grasp-.164,grasp,t)+.278*arc(release-.012,release+.189,t)
  }
  // 并拢的尾羽先在减速时展开，再随脚趾收紧回到身后。滑翔比振翅多留一点舵面。
  const fan=.058+.043*flying+.127*brake+.021*glide
  for(const [i,feather] of a.fan.entries())feather.rotation.y=(3-i)*fan
  for(const [i,{wing,tip,primaries,second}] of a.wings.entries()){
    const side=i*2-1
    const angle=clock*TAU*6.36+.447*Math.sin(clock*2.82)
    const reach=clamp(flying+.148*idle+.23*flutter)
    const speed=(1-glide)*(1-.87*brake)*flying
    const flap=speed*Math.sin(angle)+.276*brake+.139*Math.sin(angle)*flutter
    const delay=speed*Math.sin(angle-.8)
    wing.rotation.set(mix(-Math.PI*.55,-.183,reach),
      side*mix(1.41,.069,reach),side*(.113+flap*.91+.053*glide),'YXZ')
    tip.rotation.set(-.081*reach,side*mix(-.251,.137,reach),
      side*(mix(.257,-.129,reach)+.32*delay-.091*glide),'YXZ')
    second.rotation.y=-side*.724*(1-reach)
    for(const [j,joint] of primaries.entries())joint.rotation.y=-side*j*.257*(1-reach)
  }
  if(t>33.15&&t<41.67||t>45.89&&t<52.8) {
    const q=hold(33.15,33.397,41.493,41.67,t)+hold(45.89,46.237,52.45,52.8,t)
    a.root.position.addScaledVector(b.bird.clone().sub(a.bill.getWorldPosition(v())),q)
    if(catchWire)b.gripAxis=v(1,0,0).transformDirection(a.beak.matrixWorld)
  }
  robinFeet(a,b,flying,brake)
}
