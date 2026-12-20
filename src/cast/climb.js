import { clamp, mix, smooth, v } from '../shared.js'
import { along, arc, ground, hold } from './track.js'

// 坐标指双脚之间、枝杈完全承重后的高度。左右小枝沿前掌伸出，脚掌与木料共用中心线。
const rest=(x,y,z,yaw,sag=.024)=>({at:v(x,y,z),yaw,sag})
export const forks={
  low:rest(1.233,2.632,3.008,2.185),
  climb1:rest(1.418,3.014,2.876,2.347),
  climb2:rest(1.594,3.398,2.704,2.536),
  climb3:rest(1.721,3.786,2.515,2.697),
  climb4:rest(1.798,4.173,2.305,3.242),
  climb5:rest(1.712,4.568,2.112,4.081),
  bow:rest(1.521,4.951,2.083,4.11,.031),
  red3:rest(1.912,3.796,2.52,3.658),
  red:rest(2.108,3.322,1.777,4.125,.027),
  ice1:rest(.843,4.658,2.318,2.638),
  ice2:rest(.472,5.516,2.104,3.654),
  ice3:rest(-.028,6.317,1.647,4.163),
  ice:rest(-.37,6.971,1.148,4.53,.021),
  down1:rest(-.92,5.312,1.841,4.892),
  down2:rest(-1.248,3.622,2.386,4.658),
  down3:rest(-1.512,1.823,2.834,4.813),
  ground:{at:ground(-1.741,3.259),yaw:4.93,sag:0},
  landing:rest(-.963,2.572,2.383,4.712,.018),
  home:rest(1.94,1.7,2.67,5.731,.018),
  mirror:rest(1.049,1.594,2.9,2.033,.019),
}
export const perchWidth=.067, perchRadius=.032
export const handhold={back:-.077,below:-.041,radius:.023,palm:.027}
export const loaded=(id,weight=1)=>{
  const {at,sag}=forks[id]
  const p=at.clone()
  p.y+=sag*(1-weight)
  return p
}

// [脱离上一枝、落到此枝、枝名、短跳高度]。没有跳高的区间先抓上方树杈再交换后脚。
const route=[
  [29.014,29.338,'climb1'],[29.359,29.669,'climb2'],[29.684,30.007,'climb3'],
  [30.034,30.353,'climb4'],[30.386,30.708,'climb5'],[30.747,31.112,'bow'],
  [33.827,34.209,'climb5'],[34.241,34.601,'climb4'],[34.636,34.987,'red3'],[35.021,35.461,'red',.155,.292,.234],
  [37.16,37.61,'ice1',.417,.783,.717],[37.853,38.237,'ice2',.293,0,.116],
  [38.344,38.713,'ice3',.275],[38.815,39.157,'ice',.249],
  [39.643,40.013,'down1',.549],[40.073,40.439,'down2',.571,0,.091],
  [40.501,40.86,'down3',.593,0,.147],[40.919,41.284,'ground',.611,0,.144],
]

export function station(id) {
  const position=loaded(id),yaw=forks[id].yaw
  return {position,yaw,from:id,to:id,loads:{[id]:1},step:0,air:0,travel:0}
}

export function transfer(t,first,steps) {
  let from=first
  for(const [start,end,destination,height,dx=0,dz=0] of steps){
    let to=destination
    if(t<start)break
    if(t>=end){from=to;continue}
    const descending=forks[to].at.y<forks[from].at.y
    if(descending&&!height)[from,to]=[to,from]
    const age=clamp((t-start)/(end-start))
    const f=descending&&!height?1-age:age
    const swing=height?arc(start,end,t):0
    const travel=height?f:smooth(.396,.746,f)
    const a=height?1-smooth(0,.244,f):1-smooth(.368,.754,f)
    const b=height?smooth(.903,1,f):smooth(.189,.617,f)
    const loads={[from]:a,[to]:b}
    const startPoint=loaded(from,a),finish=loaded(to,b)
    const position=startPoint.clone().lerp(finish,travel)
    const angle=forks[from].yaw,turn=forks[to].yaw-angle
    const yaw=angle+Math.atan2(Math.sin(turn),Math.cos(turn))*smooth(.066,.881,f)
    const limb=to
    const air=height?swing:0
    position.x+=air*(to==='ice1'?mix(dx,-.176,f):dx)
    position.z+=air*dz
    position.y=height?position.y+air*height:mix(startPoint.y,finish.y,smooth(.214,.804,f))
    const grip=height?null:loaded(limb,loads[limb])
    return {position,yaw,from,to,loads,step:f,travel,air,grip,limb,descending}
  }
  return station(from)
}

export function climb(t,work,plan) {
  const stage=transfer(t,'low',route)
  const {position,yaw}=stage
  // 绒带由盘绕、绕头、拉平逐步固定到枝杈，重心保持在同一个叉枝上。
  if(t>=31.16&&t<33.409){
    const pull=arc(31.24,32.43,t)
    const open=smooth(31.16,31.61,t)
    work.bow.copy(along(position,yaw,.029*Math.sin(7.9*t),.281+.047*pull,.234+.064*open))
    work.bow.z-=.122*open
    work.bow.lerp(plan.ornaments[3].point,smooth(32.336,33.409,t))
  }
  if(t>=35.6&&t<36.95){
    const seat=hold(36.229,36.708,36.761,36.95,t)
    const p=along(position,yaw,.036*(1-smooth(35.63,36.461,t)),.273+.068*seat,.288+.021*seat)
    work.red.copy(p.lerp(plan.ornaments[14].point,smooth(36.744,36.95,t)))
  }
  if(t>=37.65&&t<39.35){
    const p=along(position,yaw,.024*stage.air,mix(.29,.323,stage.air),.305)
    work.ice.copy(p.lerp(plan.ornaments[4].point,smooth(39.162,39.35,t)))
  }
  return stage
}
