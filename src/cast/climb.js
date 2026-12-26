import { clamp, mix, polar, smooth, uniforms, v } from '../shared.js'
import { along, arc, ground, hold } from './track.js'

// 坐标指双脚之间、枝杈完全承重后的高度。左右小枝沿前掌伸出，脚掌与木料共用中心线。
const rest=(x,y,z,yaw,sag=.024)=>({at:v(x,y,z),yaw,sag})
export const forks={
  low:rest(1.233,2.632,3.008,2.185),
  climb1:rest(1.418,3.014,2.876,2.347),
  climb2:rest(1.594,3.398,2.704,2.536),
  climb3:rest(1.647,3.786,2.501,2.974),
  climb4:rest(1.807,4.173,2.282,3.209),
  climb5:rest(1.69,4.568,2.112,3.704),
  bow:rest(1.521,4.951,2.083,4.11,.031),
  red3:rest(1.991,3.796,2.5,3.366),
  red:rest(1.9988,3.322,1.878,3.659,.027),
  rebound:rest(2.222,3.764,2.867,4.394),
  ice1:rest(.819,4.658,2.611,4.784),
  ice2:rest(.472,5.516,2.104,4.726),
  ice3:rest(.073,6.317,1.883,4.59),
  ice:rest(-.368,6.971,1.244,4.246,.021),
  down1:rest(-.92,5.312,1.841,4.892),
  down2:rest(-2.103,3.622,2.917,4.658),
  down3:rest(-1.693,1.823,2.332,5.148),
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
export const ladderHold={width:.196,back:-.084,below:-.021,radius:.022,palm:.027}
export const gripAt=id=>id.startsWith('climb')||id==='bow'?ladderHold:handhold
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
  [33.827,34.209,'climb5'],[34.241,34.601,'climb4'],[34.636,34.987,'red3'],[35.021,35.461,'red',.155,.387,.234],
  [37.16,37.337,'rebound',.197,.311,.067],[37.387,37.61,'ice1',.264,.019,.134],[37.853,38.237,'ice2',.293,0,.116],
  [38.344,38.713,'ice3',.275,0,.391],[38.815,39.157,'ice',.249],
  [39.643,40.013,'down1',.549,.089,.279],[40.073,40.439,'down2',.571,.126,.205],
  [40.501,40.86,'down3',.593,.434,.423],[40.919,41.284,'ground',.611,0,.144],
]

// 从冰晶枝向下的四次落脚。足尖先找着力面，身体约晚两帧压膝，下一蹬再回正。
const descents=route.filter(([,,id])=>id.startsWith('down')||id==='ground')
export function descentSeat(t) {
  // 接力的一蹬很短，掌面先落稳，两次换重都留出屈膝的时间。
  if(t>=37.07&&t<39.39){
    return -.018*arc(37.07,37.16,t)-.027*arc(37.337,37.387,t)
      -.023*arc(37.61,37.725,t)-.017*arc(37.755,37.853,t)
      -.027*arc(38.237,38.344,t)-.027*arc(38.713,38.815,t)-.017*arc(39.157,39.284,t)
  }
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
    const travel=height?f:smooth(.307,.737,f)
    const a=height?1-smooth(0,.244,f):1-smooth(.368,.754,f)
    const b=height?smooth(.903,1,f):smooth(.189,.617,f)
    const loads={[from]:a,[to]:b}
    const startPoint=loaded(from,a),finish=loaded(to,b)
    const position=startPoint.clone().lerp(finish,travel)
    const angle=forks[from].yaw,turn=forks[to].yaw-angle
    const yaw=angle+Math.atan2(Math.sin(turn),Math.cos(turn))*(height?smooth(.066,.881,f):smooth(.018,.663,f))
    const limb=to
    const air=height?swing:0
    position.x+=air*dx
    position.z+=air*dz
    position.y=height?position.y+air*height:mix(startPoint.y,finish.y,smooth(.162,.775,f))
    const grip=height?null:loaded(limb,loads[limb])
    if(grip){
      const cross=v(Math.cos(forks[to].yaw),0,-Math.sin(forks[to].yaw))
      position.addScaledVector(cross,-.681*hold(.027,.389,.547,.817,f)*position.clone().sub(grip).dot(cross))
    }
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

// 铜托的中心与两掌合拢时的晶心共轴。上孔中心在 2.96，吊杆接到环顶。
export const iceSeat=(weight=0)=>along(loaded('ice1',weight),forks.ice1.yaw,0,.294,.328)
export const crystalTop=3.053

function hangByHand(item,center,grip,offset) {
  const top=item.type==='ice'?crystalTop:1.414
  const span=item.drop-item.radius*top-hookDrop-.093*hookScale
  center.copy(grip)
  center.y+=span-Math.sqrt(span*span-offset*offset)
  return grip.clone().add(polar(offset,item.angle,item.drop-hookDrop))
}

// 绒带从肩卷抽出，先由左掌交给右掌，再从铜环后折回。两端错半拍张开。
export const pinRoll=.626
export const lacePin=v(-.011,.081,.153).applyAxisAngle(v(1,0,0),pinRoll)
export const bowBeat={feed:31.16,catch:31.628,lock:32.288,pull:32.844,release:33.409}

// 同一结芯供绒面和穿过芯孔的两股带耳定位。扣住铜环后随木梢一起受风。
export function silk(item,point,t) {
  const width=.294*smooth(bowBeat.feed,31.693,t)+.706*smooth(31.738,32.846,t)
  const tilt=.22*(1-smooth(31.77,33.13,t))*Math.sin(t*10)
  const tight=.62+.38*smooth(32.16,32.89,t)
  const center=point.clone().addScaledVector(hookWind(item),smooth(31.759,31.961,t))
  return {width,tilt,tight,center}
}

export function lace(t,i) {
  const side=i*2-1
  const tie=hold(31.112+.064*i,31.339+.102*i,bowBeat.release+.048*i,33.782+.042*i,t)
  const pick=1-smooth(31.316,31.621,t)
  const fold=hold(31.602,31.931,32.259,32.571,t-.053*i)
  const pull=hold(bowBeat.lock,bowBeat.pull,32.909,33.354,t-.029*i)
  const press=hold(33.013,33.351,33.436,33.648,t-.022*i)
  const turn=hold(31.52,31.774,32.353,32.625,t)
  const twist=arc(31.761,32.393,t-.054*i)
  const face=i?0:(.841+.214*press)*hold(31.798,32.389,33.578,33.776,t)
  const x=side*(.073+.067*pull-.014*fold)+pick*(i?.014:-.078)-.019*press+.011*twist
  const y=.268-.017*side+.045*fold*side-.026*pull+(i?.008:-.017)*press-.021*pick
  const z=.203+.02*fold-.047*pull+(i?.016:-.017)*press-pick*(i?.033:.074)-.012*twist
  return {tie,x,y,z,tilt:.134*side+.19*fold-.071*pull+.209*twist,turn:side*(.214+.29*turn)-.214*press+face}
}

export function climb(t,work,plan) {
  const stage=transfer(t,'low',route)
  const {position,yaw}=stage
  if(t>=bowBeat.feed&&t<bowBeat.release){
    const feed=smooth(bowBeat.feed,31.321,t)
    const throwOut=smooth(31.314,31.49,t)
    const cast=smooth(31.428,31.961,t)
    const p=along(position,yaw,-.249+.087*feed+.06*throwOut-.016*arc(31.223,31.331,t),
      .283-.034*feed+.055*throwOut-.113*arc(31.423,31.932,t),-.052+.249*feed+.12*throwOut)
    work.bow.lerp(p,1-cast)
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
  if(t>=37.55&&t<39.35){
    const item=plan.ornaments[4]
    // 七棱冰晶从叉枝上的铜托中提起。沿途两掌和晶面一起转，末跳前把铜环举过梢尖。
    const ready=smooth(37.747,37.876,t)
    const pass=hold(38.741,39.085,39.168,39.35,t)
    const grip=iceSeat(stage.loads.ice1)
    grip.lerp(along(position,yaw,0,.333+.027*stage.air,.331),ready)
    grip.lerp(item.point.clone().add(polar(.073*pass,item.angle,.1096*pass)),smooth(39.061,39.156,t))
    grip.addScaledVector(hookWind(item),smooth(38.989,39.163,t))
    work.iceTurn=mix(forks.ice1.yaw,yaw,ready)-forks.ice.yaw
    work.iceLoop=hangByHand(item,work.ice,grip,.152*pass)
  }else if(t>=39.35&&t<39.647)work.ice.add(hookWind(plan.ornaments[4]))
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
