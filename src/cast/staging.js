import { clamp, mix, polar, smooth, TAU, v } from '../shared.js'
import { gifts, span } from '../layout.js'
import { terrain } from '../clearing.js'
import { homeBeat } from '../beats.js'
import { railSeat, seatTime } from '../treasures/train.js'
import { along, arc, blocking, ground, hold, path, pose } from './blocking.js'
import { hornRest } from './perch.js'
import { forks, transfer } from './climb.js'
import { hopRoute, lidTap, listeningSteps, listeningTime, listenTime } from './track.js'

const cup=angle=>Math.atan2(Math.sin(angle),Math.cos(angle))
function place(b,id,to,yaw,a=1,lift=0) {
  b[id].lerp(to,a)
  const name=id+'Yaw'
  b[name]+=cup(yaw-b[name])*a
  b[id].y+=lift
}

// 先绕开红盒和垂枝。每只靴子都能由同一路径独立求得上一次和下一次落点。
function knockRoute(b,act) {
  const start=b.santa,t=act.t
  const index=['green','ivory','red'].indexOf(act.box)
  const {x,z,yaw,h,w,d}=gifts[index]
  const side=index===1?-1:1
  const height=h-.066-.011*lidTap(act,index)
  b.lid=along(v(x,height,z),yaw,side*(w*.5-.097),0,d*.5-.088)
  b.knockHand=index===1?1:0
  const destination=[
    [-.657,0,2.029],[.141,0,1.947],[3.213,0,2.461],
  ][index]
  const face=[-1.447,.958-TAU,-1.589][index]
  const reset=index===1?-TAU:0
  const turn=index===2
  const wide=index===0
  const corners=turn?[[.562,3.622,0,2.112]]:[
    [.252,3.726,0,2.844],
    [.473,2.267,0,3.866],
    [.766,-.275,0,3.614],
    [.887,wide?-.49:-.379,0,2.583],
  ]
  const route=time=>{
    const u=clamp((time-.184)/2.197)*(1-clamp((time-3.93)/2.112))
    const p=path(u,[0,...start],...corners,[1,...destination])
    const heading=pose(time,[.118,-.29],[.525,turn?-.497:.034],[1.279,turn?-.681:-1.547],
      [1.761,turn?-.846:wide?-1.924:-2.326],[2.067,turn?-1.47:wide?-2.543:-3.844],[2.34,face],[3.899,face],
      [4.374,turn?-.638:.068+reset],[4.931,(turn?-.371:1.566)+reset],
      [5.471,(turn?-.226:1.097)+reset],[6.082,-.29+reset])
    return {p:ground(p.x,p.z),yaw:heading}
  }
  const {p,yaw:faceNow}=route(t)
  b.santa=p
  b.santaYaw=faceNow
  b.santaStride={time:t,period:turn?.462:.246,route}
}

function freeScene(b,frame,plan) {
  const {action:act,reduced}=frame
  if(!act)return
  const {id,t,variant=0}=act
  const fade=reduced?.165:1
  if(id==='rabbit') {
    const first=smooth(.565,1.154,t),second=smooth(1.323,2.063,t)
    const back=1-smooth(2.939,3.471,t)
    const amount=variant?0:(.328*first+.672*second)*back
    const tap=variant?0:hold(2.185,2.502,2.931,3.449,t)
    const hop=arc(.565,1.154,t)*.206+arc(1.323,2.063,t)*.285
    const portrait=frame.aspect<.77
    const target=portrait?along(b.boxes[0],gifts[0].yaw,-.442,0,.731):along(b.boxes[0],gifts[0].yaw,-1.033,0,.061)
    const drift=fade*(first-second)*back
    const clear=amount*(1-tap)*.137
    const x=mix(b.rabbit.x,target.x,amount)-(portrait?.083:.193)*drift-(portrait?.29:1)*clear
    const z=mix(b.rabbit.z,target.z,amount)+(variant?.174:.081)*drift+(portrait?1:.174)*clear
    b.rabbit.set(x,terrain(x,z)+fade*hop+.046*tap,z)
    b.rabbitYaw+=(portrait?1.481:1.023)*amount
  }else if(id==='squirrel'){
    const perch=transfer(t,'home',[
      [.617,1.175,'mirror',.387*(.56+.44*fade),.008,.43],
      [3.052,3.585,'home',.27*(.56+.44*fade),-.041,.423],
    ])
    b.perchStep=perch
    b.squirrel.copy(perch.position)
    b.squirrelYaw=pose(t,[.617,forks.home.yaw],[1.175,forks.mirror.yaw],
      [3.052,forks.mirror.yaw],[3.585,forks.home.yaw-TAU])
    b.catch=plan.ornaments[20].point
  }else if(id==='robin') {
    const f=clamp((t-.194)/3.84),w=f-Math.sin(TAU*f)*.67/TAU
    const y=5.707+Math.sin(w*5.438)*1.081+1.613*Math.sin(Math.PI*w)
    const yaw=.818+w*TAU,entry=hold(.19,.778,3.477,4.091,t)
    const radius=span(y)+1.147+.57*Math.sin(2.52*w)
    const p=polar(radius,yaw,y)
    place(b,id,p,yaw+Math.PI*.5,fade*entry)
    b.robin.y+=fade*(.237*arc(.19,.847,t)+.36*arc(3.467,4.091,t))
    b.robinYaw=pose(t,[.19,-.451],[.72,2.43],[3.589,8.281],[4.091,TAU-.451])
  }else if(id==='deer'&&variant) {
    const touch=hold(.743,2.099,2.941,3.98,t)
    const left=frame.aspect<.77
    if(!left) {
      place(b,'deer',ground(4.94,1.288),-1.438,touch)
      place(b,'santa',ground(3.383,1.133),1.365,touch)
    }else {
      // 竖屏鹿和老人分立两侧，先沿外圈上前会合。
      place(b,'deer',ground(-.803,3.518),1.236,touch)
      place(b,'santa',ground(.701,3.493),-1.284,touch)
      b.deer.z+=.772*Math.sin(touch*Math.PI)
      b.santa.z+=1.003*Math.sin(touch*Math.PI)
      b.deer.y=terrain(b.deer.x,b.deer.z)
      b.santa.y=terrain(b.santa.x,b.santa.z)
    }
  }else if(id==='santa'&&variant===2&&act.box){
    knockRoute(b,act)
  }
}

function fromBox(b,gift,id,point,angle,t,lift=0) {
  const p=gift.root.localToWorld(point)
  const forward=gift.root.localToWorld(v(0,0,1)).sub(gift.root.getWorldPosition(v()))
  const yaw=Math.atan2(forward.x,forward.z)
  const f=clamp(t)*(1-smooth(.0,.97,gift.close??0))
  place(b,id,p,yaw+angle,f,lift*Math.sin(Math.PI*f))
}

// 相机比演员先更新。把站位、面向和头部估计放在同一帧的合影单上，
// 机身据此预先瞄准；曝光时再用当前骨骼的实际位置检查取景范围。
export function portrait(gift,root=gift.root) {
  const {show,action,elapsed:e,serial}=gift
  const snap=action==='shutter'?hold(.068,.523,.823,1.541,e):0
  const swap=(serial||1)%2===0?snap:0
  const retake=gift.state?.retake??serial>1
  const parted=action==='shutter'?smooth(1.247,2.864,e)+(retake?1-smooth(.011,.504,e):0)
    :action?1:(gift.hasPhoto??serial>0)?smooth(4.457,5.588,show):0
  const waiting=parted*(1-smooth(0,.264,gift.close??0))
  const origin=root.getWorldPosition(v())
  const yaw=Math.atan2(origin.x,origin.z)
  const distance=3.26
  const middle=along(origin,yaw,0,0,-distance)
  const marks={}
  function station(id,x,z,offset=0) {
    const p=along(middle,yaw,x,0,z)
    const point=ground(p.x,p.z)
    const face=yaw+Math.atan2(-x,distance-z)+offset
    return marks[id]={point,face}
  }
  const rabbit=station('rabbit',-1.48-waiting*1.16,.23)
  const santa=station('santa',-.75-waiting*1.16,.01)
  const mouse=station('squirrel',.016+waiting*1.17,.21)
  const deer=station('deer',1.2+waiting*1.17,(gift.slot==='red'?-.19:-.48)+.079*swap,-.03+.12*swap)
  const shoulder=along(santa.point,santa.face,.37,1.18,.109)
  mouse.point.lerp(shoulder,swap)
  const heads={
    rabbit:along(rabbit.point,rabbit.face,0,.526+.287*swap,.072),
    santa:along(santa.point,santa.face,.07,1.409,.156),
    squirrel:along(mouse.point,mouse.face,0,.428,.068),
    deer:along(deer.point,deer.face,.002-.039*snap,1.376,.685),
  }
  // 半按快门时鹿抬起头，角上的鸟随角尖向中间移。
  heads.robin=along(heads.deer,deer.face,hornRest.x-.129*snap,.731+.07*snap,.081+.057*snap)
  marks.robin={point:along(heads.deer,deer.face,...hornRest),face:deer.face-.07}
  const center=Object.values(heads).reduce((p,h)=>p.add(h),v()).divideScalar(5)
  return {origin,marks,heads,center,snap,swap,waiting}
}

function tableau(b,gift) {
  const {marks,snap,swap,waiting,origin}=gift.portrait??portrait(gift)
  const start=-.27,end=4.09
  const t=mix(Math.min(end,gift.show),start,smooth(.238,.928,gift.close??0))
  if(t<=start)return
  const step=Math.sin(Math.PI*waiting)
  // 先让鹿沿树外圈绕出。竖屏时鹿从左边入场，在兔子前面横穿到队伍右侧。
  const left=b.deer.x<0
  const walk=smooth(start,2.417,t)
  const deer=marks.deer
  const first=b.deer.clone()
  place(b,'deer',deer.point,deer.face,walk)
  const course=path(walk,[0,...first],[.267,left?-3.014:3.894,0,3.126],
    [.66,mix(first.x,deer.point.x,.62),0,left?3.42:3.687],[1,...deer.point])
  b.deer=ground(course.x,course.z)
  // 老人先从红盒外侧绕过，再从鹿前走向左侧脚印。兔子分两跳抵达。
  const f=smooth(1.384,end,t)
  const arrival=b.santa.clone(),santa=marks.santa
  place(b,'santa',santa.point,santa.face,f)
  const route=path(f,[0,...arrival],[.196,3.529,0,3.306],
    [.56,mix(arrival.x,santa.point.x,.481),0,4.88],[1,...santa.point])
  b.santa=ground(route.x,route.z,.018*step*f)
  const hop=smooth(1.73,2.533,t)*.472+smooth(2.659,3.581,t)*.528
  const rabbit=marks.rabbit
  place(b,'rabbit',rabbit.point,rabbit.face,hop)
  b.rabbit=ground(b.rabbit.x,b.rabbit.z,.23*arc(1.73,2.533,t)+.277*arc(2.659,3.581,t)
    +hop*(swap*.287+step*.136))
  const reach=smooth(2.472,4.048,t)
  const mouse=marks.squirrel
  place(b,'squirrel',mouse.point,mouse.face,reach,
    .879*Math.sin(Math.PI*reach)+reach*(.446*Math.sin(Math.PI*swap)+.184*step))
  b.squirrel.z+=.968*Math.sin(Math.PI*reach)
  const land=smooth(1.529,3.838,t)
  place(b,'robin',marks.robin.point,marks.robin.face,land,.753*Math.sin(Math.PI*land))
  b.perch=land
  b.photo=f*(1-waiting)
  b.photoEye=gift.photoEye??origin
  b.step=f*step
  b.deerStep=Math.max(b.step,Math.sin(Math.PI*walk))
  b.santaStep=Math.max(b.step,Math.sin(Math.PI*f))
  b.snap=snap*f
  b.swap=swap*f
}

function joinPitch(b,g) {
  const {slot,root,show,action,elapsed}=g
  const red=slot==='red',green=slot==='green'
  const leave=clamp((g.close??0)/.964)
  const t=mix(Math.min(show,7.301),4.864,leave)
  if(t<=4.864)return
  const clock=action==='replay'?.5*elapsed:action?elapsed:-1
  const facing=root.getWorldDirection(v())
  const angle=Math.atan2(facing.x,facing.z)
  const sideline=(x,z)=>{
    const p=root.localToWorld(v(x,0,z))
    return ground(p.x,p.z)
  }
  const left=sideline(red?-1.128:green?-1.103:-1.051,.084)
  const right=sideline(red?1.113:green?1.043:.938,.084)
  const rabbit=green?[
    [5.684,6.184,ground(-2.817,2.876),-.15,.249],
    [6.441,7.003,left,angle+1.439,.303],
  ]:red?[
    [5.046,5.488,ground(-1.739,2.767),.952,.219],
    [5.601,6.046,ground(-.541,3.113),1.161,.287],
    [6.163,6.591,ground(.482,3.629),1.038,.238],
    [6.742,7.167,left,angle+1.439,.263],
  ]:[
    [5.366,5.811,ground(-2.312,2.782),.738,.271],
    [5.967,6.426,ground(-1.17,3.411),.988,.254],
    [6.584,7.103,left,angle+1.439,.334],
  ]
  // 先从枝杈落到后盖外的雪上。红盒必须绕到铰轴右边才有下落空间。
  const mouse=red?[
    [5.248,5.986,ground(3.503,2.451),1.105,.493,.041,-.154],
    [6.146,6.551,ground(3.557,3.175),-.412,.256],
    [6.723,7.153,right,angle-1.436,.217],
  ]:green?[
    [5.165,5.913,ground(1.19,3.401),-1.083,.513],
    [6.065,6.522,ground(.16,3.788),-1.16,.279],
    [6.706,7.191,right,angle-1.436,.243],
  ]:[
    [5.517,6.311,ground(2.239,3.36),.083,.483,.124],
    [6.516,7.097,right,angle-1.436,.307],
  ]
  function hop(id,steps,start,end,rise){
    const name=id+'Yaw',kind=id==='squirrel'?'branch':'snow'
    const route=hopRoute(t,b[id],b[name],steps,kind)
    if(clock>=0&&clock<=end+.14){
      const jump=arc(start,end,clock)*(1-smooth(0,.188,leave))
      route.press=Math.max(route.press,arc(start-.137,start,clock),arc(end,end+.135,clock))
      if(jump){
        route.position=route.position.clone()
        route.position.y+=rise*jump
        route.air=jump
      }
    }
    b[id]=route.position
    b[name]=route.yaw
    b[id+'Hop']=route
  }
  hop('rabbit',rabbit,1.968,2.484,.317)
  hop('squirrel',mouse,2.064,2.618,.369)
  b.cheer=hold(1.931,2.195,2.486,3.073,clock)*(1-smooth(0,.27,leave))
  if(g.match)b.match={ball:g.match,look:smooth(6.875,7.174,t),turn:smooth(6.982,7.284,t)}
}

function watchTrain(b,g) {
  const {slot,root}=g
  const t=seatTime(g.show,g.close)
  if(t<=-.156)return
  const red=slot==='red',green=slot==='green'
  const {axis,z,span,height}=railSeat(slot)
  const edge=(gifts[['green','ivory','red'].indexOf(slot)]?.w??1.25)*.5/root.scale.x
  const anchor=v(red?-.68:green?-edge+.008:-.609,.008,red?.09:green?.246:.16)
  const facing=root.getWorldDirection(v())
  const yaw=Math.atan2(facing.x,facing.z)+Math.PI*.5
  const steps=green?[
    [.706,1.148,ground(-2.814,2.697),-.141,.235],
    [1.301,1.749,ground(-3.025,3.487),.174,.214],
  ]:red?[
    [.016,.46,ground(-1.739,2.767),.952,.219],
    [.571,1.016,ground(-.541,3.113),1.161,.287],
    [1.133,1.561,ground(.482,3.629),1.038,.238],
  ]:[
    [.416,.861,ground(-2.312,2.782),.738,.271],
    [1.017,1.476,ground(-1.17,3.411),.988,.254],
  ]
  steps.push([1.941,2.762,root.localToWorld(anchor.clone()),yaw,green?.442:.57,green?-.119:-.213,.057,'deck'])
  const hop=hopRoute(t,b.rabbit,b.rabbitYaw,steps)
  // 两脚后跟退到板中线后方，前趾始终留在嵌铜边条里。小跳落地前就要完成收脚。
  const settle=smooth(1.945,2.616,t)
  hop.offset=v(anchor.z-z,height-anchor.y,axis-span*.5-anchor.x).multiplyScalar(root.scale.x)
  hop.offset.z-=.061
  hop.offset.multiplyScalar(settle)
  b.rail=settle
  b.rabbitHop=hop
  b.rabbit=hop.position
  b.rabbitYaw=hop.yaw
}

function listenLeft(b,g,yaw) {
  const t=listeningTime(g)
  if(t<=.367)return
  const p=g.root.localToWorld(v(-1.113,0,.25))
  const land=[ground(-2.709,2.733),ground(-2.842,3.484),ground(p.x,p.z)]
  const facing=[-.255,.141,yaw+.57]
  const steps=listeningSteps.map(([start,end],i)=>[start,end,land[i],facing[i],g.reduced?.082:.182])
  const hop=hopRoute(t,b.rabbit,b.rabbitYaw,steps)
  if(hop.air){
    const {x,z}=hop.position
    hop.position.y=Math.max(hop.position.y,terrain(x,z)+hop.air*(g.reduced?.072:.151))
  }
  if(g.reduced){hop.air*=.286;hop.press*=.46}
  b.rabbitHop=hop
  b.rabbit=hop.position
  b.rabbitYaw=hop.yaw
  b.listener={aim:g.root.localToWorld(v(-.365,.232,.339)),weight:smooth(1.741,2.739,t)}
}

function listen(b,g) {
  const {slot,root}=g
  const red=slot==='red',green=slot==='green'
  const axis=root.getWorldDirection(v())
  const yaw=Math.atan2(axis.x,axis.z)
  if(green)listenLeft(b,g,yaw)
  const t=listenTime(g.show,g.close)
  if(t<=2.901)return
  const touch=hold(4.971,5.547,5.924,6.281,t)
  const elbow=hold(4.831,5.146,6.138,6.364,t)
  const at=(x,z)=>root.localToWorld(v(x,.014,z))
  const enter=red?[
    [3.142,3.893,ground(3.436,2.473),1.064,.504,.064,-.127],
    [4.011,4.824,at(.579,.021),yaw-1.433,.499,.378,.083,'deck'],
  ]:green?[
    [2.987,3.721,ground(1.179,3.513),-1.231,.491],
    [3.845,4.224,ground(-.235,3.989),-1.382,.251],
    [4.348,4.824,at(.518,.026),yaw-1.433,.292,.037,.066,'deck'],
  ]:[
    [3.191,3.952,ground(2.289,3.334),.127,.497,.121],
    [4.069,4.824,at(.531,.023),yaw-1.433,.524,.268,.104,'deck'],
  ]
  enter.push([6.308,6.633,at(red?.621:.581,-.103),yaw-1.386,.089,.032,0,'deck'])
  const hop=hopRoute(t,b.squirrel,b.squirrelYaw,enter,'branch')
  b.squirrelHop=hop
  b.squirrel=hop.position
  b.squirrelYaw=hop.yaw
  b.listen={touch,elbow,lean:smooth(4.472,4.966,t),center:root.localToWorld(v(0,.311,0))}
}

function present(b,frame) {
  const g=frame.gift
  if(!g?.root)return
  const {id,show,slot}=g
  if(id==='camera')tableau(b,g)
  else if(id==='train'){
    watchTrain(b,g)
  }else if(id==='musicBox'){
    listen(b,g)
  }else if(id==='cleats'){
    joinPitch(b,g)
  }else if(id==='whale') {
    const data=gifts[['green','ivory','red'].indexOf(slot)]??gifts[0]
    const sx=g.root.scale.x
    const arrive=smooth(3.147,5.031,show)
    fromBox(b,g,'robin',v(-data.w*.309/sx,(data.d*.921+.056)/sx,-.871*data.d/sx),.903,arrive,.536)
    const progress=arrive*(1-smooth(0,.97,g.close??0))
    if(progress&&g.root.lidRail)b.lidPerch={...g.root.lidRail(),progress}
  }
}

export function stage(plan,frame) {
  const b=blocking(plan,frame.story,frame.aspect)
  if(frame.story==null){
    freeScene(b,frame,plan)
    present(b,frame)
    if(frame.ending!=null){
      const move=hold(homeBeat.steps-.34,homeBeat.steps+.96,homeBeat.arrive,homeBeat.open,frame.ending)
      // 先转身看向汇合处，双靴仍落在原处。
      b.homeTurn=move*(frame.reduced?-.19:-.52)
    }
  }
  return b
}

