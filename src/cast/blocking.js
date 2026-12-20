import { clamp, mix, polar, smooth, TAU, v } from '../shared.js'
import { terrain } from '../clearing.js'
import { gifts, span } from '../layout.js'

// 所有动作可从任意秒数直接采样。穿过中间控制点时，使用相邻割线的调和斜率保持速度连续。
function velocity(a,b,c,k) {
  if(!a||!c)return 0
  const r=(b[k]-a[k])/(b[0]-a[0]), s=(c[k]-b[k])/(c[0]-b[0])
  return r*s>0?2*r*s/(r+s):0
}
function interpolate(keys,i,k,t) {
  const a=keys[i],b=keys[i+1],d=b[0]-a[0]
  const f=clamp((t-a[0])/d), g=1-f
  return mix(a[k],b[k],f*f*(3-2*f))
    +d*f*g*(g*velocity(keys[i-1],a,b,k)-f*velocity(a,b,keys[i+2],k))
}
export function path(t,...keys) {
  let i=0
  while(i<keys.length-2 && t>keys[i+1][0])i++
  return v(interpolate(keys,i,1,t),interpolate(keys,i,2,t),interpolate(keys,i,3,t))
}
export function pose(t,...keys) {
  let i=0
  while(i<keys.length-2 && t>keys[i+1][0])i++
  return interpolate(keys,i,1,t)
}
export const arc=(a,b,t)=>{
  const f=clamp((t-a)/(b-a))
  return 4*f*(1-f)
}
export const hold=(a,b,c,d,t)=>smooth(a,b,t)*(1-smooth(c,d,t))
export const along=(p,angle,x,y,z)=>v(p.x+x*Math.cos(angle)+z*Math.sin(angle),p.y+y,p.z+z*Math.cos(angle)-x*Math.sin(angle))
export const ground=(x,z,offset=0)=>v(x,terrain(x,z)+offset,z)
const onSnow=p=>ground(p.x,p.z,p.y)
export const GOLD=22, RED=14, ICE=4
export const globeShift=-.82
export const globeOffset=t=>globeShift*hold(40.13,41.679,45.646,47.455,t)

// 篮子右沿的活页向下铺成踏板。两副剪叉的杆长不变，滑销只沿上下导槽平移。
export const liftFrame={
  pivot:v(.358,.429,-.058),length:.452,depth:.484,thick:.036,
  beam:.427,rail:.243,base:.273,bracket:.032,rise:.584,
}
export const goldBeat={jump:26.2,land:26.63,hook:28.03,depart:28.525,snow:28.945}
export function goldLoad(t) {
  const dt=t-goldBeat.hook
  return dt<=0||dt>=1.37?0:.051*hold(0,.083,1.13,1.37,dt)*Math.cos(11.8*dt)*Math.exp(-4.2*dt)
}
function liftBasket(t,basket,site,rabbit,yaw,gold) {
  const {jump,land,hook,depart,snow}=goldBeat
  const {pivot,thick,rise}=liftFrame
  const unfold=hold(25.897,26.196,29.215,29.65,t)
  const lift=hold(26.826,27.491,28.245,28.51,t)
  const toe=hold(27.494,27.762,28.073,28.231,t)
  const landing=arc(land,land+.186,t)
  const hinge=pivot.clone().add(basket)
  hinge.y+=rise*lift-.008*landing
  const top=hinge.y+thick*.5
  const angle=1.998
  const standing=along(hinge,0,-.227,thick*.5,-.009)
  const pickup=ground(-3.055,2.587)
  const recoil=ground(-3.223,2.591)
  const exit=ground(-2.764,2.984)
  const step=smooth(25.575,25.967,t)
  const on=arc(jump,land,t)
  const off=arc(depart,snow,t)
  const approach=smooth(25.127,25.55,t)
  const away=1-smooth(29.421,29.765,t)
  const prep=pickup.lerp(recoil,step)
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
    if(t<25.854)gold.copy(basket).add(v(.038,.295,.053))
    gold.lerp(grip,handle)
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
  const [g,i,r]=gifts
  const green=path(t,[63.15,2.519,.131,2.783],[63.369,2.508,.641,2.796],[63.696,2.291,1.289,2.902],
    [64.103,1.518,.628,3.39],[64.603,.211,.464,3.41],[65.06,-.805,.317,2.719],
    [65.26,-1.18,.247,2.418],[65.59,-1.74,.265,1.74],
    [65.96,g.x,-.086,g.z],[66.04,g.x,-.152,g.z],[66.19,g.x,-.137,g.z])
  const ivory=path(t,[67.15,.746,.182,3.879],[67.361,.751,.692,3.889],[67.692,.829,1.026,3.919],
    [68.094,1.062,.706,3.707],[68.46,1.168,.411,3.386],[68.91,1.34,.169,2.251],[69.36,1.39,-.035,1.201],[69.63,i.x,-.154,i.z],[69.84,i.x,-.137,i.z])
  const red=path(t,[70.55,1.641,.171,3.833],[70.769,1.659,.717,3.856],[70.997,1.737,1.196,3.833],
    [71.368,1.984,.633,3.381],[71.86,2.284,.082,2.033],[72.12,r.x,-.149,r.z],[72.24,r.x,-.137,r.z],
    [72.74,r.x,-.137,r.z],[73.13,r.x-.064,-.137,r.z+.109],[73.35,r.x-.064,-.137,r.z+.109],
    [73.85,r.x,-.137,r.z])
  return [green,ivory,red]
}

function deliver(t,plan,basket) {
  const gold=basket.clone().add(v(.038,.295,.053))
  const red=path(t,[35.6,1.42,4.139,2.282],[36.05,1.621,4.166,2.13],
    [36.59,1.861,3.677,1.827],[36.95,...plan.ornaments[RED].point])
  const ice=path(t,[37.65,1.03,5.29,2.086],[38.17,.564,6.03,1.869],
    [38.72,-.256,6.838,1.621],[39.15,-.731,7.308,1.184],[39.35,...plan.ornaments[ICE].point])
  const globe=path(t,[40,-2.54,.679,2.991],[40.87,-1.886,.556,3.313],[41.68,-1.475,.591,3.38],
    [44.94,-1.475,.591,3.38],[45.65,-1.492,.621,3.337],[46.46,-1.58,1.635,3.038],
    [47.45,-1.518,3.031,2.446],[47.62,...plan.ornaments[0].point])
  const bow=path(t,[31.16,1.816,5.408,1.953],[31.613,1.544,5.527,1.941],
    [32.26,1.484,5.368,1.906],[33.409,...plan.ornaments[3].point])
  const star=path(t,[48.5,2.24,5.39,1.629],[49.48,1.683,7.062,1.418],
    [50.53,.707,8.981,.723],[51.145,.026,9.596,.098],[51.48,.003,9.442,0])
  return {gold,red,ice,bow,globe,star}
}

// 以灯座曲线的参数定位铜线末端；鸟只沿平滑的外沿飞，给喙与枝尖留出弧垂。
function flight(t,star) {
  const f=clamp((t-35.25)/4.55)
  const wire=f-(Math.sin(TAU*f)/TAU)*.57
  const q=wire*(.69+.31*wire), a=q*TAU*4.47
  const y=1.695+q*7.11+.134*Math.sin(a*1.32)
  const start=polar(span(1.695)+.33,0,1.695)
  const tip=polar(span(8.805)+.33,TAU*4.47,8.805+.134*Math.sin(TAU*4.47*1.32))
  let bird, yaw
  if(t<35.25) {
    bird=path(t,[33.15,9.465,4.95,-13.456],[33.975,5.81,4.679,-2.895],[34.536,3.252,3.167,1.993],
      [34.96,.155,1.994,3.867],[35.148,-.288,1.739,3.591],[35.25,...start])
    yaw=pose(t,[33.69,-.54],[34.75,-1.28],[35.12,-1.55],[35.25,1.54])
  }else if(t<39.8){
    bird=polar(span(y)+.33+.167*Math.sin(a*1.27),a,y)
    yaw=a+Math.PI*.5+.13*Math.sin(a*1.27)
  }else{
    bird=path(t,[39.8,...tip],[40.272,-2.267,7.49,.553],[40.949,-3.722,3.776,2.74],
      [41.448,-2.503,2.563,2.27],[41.85,-2.162,2.321,2.177],[45.3,-2.162,2.321,2.177],
      [46.24,-2.23,3.038,2.829],[47.16,-1.573,4.305,2.614],[47.713,-1.41,4.383,2.415],
      [48.5,2.36,6.213,1.695],[51.6,.33,10.095,.088],[52.248,-.478,9.43,.22],[53.19,-.483,8.129,.282],
      [55,-.483,8.129,.282],[57.546,1.698,6.376,1.766],[58.35,1.697,5.708,1.754])
    if(t>=48.5 && t<52.248) {
      const up=hold(48.5,48.91,51.49,52.248,t)
      bird.lerp(star.clone().add(v(.145+.092*Math.sin(t*7),.82+.052*Math.sin(t*11),.049)),up)
    }
    yaw=pose(t,[39.8,-1.749],[40.9,.554],[41.71,1.269],[45.3,1.269],[47.78,.179],
      [48.7,1.17],[50.73,-.622],[51.96,-1.79],[53.3,.904],[55,1.09],[57.77,-1.037],[58.35,-.451])
  }
  const robin=along(bird,yaw,0,-.211,-.217)
  return {bird,robin,robinYaw:yaw,wire}
}

export function santaRoute(t,aspect=16/9,deerPlace=deerRoute(t,aspect)) {
  const portrait=aspect<.77
  const {p:deer,yaw:deerYaw}=deerPlace
  let santa=path(t,[61.235,3.929,.394,.866],[62.063,3.508,0,.96],[62.651,3.814,0,2.118],
    [63.148,3.836,0,3.016],[63.696,3.507,0,3.3],[64.103,2.712,0,3.811],[64.603,1.397,0,3.817],
    [65.067,.381,0,3.143],[65.26,.006,0,2.834],[65.59,-.519,0,2.221],
    [66,-.712,0,1.683],[66.346,-.712,0,1.683],
    [67.138,-.461,0,3.445],[67.692,-.234,0,3.387],[68.094,.013,0,3.454],
    [68.46,.081,0,3.496],[68.91,.303,0,2.666],[69.622,.398,0,1.729],[69.88,.398,0,1.729],
    [70.55,.513,0,3.427],[70.997,.746,0,3.629],[71.368,1.029,0,3.463],
    [71.86,1.457,0,2.467],[72.097,1.497,0,2.369],[72.364,2.124,0,2.584],[72.561,2.14,0,2.597],[73.25,1.531,0,2.635],[73.813,1.607,0,2.709],
    [74.792,2.804,0,2.843],[76.318,portrait?3.16:3.43,0,portrait?1.13:1.23])
  santa=onSnow(santa)
  const riding=1-smooth(61.07,62.063,t)
  const mounted=along(deer,deerYaw,-.812*smooth(60.8,61.68,t),.611+.117*arc(60.837,61.46,t),-.05)
  santa.lerp(mounted,riding)
  const santaYaw=pose(t,[60.71,-1.23],[61.526,-.919],[62.618,-.327],[63.133,-1.526],[63.692,-1.917],
    [64.19,-1.973],[65.288,-1.995],[66.21,-2.034],[66.744,.128],[67.125,1.251],[67.729,1.116],[68.417,1.621],
    [69.79,2.194],[70.522,1.274],[71.138,1.484],[72.12,2.069],[72.403,2.586],[72.661,2.341],[73.312,2.021],[73.837,2.273],[75.092,-.1],[76.596,-.29])
  return {p:santa,yaw:mix(santaYaw,deerYaw,riding)}
}

export function blocking(plan,t=80,aspect=16/9) {
  if(t==null)t=80
  const start=t<5
  if(start)t=80
  const basket=onSnow(path(t,[24.12,-3.53,0,-.48],[24.92,-3.359,0,1.45],[25.54,-2.59,0,2.5],
    [29.73,-2.59,0,2.5],[33,-3.47,0,.64]))
  const spool=onSnow(path(t,[33.42,-2.154,0,2.412],[34.74,-1.19,0,2.763],[36.37,-.362,0,3.176],
    [39.081,-.151,0,3.081],[40,-.034,0,2.793]))
  const work=deliver(t,plan,basket)
  const air=flight(t,work.star)
  const boxes=parcels(t)
  const deerPath=deerRoute(t,aspect)
  const {p:deer,yaw:deerYaw}=deerPath
  const {p:santa,yaw:santaYaw}=santaRoute(t,aspect,deerPath)
  let rabbit=onSnow(path(t,[6.421,-1.278,-.685,-.359],[7.493,-1.248,0,-.312],
    [7.774,-1.239,0,-.3],[8.172,-.851,0,-.099],[8.274,-.851,0,-.099],[8.721,-.493,0,.138],
    [9.431,-.493,0,.138],[9.742,-.864,0,.305],[11.391,-.864,0,.305],[15.63,-1.178,0,.765],
    [19.81,-2.81,0,1.656],[22.2,-3.852,0,.845],[23.57,-4.025,0,-.363],[24.12,-4.009,0,-.387],
    [24.912,-3.397,0,1.98],[25.55,-3.055,0,2.587],[28.945,-2.764,0,2.984],
    [29.765,-2.697,0,2.796],[33.45,-2.51,0,2.594],[34.87,-1.539,0,2.938],[36.32,-.726,0,3.372],
    [39.06,-.537,0,3.281],[40,-3.087,0,3.005],[40.919,-2.411,0,3.208],[41.681,-2.033,0,3.238],
    [45.647,-2.033,0,3.238],[46.843,-2.143,0,3.06],[48.67,-2.28,0,3.396],
    [54.04,-2.344,0,3.246],[58.98,-2.846,0,2.343],[63.46,-2.879,0,2.499],
    [65.072,-1.801,0,2.434],[65.257,-2.122,0,2.214],[65.59,-2.704,0,1.506],[66.145,-2.889,0,1.021],[66.458,-2.912,0,1.027],
    [66.984,-2.729,0,1.523],[68.946,-2.78,0,1.78],
    [74.183,-2.78,0,1.78],[76.768,aspect<.77?-2.188:-2.78,0,aspect<.77?2.237:1.78]))
  rabbit.y+=.165*arc(7.774,8.172,t)+.194*arc(8.274,8.721,t)+.137*arc(9.431,9.742,t)
  let rabbitYaw=pose(t,[7.781,1.101],[8.927,1.431],[9.514,1.508],[10.21,1.304],
    [15.37,1.78],[20.23,2.176],[23.47,1.823],[24.9,.114],[25.59,1.219],[26.45,1.432],[27.88,1.754],[28.889,.767],
    [34.02,1.902],[37.03,1.934],[39.56,1.347],[41.281,1.316],[45.542,1.354],[47.819,2.326],
    [55.892,1.094],[63.708,.641],[65.118,1.046],[66.168,1.317],[67.482,.642],[68.622,.461])
  const squirrel=path(t,[29.054,.467,1.902,2.924],[29.641,1.315,3.082,2.755],
    [30.157,1.742,3.573,2.235],[30.651,1.966,4.53,1.71],[31.164,1.937,4.955,1.904],
    [32.53,1.711,4.968,1.935],[33.543,1.443,4.987,1.935],[34.159,1.468,4.967,1.93],
    [35.106,1.035,3.736,2.477],[35.67,1.264,3.861,2.365],[36.498,1.672,3.371,1.971],
    [36.978,1.671,3.338,1.827],[37.687,.902,4.998,2.219],[38.195,.702,5.758,2.017],
    [38.785,-.121,6.565,1.783],[39.361,-.539,6.963,1.338],[39.923,-1.517,4.883,2.095],
    [40.68,-1.341,.142,3.199],[41.645,-.913,.124,3.301],[45.649,-.913,.112,3.301],
    [46.664,-1.102,1.946,3.041],[47.61,-1.188,2.766,2.485],[48.238,.363,4.203,2.441],
    [48.543,1.998,4.793,1.797],[49.506,1.436,6.513,1.468],[50.544,.529,8.319,.865],
    [51.232,.255,8.904,.177],[51.68,.263,8.784,.133],[52.442,.41,8.111,.379],
    [54.771,.41,8.111,.379],[58.21,1.845,1.795,2.768],[66.054,1.845,1.795,2.768],
    [66.634,1.11,1.238,3.372],[67.121,-.205,1.207,3.618],[67.447,.054,1.801,3.884],
    [67.857,.944,1.936,4.168],[68.058,1.271,1.768,3.918],
    [69.63,1.602,.816,1.204],[70.423,1.595,.824,1.206],[71.274,1.789,1.684,2.322],[72.838,1.94,1.7,2.67])
  if(t>67.447&&t<71.274) {
    const lean=hold(69.45,69.82,70.276,70.614,t)
    const low=hold(68.515,68.891,69.381,69.703,t)
    const q=along(boxes[1],gifts[1].yaw,.273+.057*lean+.028*low,.946,.23+.016*lean+.121*low)
    q.y+=.163*arc(67.527,68.017,t)
    squirrel.lerp(q,hold(67.447,67.882,70.423,71.274,t))
  }
  squirrel.y=mix(squirrel.y,terrain(squirrel.x,squirrel.z)+.029,hold(40.474,40.724,45.614,46.013,t))
  const squirrelYaw=pose(t,[29,-1.041],[30.73,-2.358],[31.291,-.723],[32.84,-1.155],[33.371,-1.618],
    [34.631,-1.76],[35.534,1.983],[36.916,2.096],[37.801,2.26],[38.389,4.381],[39.426,4.798],
    [40.749,4.587],[41.704,4.931],[45.754,4.881],[47.682,4.714],[48.73,2.269],[49.787,2.306],
    [50.492,2.56],[51.235,4.212],[52.76,6.714],[54.074,7.324],[59.31,5.76],[66,5.762],
    [67.996,4.557],[69.838,4.529],[70.458,5.51],[72.841,5.731])
  // 先约束物件轨迹，再让承重者的重心跟随握点。预留吻部厚度与手掌接触深度。
  const carry=(prop,who,yaw,forward,w,height)=>{
    if(w<=0)return
    const aim=along(prop,yaw,0,0,-forward)
    aim.y=height??who.y
    who.lerp(aim,w)
  }
  const lift=liftBasket(t,basket,plan.ornaments[GOLD],rabbit,rabbitYaw,work.gold)
  rabbitYaw=lift.yaw
  const tie=hold(30.945,31.408,33.618,34.324,t)
  const tieAim=work.bow.clone().add(v(.258,-.373,.114))
  squirrel.lerp(tieAim,tie)
  carry(work.red,squirrel,squirrelYaw,.327,hold(35.352,35.596,36.984,37.27,t),work.red.y-.297)
  carry(work.ice,squirrel,squirrelYaw,.342,hold(37.367,37.61,39.371,39.68,t),work.ice.y-.278)
  carry(work.globe,rabbit,rabbitYaw,.571,hold(39.718,40,45.721,46.17,t))
  const beneath=mix(squirrel.y,work.globe.y-.417,smooth(45.523,45.973,t))
  carry(work.globe,squirrel,squirrelYaw,.562,hold(40.198,40.616,47.661,48.035,t),beneath)
  carry(work.star,squirrel,squirrelYaw,.279,hold(48.334,48.588,51.718,52.097,t),work.star.y-.748)
  const dx=globeOffset(t)
  if(dx) {
    const prev=terrain(rabbit.x,rabbit.z)
    work.globe.x+=dx
    rabbit.x+=dx
    squirrel.x+=dx
    rabbit.y+=terrain(rabbit.x,rabbit.z)-prev
    squirrel.y=mix(squirrel.y,terrain(squirrel.x,squirrel.z)+.018,hold(40.474,40.724,45.614,46.013,t))
  }
  return {...work,...air,boxes,basket,lift,spool,rabbit,rabbitYaw,squirrel,squirrelYaw,
    santa,santaYaw,deer,deerYaw}
}

