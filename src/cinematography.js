import { clamp, mix, polar, smooth, TAU, v } from './shared.js'
import { along, deerRoute, globeOffset, hold, pose } from './cast/blocking.js'
import { actors, untying } from './story.js'
import { performances } from './selection.js'
import { wishBeat } from './beats.js'

const rad=Math.PI/180
export const eyeOf=view=>polar(view.radius*Math.cos(view.pitch),view.yaw,
  view.radius*Math.sin(view.pitch)).add(view.aim)

export function blendViews(a,b,f,turn=false) {
  if(f<=0)return a
  if(f>=1)return b
  const delta=b.yaw-a.yaw
  return {
    aim:v().lerpVectors(a.aim,b.aim,f),
    radius:mix(a.radius,b.radius,f),
    yaw:a.yaw+(turn?delta:Math.atan2(Math.sin(delta),Math.cos(delta)))*f,
    pitch:mix(a.pitch,b.pitch,f),
    fov:mix(a.fov,b.fov,f),
    focus:mix(a.focus??a.radius,b.focus??b.radius,f),
    macro:mix(a.macro??0,b.macro??0,f),
    roll:mix(a.roll??0,b.roll??0,f),
  }
}

// width 是动作所需的水平净宽。极窄屏不把相机退入远林，改用更大的垂直视角。
function frame(aspect,aim,range,yaw,pitch,fov,width,macro=0,focus=range,limit=22.7) {
  const tangent=Math.tan(fov*rad*.5)
  const distance=Math.max(range,width/(2*aspect*tangent))
  const radius=Math.min(distance,limit,range*1.503)
  // 竖屏优先开视场，保住近景透视；给环形雪堤留出机位高度。
  const floor=Math.max(.445,.131*radius+.14)
  pitch=Math.max(pitch,Math.asin(clamp((floor-aim.y)/radius,-.9,.72)))
  const lens=2*Math.atan(tangent*distance/radius)/rad
  return {aim,radius,yaw,pitch,fov:lens,macro,focus:Math.max(.12,focus+radius-range),roll:0}
}

function track(keys) {
  const columns=keys[0].slice(1).map((_,j)=>keys.map(row=>[row[0],row[j+1]]))
  return t=>columns.map(list=>pose(t,...list))
}

// 时间、目标三坐标、距离、方位、俯仰、视场、动作宽度、景深强度、相对焦平面。
const wishRail=track([
  [0,     0,4.87,0,18.15,0,-.047,38,7.95,0,0],
  [1.16,  0,7.33,0,10.48,0,-.048,39,4.54,.3,0],
  [1.49,  0,6.86,0,10.02,0,-.057,39,4.65,.4,-.95],
  [2.14,  0,3.68,0,11.21,0,-.023,40,6.84,.28,-1.4],
  [2.8,   0,1.47,1.33,9.4,0,.119,41,7.86,.4,-.59],
  [3.66,  0,.44,1.94,6.86,0,.694,41,6.91,.59,-.06],
  [4.05,  0,.69,1.57,7.22,0,.542,41,7.5,.56,0],
  [4.96,  0,2.61,0,10.82,0,.025,43,9.6,.29,-1.11],
  [5.8,   0,3.78,0,13.3,0,-.021,43.8,10.21,.16,0],
  [7.5,   0,4.79,0,16.53,0,.006,43,10.75,0,0],
  [9.38,  0,5.72,0,14.59,0,.038,42.4,8.97,.1,0],
  [10.61, 0,6.61,0,13.32,0,.029,42.1,8.28,.153,0],
  [10.96, 0,6.49,0,13.93,0,.037,42.1,8.28,.1,0],
  [11.79, 0,5.59,0,20.3,0,.047,42.4,8.97,0,0],
  [12.57, 0,5.58,0,20.33,0,.049,42,8.95,0,0],
  [14,    0,4.87,0,18.15,0,-.047,38,7.95,0,0],
])

export function wishView(t,entry,front,aspect,reduced=false) {
  if(reduced)return entry
  const [x,y,z,d,,a,f,w,k,focus]=wishRail(t)
  const q=clamp((t-2.57)/8.73)
  // 先略偏离纯侧视，再用独立累计角转完一圈，最后一步也不做最短角归一化。
  const delta=entry.yaw-Math.round(entry.yaw/Math.PI)*Math.PI
  const bias=Math.sign(delta)*Math.max(0,Math.abs(delta)-.45)
  const takeoff=entry.yaw-bias*smooth(.11,3.27,t)
  const yaw=takeoff-TAU*(q-Math.sin(TAU*q)*.71/TAU)
  const view=frame(aspect,v(x,y,z),d,yaw,a,f,w,k,d+focus)
  if(aspect>1.25)view.roll=.018*Math.sin(Math.PI*q)**2*Math.sin(TAU*q)
  if(t<1.175)return blendViews(entry,view,smooth(0,1.175,t),true)
  if(t>12.49)return blendViews(view,{...front,yaw},smooth(12.49,wishBeat.end,t),true)
  return view
}

const storyRail=track([
  [5,     -.108,.58,.15,2.94,-.51,.022,32,1.66,.69,.02],
  [6.47,  -.204,.491,.11,2.063,-.41,.118,32,1.28,.8,-.025],
  [7.75,  -.644,.59,-.066,3.16,-.265,.09,33,2.12,.665,.12],
  [8.85,  -.403,.625,.11,2.46,-.139,.099,33,1.38,.73,.015],
  [9.4,   -.321,.621,.139,2.29,-.101,.104,33,1.26,.78,-.015],
  [9.851, -.487,.582,.158,2.427,-.042,.142,34,1.48,.58,-.018],
  [10.691,-.177,.459,.115,1.729,.046,.16,34,1.163,.746,.077],
  [10.95, -.136,.513,.115,1.816,.053,.118,36,1.235,.67,-.08],
  [11.61, -.082,.61,.067,2.41,.019,.037,36,1.368,.68,.02],
  [12.82, 0,.833,0,2.54,-.148,-.018,37.3,1.46,.58,0],
  [14,    0,1.114,0,3.42,-.428,-.046,38,1.93,.46,0],
  [14.8,  0,1.462,0,4.83,-.628,-.102,39,3.82,.32,-.39],
  [15.63, 0,1.864,0,6.71,-.81,-.059,40,6.04,.4,-1.02],
  [16.87, 0,2.41,0,8.43,-1.065,.019,40,7.719,.35,-1.21],
  [18.18, 0,3.085,0,10.72,-1.339,.104,40,8.23,.26,-.74],
  [20.33, 0,3.96,0,13.66,-1.673,.166,40,8.25,.11,0],
  [22.92, 0,4.56,0,16.39,-1.922,.074,39,8.08,0,0],
  [23.83, 0,4.56,0,16.39,-1.926,.074,39,8.08,0,0],
  [24.91,-2.82,.913,1.434,5.52,-1.279,.217,36,3.678,.54,-.158],
  [25.58,-2.74,.722,2.554,3.187,-.708,.148,35,2.044,.7,-.037],
  [26.43,-2.563,.935,2.504,3.217,-.176,.049,34,1.973,.64,-.091],
  [27.244,-2.392,1.205,2.418,3.942,.173,-.019,34,2.12,.68,0],
  [27.965,-2.324,1.533,2.395,3.137,.33,-.053,34,1.67,.72,-.025],
  [28.484,-2.336,1.221,2.485,4.289,.26,-.029,34,2.373,.56,0],
  [28.81,-2.221,1.292,2.47,4.578,.231,-.022,34,2.423,.52,0],
  [29.616,.679,3.083,2.579,4.251,.648,.036,35,2.771,.51,-.23],
  [30.49,1.762,4.51,1.983,3.36,1.176,.058,34.5,2.15,.54,-.158],
  [31.12,1.796,5.175,1.94,2.983,1.024,.046,34,1.959,.651,.032],
  [32.16,1.533,5.344,1.953,2.417,.592,.055,34,1.63,.78,-.033],
  [33.49,1.394,5.128,1.819,3.712,.157,.038,34,2.225,.52,-.088],
  [33.82,1.524,5.057,1.836,4.073,.223,.036,34,2.546,.519,-.08],
  [34.236,3.362,4.363,1.046,6.23,.438,.033,34.8,3.943,.418,.65],
  [34.545,3.395,3.163,1.748,4.362,.558,.08,33.4,2.672,.623,-.12],
  [34.814,1.625,2.251,3.415,4.443,.433,.096,33.5,2.74,.642,.01],
  [35.12,.021,1.251,3.194,4.761,.288,.123,35,2.958,.507,-.157],
  [35.387,.045,1.207,3.114,5.494,.227,.142,35,3.527,.448,-.027],
  [35.989,2.374,2.424,1.514,4.495,.794,.131,34.54,2.956,.418,.59],
  [36.361,1.604,3.864,2.049,3.376,.731,.046,34.45,2.026,.62,-.094],
  [36.995,1.783,3.678,1.836,2.523,.663,.079,33,1.574,.71,.01],
  [37.63,.558,4.835,1.254,8.163,.428,.043,36,5.327,.41,-.701],
  [38.233,.265,5.786,1.273,6.994,.291,.029,36,4.667,.47,-.39],
  [39.049,-.53,7.104,1.173,3.106,.027,.032,33,1.99,.774,-.083],
  [39.572,-.632,7.247,1.204,3.36,-.218,.068,33.5,2.012,.643,.033],
  [39.768,-.69,7.152,1.203,3.847,-.261,.071,33.5,2.374,.663,-.066],
  [40,-2.577,.827,3.152,5.157,-.414,.059,33.5,3.12,.621,-.085],
  [40.977,-1.787,.731,3.329,4.17,-.523,.052,33,2.494,.5,0],
  [41.747,-1.475,.591,3.38,3.582,-.464,-.041,32.5,2.045,.966,32.8],
  [42.45,-1.475,.591,3.38,3.187,-.46,-.043,32.5,1.962,1,26.1],
  [43.49,-1.475,.591,3.38,2.686,-.453,-.032,32,1.609,.985,.008],
  [44.904,-1.475,.591,3.38,2.399,-.268,.059,32,1.441,.886,.025],
  [45.69,-1.497,.689,3.356,3.31,-.146,.078,32,2.11,.742,.006],
  [46.47,-1.569,1.443,3.035,5.896,-.183,.071,33,3.28,.489,.01],
  [47.46,-1.528,3.073,2.53,3.487,-.293,.059,32,2.089,.723,0],
  [47.769,-1.5,3.13,2.417,3.307,-.264,.055,32,2.031,.764,0],
  [48.594,1.896,5.469,1.735,5.586,.312,-.039,35,3.64,.491,-.063],
  [49.626,1.481,7.332,1.35,4.895,.571,-.061,35,2.963,.519,0],
  [50.69,.491,9.081,.492,4.669,.426,.037,34,2.81,.559,.07],
  [51.381,.093,9.432,.135,3.964,.12,.019,33.5,2.199,.681,.04],
  [51.93,0,9.338,.086,4.779,.067,.012,34,2.983,.57,0],
  [52.634,0,6.754,0,11.761,.093,-.028,37,6.093,.223,0],
  [53.235,0,4.937,0,17.655,.122,-.043,38,8.061,0,0],
  [53.877,0,4.863,0,17.806,.083,-.041,38,8.041,0,0],
  [54.879,15.907,2.28,-11.442,12.683,-.765,.014,28.1,5.764,.537,0],
  [55.736,14.917,2.198,-8.826,10.317,-.379,.086,28.2,5.675,.637,.2],
  [57.47,11.64,1.985,-3.985,8.45,.229,.15,31.8,4.88,.548,.132],
  [59.3,6.553,1.526,.388,7.15,.228,.038,32,4.311,.61,-.098],
  [60.649,4.432,1.446,1.208,6.55,.121,.029,32,3.976,.563,0],
  [61.397,4.128,1.35,1.391,6.09,.024,.104,33,3.872,.51,-.142],
  [62.395,3.886,1.081,1.337,5.896,-.112,.123,33,3.76,.467,0],
  [63.157,3.267,1.14,2.83,5.612,-.193,.079,33,3.57,.531,-.049],
  [63.71,2.973,1.233,2.957,5.491,.123,.177,34,3.624,.521,.007],
  [64.759,.173,.967,2.989,4.896,.062,.257,34,3.372,.394,.029],
  [65.655,-1.817,.903,1.873,5.21,-.447,.12,34,3.55,.45,-.058],
  [66.061,-1.871,.857,1.557,4.799,-.389,.093,34,3.157,.41,-.137],
  [66.614,-1.894,.834,1.59,4.67,-.319,.067,34,3.087,.456,-.08],
  [67.468,.155,1.422,3.62,6.011,.181,.082,34,3.698,.452,-.029],
  [67.812,.593,1.618,3.322,5.948,.109,.119,34,3.546,.457,-.068],
  [68.273,1.06,1.413,2.98,5.123,.191,.131,34,3.144,.497,-.092],
  [68.907,1.136,1.114,2.291,4.719,.208,-.035,34,2.888,.461,.064],
  [69.623,1.243,.911,1.386,4.266,.334,-.055,34,2.595,.486,.02],
  [70.135,1.284,.911,1.324,4.309,.402,-.019,34,2.631,.504,.014],
  [70.843,1.139,1.189,3.61,5.461,.289,.141,34,3.412,.506,-.067],
  [71.821,2.367,.913,2.39,4.647,.322,.136,33,3.037,.423,.019],
  [72.36,2.747,.336,2.095,1.748,.437,.14,32,1.075,.692,0],
  [72.582,2.727,.371,2.088,1.925,.461,.134,32,1.161,.713,0],
  [73.014,2.537,.653,2.071,3.453,.414,.241,33,2.61,.502,.017],
  [73.411,2.291,.803,2.136,4.251,.269,.214,34,2.81,.483,.042],
  [74.12,2.265,1.105,2.143,5.803,.034,.117,34,3.448,.358,.012],
  [75.392,3.3,1.33,1.499,7.063,.119,.066,35,5.137,.427,0],
  [76.153,3.173,1.41,1.345,7.439,.124,.046,35.4,5.836,.398,0],
  [78.108,0,4.87,0,18.15,0,-.047,38,8.23,0,0],
])

// 减少动态时用固定机位，两个视角同时观察当前时刻的动作，柔和叠化。
const cuts=[0,1.27,5,7.18,9.15,11.36,15.08,18.3,21.53,24.08,26.57,29.17,31.46,34,
  35.82,37.43,38.67,39.94,41.32,43.23,45.71,46.94,48.4,50.22,52.47,54.32,56.32,
  58.43,60.12,62.89,64.353,65.21,67.051,68.94,70.49,71.74,74.26,76.914,80]
function dissolve(current,previous,weight) {
  if(weight>=1)return previous
  if(weight<=0)return current
  return {...current,dissolve:{view:previous,weight}}
}
export function storyView(t,entry,front,aspect,reduced=false) {
  if(reduced) {
    function still(i) {
      if(i===0)return entry
      if(i>=cuts.length-2)return front
      const at=mix(cuts[i],cuts[i+1],.6)
      const view=storyView(at,front,front,aspect)
      return {...view, fov:Math.min(123,view.fov*(at<5?1.07:1.21))}
    }
    const i=Math.max(0,cuts.findLastIndex(x=>x<=t))
    const view=still(i)
    if(!i||t-cuts[i]>.381)return view
    return dissolve(view,still(i-1),1-smooth(0,.38,t-cuts[i]))
  }
  if(t<5){
    const close=frame(aspect,v(-1.5,3,2.39),2.181,-.246,.074,34,1.385,.984)
    const rear=Math.cos(entry.yaw)<-.25
    if(rear&&t<1.17){
      const gold=polar(2.04,2.775,4.36)
      return blendViews(entry,frame(aspect,gold,5.48,2.81,.036,36,2.4,.7),smooth(0,1.32,t))
    }
    const start=rear?1.17:0
    const midway=frame(aspect,v(-.891,3.573,1.431),9.53,-.523,.041,36,5.101,.48)
    const q=smooth(start,4.306,t)
    const view=blendViews(rear?midway:entry,close,q)
    if(!rear)view.radius+=Math.sin(q*Math.PI)*2.27
    view.yaw-=Math.sin(q*Math.PI)*.19
    view.focus=view.radius-.34*Math.sin(q*Math.PI)
    return view
  }
  if(t>=78.108)return front
  // 冰晶的亮边接空球的亮边。切在放爪与滑下树的中间，避免半秒内俯冲七米。
  if(t>39.767&&t<40.118) {
    const high=storyView(39.767,entry,front,aspect)
    const low=frame(aspect,v(-2.577,.824,3.148),5.165-.126*smooth(39.77,40.118,t),-.419,.059,33.5,3.12,.621)
    return dissolve(low,high,1-smooth(39.827,40.107,t))
  }
  // 从暗枝后切进颈铃特写，切点两侧都在树影内，不让摄影机飞越整个林场。
  if(t>53.877&&t<54.2){
    const [x,y,z,d,yaw,pitch,lens,width,macro,focus]=storyRail(53.877)
    return frame(aspect,v(x,y,z),d,yaw+.083*smooth(53.877,54.2,t),pitch,lens,width,macro,focus+d)
  }
  if(t>=54.2&&t<56.41){
    const {p,yaw}=deerRoute(t)
    const lift=smooth(54.36,55.19,t)
    const aim=along(p,yaw,0,1.274+.31*lift,.643-.178*lift)
    const detail=frame(aspect,aim,2.861+lift*2.86,yaw+.831-.34*lift,.078,27,2.081+.918*lift,.684)
    const [x,y,z,d,a,pitch,lens,width,macro,focus]=storyRail(Math.max(54.879,t))
    const side=along(p,yaw,0,1.293,.141)
    const f=smooth(55.859,56.41,t)
    const wide=frame(aspect,side.lerp(v(x,y,z),f),d,a,pitch+.258*(1-f),lens,width,macro,focus+d)
    return blendViews(detail,wide,smooth(54.835,56.41,t))
  }
  const [x,y,z,d,yaw,pitch,lens,width,macro,focus]=storyRail(t)
  // 窄屏把画幅留给探头的兔耳、扶盒的两只手。控制横移和画宽，不改变角色的落点。
  const vertical=1-smooth(.77,1.19,aspect)
  const rabbit=hold(6.134,6.986,7.731,8.397,t)
  const sprout=hold(9.067,9.862,13.968,15.594,t)
  const bird=hold(33.876,34.164,34.25,34.54,t)
  const hand=hold(64.638,65.42,66.659,67.448,t)
  const step=hold(66.236,66.769,66.997,67.478,t)
  const lean=hold(67.766,68.319,70.187,70.818,t)
  const push=hold(72.631,72.961,73.393,74.174,t)
  const offset=globeOffset(t)+vertical*(-.233*rabbit-.259*sprout+.29*bird+.119*hand+.326*step-.195*lean-.148*push)
  const field=width+.474*rabbit+.763*sprout+.317*bird+.312*hand+.658*step+.715*lean+.438*push
  // 透过空球找远窗时，改变眼点高度会让窗框落到枝后。用视场补宽，保住同一条视线。
  const aligned=hold(40.312,41.59,42.981,44.464,t)
  const limit=aligned?d*(1+.503*(1-aligned)):22.7
  const view=frame(aspect,v(x+offset,y,z),d,yaw,pitch,lens,field,macro,focus+d,limit)
  if(t>76.18)return blendViews(view,front,smooth(76.18,78.108,t))
  return view
}

export function veilAt(t,yaw,reduced=false) {
  if(t==null||reduced)return 0
  const cover=(at,width)=>1-smooth(.023,width,Math.abs(t-at))
  return cover(5,.341)-(Math.cos(yaw)<-.25&&!reduced?cover(1.17,.372):0)-cover(54.2,.247)
}

// 盒口是微缩舞台的坐标原点。微距镜头先做等比换算，再按实际短边补安全区。
function miniature(pack,view,aspect,wide=1.4) {
  const {root,scale,body}=pack
  const {aim,radius,yaw,pitch,fov,focus=radius}=view
  const tangent=Math.tan(fov*rad*.5)
  const width=Math.min(wide,radius*tangent*2*1.59)
  const target=root.localToWorld(aim.clone())
  const result=frame(aspect,target,radius*scale,yaw+body.rotation.y,pitch,fov,width*scale,.844,focus*scale,6.5)
  if(aspect<.94)result.aim.y-=.018*scale
  return result
}

// 观众转到动物一侧时顺势升高，越过耳朵和尾巴再看向轨道或穹顶。
// 角度在盒身坐标中计算，三种朝向与减少动态的静态机位共用。
function inspectGift(view,g,angle,scale) {
  const u=g.orbit
  const amount=1-smooth(.17,.956,g.close)
  const yaw=view.yaw-angle+u.x*amount
  const side=g.id==='train'?-yaw:g.id==='musicBox'?yaw:0
  const rise=smooth(.397,1.132,side)*smooth(0,.521,Math.abs(u.x)*amount)
  const over=g.id==='train'?clamp(1.284-.228*(scale-.65),1.117,1.294):Math.atan2(.765,Math.max(.31,scale*.476))
  const floor=mix(.124,over,rise)
  const zoom=mix(1,u.zoom,amount)
  // 纸页展开后始终从有字的一面观察，避免字迹从背面透出来。
  let azimuth=yaw
  if(g.id==='letter'&&Math.abs(yaw)>.96)azimuth=Math.sign(yaw)*(.96+.47*Math.tanh((Math.abs(yaw)-.96)/.47))
  if(g.id==='train'&&yaw<-.53)azimuth=-.53-.773*Math.tanh((-yaw-.53)/.773)
  view.yaw=angle+azimuth
  view.pitch=clamp(view.pitch+u.y*amount,floor,1.319)
  view.radius*=zoom
  view.focus*=zoom
}

export function giftView(g,pack,item,entry,aspect,reduced=false) {
  const {age,id}=g
  const {body,spec,scale}=pack
  const angle=body.rotation.y
  const q=clamp(age/untying)
  const sweep=smooth(.61,1.879,age)
  const opening=smooth(1.653,2.4,age)
  const side=g.slot==='green'?-.45:.421
  const aim=pack.rim.getWorldPosition(v())
  aim.y+=scale*(.083*(1-sweep)-.094*sweep+.169*opening)
  aim.x+=.12*side*(1-sweep)
  const width=spec.w+.59+.46*hold(.573,.835,1.096,1.469,age)
  const from=frame(aspect,aim,2.934+scale*.36-.456*sweep+.53*opening,
    angle+side*(1.18-.667*q),.535-.239*sweep+.377*opening,33.6,width,.67)
  const duration=performances[id].show
  const requested=reduced?{...g,show:duration,action:null}:g
  const local=item.view?.(requested)??{aim:v(0,.217,0),radius:2.81,yaw:.18,pitch:.53,fov:32}
  const wide=id==='train'||id==='whale'?1.73:id==='cleats'?1.59:1.47
  const stage=miniature(pack,local,aspect,local.wide??wide)
  let view=blendViews(from,stage,smooth(2.016,2.465,age))
  if(reduced){
    if(g.orbit&&age>=untying)inspectGift(stage,g,angle,scale)
    return dissolve(stage,entry,1-smooth(0,untying,age))
  }
  // 从后侧开盒时先绕过树冠，再落到缎带上方。沿切线掠过分枝不穿树心。
  const entryAngle=Math.atan2(Math.sin(entry.yaw-angle),Math.cos(entry.yaw-angle))
  const rear=Math.abs(entryAngle)>1.671
  const converge=smooth(0,rear?1.177:.894,age)
  if(!converge)return entry
  view=blendViews(entry,view,converge)
  view.radius+=Math.sin(Math.PI*converge)*(rear?5.64:1.012)
  view.pitch+=Math.sin(Math.PI*converge)*(rear?.256:.028)
  if(g.orbit&&age>untying)inspectGift(view,g,angle,scale)
  return view
}

export function actorView(act,work,entry,aspect,reduced=false,exit=entry) {
  const {id,t,variant}=act
  if(reduced)return exit
  const bounce=hold(0,.891,actors[id]-.786,actors[id],t)
  let view
  if(id==='robin'){
    // 后半圈保留树冠与遮挡，等鸟从左侧掠出再贴近，跟到脚爪落稳。
    const turn=smooth(.467,2.92,t),near=smooth(2.236,3.466,t)
    const point=work.robin.clone().add(v(0,.172,0))
    const aim=v(point.x*.373,6.42+(point.y-6.42)*.59,.214).lerp(point,near)
    const yaw=.453-.726*turn+.441*near
    const range=mix(8.48,2.333,near)
    const focus=range-(point.z-aim.z)*Math.cos(yaw)-(point.x-aim.x)*Math.sin(yaw)
    view=frame(aspect,aim,range,yaw,.02+.078*near,37-3*near,mix(6.31,1.735,near),
      .224+.487*near,focus)
  }else if(id==='rabbit'){
    const target=work.rabbit.clone().add(v(.147,.389,.003))
    view=frame(aspect,target,2.741,-.42+.21*smooth(.69,2.82,t),variant?.324:.262,32,1.924,.713)
  }else if(id==='squirrel'){
    const peek=hold(1.471,1.981,2.299,2.926,t)
    const target=work.squirrel.clone().add(v(.042+.198*peek,.331+.004*peek,.038-.08*peek))
    view=frame(aspect,target,2.65-.815*peek,.388-.327*smooth(.294,2.409,t),.015+.052*peek,
      33,1.861-.622*peek,.747)
  }else if(id==='deer'){
    const target=work.deer.clone().add(v(aspect<.77?.226:-.38,1.086,.19))
    if(variant)target.lerp(work.santa.clone().add(v(0,1.203,.103)),.3)
    view=frame(aspect,target,5.433,aspect<.77?-.26:.314,.039,33,3.362,.538)
  }else {
    const target=work.santa.clone().add(v(0,1.188,.06))
    if(work.lid)target.lerp(work.lid,.535*hold(1.46,2.362,3.812,4.487,t))
    const wave=variant===1?hold(1.66,2.898,4.2,5.188,t):0
    target.y+=.434*wave
    const tap=work.lid?hold(.715,2.122,3.887,5.16,t):0
    const angle=tap?({green:-.814,ivory:.408,red:-.704})[act.box]:0
    const white=act.box==='ivory'?tap:0
    if(white)target.lerp(v(1.016,.841,2.013),white)
    view=frame(aspect,target,5.61+wave*.72-.66*tap-.842*white,mix(.198-.366*smooth(.553,4.511,t),angle,tap),
      .063+.119*tap-.148*white,32,3.34-.36*tap-.576*white,.531)
  }
  const begin=t<actors[id]*.5?entry:exit
  if(!bounce)return begin
  const fly=blendViews(begin,view,bounce)
  const offset=Math.abs(Math.atan2(Math.sin(begin.yaw-view.yaw),Math.cos(begin.yaw-view.yaw)))
  if(offset>1.9)fly.radius+=3.576*Math.sin(bounce*Math.PI)
  return fly
}

export function endingView(t,entry,front,aspect,point,reduced=false) {
  if(reduced)return front
  const table=frame(aspect,v(0,.778,1.88),6.741,.059,.243,35,6.434,.413)
  if(t<1.2)return blendViews(entry,table,smooth(0,1.2,t))
  const track=frame(aspect,v(.012,.264,2.739),3.594,-.227,.578,36,3.287,.62)
  if(t<4.02)return blendViews(table,track,smooth(1.922,4.02,t))
  const q=smooth(4.02,5.868,t)
  const aim=point.clone().lerp(v(-1.5,3,2.39),smooth(5.18,5.891,t))
  const move=frame(aspect,aim,mix(3.644,2.257,q),-.216-.267*q+.221*smooth(6.051,6.88,t),
    .531-.493*q,34.8-.78*q,3.12-1.633*q,.803+.172*q)
  if(t<4.401)return blendViews(track,move,smooth(4.02,4.401,t))
  return blendViews(move,front,smooth(6.825,8,t))
}

