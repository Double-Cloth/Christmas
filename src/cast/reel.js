import { Quaternion } from 'three'
import { mix, smooth, up } from '../shared.js'
import { snowSampler } from '../clearing.js'
import { braceStep } from './hoist.js'
import { along, ground, hopRoute, path } from './track.js'

// 轴向送线，木盘两侧由橇架支撑。小铜柄的半径与第一幕提篮相同。
export const sled={yaw:-.131,rail:.118,height:.226,reach:.213,grip:.033,side:.106,radius:.0113}
export function axleAt(t) {
  const p=path(t,[33.42,-2.154,0,2.412],[34.74,-1.19,0,2.763],[36.37,-.362,0,3.176],
    [39.081,-.151,0,3.081],[40,-.034,0,2.793])
  if(t>39.243) {
    const rest=path(t,[39.243,-.124,0,3.042],[39.437,.107,0,2.669],[39.756,.031,0,1.143],
      [39.978,-.054,0,.55035])
    p.lerp(rest,smooth(39.243,39.371,t))
  }
  return ground(p.x,p.z)
}

const snowHeight=snowSampler()
export function runners(spool,weight,yaw=sled.yaw) {
  const {rail,height}=sled
  const center=spool.clone()
  if(!weight){
    center.y-=.231
    return {center,tracks:[{angle:0,drop:-height},{angle:0,drop:-height}]}
  }
  const tracks=[-rail,rail].map(z=>{
    const snow=x=>{
      const p=along(spool,yaw,x,0,z)
      return snowHeight(p.x,p.z)
    }
    // 两片弯橇各取一条纵坡，向下压入粉雪，留出两侧不同的悬架行程。
    const grade=(snow(.162)-snow(-.162))/.324
    let support=-Infinity
    for(let i=-4;i<=4;i++){
      const x=i*.044
      support=Math.max(support,snow(x)-grade*x)
    }
    return {angle:Math.atan(grade),support}
  })
  const at=(tracks[0].support+tracks[1].support)*.5
  center.y=mix(spool.y-.231,at+height+.011,weight)
  for(const q of tracks)q.drop=q.support-at-height
  return {center,tracks}
}

const heading=Math.PI*.5+sled.yaw
function station(t) {
  const p=along(axleAt(t),sled.yaw,-.534,0,.007)
  return ground(p.x,p.z)
}
const approach=[
  [31.247,31.574,ground(-2.772,2.901),1.867,.083],
  [31.741,32.087,ground(-2.633,2.596),2.373,.103],
  [32.652,32.919,station(33.493),heading,.062],
]
// 橇在每次落脚后还往前滑一小段。用下一次蹬地的中点回算脚印，肘关节接住余量。
const pace=[
  [33.476,33.708],[33.781,33.999],[34.065,34.265],[34.324,34.522],[34.581,34.798],
  [34.863,35.081],[35.15,35.373],[35.447,35.682],[35.769,36.004],[36.176,36.432],
  [36.987,37.201],[37.864,38.085],
]
const steps=[...approach,...pace.map(([start,end],i)=>{
  const next=pace[i+1]?.[0]??38.633
  return [start,end,station((end+next)*.5),heading,i<10?.029:.021]
}),
  [38.807,39.055,ground(-1.341,2.99),.176,.132],
  [39.114,39.379,ground(-2.216,2.398),-.177,.146],
  [39.436,39.706,braceStep(39.84).at,1.318,.127,-.137,-.246],
]

export function escort(t,exit) {
  if(t>=30.72&&t<39.84)return hopRoute(t,exit,.965,steps)
}

export function pushHandle(reel,side) {
  const {reach,grip,side:width}=sled
  return along(reel.center,reel.yaw,-reach,grip,-side*width)
}

export function pressHandle(arm,weight) {
  const wrist=arm.end
  const q=wrist.parent.getWorldQuaternion(new Quaternion()).invert()
  q.multiply(new Quaternion().setFromAxisAngle(up,heading))
  wrist.quaternion.slerp(q,weight)
}
