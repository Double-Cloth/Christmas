import { clamp, group, smooth, v } from '../shared.js'
import { makeCritter, makeRobin } from './critters.js'
import { makeDeer } from './deer.js'
import { makeSanta } from './santa.js'
import { stage } from './staging.js'
import { animateRabbit, animateRobin, animateSquirrel } from './animals.js'
import { animateDeer, animateSanta } from './riders.js'
import { arc, hold } from './blocking.js'
import { forks, station } from './climb.js'
import { makeGrounding } from './grounding.js'
import { makeWorkbench } from './workbench.js'
import { makeWeather } from './weather.js'
import { makeMirror } from './sculpt.js'
import { makePressure } from './pressure.js'

const calls={deer:53.051,santa:53.051,rabbit:6.367,squirrel:29.013,robin:33.139}
const choreography={deer:animateDeer,santa:animateSanta,rabbit:animateRabbit,squirrel:animateSquirrel,robin:animateRobin}
const fract=f=>f-Math.floor(f)

function followEnding(a,f) {
  if(!f.spark||f.ending==null)return
  const w=hold(.216,1.083,6.359,7.891,f.ending)
  if(!w)return
  const spot=a.head.parent.worldToLocal(f.spark.clone()).sub(a.head.position)
  const yaw=clamp(Math.atan2(spot.x,spot.z),-1.134,1.134)
  const pitch=clamp(Math.atan2(-spot.y,Math.hypot(spot.x,spot.z)),-.841,.671)
  a.head.rotation.y+=(yaw-a.head.rotation.y)*w*.832
  a.head.rotation.x+=(pitch-a.head.rotation.x)*w*.83
  if(a.neck) {
    a.neck.rotation.y+=.27*yaw*w
    a.neck.rotation.x+=.23*pitch*w
  }
  if(a.ears)for(const [i,ear] of a.ears.entries())ear.rotation.y+=yaw*.16*w*(i?.947:.813)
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
  const automatic=arc(0,.18,fract(clock/speed+.31*n)*speed)
  const response=blink?.id===id?arc(0,.25,blink.t):blink===id?1:0
  const shut=Math.max(automatic,response)
  for(const eye of actor.eyes)eye.scale.y=1-.946*shut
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
    if(f.action?.id==='squirrel'&&b.squirrel.distanceToSquared(forks.mirror.at)<.000001)b.perchStep=station('mirror')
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
      if(id==='robin'&&b.perch) {
        const twig=actors.deer.head.localToWorld(v(.319,.445,-.162))
        a.root.position.lerp(twig,smooth(.446,.982,b.perch))
      }
      if(id==='squirrel'&&b.swap) {
        const shoulder=actors.santa.body.localToWorld(v(.354,.626,.098))
        a.root.position.lerp(shoulder,smooth(.747,.981,b.swap))
      }
      quiet(a,f,n,id)
      choreography[id](a,f,b,actors.deer)
      if(a.ears&&f.response)a.ears[0].rotateZ(.171*f.response)
      followEnding(a,f)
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
  return {root,actors,bench,update,reflect:mirror.align}
}
