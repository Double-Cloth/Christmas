import { clamp, mix, polar, smooth, TAU, v } from '../shared.js'
import { gifts, span } from '../layout.js'
import { climb, climbCrown, forks, station } from './climb.js'
import { hoist, offerBall, socketArm } from './hoist.js'
import { axleAt, escort, runners, sled } from './reel.js'
import { guideStar } from './star.js'
import { portage, uncover } from './carry.js'
import { basketAt, drawBasket, inCup, pickup } from './tow.js'
import { greenAt, receive } from './receive.js'
import { landTime } from '../wrapping.js'
import { boughs } from './perch.js'
import { along, arc, ground, hold, hopRoute, path, pose } from './track.js'

export { along, arc, ground, hold, path, pose }
const onSnow=p=>ground(p.x,p.z,p.y)
export const GOLD=22, RED=14, ICE=4
export const globeShift=-.82
export const globeOffset=t=>globeShift*hold(40.13,41.679,45.646,47.455,t)

// 篮子右沿的活页向下铺成踏板。两副剪叉的杆长不变，滑销只沿上下导槽平移。
export const liftFrame={
  pivot:v(.358,.429,.021),length:.452,depth:.556,thick:.036,
  beam:.427,rail:.243,base:.273,bracket:.056,rise:.584,
}
export const goldBeat={jump:26.2,land:26.63,hook:28.03,depart:28.525,snow:28.945}
export function goldLoad(t) {
  const dt=t-goldBeat.hook
  return dt<=0||dt>=1.37?0:.051*hold(0,.083,1.13,1.37,dt)*Math.cos(11.8*dt)*Math.exp(-4.2*dt)
}
// 落到剪叉杆的前方。击掌时一直留在这一双足印，等木篮从身后驶过。
const landingSite=v(-2.764,0,3.176)
function liftBasket(t,basket,site,rabbit,yaw,gold) {
  const {jump,land,hook,depart,snow}=goldBeat
  const {pivot,thick,rise}=liftFrame
  // 翻板先立回右侧让出雪兔的退路，木篮驶过身后再沿原铰页放下，盖住篮口。
  const unfold=hold(25.897,26.196,29.215,29.65,t)+smooth(30.614,31.211,t)
  const lift=hold(26.826,27.491,28.245,28.51,t)
  const toe=hold(27.494,27.762,28.073,28.231,t)
  const landing=arc(land,land+.186,t)
  const hinge=pivot.clone().add(basket)
  hinge.y+=rise*lift-.008*landing
  const top=hinge.y+thick*.5
  const angle=1.998
  const standing=along(hinge,0,-.227,thick*.5,-.064)
  const recoil=ground(-3.223,2.591)
  const exit=onSnow(landingSite)
  const step=smooth(25.575,25.967,t)
  const on=arc(jump,land,t)
  const off=arc(depart,snow,t)
  const approach=smooth(25.127,25.55,t)
  const away=1-smooth(29.421,29.765,t)
  const prep=pickup.clone().lerp(recoil,step)
  const p=prep.clone().lerp(standing,smooth(jump,land,t))
  p.lerp(exit,smooth(depart,snow,t))
  p.y+=on*.313+off*.243
  const facing=pose(t,[25.55,1.637],[26.036,1.771],[26.613,angle],[28.536,angle],[28.945,.965],[29.38,.722])
  rabbit.lerp(p,approach*away)
  yaw=mix(yaw,facing,approach*away)
  const handle=hold(25.55,25.854,27.417,27.491,t)
  const hoop=hold(27.491,27.706,27.804,hook,t)
  const grip=along(rabbit,yaw,0,.405+.041*on-.038*landing,.37)
  // 枝尖向外挑出 .195、高 .095。环从下方绕到尖外，再顺着上翘的木梢滑回分叉处。
  // 球心比挂环靠内，按绳长的竖直投影抬球，不把吊绳当成可以拉长的皮筋。
  const line=site.drop-1.334*site.radius
  const offset=.119*hoop
  const drop=Math.sqrt(line*line-offset*offset)
  const height=.1091*hoop-.086*(1-smooth(27.674,27.795,t))+line-drop
  const carried=site.point.clone().add(polar(.105*hoop,site.angle,height))
  if(t>=25.55) {
    gold.copy(carried)
    if(t<25.854)gold.copy(inCup(25.55,basket))
    gold.lerp(grip,handle)
    gold.y+=.05*arc(25.55,25.854,t)
  }
  const ring=gold.clone().add(polar(offset,site.angle,drop+site.radius*1.334))
  return {hinge,unfold,lift,toe,landing,standing,top,angle,ring,yaw,on,off,step,exit,prep}
}

// 鹿蹄的支撑相和蹄印共用同一条路线。保持前进方向平滑，最后两步收短。
export function deerRoute(t,aspect=16/9) {
  if(aspect<.77&&t>74.04) {
    const p=path(t,[74.04,3.97,0,1.64],[74.882,3.67,0,-1.445],[75.779,1.243,0,-3.649],
      [76.498,-1.664,0,-3.285],[77.152,-3.251,0,-.591],[77.821,-2.972,0,1.728])
    const yaw=pose(t,[74.04,-1.436],[74.598,-2.981],[75.422,-2.068],
      [76.133,-1.481],[76.831,-.74],[77.424,.148],[77.821,.045])
    return {p:onSnow(p),yaw}
  }
  const p=path(t,[53.1,17.9,0,-15.2],[55.65,15.26,0,-9.1],[57.55,11.44,0,-3.76],
    [59.32,6.42,0,.29],[60.73,4.57,0,1.24],[65,4.57,0,1.24],
    [69.8,4.08,0,1.32],[71,3.59,0,1.86],[72.39,3.46,0,2.1],
    [73.1,3.46,0,2.1],[74.04,3.97,0,1.64],[76.2,4.81,0,.68])
  const yaw=pose(t,[53,-.27],[55.4,-.482],[57.65,-.736],[59,-.987],
    [60.8,-1.23],[66,-.95],[69.9,-.79],[72.32,-1.655],[73.3,-1.655],[75.72,-.973])
  return {p:onSnow(p),yaw}
}

function parcels(t) {
  // 位置指盒底中心。盒身长宽与旋转在交接中保持不变。
  const [,i,r]=gifts
  const green=greenAt(t)
  const ivory=path(t,[67.15,.746,.182,3.879],[67.361,.751,.692,3.889],[67.692,.829,1.026,3.919],
    [68.094,1.062,.706,3.707],[68.46,1.168,.411,3.386],[68.91,1.34,.169,2.251],[69.36,1.39,-.035,1.201],[69.63,i.x,-.154,i.z],[69.84,i.x,-.137,i.z])
  const red=path(t,[70.55,1.641,.171,3.833],[70.769,1.659,.717,3.856],[70.997,1.737,1.196,3.833],
    [71.368,1.984,.633,3.381],[71.86,2.284,.082,2.033],[72.12,r.x,-.149,r.z],[72.24,r.x,-.137,r.z],
    [72.74,r.x,-.137,r.z],[73.13,r.x-.064,-.137,r.z+.109],[73.35,r.x-.064,-.137,r.z+.109],
    [73.85,r.x,-.137,r.z])
  return [green,ivory,red]
}

// 把手和后脚落在缎带以外的右前角。先抓住正在上升的盒沿，尾巴压低时再收腿上板。
export const parcelBeat={leave:66.515,catch:67.283,stand:67.567,clear:67.657,back:70.438,land:71.856}
function boardParcel(t,box) {
  const {leave,catch:grip,stand,clear,back,land}=parcelBeat
  const {at,yaw}=forks.home
  const lid=gifts[1],height=lid.h+.071
  const face=lid.yaw+TAU-Math.PI*.5
  const on=(x,y,z)=>along(box,lid.yaw,x,height+y,z)
  const gripWeight=hold(grip-.142,grip,clear,clear+.157,t)
  let route
  if(t<grip){
    const p=along(parcels(grip)[1],lid.yaw,.783,height-.051,.294)
    route=hopRoute(t,at,yaw,[[leave,grip,p,face,.581,.167,.038,'edge']],'branch')
  }else if(t<stand){
    const shift=smooth(grip,stand,t),air=arc(grip,stand,t)
    const p=on(mix(.783,.489,shift),-.051*(1-shift)+.058*air,.294)
    const mark={at:p,yaw:face,kind:'edge'}
    route={from:mark,to:mark,position:p,yaw:face,travel:shift,air,press:0,gripping:true}
  }else{
    const origin=on(.489,0,.294)
    // 下方枝条伸到白盒正上方。先从侧边跳下雪地，再由松梢外侧向上攀回原来的木叉。
    route=hopRoute(t,origin,face,[
      [back,70.921,ground(2.337,2.396),TAU-.075,.134,.052,.083],
      [71.059,land,at,yaw,.622,.213,.209,'branch'],
    ],'lid')
    route.press=Math.max(route.press,.49*arc(stand,stand+.153,t))
    route.loads={home:smooth(land-.072,land,t)}
  }
  return {route,grip:gripWeight,narrow:hold(grip-.119,grip,back,back+.235,t),on}
}

function deliver(t,plan,basket) {
  const gold=inCup(t,basket)
  const red=plan.ornaments[RED].point.clone()
  const ice=plan.ornaments[ICE].point.clone()
  const globe=plan.ornaments[0].point.clone()
  const bow=plan.ornaments[3].point.clone()
  return {gold,red,ice,bow,globe,...guideStar(t)}
}

// 木轴的中圈引出一小截铜线。木橇顺着雪坡送线，芯筒按已经放出的线长旋转。
export const threadBeat={uncover:33.42,grasp:34.65,first:35.25,last:39.8,rest:40.125}
function bobbin(t,spool,wire,plan) {
  const yaw=mix(sled.yaw,Math.PI*.5,smooth(39.243,39.604,t)),slot=.06235
  const exposed=hold(threadBeat.uncover,33.683,39.923,40.138,t)
  const {center,tracks}=runners(spool,exposed,yaw)
  // 树脚斜坡的外片比轴心处低。压下最后一圈时让外侧木盘也落进同一层粉雪。
  center.y-=.026*smooth(40.041,threadBeat.rest,t)
  const tip=along(spool,yaw,slot,.193+mix(-.231,.17,exposed),.171)
  const lengths=plan.cord?.getLengths()
  const index=wire*((lengths?.length??1)-1),i=Math.floor(index)
  const reserve=plan.footSlack??0
  const paid=lengths?mix(lengths[i],lengths[i+1]??lengths[i],index-i)+reserve*smooth(39.295,40.016,t):0
  const scale=Math.sqrt(1-.555*(lengths?paid/(lengths.at(-1)+reserve):wire))
  const spin=2*paid/(.14*(1+scale))
  return {center,tip,yaw,slot,tracks,spin,scale,release}
}

// 把最急的两段分摊到整圈，给攀枝和扶星的枝杈预留完整的翼展。
function spiral(f) {
  const wire=f-Math.sin(TAU*f)/TAU*(.05+.45*Math.cos(Math.PI*f)**16)
  const q=wire*(.69+.31*wire),a=q*TAU*4.47
  const y=1.695+q*7.11+.074*Math.sin(a*1.32)
  const room=hold(.017,.17,.943,1,q)
  const bird=polar(span(y)+.964+.536*room,a,y)
  return {wire,bird,yaw:a+Math.PI*.5}
}

// 首尾两端都沿螺旋的切向飞行，避免接线时原地翻身、离开时朝向和位置跳变。
function tangent(f) {
  const {first,last}=threadBeat
  const step=f?-.00001:.00001
  const here=spiral(f),near=spiral(f+step)
  const k=1/(step*(last-first))
  const speed=near.bird.sub(here.bird).multiplyScalar(k)
  const turn=(near.yaw-here.yaw)*k
  const yaw=here.yaw-(f?5*TAU:0),at=f?last:first
  const path=[],face=[]
  for(const dt of [-.033,0,.033]){
    path.push([at+dt,...here.bird.clone().addScaledVector(speed,dt)])
    face.push([at+dt,yaw+turn*dt])
  }
  return {path,face}
}
const entry=tangent(0),exit=tangent(1),release=spiral(1).bird

function flight(t,starRig,spool,plan) {
  const {grasp,first,last}=threadBeat
  const trip=t>=first&&t<last?spiral((t-first)/(last-first)):null
  const wire=trip?.wire??(t<first?0:1)
  const reel=t<40.14?bobbin(t,spool,wire,plan):null
  let bird,yaw
  if(t<first){
    bird=path(t,[33.15,-10.924,5.085,-8.996],[33.962,-5.574,3.292,2.71],
      [34.268,-3.352,1.836,4.831],[34.475,-1.913,.839,3.748],[grasp,...reel.tip],
      [34.88,-.946,.967,3.641],[35.103,-.863,1.525,4.109],...entry.path)
    yaw=pose(t,[33.15,.214],[34.184,1.198],[34.497,2.501],[34.62,2.914],
      [34.929,.646],[35.114,1.245],...entry.face)
  }else if(trip){
    bird=trip.bird
    yaw=trip.yaw
  }else{
    const rest=(time,{at,yaw})=>[time,...along(at,yaw,0,.211,.217)]
    bird=path(t,...exit.path,[40.17,-1.754,8.128,-1.006],
      [40.52,-3.396,6.306,.922],[41.037,-4.142,3.743,2.929],
      [41.448,-2.626,2.71,2.548],rest(41.85,boughs.watch),rest(45.537,boughs.watch),
      // 离枝先蹬高，绕过第二根下行脚杈再转向金星提耳。
      [46.01,-2.677,2.876,3.258],[46.482,-2.879,3.723,3.434],[46.928,-2.532,4.273,3.133],
      [47.16,-1.573,4.815,2.614],[47.813,-1.313,6.257,2.512],
      [48.5,2.36,6.213,1.695],[51.6,.33,10.23,.088],[52.097,-.393,10.241,.698],
      [52.392,-.846,9.647,.749],[52.667,-1.114,8.912,.54],
      // 从梢头先升起，绕到攀星支架外，再顺着右侧下降气流扇尾归巢。
      rest(53.19,boughs.spire),rest(55,boughs.spire),[55.227,-.764,8.639,.942],
      [55.667,-.628,8.869,2.148],[56.147,.492,7.951,2.89],[56.879,2.742,7.039,2.804],
      [57.421,3.479,6.528,1.472],[57.79,3.093,6.132,.941],rest(58.35,boughs.nest))
    if(starRig)bird.lerp(starRig.beak,starRig.weight)
    yaw=pose(t,...exit.face,[40.356,-.793],[40.891,.178],
      [41.343,1.47],[41.85,boughs.watch.yaw],[45.537,boughs.watch.yaw],
      [46.734,.57],[47.503,-1.102],[47.659,-1.056],[48.001,.255],[48.374,1.225],
      [48.7,1.17],[50.73,-.622],[51.96,-1.374],[52.47,-1.861],[53.19,boughs.spire.yaw],[55,boughs.spire.yaw],
      [55.406,.066],[56.32,1.282],[57.09,2.415],[57.55,3.778],[57.859,4.911],[58.35,TAU+boughs.nest.yaw])
  }
  yaw-=t<last?6*TAU:TAU
  const robin=along(bird,yaw,0,-.211,-.217)
  return {bird,robin,robinYaw:yaw,wire,reel}
}

export function santaRoute(t,aspect=16/9,deerPlace=deerRoute(t,aspect)) {
  const portrait=aspect<.77
  const {p:deer,yaw:deerYaw}=deerPlace
  // 从面向观众的鹿身右侧离鞍。两脚落地后沿同侧靠近礼袋，不横穿鹿角和口鼻。
  let santa=path(t,[61.818,4.723,0,2.125],[62.121,4.637,0,2.389],[62.294,4.629,0,2.45],[62.687,4.368,0,3.215],
    [63.148,3.836,0,3.016],[63.696,3.507,0,3.3],[64.103,2.712,0,3.811],[64.603,1.397,0,3.817],
    [65.067,.381,0,3.143],[65.26,.006,0,2.834],[65.59,-.519,0,2.221],
    [66,-.712,0,1.683],[66.346,-.712,0,1.683],
    [67.138,-.461,0,3.445],[67.692,-.234,0,3.387],[68.094,.013,0,3.454],
    [68.46,.081,0,3.496],[68.91,.303,0,2.666],[69.622,.398,0,1.729],[69.88,.398,0,1.729],
    [70.55,.513,0,3.427],[70.997,.746,0,3.629],[71.368,1.029,0,3.463],
    [71.86,1.457,0,2.467],[72.097,1.497,0,2.369],[72.364,2.124,0,2.584],[72.561,2.14,0,2.597],[73.25,1.531,0,2.635],[73.813,1.607,0,2.709],
    [74.792,2.804,0,2.843],[76.318,portrait?3.16:3.43,0,portrait?1.13:1.23])
  santa=onSnow(santa)
  const riding=1-smooth(61.545,62.141,t)
  const mounted=along(deer,deerYaw,.898*smooth(60.883,61.817,t),.611+.168*arc(60.849,61.766,t),
    -.05+.243*smooth(61.036,61.82,t))
  santa.lerp(mounted,riding)
  let santaYaw=pose(t,[60.71,-1.23],[61.926,-1.095],[62.27,-.976],[62.617,-1.21],[63.133,-1.526],[63.692,-1.917],
    [64.19,-1.973],[65.288,-1.995],[66.21,-2.034],[66.744,.128],[67.125,1.251],[67.729,1.116],[68.417,1.621],
    [69.79,2.194],[70.522,1.274],[71.138,1.484],[72.12,2.069],[72.403,2.586],[72.661,2.341],[73.312,2.021],[73.837,2.273],[75.092,-.1],[76.596,-.29])
  if(t>62.44&&t<72.38)for(const [i,spec] of gifts.entries()){
    const grip=portage(t,spec,i)
    if(!grip)continue
    const p=along(parcels(t)[i],spec.yaw,grip.x,0,grip.z)
    santa.lerp(ground(p.x,p.z),grip.lift)
    santaYaw=mix(santaYaw,grip.heading,grip.lift)
  }
  // 放稳前一盒后把转身分摊到整个往返，避免两次走位权重叠加时挤出一步长跨。
  for(let i=0;i<2;i++){
    const start=landTime[i]+.042,end=uncover[i+1]-.158
    if(t<=start||t>=end)continue
    const ends=[i,i+1].map((k,j)=>{
      const spec=gifts[k],at=j?end:start
      const grip=portage(at,spec,k)
      return {p:along(parcels(at)[k],spec.yaw,grip.x,0,grip.z),yaw:grip.heading}
    })
    const f=(t-start)/(end-start)
    const ease=x=>x<.164?x*x/.328:x-.082
    const step=f<.5?ease(f)/.836:1-ease(1-f)/.836
    santa.copy(ends[0].p).lerp(ends[1].p,step)
    santa.y=ground(santa.x,santa.z).y
    santaYaw=mix(ends[0].yaw,ends[1].yaw,smooth(0,1,f))
  }
  if(t>71.986&&t<74.354){
    const arc=path(t,[71.986,-1.045,1.881,.091],[72.032,-1.044,1.899,.157],[72.116,-1.028,1.981,.382],
      [72.174,-.93,2.267,.606],[72.235,-.755,2.614,.795],[72.296,-.547,2.944,.914],
      [72.35,-.39,3.066,.988],[72.506,-.326,3.101,1.012],[72.722,-.535,2.679,1.04],
      [73.02,-.939,2.437,.783],[73.326,-.951,2.517,.639],[73.831,-.961,2.524,.656],
      [74.054,-.922,2.383,.817],[74.354,-.523,1.511,.979])
    const target=along(parcels(t)[2],gifts[2].yaw,arc.x,0,arc.z)
    const weight=hold(71.986,72.047,74.052,74.354,t)
    santa.lerp(ground(target.x,target.z),weight)
    santaYaw=mix(santaYaw,arc.y,weight)
  }
  // 退开时让衣摆先绕出缎带和星签，经过右侧盒沿后再收回到挥手位置。
  if(t>73.938&&t<76.324) {
    const x=.211*hold(74.769,75.416,75.642,76.283,t)
      +(portrait?.163*hold(75.082,75.589,76.029,76.324,t):0)
    const z=.352*hold(73.938,74.294,75.516,76.071,t)
    const p=along(santa,gifts[2].yaw,x,0,z)
    santa=ground(p.x,p.z)
  }

  return {p:santa,yaw:mix(santaYaw,deerYaw,riding)}
}

export function blocking(plan,t=80,aspect=16/9) {
  if(t==null)t=80
  const start=t<5
  if(start)t=80
  const basket=basketAt(t)
  const spool=axleAt(t)
  const work=deliver(t,plan,basket)
  const air=flight(t,work.starRig,spool,plan)
  const boxes=parcels(t)
  const deerPath=deerRoute(t,aspect)
  const {p:deer,yaw:deerYaw}=deerPath
  const {p:santa,yaw:santaYaw}=santaRoute(t,aspect,deerPath)
  let rabbit=onSnow(path(t,[6.421,-1.278,-.685,-.359],[7.493,-1.248,0,-.312],
    [7.774,-1.239,0,-.3],[8.172,-.851,0,-.099],[8.274,-.851,0,-.099],[8.721,-.493,0,.138],
    [9.431,-.493,0,.138],[9.742,-.864,0,.305],[11.391,-.864,0,.305],[15.63,-1.178,0,.765],
    [19.81,-2.81,0,1.656],[22.2,-4.074,0,.845],[22.884,-4.236,0,.121],[23.57,-4.236,0,-.403],[24.12,-4.236,0,-.403],
    [24.912,-3.397,0,1.98],[25.55,-3.055,0,2.587],[28.945,...landingSite],
    [30.72,...landingSite],[33.45,-2.51,0,2.594],[34.87,-1.539,0,2.938],[36.32,-.726,0,3.372],
    [39.06,-.537,0,3.281],[40,-3.087,0,3.005],[40.919,-2.411,0,3.208],[41.681,-2.033,0,3.238],
    [45.647,-2.033,0,3.238],[46.843,-2.143,0,3.06],[48.67,-2.28,0,3.396],
    [54.04,-2.344,0,3.246],[58.98,-2.846,0,2.343],[63.46,-2.879,0,2.499],
    [65.072,-1.801,0,2.434],[65.257,-2.122,0,2.214],[65.59,-2.704,0,1.506],[66.145,-2.889,0,1.021],[66.458,-2.912,0,1.027],
    [66.984,-2.729,0,1.523],[68.946,-2.78,0,1.78],
    [74.183,-2.78,0,1.78],[76.768,aspect<.77?-2.188:-2.78,0,aspect<.77?2.237:1.78]))
  rabbit.y+=.165*arc(7.774,8.172,t)+.194*arc(8.274,8.721,t)+.137*arc(9.431,9.742,t)
  let rabbitYaw=pose(t,[7.781,1.101],[8.927,1.431],[9.514,1.508],[10.21,1.304],
    [15.37,1.78],[20.23,2.176],[23.47,1.823],[24.9,.114],[25.59,1.219],[26.45,1.432],[27.88,1.754],[28.945,.965],[30.72,.965],
    [34.02,1.902],[37.03,1.934],[39.56,1.347],[41.281,1.316],[45.542,1.354],[47.819,2.326],
    [55.892,1.094],[63.708,.641],[65.118,1.046],[66.168,1.317],[67.482,.642],[68.622,.461])
  const parcel=t>=66.32&&t<parcelBeat.land+.179?boardParcel(t,boxes[1]):null
  const squirrelHop=parcel?.route
  const squirrel=(squirrelHop?.position??forks.home.at).clone()
  let squirrelYaw=squirrelHop?.yaw??forks.home.yaw
  const lift=liftBasket(t,basket,plan.ornaments[GOLD],rabbit,rabbitYaw,work.gold)
  rabbitYaw=lift.yaw
  const tow=t>=23.13&&t<25.55?drawBasket(t,basket):null
  const rabbitHop=tow?(t>=23.588?tow.hop:null):escort(t,lift.exit)??receive(t)
  if(tow){
    const enter=smooth(23.13,23.588,t)
    rabbit.lerp(tow.hop.position,enter)
    if(enter<1)rabbit.y=ground(rabbit.x,rabbit.z).y
    rabbitYaw=mix(rabbitYaw,tow.hop.yaw,enter)
  }else if(rabbitHop){
    rabbit.copy(rabbitHop.position)
    rabbitYaw=rabbitHop.yaw
  }
  const offer=offerBall(t,threadBeat.uncover)
  if(t>=threadBeat.uncover&&t<39.46){
    const {spindle,length,offer:seat}=socketArm
    const p=along(spindle,offer.angle,0,seat.y-spindle.y,length)
    work.globe.lerpVectors(spindle,p,offer.open)
  }
  const rig=t>=39.46&&t<48.52?hoist(t,plan.ornaments[0]):null
  if(rig) {
    const w=hold(39.46,39.84,47.811,48.52,t)
    if(!rabbitHop){
      rabbit.lerp(rig.rabbit,w)
      rabbitYaw=mix(rabbitYaw,1.318,w)
    }
    work.globe.copy(rig.ball)
    if(t>=41.284&&t<47.763) {
      squirrel.copy(rig.rider)
      squirrelYaw=rig.riderYaw
    }
  }
  let perch
  if(t>=29.013&&t<41.284||t>=47.763&&t<58.21){
    perch=t<41.284?climb(t,work,plan):climbCrown(t)
    squirrel.copy(perch.position)
    squirrelYaw=perch.yaw
  }else if(t>=58.21&&!parcel)perch=station('home')
  return {...work,...air,boxes,basket,lift,offer,rig,perchStep:perch,parcel,squirrelHop,spool,rabbit,rabbitYaw,tow,rabbitHop,squirrel,squirrelYaw,
    santa,santaYaw,deer,deerYaw}
}
