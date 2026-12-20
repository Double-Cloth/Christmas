import { clamp, mix, polar, smooth, v, wishLanding } from './shared.js'
import { along, deerRoute, globeOffset, hold, path, pose } from './cast/blocking.js'
import { characterDuration, untying } from './story.js'
import { performances } from './selection.js'
import { homeBeat, wishBeat } from './beats.js'
import { trunkHeight, trunkPoint } from './branches.js'
import { minimumPitch } from './camera.js'
import { forks } from './cast/climb.js'

const rad=Math.PI/180
export const eyeOf=view=>polar(view.radius*Math.cos(view.pitch),view.yaw,
  view.radius*Math.sin(view.pitch)).add(view.aim)

export function blendViews(a,b,f) {
  if(f<=0)return a
  if(f>=1)return b
  const delta=b.yaw-a.yaw
  return {
    aim:v().lerpVectors(a.aim,b.aim,f),
    radius:mix(a.radius,b.radius,f),
    yaw:a.yaw+Math.atan2(Math.sin(delta),Math.cos(delta))*f,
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
  return t=>{
    const i=keys.findIndex(key=>key[0]>=t)
    if(i<0)return keys.at(-1).slice(1)
    if(i===0)return keys[0].slice(1)
    return columns.map(list=>list[i][1]===list[i-1][1]?list[i][1]:pose(t,...list))
  }
}

// 时间、目标三坐标、距离、方位、俯仰、视场、动作宽度、景深强度、相对焦平面。
const wishRail=track([
  [0,     0,4.87,0,18.15,0,-.047,38,7.95,0,0],
  [1.19,  0,5.83,0,15.58,0,-.049,39,7.62,.08,0],
  [1.78,  0,5.46,.27,14.83,0,-.022,39,7.42,.09,-.38],
  [2.82,  0,2.64,1.42,12.43,0,.176,39,7.28,.18,-.51],
  [3.94,  0,1.35,1.98,10.68,0,.379,39,6.59,.36,-.12],
  [4.47,  0,1.52,1.67,11.24,0,.318,39,7.64,.27,-.26],
  [5.91,  0,3.17,.26,15.38,0,.093,40,10.21,.09,-.32],
  [7.64,  0,4.61,0,16.24,0,.006,40,10.48,0,0],
  [9.57,  0,5.93,0,15.55,0,-.039,40,9.27,.07,0],
  [10.68, 0,6.16,0,15.96,0,-.046,40,8.61,.06,0],
  [11.94, 0,5.54,0,18.91,0,-.045,40,8.57,0,0],
  [14,    0,4.87,0,18.15,0,-.047,38,7.95,0,0],
])

export function wishView(t,entry,front,aspect,reduced=false) {
  if(reduced)return entry
  const [x,y,z,d,,a,f,w,k,focus]=wishRail(t)
  // 让光点沿铜线绕树，镜头只走 54 度，尽量停在看得见星面的一侧。
  const turn=Math.sin(entry.yaw*2)<-1e-6?1:-1
  const yaw=entry.yaw+turn*54*rad*smooth(2.57,11.3,t)
  const aim=wishLanding(entry.yaw).multiplyScalar(z/2.08)
  aim.set(aim.x+x,y,aim.z)
  const view=frame(aspect,aim,d,yaw,a,f,w,k,d+focus)
  if(t<1.46)return blendViews(entry,view,smooth(0,1.46,t))
  if(t>12.07)return blendViews(view,{...front,yaw},smooth(12.07,wishBeat.end,t))
  return view
}

const storyRail=track([
  [5,     -.108,.58,.15,2.94,-.51,.022,32,1.66,.69,.02],
  [6.47,  -.204,.491,.11,2.063,-.41,.118,32,1.28,.8,-.025],
  [7.75,  -.644,.59,-.066,3.16,-.265,.09,33,2.12,.665,.12],
  [8.85,  -.403,.625,.11,2.46,-.139,.099,33,1.55,.73,.015],
  [9.4,   -.321,.621,.139,2.372,-.078,.118,33.6,1.43,.78,-.015],
  [9.851, -.39,.592,.158,2.463,.014,.153,34,1.415,.58,-.018],
  [10.691,-.204,.517,.115,2.06,.135,.156,35,1.26,.718,.057],
  [10.95, -.183,.516,.105,2.06,.148,.138,35.6,1.28,.65,-.032],
  [11.61, -.145,.521,.071,2.168,.139,.086,36,1.36,.59,.02],
  [12.82, -.095,.564,.034,2.557,.111,.037,37.3,1.388,.52,0],
  [14,    -.045,.789,0,3.731,.049,-.016,38,1.896,.4,0],
  [14.8,  0,1.047,0,4.781,.016,-.038,39,2.732,.32,-.15],
  [15.63, 0,1.367,0,6.045,-.029,-.036,39.5,4.339,.29,-.35],
  [16.87, 0,1.887,0,8.235,-.088,-.027,40,6.55,.22,-.7],
  [18.18, 0,2.444,0,11.119,-.14,-.034,40,7.765,.17,-.57],
  [20.33, 0,3.458,0,15.662,-.2,-.037,40,8.08,.08,0],
  [21.7,  0,4.001,0,17.279,-.235,-.035,39.5,8.08,0,0],
  [22.75, 0,4.155,0,17.571,-.242,-.034,39,8.08,0,0],
  [24.05, 0,4.155,0,17.571,-.242,-.034,39,8.08,0,0],
  [24.53,-3.046,.912,1.2,6.26,-.236,.159,35,3.87,.455,-.21],
  [25.64,-2.787,.772,2.488,4.313,-.092,.151,35,2.61,.606,-.13],
  [26.43,-2.613,.838,2.541,4.139,.024,.115,35,2.49,.622,-.091],
  [27.553,-2.43,1.156,2.413,4.212,.158,.064,35,2.445,.6,-.071],
  [28.19,-2.402,1.181,2.39,4.172,.193,.061,35,2.44,.602,-.051],
  [28.975,-2.451,.918,2.53,4.479,.221,.089,35,2.69,.527,-.085],
  [29.117,-2.451,.918,2.53,4.479,.221,.089,35,2.69,.527,-.085],
  [29.46,1.111,2.955,2.607,5.081,.485,.058,35,3.09,.485,-.066],
  [30.49,1.746,4.405,1.985,4.124,.601,.047,35,2.548,.535,-.093],
  [31.29,1.74,5.179,1.953,3.555,.513,.046,34,2.178,.618,-.032],
  [32.179,1.532,5.292,1.921,3.096,.346,.055,34,1.905,.704,-.033],
  [33.5,1.39,5.191,1.884,3.828,.168,.05,34,2.359,.605,-.088],
  [33.701,1.39,5.191,1.884,3.828,.168,.05,34,2.359,.605,-.088],
  [34.078,1.382,2.587,1.25,10.951,.168,.064,36,8.887,.268,-.657],
  [35.183,.674,2.199,1.724,10.263,.144,.074,36,7.697,.285,-.736],
  [36.35,.797,3.206,1.849,7.975,.154,.068,36,5.703,.385,-.128],
  [36.982,.888,3.78,1.89,6.746,.156,.061,36,4.902,.441,-.037],
  [38.091,.349,5.476,1.62,6.733,.07,.049,36,4.48,.419,.03],
  [39.253,-.48,7.136,1.17,5.181,-.057,.06,35,3.215,.57,-.029],
  [39.722,-.48,7.136,1.17,5.181,-.057,.06,35,3.215,.57,-.029],
  [40.088,-2.576,.824,3.149,5.165,-.419,.059,33.5,3.12,.621,-.085],
  [40.977,-1.787,.731,3.329,4.17,-.523,.052,33,2.494,.5,0],
  [41.747,-1.475,.591,3.38,3.582,-.464,-.041,32.5,2.045,.966,32.8],
  [42.45,-1.475,.591,3.38,3.187,-.46,-.043,32.5,1.962,1,26.1],
  [43.49,-1.475,.591,3.38,2.686,-.453,-.032,32,1.92,.985,.008],
  [44.904,-1.475,.591,3.38,2.935,-.268,.059,32,2.277,.886,.025],
  // 沿绳向后看清卷轴与兔脚。挂环吃力后连续上移，跟住松鼠离开脚蹬的前两跳。
  [45.531,-1.526,.801,3.317,4.436,-.218,.068,32.5,2.897,.706,.012],
  [46.379,-1.658,1.836,3.055,8.319,-.177,.054,34,4.211,.409,.053],
  [46.69,-1.662,2.028,2.877,9.038,-.162,.045,34,4.349,.358,.014],
  [47.157,-1.521,2.561,2.84,10.944,-.126,.045,34,4.901,.344,.014],
  [47.704,-1.054,2.946,2.739,12.394,-.071,.036,34.5,5.893,.281,-.163],
  [47.893,-.766,3.25,2.612,12.782,-.039,.025,35,6.586,.253,-.242],
  [48.395,.449,4.645,2.257,9.895,.056,-.009,35,6.051,.305,-.259],
  [48.978,1.456,5.981,1.824,6.897,.191,-.038,35,4.32,.431,-.163],
  [49.487,1.466,7.001,1.346,5.968,.279,-.038,35,3.746,.482,-.053],
  [50.69,.491,8.996,.492,5.692,.217,.006,34.5,3.36,.54,.025],
  [51.381,.091,9.369,.129,5.054,.108,.019,34,2.978,.586,.04],
  [51.979,.091,9.369,.129,5.054,.108,.019,34,2.978,.586,.04],
  [52.436,0,5.41,0,15.643,.108,-.015,38,8.061,.09,0],
  [53.595,0,4.878,0,17.796,.108,-.038,38,8.061,0,0],
  [54.2,0,4.878,0,17.796,.108,-.038,38,8.061,0,0],
  [56.41,14.012,2.431,-6.991,8.571,.164,.143,32,5.12,.484,.053],
  [57.47,11.64,2.295,-3.985,8.21,.229,.109,32,4.88,.528,.112],
  [59.3,6.553,1.526,.388,7.15,.228,.038,32,4.311,.61,-.098],
  [60.649,4.432,1.446,1.208,6.55,.121,.029,32,3.976,.563,0],
  [61.397,4.128,1.35,1.391,6.09,.024,.104,33,3.872,.51,-.142],
  [62.395,3.886,1.081,1.337,5.896,-.112,.123,33,3.76,.467,0],
  [63.157,3.267,1.14,2.66,5.772,-.087,.11,33.6,3.617,.498,-.049],
  [63.71,2.856,1.213,2.979,5.747,.046,.152,34,3.687,.509,.007],
  [64.759,.173,.967,2.989,5.54,-.073,.207,34,3.56,.394,.029],
  [65.655,-1.817,.903,1.873,5.264,-.318,.138,34,3.55,.45,-.058],
  [66.061,-1.871,.857,1.557,5.098,-.317,.102,34,3.377,.41,-.137],
  [66.614,-1.695,.891,1.741,5.296,-.215,.088,34,3.405,.456,-.08],
  [67.468,.155,1.401,3.567,5.956,.082,.092,34,3.694,.452,-.029],
  [67.812,.593,1.514,3.345,5.845,.138,.118,34,3.577,.457,-.068],
  [68.273,1.06,1.392,2.98,5.524,.19,.114,34,3.464,.497,-.092],
  [68.907,1.136,1.114,2.291,5.152,.214,.034,34,3.2,.461,.064],
  [69.623,1.243,.911,1.386,4.811,.307,-.03,34,3.042,.486,.02],
  [70.135,1.284,.933,1.487,4.946,.329,.014,34,3.105,.504,.014],
  [70.923,1.345,1.167,3.493,5.673,.311,.122,34,3.481,.506,-.067],
  [71.791,2.326,.861,2.401,4.882,.345,.146,33,3.017,.483,.019],
  [72.1,2.467,.773,2.228,4.757,.36,.148,33,2.909,.49,.019],
  [72.302,2.698,.402,2.126,2.249,.425,.161,33,1.364,.697,0],
  [72.792,2.698,.402,2.126,2.249,.425,.161,33,1.364,.697,0],
  [73.621,2.435,.779,2.169,4.137,.319,.173,33.6,2.683,.489,.038],
  [74.56,2.503,1.19,2.025,6.337,.172,.093,34,4.124,.399,.012],
  [75.53,3.149,1.397,1.541,7.441,.119,.06,35,5.297,.38,0],
  [75.973,3.149,1.397,1.541,7.441,.119,.06,35,5.297,.38,0],
])

// 远距离跨越在相同表演时刻交叠两台固定机位。两端只取一次，不让相机经过中间的树心。
const edits=[
  [24.05,24.53],[29.117,29.46],[33.701,34.078],[39.722,40.088],
  [51.979,52.436],[72.1,72.302],
]

// 减少动态时用固定机位，两个视角同时观察当前时刻的动作，柔和叠化。
const cuts=[0,1.27,5,7.18,9.15,11.36,13.52,15.08,16.73,18.3,21.53,24.08,26.57,29.17,31.46,34,
  35.82,37.43,38.67,39.94,41.32,43.23,45.68,47.18,48.569,49.562,50.502,52.47,54.32,56.32,
  58.43,60.12,62.89,64.353,65.21,67.051,68.94,70.49,71.74,74.26,76.914,80]
function dissolve(current,previous,weight) {
  if(weight>=1)return previous
  if(weight<=0)return current
  return {...current,dissolve:{view:previous,weight}}
}
const crossBranch=yaw=>Math.cos(yaw+.246)<.54
export function storyView(t,entry,front,aspect,reduced=false,height=Infinity,room=height<=460?64:78) {
  if(reduced) {
    // 两路都从原时刻定格，含矮屏为播放栏预留的视场与移轴。叠化只改变权重。
    function still(i) {
      if(i===0)return entry
      if(i>=cuts.length-2)return front
      // 固定镜头须留住叠化结束前长出的树梢，幼苗和低枝各多停一档。
      const growth=cuts[i]>=11.36&&cuts[i]<24.08
      // 松鼠逐枝起跳时，机位要兼顾较低的蹬地脚与上方牵线的知更鸟。
      const ascent=cuts[i]>=47.18&&cuts[i]<52.47
      const at=growth?Math.min(24.05,cuts[i+1]+.38):mix(cuts[i],cuts[i+1],ascent?.368:cuts[i]===45.68?.845:.6)
      const shot=storyView(at,front,front,aspect,false,height,room)
      const view=shot.dissolve?.weight>.5?shot.dissolve.view:shot
      const factor=growth?1.019:ascent?1.34:at<5?1.07:1.21
      return {...view,dissolve:null,fov:Math.min(123,view.fov*factor)}
    }
    const i=Math.max(0,cuts.findLastIndex(x=>x<=t))
    const view=still(i)
    if(!i||t-cuts[i]>.381)return view
    return dissolve(view,still(i-1),1-smooth(0,.38,t-cuts[i]))
  }
  const shot=storyShot(t,entry,front,aspect)
  // 按实际栏高向下扩展，合并竖屏原有的树梢移轴。保留眼点和空球透过远窗的光轴。
  // 小方窗的两排控件可能占去三分之一高度。保住上沿，给脚掌留出实际所需的雪面。
  const stacked=.152*smooth(.269,.38,room/height)
  const limit=.215+stacked-.045*hold(11.36,13.98,24.05,25.42,t)
  const inset=smooth(.46,.701,aspect)*clamp((room/height-.09)*1.46,0,limit)*hold(4.524,5.526,75.973,78.273,t)
  if(!inset)return shot
  const fit=view=>({...view,shift:(view.shift??0)*(1-inset)+inset/2,fov:2*Math.atan(Math.tan(view.fov*rad/2)/(1-inset))/rad})
  const view=fit(shot)
  if(shot.dissolve)view.dissolve={...shot.dissolve,view:fit(shot.dissolve.view)}
  return view
}
function storyShot(t,entry,front,aspect) {
  if(t<5){
    const close=frame(aspect,v(-1.5,3,2.39),2.181,-.246,.074,34,1.385,.984)
    const rear=crossBranch(entry.yaw)
    if(rear&&t<1.17){
      const near={...entry,aim:entry.aim.clone().lerp(polar(2.04,entry.yaw,4.36),.276),
        radius:entry.radius*.856,focus:entry.radius*.83}
      return blendViews(entry,near,smooth(0,1.17,t))
    }
    const start=rear?1.17:0
    const midway=frame(aspect,v(-.891,3.573,1.431),9.53,-.523,.041,36,5.101,.48)
    const q=smooth(start,4.306,t)
    const view=blendViews(rear?midway:entry,close,q)
    if(!rear)view.radius-=Math.sin(q*Math.PI)*.072*(entry.radius-close.radius)
    view.yaw-=Math.sin(q*Math.PI)*.08
    view.focus=view.radius-.34*Math.sin(q*Math.PI)
    return view
  }
  if(t>=78.273)return front
  for(const [start,end] of edits) {
    if(t<=start)break
    if(t<end)return dissolve(storyShot(end,entry,front,aspect),storyShot(start,entry,front,aspect),
      1-smooth(start,end,t))
  }
  // 树星落稳后在暗枝遮挡处切至颈铃。平行跟拍，稍稍后退，渐渐带出完整骑姿。
  if(t>=54.2&&t<57.47){
    const {p,yaw}=deerRoute(t)
    const lift=smooth(54.352,56.34,t)
    const aim=along(p,yaw,0,0,.638-.571*lift)
    aim.y=pose(t,[54.2,2.187],[55.36,2.329],[56.51,2.443],[57.47,2.295])
    const detail=frame(aspect,aim,4.892+3.681*lift,.433-.269*lift,.083+.06*lift,
      32,2.552+2.568*lift,.623-.139*lift)
    if(t<=56.41)return detail
    const [x,y,z,d,a,pitch,lens,width,macro,focus]=storyRail(t)
    const wide=frame(aspect,v(x,y,z),d,a,pitch,lens,width,macro,focus+d)
    return blendViews(detail,wide,smooth(56.41,57.47,t))
  }
  const [x,y,z,d,yaw,pitch,lens,width,macro,focus]=storyRail(t)
  // 窄屏把画幅留给探头的兔耳、扶盒的两只手。控制横移和画宽，不改变角色的落点。
  const vertical=1-smooth(.77,1.19,aspect)
  const rabbit=hold(6.134,6.986,7.731,8.397,t)
  const sprout=hold(8.766,10.137,13.591,15.736,t)
  const ears=hold(12.17,13.81,14.84,16.69,t)
  const spread=hold(12.117,13.293,16.654,18.436,t)
  const basket=hold(19.26,22.75,24.05,24.53,t)
  const hand=hold(64.638,65.42,66.659,67.448,t)
  const step=hold(66.236,66.769,66.997,67.478,t)
  const lean=hold(67.766,68.319,70.187,70.818,t)
  const push=hold(72.792,73.437,73.793,74.637,t)
  const offset=globeOffset(t)+vertical*(-.233*rabbit-.234*sprout-.134*ears-.51*basket+.119*hand+.326*step-.195*lean-.148*push)
  const field=width+.474*rabbit+(.763-.533*smooth(11.78,14.71,t))*sprout+
    (.259+.174*smooth(14.52,16.32,t))*spread+.158*basket+.312*hand+.534*step+.58*lean+.238*push
  // 透过空球找远窗时，改变眼点高度会让窗框落到枝后。用视场补宽，保住同一条视线。
  const aligned=hold(40.312,41.59,42.981,44.464,t)
  const limit=aligned?d*(1+.503*(1-aligned)):22.7
  const view=frame(aspect,v(x+offset,y,z),d,yaw,pitch,lens,field,macro,focus+d,limit)
  // 竖屏先容纳左右枝梢，再将天空的富余画幅留给近处的雪地。
  if(t>10.95&&t<=24.05) {
    const tip=trunkPoint(trunkHeight(t)).sub(view.aim)
    const depth=tip.x*Math.sin(yaw)+tip.z*Math.cos(yaw)
    const c=Math.cos(view.pitch),s=Math.sin(view.pitch)
    const top=(c*tip.y-s*depth)/((view.radius-s*tip.y-c*depth)*Math.tan(view.fov*rad/2))
    view.shift=Math.max(0,.392-.5*top)*smooth(10.95,13.946,t)
  }
  if(t>75.973)return blendViews(view,front,smooth(75.973,78.273,t))
  return view
}

export function veilAt(t,yaw,reduced=false) {
  if(t==null||reduced)return 0
  const cover=(at,width)=>1-smooth(.023,width,Math.abs(t-at))
  return cover(5,.341)-(crossBranch(yaw)?cover(1.17,.372):0)-cover(54.2,.247)
}

// 保持取景宽度不变。窄屏共用接近固定的水平视场，避免同一次移焦同时大幅改变透视。
function parcelLens(result,aspect,range,stageWidth=0) {
  if(aspect<1.08){
    const half=result.radius*Math.tan(result.fov*rad*.5)
    // 场边观众比盒口更宽。先按全景选定水平视场，近景退到全景时不会突然触及退镜上限。
    const tangent=Math.max(.266,stageWidth/(2*6.45))
    const next=clamp(half*aspect/tangent,range*.925,Math.min(range*1.96,6.5))
    const distance=mix(next,result.radius,smooth(.79,1.08,aspect))
    result.focus=Math.max(.12,result.focus+distance-result.radius)
    result.radius=distance
    result.fov=2*Math.atan(half/distance)/rad
  }
  return result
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
  return parcelLens(result,aspect,radius*scale,(view.stageWidth??0)*scale)
}

// 观众转到动物一侧时顺势升高，越过耳朵和尾巴再看向轨道或穹顶。
// 角度在盒身坐标中计算，三种朝向与减少动态的静态机位共用。
function inspectGift(view,g,angle,scale,u=g.orbit) {
  const yaw=view.yaw-angle+u.x
  const side=g.id==='train'?-yaw:g.id==='musicBox'?yaw:0
  const rise=smooth(.397,1.132,side)*smooth(0,.521,Math.abs(u.x))
  const over=g.id==='train'?clamp(1.284-.228*(scale-.65),1.117,1.294):Math.atan2(.765,Math.max(.31,scale*.476))
  const floor=mix(.124,over,rise)
  // 纸页展开后始终从有字的一面观察，避免字迹从背面透出来。
  let azimuth=yaw
  if(g.id==='letter'&&Math.abs(yaw)>.96)azimuth=Math.sign(yaw)*(.96+.47*Math.tanh((Math.abs(yaw)-.96)/.47))
  if(g.id==='train'&&yaw<-.53)azimuth=-.53-.773*Math.tanh((-yaw-.53)/.773)
  view.yaw=angle+azimuth
  view.pitch=clamp(view.pitch+u.y,floor,1.319)
  view.radius*=u.zoom
  view.focus*=u.zoom
}

// 让盒子滑到镜头前。机位从雪道终点取景，既不随滑行动作冲向观众，也不受入口方位影响。
function wrappingView(g,pack,aspect,reduced) {
  const {age,id}=g,{spec,scale}=pack
  const photo=id==='camera'
  const platform=photo?pack.photoPlatform:pack.platform
  const aim=platform?platform.point.clone().add(pack.rim.position):pack.rim.getWorldPosition(v())
  const angle=platform?.yaw??pack.body.rotation.y
  // 减少动态时从固定机位看完整条滑道，相机盒还要容纳向两侧绕开的行程。
  if(reduced){
    aim.z-=.238
    return frame(aspect,aim,5.048,photo?.057:angle,photo?.31:.463,34,photo?2.952:2.548,.604)
  }
  const settle=smooth(.085,photo?1.554:1.227,age)
  const open=smooth(1.041,2.358,age)
  const side=g.slot==='green'?-.018:.067
  const top=id==='cleats'||id==='letter'||id==='whale'
  aim.y+=scale*mix(-.162,.173,open)
  aim.z-=(photo?2.984:.648)*(1-settle)
  if(photo)aim.x+=angle*1.173*(1-settle)
  const yaw=angle*(.754+.246*settle)+mix(side,.124,open)
  const width=Math.max(spec.w+.681,1.884)+(1-settle)*.665
  const radius=3.392+.424*scale+(1-settle)*(photo?1.777:1.126)+open*.57+(g.slot==='ivory'?.34:0)
  const pitch=.373+.055*settle+(top?.182:.116)*open
  return parcelLens(frame(aspect,aim,radius,yaw,pitch,34,width,.604),aspect,radius)
}

export function giftView(g,pack,item,entry,aspect,reduced=false,exit=entry,height=Infinity) {
  const {age,id}=g
  if(age<=0)return g.close?exit:entry
  const from=wrappingView(g,pack,aspect,reduced)
  const closing=g.close>0&&g.before>=untying
  const fade=.542
  // 刚从角色或星愿特写转入就取消，先退回原来的画面，再接自由视角。
  if(g.close&&g.before<fade&&entry!==exit&&
    (entry.yaw!==exit.yaw||entry.pitch!==exit.pitch||entry.radius!==exit.radius||!entry.aim.equals(exit.aim))){
    const f=1-age/g.before
    if(f>=.46)return dissolve(exit,entry,1-smooth(.46,1,f))
    return dissolve(entry,from,smooth(0,fade,g.before)*(1-smooth(0,.46,f)))
  }
  const into=smooth(0,closing?1.097:fade,age)
  if(into<1)return dissolve(from,g.close?exit:entry,1-into)
  const blend=reduced?smooth(2.157,untying,age):smooth(2.194,3.722,age)
  if(!blend)return from
  const back=closing?smooth(.013,.925,g.close):0
  if(back>=1)return from
  const requested=reduced?{...g,reduced,show:performances[id].show,action:null,close:0}:closing?{...g,close:0}:g
  const local=item.view?.(requested,aspect,height)??{aim:v(0,.217,0),radius:2.81,yaw:.18,pitch:.53,fov:32}
  const wide=id==='train'||id==='whale'?1.73:id==='cleats'?1.59:1.47
  const stage=miniature(pack,local,aspect,local.wide??wide)
  let view=reduced?dissolve(stage,from,1-blend):blendViews(from,stage,blend)
  const move=g.startOrbit
  if(move&&!move.near){
    const previous={...view}
    inspectGift(previous,requested,pack.body.rotation.y,pack.scale,move.from)
    inspectGift(view,requested,pack.body.rotation.y,pack.scale)
    view=dissolve(view,previous,move.weight)
  }else if(g.orbit&&age>=untying)inspectGift(view,requested,pack.body.rotation.y,pack.scale)
  if(local.insert){
    const side=miniature(pack,local.insert,aspect,local.insert.wide)
    if(g.orbit)inspectGift(side,requested,pack.body.rotation.y,pack.scale)
    view=dissolve(view,side,local.insert.weight)
  }
  if(!closing)return view
  // 在侧拍或操作回正的叠化中途按返回，先淡出较弱的机位，再接回盒口。
  if(view.dissolve){
    const {view:other,weight}=view.dissolve
    const main={...view,dissolve:null}
    const strong=weight>.5?other:main,weak=weight>.5?main:other
    const fraction=Math.min(weight,1-weight),end=.46*fraction
    if(g.close<end)return dissolve(strong,weak,fraction*(1-smooth(0,end,g.close)))
    return dissolve(strong,from,smooth(end,.925,g.close))
  }
  // 收纳从主动返回时的特写起步，镜头先停在盒沿，再开始反向合盖。
  // 大角度手动观察或极近的细节跨过盒壁时切换机位，避免在几帧内绕回正面。
  const turn=Math.abs(Math.atan2(Math.sin(from.yaw-view.yaw),Math.cos(from.yaw-view.yaw)))
  const shift=Math.hypot(turn,from.pitch-view.pitch)
  const ratio=from.radius/view.radius
  if(reduced||shift>.354||ratio>2.25||ratio<.489)return dissolve(view,from,back)
  return blendViews(view,from,back)
}

export function actorView(act,work,entry,aspect,reduced=false,exit=entry,height=768,room=height<=460?64:78) {
  const {id,t,variant}=act
  const end=characterDuration(act)
  if(reduced){
    if(id==='santa'&&variant===2&&act.box==='red'&&t>0&&t<end){
      // 鹿在竖屏靠左，横屏会从红盒旁向右退。两种站位共用一幅定镜，随画幅渐留右侧空地。
      const pair=smooth(.639,.77,aspect)
      const side=mix(.591,1.22,pair)*(1-smooth(1.027,1.176,aspect))
      // 以整棵树和雪面为基准。底栏所占高度从雪面下方补足，双排控件也不盖住敲击点。
      const span=12.32/Math.max(.46,1-room/height)
      const aim=v(side,4.742-(span-12.32)*.5,1.54)
      const width=Math.max(mix(9.512,10.915,pair),span*aspect)
      const still=frame(aspect,aim,18.821,0,-.047,36.25,width)
      still.pitch=Math.max(still.pitch,minimumPitch(still.radius,aim))
      return dissolve(still,exit,1-hold(0,.275,end-.278,end,t))
    }
    if(id!=='deer'||!variant||aspect>=.77||t<=0||t>=end)return exit
    // 来回绕经三盒外沿。减动版在同一台全景机位看完，不把视线拉到鹿鼻前再退回。
    const still=frame(aspect,v(.171,2.687,3.263),15.23,.186,.097,31,10.124,.35)
    return dissolve(still,exit,1-hold(0,.248,end-.246,end,t))
  }
  const approach=hold(0,.514,end-.524,end,t)
  const begin=t<end*.5?entry:exit
  if(!approach)return begin
  let view
  if(id==='robin'){
    // 知更鸟掠出左侧枝叶后横穿画面。先在两端留出羽翼的距离，靠近落枝时再缓缓推近。
    const point=work.robin.clone().add(v(0,.172,0))
    const aim=path(t,[0,.874,6.079,.214],[1.011,.84,6.67,.214],[1.821,.083,7.46,.214],
      [2.353,-1.228,6.903,.91],[2.623,-1.038,6.363,1.953],[3.017,.283,5.721,2.912],
      [3.392,1.384,5.481,3.167],[3.771,2.137,5.607,2.464],[4.192,2.364,5.656,1.446])
    const near=smooth(2.119,3.68,t)
    const yaw=.18-.296*smooth(.254,2.803,t)
    const pitch=.021-.195*smooth(.738,3.158,t)
    const range=8.48*Math.pow(2.32/8.48,near)
    const focus=range-(point.z-aim.z)*Math.cos(yaw)-(point.x-aim.x)*Math.sin(yaw)
    view=frame(aspect,aim,range,yaw,pitch,40,range*.756,.224+.487*near,focus)
  }else if(id==='rabbit'){
    // 视线在前后两枚雪印间移动，让兔子自己跳过画面，落地时镜头不跟趾尖一起刹住。
    const hop=work.rabbitHop
    const target=hop?hop.from.at.clone().lerp(hop.to.at,smooth(0,1,hop.travel)):work.rabbit.clone()
    const side=!variant&&aspect<.77
    target.y+=.467
    target.x+=side?.059:.147
    target.z+=side?-.146:.003
    const yaw=side?.465+.171*smooth(.491,2.51,t):-.42+.21*smooth(.69,2.82,t)
    view=frame(aspect,target,side?2.417:2.741,yaw,side?.215:variant?.324:.262,32,side?1.573:1.924,.713)
  }else if(id==='squirrel'){
    // 从常驻枝到照金球的低枝。保持两处落脚点可见，取跳弧中段的少量升幅。
    const peek=hold(1.124,1.986,2.464,3.339,t)
    const slide=hold(.419,1.328,2.879,3.727,t)
    const lift=.328*hold(.379,.891,.921,1.361,t)+.177*hold(2.844,3.308,3.344,3.744,t)
    const target=forks.home.at.clone().lerp(forks.mirror.at,slide)
    target.add(v(.042+.12*peek,.357+.004*peek+lift,.038-.08*peek))
    view=frame(aspect,target,2.778-.859*peek,.354-.299*smooth(.294,2.409,t),.015+.052*peek,
      33,1.861-.389*peek,.747)
  }else if(id==='deer'&&variant&&aspect<.77){
    // 竖屏从画幅两边走到一起，固定焦距和平视方向，按视野倍率缓入，在抚额处停留。
    const close=hold(.948,2.297,2.774,4.28,t)
    const high=1-hold(.035,2.091,3.036,5.15,t)
    const away=smooth(2.929,4.237,t)
    const target=v(.224+.157*hold(.421,.938,1.393,1.983,t)-.197*close+.102*away,
      1.201+(2.278+1.335*smooth(.488,.77,aspect))*high,1.736+1.826*hold(.28,1.754,3.794,5.09,t))
    const span=3.466*Math.pow((9.298+.559*away)/3.466,1-close)
    const ratio=1.655
    view=frame(aspect,target,span*ratio,.209,.114,2*Math.atan(.5/(ratio*aspect))/rad,span,.35+.206*close)
  }else if(id==='deer'){
    const target=work.deer.clone().add(v(aspect<.77?.226:-.38,1.086,.19))
    if(variant)target.lerp(work.santa.clone().add(v(0,1.203,.103)),.3)
    view=frame(aspect,target,5.433,aspect<.77?-.26:.314,.039,33,3.362,.538)
  }else if(work.lid){
    // 先看雪道，再收向木盖。进退共用一条舒缓的视线，拐角不跟着脚步急折。
    const red=act.box==='red',white=act.box==='ivory'
    const close=hold(.779,2.631,3.791,5.531,t)
    const sweep=hold(.331,2.418,3.853,5.922,t)
    const arc=hold(.073,1.142,1.246,2.648,t)+hold(3.697,5.025,5.135,6.194,t)
    // 横屏的鹿在红盒后面。等手指离盖再缓慢回正，鹿角从帽子外侧经过。
    const returnTurn=red?smooth(.61,.77,aspect)*smooth(3.705,5.417,t):0
    const angle=red?-.374:white?.408:-.633
    const yaw=red?angle+.323*returnTurn:angle*(.729+.271*hold(.214,2.291,3.921,5.827,t))
    const x=red?3.053:white?.745:-1.242
    const z=red?2.28:white?2.195:1.991
    const bend=red?.375:white?1.048:1.061
    const short=1-smooth(220,575,height)
    const target=v(mix(red?3.429:3.292,x,sweep),1.068-.179*close-.325*short,
      mix(red?1.942:2.553,z,sweep)+bend*arc)
    const range=mix(red?5.41:6.463,white?4.603:red?4.98:5.312,close)*(1+.293*short)
    const pitch=(white?.123-.038*close:.133+.049*close)+short*(white?.131:.074)
    // 红盒旁的鹿和老人同框，窄窗口留出鹿角和礼袋，短横屏稍抬构图。
    const pair=red&&aspect>=.77
    if(pair){
      target.x+=(.153+.293*returnTurn)*(1-smooth(1.238,1.659,aspect))
      target.y+=.094*short
    }
    const width=pair?.811:red?.628:white?.653:.699
    view=frame(aspect,target,range,yaw,pitch,32,range*width,.531)
  }else {
    const wave=variant===1?hold(1.66,2.898,4.2,5.188,t):0
    const target=work.santa.clone().add(v(0,1.188+.434*wave,.06))
    view=frame(aspect,target,5.61+wave*.72,.198-.366*smooth(.553,4.511,t),.063,32,3.34,.531)
  }
  // 远景和特写都在拍同一刻的动作，背面唤起时无需围着树急转半圈。
  const settle=1-hold(0,1.136,end-1.047,end,t)
  view.radius*=1+.095*settle
  view.focus*=1+.095*settle
  view.pitch=Math.max(view.pitch,minimumPitch(view.radius,view.aim))
  return dissolve(view,begin,1-approach)
}

export function endingView(t,entry,front,aspect,globe,reduced=false) {
  const b=homeBeat
  const table=frame(aspect,v(0,.89,1.914),6.753,-.033,.259,35,6.658,.37)
  if(t<=b.steps)return dissolve(table,entry,1-smooth(0,.653,t))
  const close=frame(aspect,globe.clone().add(v(-.013,-.025,.034)),.965,-.605,.084,32.4,.79,.89,.859)
  if(reduced){
    if(t<b.return)return dissolve(close,table,1-smooth(5.764,b.glass+.23,t))
    return dissolve(front,close,1-smooth(b.return,b.return+.831,t))
  }
  const snow=frame(aspect,v(-.019,.43,2.638),3.92,-.161,.427,35,3.774,.54)
  if(t<=b.lift)return blendViews(table,snow,smooth(b.steps,b.lift,t))
  // 摄影机稍晚于星星抬头。靠近球壁时先停在能辨认吊环、枝条的距离，再向门灯推近。
  const ball=frame(aspect,globe.clone().add(v(0,.045,0)),1.962,-.468,.057,34.5,.997,.71,1.878)
  const stop=b.arrive-.157
  if(t<stop){
    const move=blendViews(snow,ball,smooth(b.lift,stop,t))
    move.aim=path(t,[b.lift,...snow.aim],[4.978,-.074,.567,2.739],[5.478,-.537,1.391,2.837],
      [5.969,-1.207,2.418,2.683],[stop,...ball.aim])
    return move
  }
  if(t<=b.return)return blendViews(ball,close,smooth(stop,b.open,t))
  const pull=blendViews(close,ball,smooth(b.return,b.return+1.15,t))
  const wide=blendViews({...front,radius:front.radius*.916,focus:front.focus*.916},front,smooth(11.635,b.end,t))
  return dissolve(wide,pull,1-smooth(11.672,12.374,t))
}
