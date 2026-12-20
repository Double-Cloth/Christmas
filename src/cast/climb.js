import { clamp, mix, polar, smooth, uniforms, v } from '../shared.js'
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
  red:rest(1.9988,3.322,1.878,3.659,.027),
  ice1:rest(.843,4.658,2.318,2.638),
  ice2:rest(.472,5.516,2.104,3.654),
  ice3:rest(-.028,6.317,1.647,4.163),
  ice:rest(-.37,6.971,1.148,4.53,.021),
  down1:rest(-.92,5.312,1.841,4.892),
  down2:rest(-2.103,3.622,2.917,4.658),
  down3:rest(-1.795,1.823,2.162,4.972),
  ground:{at:ground(-1.741,3.259),yaw:4.93,sag:0},
  landing:rest(-.963,2.57,2.313,4.712,.018),
  home:rest(1.94,1.7,2.67,5.731,.018),
  mirror:rest(1.049,1.594,2.9,2.033,.019),
  step1:rest(-.128,3.436,2.894,2.629),
  step2:rest(1.076,4.153,2.932,2.332),
  star1:rest(2.111,5.069,2.026,2.211),
  star2:rest(1.706,5.718,1.912,2.278),
  star3:rest(1.37,6.735,1.55,2.362),
  star4:rest(.988,7.297,1.5,2.216),
  star5:rest(.79,7.92,1.172,2.539),
  star6:rest(.312,8.451,.882,3.69),
  crown:rest(.207,8.814,.185,3.976,.016),
  return1:rest(2.385,2.539,2.358,5.319),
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
  [39.643,40.013,'down1',.549],[40.073,40.439,'down2',.571,.126,.205],
  [40.501,40.86,'down3',.593,.434,.423],[40.919,41.284,'ground',.611,0,.144],
]

// 从冰晶枝向下的四次落脚。足尖先找着力面，身体约晚两帧压膝，下一蹬再回正。
const descents=route.filter(([,,id])=>id.startsWith('down')||id==='ground')
export function descentSeat(t) {
  if(t<descents[0][1]-.107||t>descents.at(-1)[1]+.162)return 0
  for(const [,land,id]of descents){
    const d=t-land
    if(d<-.107||d>.162)continue
    return .039*hold(-.107,-.009,-.006,.034,d)
      -(id==='ground'?.029:.023)*hold(.001,.043,.05,id==='ground'?.162:.122,d)
  }
  return 0
}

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

// 木梢向外上挑。挂环先越过枝尖，再沿木梢落入分叉，细吊杆长短固定。
export const hookScale=.241,hookDrop=.0011

// 待挂的红球搁在叉枝外侧的托圈中。承重和空枝只相差脚下的挠度。
export const ballNest=(weight=0)=>along(loaded('red',weight),forks.red.yaw,.034,.181,.303)

// 与树皮顶点取同一处风偏。入环后两端一起动，避免侧风把木梢拉出环孔。
export function hookWind({anchor:{x,y,z}}) {
  const wind=uniforms.uWind.value*.39*smooth(.18,1.81,Math.hypot(x,z))
  return v(1,.3,-.35).multiplyScalar(wind*(.65+.35*Math.sin(z*2+y*3.7+uniforms.uTime.value*1.9-x*.53)))
}

function hangByHand(item,center,grip,offset) {
  const span=item.drop-item.radius*1.414-hookDrop-.093*hookScale
  center.copy(grip)
  center.y+=span-Math.sqrt(span*span-offset*offset)
  return grip.clone().add(polar(offset,item.angle,item.drop-hookDrop))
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
  if(t>=35.45&&t<36.95){
    const item=plan.ornaments[14]
    const pass=hold(35.934,36.411,36.651,36.95,t)
    const high=hold(36.379,36.623,36.651,36.95,t)
    const grip=ballNest(stage.loads.red)
    grip.y+=.071*smooth(35.613,35.816,t)
    const p=item.point.clone().add(polar(.116*pass,item.angle,.1096*high-.074*(1-smooth(36.27,36.625,t))))
    grip.lerp(p,smooth(35.667,35.965,t))
    grip.addScaledVector(hookWind(item),smooth(36.118,36.421,t))
    work.redLoop=hangByHand(item,work.red,grip,.109*pass)
  }else if(t>=36.95&&t<37.16)work.red.add(hookWind(plan.ornaments[14]))
  if(t>=37.65&&t<39.35){
    const p=along(position,yaw,.024*stage.air,mix(.29,.323,stage.air),.305)
    work.ice.copy(p.lerp(plan.ornaments[4].point,smooth(39.162,39.35,t)))
  }
  return stage
}

// 与牵线飞行分开的逐枝起落。松鼠在五处驻足引导套筒，其余时间由知更鸟承重。
const ascent=[
  [47.836,48.087,'step1',.293,-.052,.467],[48.131,48.386,'step2',.247,.058,.117],
  [48.431,48.713,'star1',.302,.157,.117],
  [48.923,49.124,'star2',.243,.123,.241],[49.285,49.536,'star3',.331,.174,.149],
  [49.795,50.012,'star4',.201,.191,.157],[50.036,50.223,'star5',.194,.214,.225],
  [50.415,50.654,'star6',.187,.253,.095],[50.719,51.018,'crown',.151,.088,.088],
  [52.067,52.419,'star6',.215,.171,.294],[54.901,55.283,'star5',.203,.212,.115],
  [55.378,55.706,'star4',.219,.225,.284],[55.775,56.143,'star3',.216,.143,.193],
  [56.228,56.591,'star2',.34,.081,.297],[56.646,56.961,'star1',.261,.196,.228],
  [57.06,57.441,'red',.51,.436,.124],[57.527,57.844,'return1',.344,.286,.259],
  [57.904,58.21,'home',.318,.117,.514],
]
export const climbCrown=t=>transfer(t,'landing',ascent)
