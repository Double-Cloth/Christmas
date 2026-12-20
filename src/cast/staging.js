import { clamp, mix, polar, smooth, TAU, v } from '../shared.js'
import { gifts, span } from '../layout.js'
import { terrain } from '../clearing.js'
import { homeBeat } from '../beats.js'
import { along, arc, blocking, ground, hold, path, pose } from './blocking.js'
import { hornRest } from './perch.js'

const cup=angle=>Math.atan2(Math.sin(angle),Math.cos(angle))
function place(b,id,to,yaw,a=1,lift=0) {
  b[id].lerp(to,a)
  const name=id+'Yaw'
  b[name]+=cup(yaw-b[name])*a
  b[id].y+=lift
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
    const p=path(t,[0,...b.squirrel],[.348,1.987,1.761,2.58],[.711,1.745,1.706,2.961],
      [1.161,1.011,1.638,2.967],[1.689,1.049,1.594,2.9],
      [2.71,1.049,1.594,2.9],[3.117,1.258,1.618,3.021],[3.665,1.864,1.713,2.734],[4,...b.squirrel])
    p.y+=arc(.617,1.175,t)*.468+arc(3.052,3.585,t)*.21
    const yaw=pose(t,[0,b.squirrelYaw],[.485,4.621],[1.12,2.144],[2.597,2.033],
      [3.183,1.419],[3.844,-.433],[4,b.squirrelYaw-TAU])
    place(b,id,p,yaw,fade)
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
    const index=['green','ivory','red'].indexOf(act.box)
    const {x,z,yaw,h}=gifts[index]
    const touch=hold(.676,2.383,3.981,6.099,t)
    const side=index===1?-1:1
    const distance=[1.097,-1.162,.773][index]
    const goal=along(ground(x,z),yaw,distance,0,[.918,1.066,.79][index])
    const x1=mix(b.santa.x,goal.x,touch), z1=mix(b.santa.z,goal.z,touch)+Math.sin(touch*Math.PI)*[1.94,1.69,.54][index]
    b.santa=ground(x1,z1)
    const face=index===1?1.339:yaw-side*1.897
    b.santaYaw=pose(t,[0,b.santaYaw],[.76,-.287],[1.693,index===2?-.51:-1.323],[2.41,face],
      [3.678,face],[4.341,-.279],[5.257,index===2?-.436:1.062],[6.193,b.santaYaw])
    b.lid=along(v(x,h-.058,z),yaw,side*(gifts[index].w*.5-(index===1?.096:.154)),0,gifts[index].d*.5-(index===1?.043:.064))
    b.knockHand=index===1?1:0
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

function present(b,frame) {
  const g=frame.gift
  if(!g?.root)return
  const {id,show,elapsed,action,slot}=g
  if(id==='camera')tableau(b,g)
  else if(id==='train'){
    const w=gifts[['green','ivory','red'].indexOf(slot)]?.w??1.25
    const edge=w*.5/g.root.scale.x
    const x=slot==='red'?-.68:slot==='ivory'?-.609:-edge+.008
    const z=slot==='red'?.09:slot==='ivory'?.16:.246
    fromBox(b,g,'rabbit',v(x,.008,z),1.875,smooth(-.69,2.762,show),.291)
  }else if(id==='musicBox'){
    const width=gifts[['green','ivory','red'].indexOf(slot)]?.w??1.25
    const span=width/g.root.scale.x
    const touch=hold(4.956,5.611,5.868,6.611,show)
    const f=smooth(3.35,4.953,show)
    const step=smooth(5.943,6.665,show)
    const reach=slot==='green'?-.048:slot==='ivory'?.036:.06
    fromBox(b,g,'squirrel',v(span*.5-.044+(-.038+reach)*touch+.025*step,.014,.074-.235*step),-1.319-.097*step,f,.388)
  }else if(id==='cleats'){
    const f=smooth(5.086,7.252,show)
    const cheer=['kick','left','right'].includes(action)?hold(1.931,2.195,2.486,3.073,elapsed):0
    for(const [who,x] of [['rabbit',-.81],['squirrel',.808]]) {
      fromBox(b,g,who,v(x*1.161,0,.084),-x*1.777,f,.31)
      b[who].y=mix(b[who].y,terrain(b[who].x,b[who].z)+cheer*.469,f*(1-(g.close??0)))
    }
    b.cheer=cheer*(1-smooth(0,.965,g.close??0))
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

