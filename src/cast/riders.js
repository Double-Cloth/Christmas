import * as T from 'three'
import { clamp, mix, smooth, TAU, v } from '../shared.js'
import { terrain } from '../clearing.js'
import { gifts } from '../layout.js'
import { along, arc, deerRoute, hold, path, santaRoute } from './blocking.js'
import { bootPrint, plant } from './footing.js'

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
function hoofStep(leg,b,t,aspect) {
  const {side,fore}=leg
  const origin=hoofOffset(side,fore)
  const tic=origin+Math.floor((t-origin)/trot)*trot
  const phase=(t-tic)/trot
  const f=clamp((phase-support)/(1-support))
  const p=hoofContact(side,fore,tic,aspect)
  const next=hoofContact(side,fore,tic+trot,aspect)
  const speed=smooth(.01,.489,p.at.distanceTo(next.at))
  const swing=Math.sin(Math.PI*f)
  const aim=p.at.lerp(next.at,smooth(0,1,f))
  const tilt=(fore?.91:.824)*Math.sin(f*TAU-.37)*swing*speed
  const yaw=mix(p.yaw,next.yaw,f)-b.deerYaw
  aim.y=terrain(aim.x,aim.z)+.137+speed*swing*(fore?.206:.184)
  return {aim,tilt,yaw}
}

export function animateDeer(a,f,b) {
  const {clock,idle,look}=f
  const t=f.story==null||f.story<5?80:f.story,e=f.action?.id==='deer'?f.action.t:-1
  const nuzzle=f.action?.id==='deer'&&f.action.variant?hold(.761,1.9,2.952,3.866,e):0
  const paw=hold(.49,.761,1.291,1.688,e)
  const shelter=nuzzle?0:hold(1.523,2.029,2.429,2.819,e)
  const listen=hold(.018,.409,3.127,3.791,e)
  const shake=hold(2.463,2.761,3.256,3.712,e)*(1-nuzzle)
  const pace=hold(53.194,54.441,59.39,60.768,t)
  const circle=f.aspect<.77?hold(74.084,74.692,77.146,77.88,t):0
  const movement=pace+circle
  const walk=hold(65.192,66.683,71.713,72.427,t)+hold(73.093,73.61,74.22,75.77,t)
  const phase=(t-53.099)*TAU/trot
  const push=hold(72.071,72.702,73.213,73.812,t)
  const ease=hold(60.231,60.793,61.377,62.729,t)
  const photo=b.photo??0,snap=b.snap??0
  const swing=-Math.sin(phase*2-.819)
  const skip=movement*.046+walk*.013
  const lift=skip*swing
  const scratch=Math.sin(e*9.637)*paw
  const shakeYaw=Math.sin(e*19.751)*shake*.224
  a.body.position.y+=lift+.004*Math.sin(clock*2.78)-.053*push-.049*shelter-.055*idle-.036*ease
  a.body.rotation.set(.035*movement*Math.sin(phase-.321)+.124*push+.088*idle+.11*shelter+.036*paw,
    .025*movement*Math.cos(phase),.048*Math.sin(phase)*movement-.023*nuzzle+.03*paw)
  a.tail.rotation.set(-.118+.228*Math.sin(clock*4.637)*movement+.177*idle,
    .551*listen+.394*Math.sin(clock*1.411),-.157*Math.sin(phase+.711)*movement)
  a.neck.rotation.set(.08+.221*movement+.092*Math.sin(phase*2-.14)*movement
    +.684*ease+1.54*shelter+1.564*idle+1.144*push+.292*nuzzle+.234*photo+.043*Math.sin(clock*1.648),
    -.089*idle+.084*Math.sin(clock*1.33)+.251*listen+.197*look-.21*push-.274*nuzzle+shakeYaw,
    .066*Math.sin(phase+.61)*movement+.087*snap+.077*listen+.041*idle,'YXZ')
  a.head.rotation.set(-.102+.026*Math.cos(clock*1.478)-.331*shelter-.351*idle-.433*push-.137*ease
    -.172*movement+.136*photo+.104*nuzzle+.078*Math.sin(e*8.41)*nuzzle,
    .049+.133*movement+.223*look+.202*listen+shakeYaw+.091*Math.sin(clock*1.187)-.115*nuzzle,
    -.117*listen+.156*nuzzle+.096*look+.228*snap+.089*shake*Math.sin(e*23.827),'YXZ')
  a.nose.position.z+=.012*Math.sin(clock*11.667)*(idle+push+shelter+nuzzle)
  const melt=hold(2.844,3.073,3.668,4,e)*(1-nuzzle)
  a.hornSnow.scale.setScalar(1-.14*melt)
  for(const [i,ear] of a.ears.entries()){
    const side=i*2-1
    const twitch=arc(.112,.476,e-.167*i)+arc(75.744,76.154,t-.249*i)
    ear.rotation.set(-.321*twitch+.091*Math.sin(clock*1.613+i)+.14*movement,side*(.357*listen+.28*idle),
      side*(.492*twitch+.163*listen-.213*idle+.073*Math.cos(clock*1.474+i)+.174*shake))
  }
  for(const [i,bell] of a.bells.entries()){
    const lag=.086+i*.043
    const decay=hold(2.611,2.934,3.321,3.986,e)
    const tide=Math.sin(2*phase-TAU*lag/trot)*movement
    bell.rotation.x=.18*tide+.081*Math.sin(clock*4.19+i*.37)+.544*(idle+shelter)
      +.26*ease+.529*push+.149*nuzzle-.288*movement
    bell.rotation.z=.162*Math.sin(phase-3.02*lag)*movement+.261*decay*Math.sin((e-lag)*19.47)
      +.117*paw+.112*nuzzle*Math.sin(clock*9.054)
  }
  const goals=[]
  for(const leg of a.legs) {
    const {side,fore}=leg
    let aim,tilt=0,yaw=0
    if(t>=53.18&&t<77.928)({aim,tilt,yaw}=hoofStep(leg,b,t,f.aspect))
    else {
      const walk=arc(.753,1.99,e)*nuzzle+arc(2.9,3.97,e)*nuzzle+(b.deerStep??b.step??0)
      const stride=clock*18.647+(fore===(side>0)?0:Math.PI)
      aim=along(b.deer,b.deerYaw,side*.18,0,(fore?.368:-.386)+.141*walk*Math.sin(stride))
      aim.y=terrain(aim.x,aim.z)+.137+.105*walk*Math.max(0,Math.cos(stride))
    }
    if(fore&&side===-1) {
      const reach=along(aim,b.deerYaw,-.021*paw,.11*(paw+scratch),.103*paw-.144*Math.cos(e*9.637)*paw)
      aim.copy(reach)
      tilt+=.219*(paw+scratch)
    }
    const toe=along(aim,b.deerYaw+yaw,0,0,.047)
    aim.y+=terrain(toe.x,toe.z)-terrain(aim.x,aim.z)
    goals.push({leg,aim,tilt,yaw})
  }
  // 林缘雪坡很陡。用肩胛和后胯下方四个地表样本估算站立平面，躯干先随坡倾斜。
  if(movement>0) {
    const heights=goals.map(({leg})=>{
      const p=along(b.deer,b.deerYaw,.162*leg.side,0,leg.fore?.361:-.389)
      return terrain(p.x,p.z)
    })
    const [lf,lr,rf,rr]=heights
    const tilt=clamp(Math.atan2(lr+rr-lf-rf,1.5),-.479,.479)
    const roll=clamp(Math.atan2(rf+rr-lf-lr,.648),-.231,.231)
    a.body.position.y+=((lf+lr+rf+rr)*.25-b.deer.y)*movement
    a.body.rotation.x+=tilt*movement
    a.body.rotation.z+=roll*movement
    let bend=0
    for(const {leg,aim} of goals){
      const d=leg.upper.getWorldPosition(v()).sub(aim)
      const reach=leg.fore?.944:.925
      const h=Math.sqrt(Math.max(.16,reach*reach-d.x*d.x-d.z*d.z))
      bend=Math.max(bend,d.y-h)
    }
    a.body.position.y-=Math.min(.263,bend)
  }
  const floorRotation=a.body.getWorldQuaternion(new T.Quaternion()).invert()
  for(const {leg,aim,tilt,yaw} of goals) {
    const ankle=leg.reach(aim,v(.057*leg.side,0,leg.fore?.72:-1),true,1.225)
    ankle.quaternion.multiply(floorRotation).multiply(new T.Quaternion()
      .setFromEuler(new T.Euler(tilt,b.deerYaw+yaw,0,'YXZ')))
  }
}

const palm=new T.Quaternion(),euler=new T.Euler()
function grasp(arm,i,rest,target,f,rotation,limit=1.17) {
  const side=i*2-1
  const hand=rest.clone()
  if(target&&f>0)hand.lerp(arm.parent.worldToLocal(target.clone()),f)
  palm.setFromEuler(euler.set(...rotation,'YXZ'))
  hand.sub(arm.grip.position.clone().applyQuaternion(palm))
  const end=arm.reach(hand,v(side*.982,-.671,-.39),false,limit)
  end.quaternion.multiply(palm)
}

// 取最靠近手掌的箱壁，手腕落在壁外，指尖向底板回勾。
function supportBox(arm,index,b) {
  const {w,d,yaw}=gifts[index],p=b.boxes[index]
  const shoulder=arm.upper.getWorldPosition(v())
  const dx=shoulder.x-p.x,dz=shoulder.z-p.z,c=Math.cos(yaw),s=Math.sin(yaw)
  const u=dx*c-dz*s,h=dz*c+dx*s
  const x=clamp(u,-w*.468,w*.468)
  const z=clamp(h,-d*.461,d*.461)
  // 从侧壁沿圆角过渡到正面，手腕不会在两面等距的那一帧突然换边。
  const long=smooth(-.081,.081,Math.abs(u)-w*.5-Math.abs(h)+d*.5)
  const tx=mix(x,Math.sign(u)*(w*.5+.031),long)
  const tz=mix(Math.sign(h)*(d*.5+.031),z,long)
  const y=clamp(shoulder.y-p.y-.315,.076,gifts[index].h*.775)
  return along(p,yaw,tx,y,tz)
}

const strideTime=.393
function bootStep(side,t,b,aspect) {
  const origin=61.934+(side>0?.5:0)*strideTime
  const start=origin+Math.floor((t-origin)/strideTime)*strideTime
  const phase=(t-start)/strideTime
  const ease=clamp((phase-.527)/.473)
  const contact=time=>{
    const r=santaRoute(time+strideTime*.263,aspect)
    return {p:along(r.p,r.yaw,side*.197,0,.039),yaw:r.yaw}
  }
  const from=contact(start),to=contact(start+strideTime)
  const moving=smooth(.019,.459,from.p.distanceTo(to.p))
  const up=Math.sin(ease*Math.PI)*moving
  const p=from.p.lerp(to.p,smooth(0,1,ease))
  p.y=terrain(p.x,p.z)+.103+.172*up
  return {p,tilt:.447*Math.cos(ease*Math.PI)*up,yaw:mix(from.yaw,to.yaw,ease)-b.santaYaw}
}

function approach(a,b) {
  const {time,period,route}=b.santaStride
  let lower=0
  b.santaFeet=a.legs.map((leg,i)=>{
    const side=i*2-1
    const phase=time/period-.5*i
    const start=Math.floor(phase)
    const support=.532
    const f=clamp((phase-start-support)/(1-support))
    const at=cycle=>{
      const {p,yaw}=route(period*(cycle+.5*i+support*.5))
      const heading=yaw+side*.152
      const foot=along(along(p,yaw,side*.189,0,.058),heading,0,0,leg.pad.z)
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
    lower=Math.max(lower,diff.y-Math.sqrt(Math.max(.036,.567**2-diff.x**2-diff.z**2)))
    return mark
  })
  a.hip.position.y-=lower
  for(const [i,leg] of a.legs.entries())plant(leg,2*i-1,b.santaFeet[i])
}

function rideLegs(a,b,f,t,ride,walk,beat) {
  if(b.santaStride)return approach(a,b)
  const off=hold(60.757,61.341,61.424,62.049,t)
  for(const [i,leg] of a.legs.entries()) {
    const side=i*2-1
    let step
    if(t>61.76&&t<76.881)step=bootStep(side,t,b,f.aspect)
    else {
      const stride=beat+i*Math.PI
      const p=along(b.santa,b.santaYaw,side*.189,0,.058+Math.cos(stride)*walk*.131)
      p.y=terrain(p.x,p.z)+.099+.161*walk*Math.max(0,Math.sin(stride))
      step={p,yaw:0,tilt:.39*walk*Math.sin(stride)}
    }
    const line=leg.parent.worldToLocal(step.p)
    const reach=v(side*.396,-.332+.036*Math.sin(beat+i),.184)
    if(i===1&&off) {
      const over=path(t,[60.829,.396,-.332,.184],[61.036,.43,-.166,-.067],
        [61.288,.372,.169,-.41],[61.441,.042,.103,-.517],[61.713,-.088,-.221,-.156],
        [61.943,.171,-.418,.097])
      reach.lerp(over,smooth(60.784,60.917,t))
    }
    if(i===0)reach.y-=.163*off
    const follow=hold(60.733,60.976,61.613,62.07,t)
    line.lerp(reach,Math.max(ride,follow))
    const ankle=leg.reach(line,v(side*(.108+.892*ride),.032,1),false,1.131)
    ankle.rotateY(.152*side+.2*side*ride+clamp(step.yaw,-.549,.549)*(1-ride))
    ankle.rotateX(.17*ride+step.tilt*(1-ride))
  }
}

function drawBag(a,b,t) {
  const {sack,drawstring,mouth}=a
  drawstring.scale.set(.224,1,.228)
  mouth.scale.set(.396,1,.387)
  const times=[63.15,67.15,70.55]
  let loose=0
  for(const [index,release] of times.entries()) {
    const f=t-release
    loose+=hold(-.861,-.677,.929,1.148,f)
    if(f<-.678||f>.944)continue
    const expand=hold(-.672,-.061,.358,.924,f)
    const open=hold(-.411,-.047,.422,.689,f)
    const span=hold(-.381,-.018,.321,.622,f)
    const collapse=smooth(.047,.486,f)
    const {w,h,d,yaw}=gifts[index]
    const height=(h+.533)*(1-.486*collapse)
    const contact=b.boxes[index]
    const floor=terrain(contact.x,contact.z)
    const bottom=Math.min(floor-.04,contact.y-.148)
    const position=v(contact.x,bottom+.409*height,contact.z)
    const center=sack.getWorldPosition(v()).lerp(position,expand)
    // 绕过身体，从侧后摆到胸前。回摆略滞后，先让托盒的手掌通过。
    center.z+=1.016*Math.sin(Math.PI*expand)
    center.y+=.041*Math.sin(Math.PI*expand)
    sack.position.copy(a.body.worldToLocal(center))
    const angle=a.body.getWorldQuaternion(new T.Quaternion()).invert()
      .multiply(new T.Quaternion().setFromAxisAngle(v(0,1,0),yaw))
    sack.quaternion.slerp(angle,expand)
    sack.scale.set(mix(1,(w+.147)/.732,span),
      mix(1,height,expand),mix(1,(d+.226)/.534,span))
    drawstring.scale.set(mix(.224,1.081,open),1,mix(.228,1.131,open))
    mouth.scale.set(mix(.396,1.112,open),1,mix(.387,1.163,open))
  }
  // 皮革沿肩到袋颈的实际长度弯曲，袋子摆动时扣眼始终连在一起。
  sack.updateMatrix()
  for(const {strap,ring,side} of a.straps){
    ring.position.set(side*.322*drawstring.scale.x,.366,.213*drawstring.scale.z)
    const d=ring.position.clone().applyMatrix4(sack.matrix).sub(strap.position)
    if(loose)d.lerp(v(side*.029,-.224,-.065),loose)
    strap.scale.y=d.length()/.253
    strap.quaternion.setFromUnitVectors(v(0,1,0),d.normalize())
  }
}

export function animateSanta(a,f,b,deer) {
  const {clock,look,idle}=f
  const t=f.story==null||f.story<5?80:f.story
  const action=f.action?.id==='santa'?f.action:null
  const variant=action?.variant,e=action?.t??-1
  const border=f.action?.id==='deer'&&f.action.variant?f.action.t:-1
  const petHand=f.aspect<.77?1:0
  const pet=hold(1.037,1.873,2.896,3.854,border)
  const stroke=hold(2.108,2.456,2.94,3.263,border)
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
  const pass=action?.box&&action.box!=='red'?hold(1.663,1.918,2.141,2.409,note)+hold(3.806,4.183,4.381,4.645,note):0
  const rap=arc(2.542,2.938,note)+arc(2.982,3.358,note)
  const ride=1-smooth(60.849,61.883,t)
  const trot=hold(53.122,54.147,59.265,60.632,t)
  const shift=hold(60.59,61.132,61.542,62.343,t)
  const support=hold(60.528,60.889,62.036,62.627,t)
  const land=arc(61.868,62.378,t)
  const push=hold(72.997,73.382,73.799,74.118,t)
  const finger=hold(72.027,72.334,72.543,72.882,t)
  const nod=hold(72.703,73.008,73.35,73.891,t)
  const after=hold(73.892,74.211,74.789,75.166,t)
  const wave=hold(75.114,75.62,77.26,77.88,t)
  const wiggle=Math.sin(TAU*(t-75.666)/.886)*wave
  const photo=b.photo??0,snap=b.snap??0
  const boxes=[hold(62.827,63.262,66.049,66.577,t),hold(66.745,67.291,69.639,70.032,t),
    hold(70.123,70.73,72.11,72.403,t)]
  const take=hold(62.748,63.014,63.274,64.156,t)+hold(66.717,66.994,67.337,67.979,t)
    +hold(70.07,70.394,70.616,71.217,t)
  const carry=boxes[0]+boxes[1]+boxes[2]
  const duck=hold(65.233,65.588,66.265,66.685,t)+hold(68.566,68.966,69.883,70.327,t)
  const crouch=hold(64.983,65.966,66.211,66.894,t)+hold(68.683,69.621,69.887,70.551,t)
    +hold(71.254,72.107,73.795,74.487,t)
  const walk=hold(62.188,62.638,65.821,66.138,t)+hold(66.363,66.624,69.471,69.673,t)
    +hold(69.994,70.271,71.893,72.188,t)+hold(73.383,73.689,75.99,76.526,t)
    +(action?.box?hold(.245,.637,2.071,2.441,note)+hold(3.842,4.171,5.696,6.058,note):0)
    +arc(.744,1.93,border)+arc(2.922,3.944,border)+(b.santaStep??b.step??0)
  const beat=b.santaStride?TAU*note/b.santaStride.period:f.story!=null?(t-61.934)*TAU/strideTime:clock*16.057
  const saddle=deer.saddle.getWorldPosition(v())
  const stride=(t-53.099)*TAU/.408
  const hips=a.hip
  hips.position.y+=(b.santaStride?.017:.036)*walk*Math.sin(2*beat-.58)-.119*land-.19*crouch-.089*knock-.065*courtesy+.019*high-.165*pass
  hips.position.y+=.005*Math.sin(clock*2.194)-.093*duck
  hips.position.y=mix(hips.position.y,saddle.y-b.santa.y+.09-.016*Math.sin(2*stride-1.791)*trot,
    1-smooth(60.89,61.221,t))
  hips.position.z=-.139*ride-.119*crouch-.054*knock
  hips.rotation.z=.036*walk*Math.cos(beat)-.064*shift
  const rest=idle*(.5+.5*Math.sin(clock*.371))
  const farewell=f.ending!=null?hold(3.645,4.862,5.894,7.407,f.ending):0
  const watch=f.gift?.id==='letter'?hold(1.337,2.013,2.897,3.681,f.gift.elapsed??0)
    *(1-smooth(0,.965,f.gift.close??0)):0
  a.body.rotation.set(.033+.054*trot*Math.sin(2*stride-.93)-.098*ride+.31*shift+.261*land
    +.051*walk+.4*crouch+.352*knock-.128*high+.118*take+.623*courtesy+.122*puff+.092*pet+.111*photo-.138*duck,
    -.054*take-.124*pocket+.131*salute-.231*point+.081*walk*Math.cos(beat)+(b.homeTurn??0),
    .25*shift+.051*walk*Math.cos(beat-.26)-.082*pet-.079*wave-.085*photo+(b.knockHand===1?-.092:.092)*knock,'YXZ')
  a.head.rotation.set(.011+.019*Math.sin(clock*1.932)-.053*ride+.079*walk-.042*crouch+.124*take
    +.171*courtesy-.249*hat+.209*pocket+.079*puff+.151*watch-.527*point-.214*idle+.155*rest+.194*pet-.166*photo,
    .087+.116*Math.sin(clock*1.296)+.36*look-.48*idle-.161*watch-.114*puff+.318*take
      +.139*wave-.232*hush-.32*hold(67.277,67.547,67.946,68.42,t)+knock*(b.knockHand===0?-.515:.53)
      +.315*nod*Math.sin((t-72.712)*11.042)-.13*photo+.14*pet+duck*(t<67?.664:-.561),
    -.061*Math.sin(clock*.98)-.288*hush-.086*wave-.173*photo+.101*nod+.091*salute+.069*high,'YXZ')
  a.head.rotation.x+=.16*knock+.033*rap*knock
  a.beard.forEach((node,i)=>{
    const delay=.061*i
    node.rotation.x=-.113*courtesy-.118*crouch+.053*trot*Math.sin(stride*2-2.023-i*.773)
      -.088*land+.033*Math.cos((clock-delay)*5.004)*walk
    node.rotation.z=.071*walk*Math.cos(beat-i*.89)+.057*nod*Math.sin((t-delay)*11.042)
  })
  a.brows.forEach((brow,i)=>{
    brow.position.y+=.012*(hush+salute+wave)+.014*nod*i+.009*look
    brow.rotation.z=(i===1?1:-1)*(-.059+.162*nod-.213*hush+.213*salute)
  })
  a.sack.position.z+=.043+.059*knock
  a.sack.rotation.set(-.136*ride+.118*trot*Math.sin(stride*2-2.18)-.121*crouch+.076*knock+.17*land-.112*take,
    .072*Math.cos(beat-.685)*walk+.42*take,.178*shift+.113*trot*Math.sin(stride-1.916)-.074*take)
  a.sack.scale.y=1-.08*smooth(63.867,73.37,t)
  drawBag(a,b,t)
  a.crown.rotation.set(-.054*walk*Math.cos(beat-.72)+.066*land-.071*wave,.031*trot*Math.sin(stride-.949),
    .031*Math.sin(clock*2.77)+.052*walk*Math.sin(beat-.76))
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
  rideLegs(a,b,f,t,ride,walk,beat)
  // 膝盖向前弯曲时托住前襟，只有腰带以下的呢料和毛边随前膝让开。
  const knees=a.legs.map(l=>a.body.worldToLocal(l.lower.getWorldPosition(v())))
  const bend=smooth(.158,.296,Math.max(knees[0].z,knees[1].z))
  a.hem.scale.set(1+.071*bend,1-.13*bend,1+.127*bend)
  a.hem.position.z=.041*bend
  a.hem.rotation.z=(knees[1].y-knees[0].y)*.147*bend
  for(const [i,arm] of a.arms.entries()) {
    const side=2*i-1
    const restPos=v(side*.461,.023-.036*walk*Math.cos(beat+i*Math.PI),.21+.154*walk*Math.cos(beat+i*Math.PI))
    let f=0,aim,rx=-.29,ry=side*-.39,rz=.211*side
    if(ride){
      restPos.lerp(v(side*.274,.464+.024*trot*Math.sin(stride*2-1.43),.564),ride)
      rx=-1.018
    }
    if(support) {
      aim=local(deer.saddle,side*.141,.112,i===1?.243:-.011)
      f=support*(i===1?1:1-smooth(61.144,61.876,t))
      rx=-.743
    }
    for(const [k,amount] of boxes.entries())if(amount>0) {
      aim=supportBox(arm,k,b)
      const gather=hold(-.428,-.088,.169,.402,t-[63.15,67.15,70.55][k])
      if(gather) {
        const reach=along(b.boxes[k],gifts[k].yaw,(k===0?1:-1)*(gifts[k].w*.5+.087),0,side*.273)
        reach.y=a.sack.getWorldPosition(v()).y+.372*a.sack.scale.y
        aim.lerp(reach,gather)
      }
      f=amount
      rx=-1.44
      ry=-.461*side
      rz=.226*side
    }
    if(i===0&&finger){
      const seal=along(b.boxes[2],gifts[2].yaw,.216,.483,.481)
      if(aim)aim.lerp(seal,finger)
      else aim=seal
      f=mix(f,1,finger)
      rx=mix(rx,-.623,finger)
      ry=mix(ry,-.033,finger)
      arm.finger.rotation.x=-.174*finger
    }
    if(push) {
      aim=along(b.boxes[2],gifts[2].yaw,i===0?-.397:-.503,.373,i===0?.419:.223)
      f=push
      rx=-1.246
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
      aim=local(deer.nose,0,-.062,.037)
      aim.lerp(local(deer.head,.014,.134,.083+.048*Math.sin(border*12.874)),stroke)
      f=pet
      rx=-1.31
    }
    grasp(arm,i,restPos,aim,f,[rx,ry,rz],b.santaStride?1:1.169+.118*carry+.114*finger)
  }
}
