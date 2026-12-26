import { Quaternion } from 'three'
import { clamp, group, smooth, v } from '../shared.js'
import { homeBeat } from '../beats.js'
import { makeCritter, makeRobin } from './critters.js'
import { makeDeer } from './deer.js'
import { makeSanta } from './santa.js'
import { stage } from './staging.js'
import { animateRabbit, animateRobin, animateSquirrel } from './animals.js'
import { animateDeer, animateSanta } from './riders.js'
import { hold } from './blocking.js'
import { makeGrounding } from './grounding.js'
import { makeWorkbench } from './workbench.js'
import { makeWeather } from './weather.js'
import { makeMirror } from './sculpt.js'
import { makePressure } from './pressure.js'

const calls={deer:53.051,santa:53.051,rabbit:6.367,squirrel:29.013,robin:33.139}
const choreography={deer:animateDeer,santa:animateSanta,rabbit:animateRabbit,squirrel:animateSquirrel,robin:animateRobin}
const fract=f=>f-Math.floor(f)

const ahead=v(0,0,1)
const glanceOrder={rabbit:.269,robin:.482,deer:.723,squirrel:.944,santa:1.179}

// 保留头部原有歪头和点头。先转眼睛，头部跟上后只用眼球补足剩余角度。
function glance(a,target,eyes,head=0,limit=1.136) {
  if(!eyes&&!head)return
  const [left,right]=a.eyes
  const middle=left.position.clone().lerp(right.position,.5)
  const offset=()=>a.head.worldToLocal(target.clone()).sub(middle).normalize()
  const turn=(dir,w,max)=>{
    const q=new Quaternion().setFromUnitVectors(ahead,dir)
    const span=ahead.angleTo(dir)
    return new Quaternion().slerp(q,w*Math.min(1,max/Math.max(.0001,span)))
  }
  if(head)a.head.quaternion.multiply(turn(offset(),head,limit))
  const shift=turn(offset(),eyes,.276)
  for(const eye of a.eyes)eye.quaternion.premultiply(shift)
}

function watch(a,f,b,actors) {
  if(b.photoEye&&b.photo){
    const delay=glanceOrder[a.name]*.081
    const t=f.gift.show-delay
    const nod=a.name==='deer'?.371:.738
    glance(a,b.photoEye,b.photo*smooth(3.162,3.714,t),nod*b.photo*smooth(3.267,3.81,t),.41)
  }else if(b.match&&(a.name==='rabbit'||a.name==='squirrel')){
    glance(a,b.match.ball,b.match.look,.879*b.match.turn,1.068)
  }else if(b.listen&&a.name==='squirrel'){
    glance(a,b.listen.center,b.listen.lean,.254*b.listen.lean,.489)
  }else if(b.listener&&a.name==='rabbit'){
    glance(a,b.listener.aim,b.listener.weight,.587*b.listener.weight,.782)
  }else if(b.forage&&a.name==='rabbit'){
    const {t,variant}=f.action
    const follow=age=>variant?hold(1.773,2.226,3.149,3.407,age):hold(1.944,2.368,2.867,3.236,age)
    const turn=(variant||f.aspect>=.77)?.843:.588
    glance(a,b.forage,follow(t+.086),turn*follow(t),variant?.747:1.076)
  }else if(b.engine&&a.name==='rabbit'){
    glance(a,b.engine.aim,b.engine.weight,.482*b.engine.weight,.711)
  }else if(f.ending!=null&&f.spark){
    const t=f.ending,lag=glanceOrder[a.name]
    const start=homeBeat.steps+lag,finish=homeBeat.arrive+lag*.361
    const follow=age=>hold(start,start+(a.neck?.827:.682),finish,finish+1.469,age)
    const eyes=follow(t+.108),head=follow(t)
    if(a.neck&&head){
      const dir=a.neck.worldToLocal(f.spark.clone())
      a.neck.rotation.y+=clamp(Math.atan2(dir.x,dir.z),-1.12,1.12)*head*.263
      a.neck.rotation.x+=clamp(-Math.asin(dir.normalize().y),-.823,.689)*head*.206
    }
    glance(a,f.spark,eyes,.831*head)
    if(a.ears)for(const [i,ear] of a.ears.entries())ear.rotation.y+=a.head.rotation.y*.152*follow(t-.077-.06*i)
  }else if(b.lid){
    glance(a,b.lid,a.name==='santa'?hold(1.839,2.236,3.583,3.994,f.action.t):0)
  }else if(a.name==='squirrel'&&f.story>=67.61&&f.story<70.868){
    const t=f.story
    const point=b.parcel.on(0,.108,0)
    point.lerp(actors.santa.head.getWorldPosition(v()),smooth(69.362,69.968,t))
    glance(a,point,hold(67.61,67.945,70.39,70.868,t))
  }else if(a.name==='squirrel'&&f.story>=31.112&&f.story<33.827){
    const t=f.story
    const point=a.arms[0].end.getWorldPosition(v()).lerp(a.arms[1].end.getWorldPosition(v()),.415)
    point.lerp(b.bow,smooth(31.612,32.492,t)*.682)
    glance(a,point,hold(31.112,31.376,33.433,33.827,t))
  }else if(b.catch&&a.name==='squirrel'){
    glance(a,b.catch,hold(.891,1.258,2.668,2.947,f.action.t))
  }
}

function quiet(actor,f,n,id) {
  const {clock,seed=0,blink,hover,action,story,gift,ending,reduced}=f
  const offset=fract(Math.sin(Number(seed)*.297+17.61*n)*13578.248)
  // 错开五位演员的待机窗口。周期保持十秒左右，每轮稍微挪动起点。
  const period=10.52
  const beat=clock/period-.2*n-.029*offset
  const idleTime=fract(beat)*period-.21*Math.cos(Math.floor(beat)*2.67+n*2.147)
  const pause=story!=null||action||gift||ending!=null||f.wish>=0||reduced
  f.idle=pause?0:hold(.243,.843,1.267,1.943,idleTime)
  const hoverId=typeof hover==='string'?hover:hover?.id
  f.look=hoverId===id&&story==null?clamp(hover?.strength??1):0
  const speed=(2.163+1.873*offset)
  const automatic=hold(0,.066,.094,.189,fract(clock/speed+.31*n)*speed)
  const response=blink?.id===id?hold(0,.079,.133,.25,blink.t):blink===id?1:0
  const posing=gift?.id==='camera'&&gift.action==='shutter'?hold(.107,.368,.917,1.179,gift.elapsed):0
  const wink=id==='santa'&&action?.id==='santa'&&action.variant===2&&action.box?hold(4.428,4.709,5.122,5.308,action.t):0
  const spontaneous=blink?.id===id?1-hold(0,.045,.25,.29,blink.t):1
  const shut=Math.max(automatic*(1-wink)*spontaneous,response)*(1-posing)
  actor.blink.set(shut,shut)
  f.response=response
}

export function makeCast(scene,mats,plan) {
  const root=group(scene)
  const actors={
    deer:makeDeer(root),santa:makeSanta(root),
    rabbit:makeCritter(root,true),squirrel:makeCritter(root,false),robin:makeRobin(root),
  }
  const entries=Object.entries(actors)
  const grounding=makeGrounding(root)
  const bench=makeWorkbench(root,plan,actors)
  const weather=makeWeather(root)
  const pressure=makePressure(plan)
  const mirror=makeMirror(root,actors.squirrel,plan.ornaments[20])
  function update(frame) {
    const f={...frame,clock:frame.story??frame.time??0,look:0,idle:0}
    const b=stage(plan,f)
    if(b.perchStep&&b.squirrel.distanceToSquared(b.perchStep.position)>.000001)b.perchStep=null
    const {story}=f
    const mature=story==null||story<5
    let n=0
    for(const [id,a] of entries) {
      n++
      a.root.visible=mature||story>=calls[id]
      if(!a.root.visible)continue
      a.reset()
      a.root.position.copy(b[id])
      a.root.rotation.set(0,b[id+'Yaw'],0,'YXZ')
      if(id==='squirrel'&&b.swap) {
        const shoulder=actors.santa.body.localToWorld(v(.354,.626,.098))
        a.root.position.lerp(shoulder,smooth(.747,.981,b.swap))
      }
      quiet(a,f,n,id)
      choreography[id](a,f,b,actors.deer)
      if(a.ears&&f.response)a.ears[0].rotateZ(.171*f.response)
      watch(a,f,b,actors)
      a.update(f.eye,f.quality,f.look)
    }
    mirror.enable(f.action?.id==='squirrel'&&!f.reduced?f.action.t:-1)
    pressure(f,actors)
    bench.update(f,b,actors)
    const marks=grounding.update(f,b,actors)
    weather.update(f,b,actors,marks)
    return b
  }
  update({time:0,story:null,aspect:16/9})
  // 回应镜头需要当帧姿势才能构图，定机位后只重判细节层，不重复跑动作和接触。
  function details(eye,quality,other) {
    for(const [,a]of entries)if(a.root.visible)a.details(eye,quality,other)
  }
  return {root,actors,bench,update,details,reflect:mirror.align}
}
