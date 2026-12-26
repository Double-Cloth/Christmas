import { clamp, mix, polar, smooth, v, wishLanding } from './shared.js'
import { globeOffset, hold, path, pose } from './cast/blocking.js'
import { characterDuration, untying } from './story.js'
import { performances } from './selection.js'
import { homeBeat, snowMark, wishBeat } from './beats.js'
import { trunkHeight, trunkPoint } from './branches.js'
import { giftGlide, minimumPitch } from './camera.js'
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
    shift:mix(a.shift??0,b.shift??0,f),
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

// 雪地上方的光点是两个时段的共同坐标，摄影机从小窗跟到雪面，再随着它向松果靠近。
const storyRail=track([
  [6.83,  -.238,.496,.16,2.243,-.358,.124,33,1.366,.748,-.014],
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
  [25.96,-2.792,.818,2.436,4.637,-.09,.141,35,2.942,.579,-.162],
  [26.43,-2.613,.838,2.541,4.139,.024,.115,35,2.49,.622,-.091],
  [27.553,-2.43,1.156,2.413,4.212,.158,.064,35,2.445,.6,-.071],
  [28.063,-2.403,1.178,2.398,4.364,.17,.064,35,2.722,.577,-.064],
  // 从兔子的拍爪伸向右上方。横移前先让出景深，跨过树干后再靠近绒结。
  [28.654,-2.268,1.091,2.562,5.341,.207,.106,35,3.538,.492,-.059],
  [29.181,-1.426,1.562,2.609,7.264,.277,.118,36,5.458,.317,-.1],
  [29.907,.516,3.198,2.497,7.609,.412,.094,36,5.768,.324,-.14],
  [30.516,1.607,4.459,2.232,5.036,.535,.036,35,3.232,.502,-.129],
  [31.29,1.74,5.179,1.953,3.555,.513,.046,34,2.178,.618,-.032],
  [32.179,1.532,5.292,1.921,3.096,.346,.055,34,1.905,.704,-.033],
  [32.929,1.419,5.256,1.943,3.69,.227,.052,34,2.356,.61,-.069],
  [33.519,1.378,4.93,1.948,5.937,.169,.061,35,3.82,.497,-.215],
  [34.178,1.264,3.547,1.796,9.567,.156,.072,36,6.765,.322,-.436],
  [34.73,.953,2.635,1.672,10.635,.149,.074,36,7.438,.285,-.643],
  [35.183,.674,2.499,1.724,10.263,.144,.074,36,7.204,.285,-.586],
  [36.35,.797,3.206,1.849,7.975,.154,.068,36,5.703,.385,-.128],
  [36.982,.888,3.78,1.89,6.746,.156,.061,36,4.902,.441,-.037],
  [38.091,.349,5.476,1.62,6.733,.07,.049,36,4.48,.419,.03],
  [39.068,-.346,6.826,1.277,5.587,-.045,.054,35,3.624,.519,-.042],
  [39.43,-.572,6.714,1.478,6.563,-.117,.061,35,4.54,.451,-.086],
  [40.033,-1.083,5.137,2.072,8.548,-.267,.087,35,5.51,.342,-.203],
  [40.705,-1.532,2.449,2.798,7.356,-.399,.046,34,4.479,.433,-.142],
  [41.328,-1.49,.809,3.318,4.367,-.459,-.023,33,2.499,.739,.342],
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
  // 拉开后向林间平移，给从深处跑来的鹿留出雪道，最后顺着蹄印同速跟拍。
  [52.663,.303,8.31,.063,8.37,.062,.002,35,5.162,.363,-.204],
  [53.618,2.173,5.817,-.128,14.568,-.066,-.02,37,9.156,.092,-.217],
  [54.662,5.704,3.853,-1.377,17.356,-.184,.029,38,12.46,.061,.827],
  [55.892,9.692,2.551,-3.816,15.208,-.073,.087,37,12.069,.147,1.073],
  [56.858,11.394,2.37,-4.599,10.269,.113,.108,34,7.058,.358,.466],
  [57.655,10.902,2.119,-3.302,8.281,.219,.101,32.5,4.917,.526,.117],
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
  [71.389,1.928,.97,2.838,5.126,.318,.147,33.5,3.216,.46,.011],
  [71.857,2.414,.643,2.351,3.678,.371,.158,33,2.258,.531,.012],
  [72.302,2.698,.402,2.126,2.486,.425,.161,33,1.535,.667,0],
  [73.156,2.698,.402,2.126,2.486,.425,.161,33,1.535,.667,0],
  [73.874,2.461,.804,2.176,4.379,.313,.162,33.6,2.811,.503,.024],
  [75.53,3.149,1.397,1.541,7.441,.119,.06,35,5.297,.38,0],
  [75.973,3.149,1.397,1.541,7.441,.119,.06,35,5.297,.38,0],
])

// 中段保持匀速，首尾用三次曲线平滑加减速。长途推拉不在中点突然加快。
function glide(start,end,t,ramp=.226) {
  const u=clamp((t-start)/(end-start))
  const x=Math.min(u,1-u),q=x/ramp
  const d=(x<ramp?ramp*q**3*(1-q*.5):x-ramp/2)/(1-ramp)
  return u<.5?d:1-d
}

// 靠树很近或已经绕到角色背后时，先绕树心插值真实眼位，避免两侧的瞄准点把摄影机拉进枝叶。
function rim(view) {
  const {aim,yaw,pitch,radius}=view
  const lateral=aim.x*Math.cos(yaw)-aim.z*Math.sin(yaw)
  const forward=aim.x*Math.sin(yaw)+aim.z*Math.cos(yaw)+radius*Math.cos(pitch)
  return {angle:Math.atan2(lateral,forward),radius:Math.hypot(lateral,forward)}
}
function orbit(a,b,turn){
  const far=Math.max(a.radius,b.radius)
  const exposed=p=>p.aim.x*Math.sin(p.yaw)+p.aim.z*Math.cos(p.yaw)<-.71||
    p.radius>22&&Math.hypot(p.aim.x,p.aim.z)>.72
  return exposed(a)||exposed(b)||far<14&&(Math.abs(turn)>.64||a.aim.distanceTo(b.aim)>3.16)
}
// 以实际秒限制相邻机位的移动。大角度在外圈走短弧，正面开始无需额外等待。
export function entryTime(a,b,reduced=false) {
  const yaw=Math.atan2(Math.sin(b.yaw-a.yaw),Math.cos(b.yaw-a.yaw))
  const swing=Math.hypot(yaw,b.pitch-a.pitch)
  const outside=orbit(a,b,yaw)
  const far=Math.sqrt(Math.max(a.radius,b.radius)),near=Math.sqrt(Math.min(a.radius,b.radius))
  const walk=2*far*(far-near)
  let span=Math.max(walk/9.62,swing/.344,a.aim.distanceTo(b.aim)*2*far/(far+near)/3.8,
    Math.abs(Math.log(a.radius/b.radius))/1.02,
    Math.abs(b.fov-a.fov)/27,Math.abs((b.shift??0)-(a.shift??0))/.339)
  if(span<1e-5)return 0
  // 低机位越过积雪时会额外抬头。只在开始操作时采样，按实际最快的一小段给足移动时间。
  if(outside||a.pitch-minimumPitch(a.radius,a.aim)<.091||b.pitch-minimumPitch(b.radius,b.aim)<.091){
    let prev=a
    const n=96
    for(let i=1;i<=n;i++){
      const view=approachView(a,b,i/n)
      const turn=Math.atan2(Math.sin(view.yaw-prev.yaw),Math.cos(view.yaw-prev.yaw))
      span=Math.max(span,n*Math.hypot(turn,view.pitch-prev.pitch)/.393,
        n*Math.abs(Math.log(view.radius/prev.radius))/2.326,n*view.aim.distanceTo(prev.aim)/4.56)
      prev=view
    }
  }
  return Math.max(.32,span*(reduced?1.47:1.229))
}
export function approachView(a,b,f) {
  if(f<=0)return a
  if(f>=1)return b
  const q=glide(0,1,f,.174)
  // 近景的一米对画幅影响更大。按距离平方根分配步幅，在树前收小步幅。
  const r=mix(Math.sqrt(a.radius),Math.sqrt(b.radius),q)**2
  const u=Math.abs(b.radius-a.radius)<1e-5?q:(r-a.radius)/(b.radius-a.radius)
  const move=blendViews(a,b,clamp(u))
  const turn=Math.atan2(Math.sin(b.yaw-a.yaw),Math.cos(b.yaw-a.yaw))
  move.yaw=a.yaw+turn*q
  const pitch=mix(a.pitch,b.pitch,q)
  move.pitch=pitch
  const outside=orbit(a,b,turn)
  let x,z
  if(outside){
    const start=rim(a),end=rim(b)
    const theta=move.yaw+mix(start.angle,end.angle,q)
    const rho=mix(start.radius,end.radius,u)+2.35*q*(1-q)*(1-smooth(12,20,Math.max(start.radius,end.radius)))
    x=Math.sin(theta)*rho
    z=Math.cos(theta)*rho
  }
  for(let i=0;i<(outside?3:1);i++){
    if(outside){
      const range=r*Math.cos(move.pitch)
      move.aim.x=x-range*Math.sin(move.yaw)
      move.aim.z=z-range*Math.cos(move.yaw)
    }
    const floor=minimumPitch(r,move.aim)
    const margin=Math.min(.2,Math.abs(a.pitch-b.pitch)+.02*Math.abs(a.radius-b.radius))*q*(1-q),edge=margin?Math.max(0,1-Math.abs(pitch-floor)/margin):0
    move.pitch=Math.max(pitch,floor)+.25*margin*edge*edge
  }
  move.fov=mix(a.fov,b.fov,q)
  move.shift=mix(a.shift??0,b.shift??0,q)
  return move
}
export function storyEntry(entry,front) {
  const yaw=Math.atan2(Math.sin(entry.yaw),Math.cos(entry.yaw))
  if(Math.abs(yaw)<=.237&&Math.abs(entry.pitch+.047)<.284&&entry.aim.distanceTo(front.aim)<1.8&&
    Math.abs(entry.radius-front.radius)<5.57&&Math.abs(entry.fov-front.fov)<7)return entry
  return {...front,yaw:clamp(yaw,-.198,.161)}
}

export function storyView(t,entry,front,aspect,reduced=false,height=Infinity,room=height<=460?64:78,progress=1) {
  const opening=t<10.95?storyEntry(entry,front):entry
  if(progress<1)return approachView(entry,opening,progress)
  const shot=storyShot(t,opening,front,aspect)
  // 减少动态仍用同一条视线，稍退开给上下行各留一段提前量，减少进退和追焦。
  if(reduced&&t>0&&t<78.273){
    const intro=hold(0,2.312,3.187,4.714,t)
    const action=.245*hold(5.514,7.841,9.123,11.236,t)+hold(24.056,26.24,75.973,78.273,t)
    const lift=hold(44.446,45.242,51.979,53.67,t)
    const wide=1+.112*intro+.171*action+.14*lift
    shot.fov=2*Math.atan(wide*Math.tan(shot.fov*rad*.5))/rad
    shot.macro*=1-.64*(intro+action)
  }
  // 按实际栏高向下扩展，合并竖屏原有的树梢移轴。保留眼点和空球透过远窗的光轴。
  // 小方窗的两排控件可能占去三分之一高度。保住上沿，给脚掌留出实际所需的雪面。
  const stacked=.152*smooth(.269,.38,room/height)
  const limit=.215+stacked-.045*hold(11.36,13.98,24.05,25.42,t)
  const inset=smooth(.46,.701,aspect)*clamp((room/height-.09)*1.46,0,limit)*hold(4.524,5.526,75.973,78.273,t)
  if(!inset)return shot
  const fit=view=>({...view,shift:(view.shift??0)*(1-inset)+inset/2,fov:2*Math.atan(Math.tan(view.fov*rad/2)/(1-inset))/rad})
  return fit(shot)
}
function storyShot(t,entry,front,aspect) {
  if(t<=0)return entry
  if(t>=78.273)return front
  if(t<10.95){
    const close=frame(aspect,v(-1.5,3,2.39),2.251,-.246,.079,34,1.475,.829)
    const snow={aim:v(...snowMark),radius:1.186,yaw:-.29,pitch:.457,fov:31,macro:.399,focus:1.159,roll:0}
    let view
    if(t<3.348){
      view=blendViews(entry,close,smooth(0,3.348,t))
    }else if(t<=5){
      view=blendViews(close,snow,glide(3.348,5,t,.202))
    }else if(t<6.83){
      const cone=storyFrame(6.83,aspect)
      view=blendViews(snow,cone,glide(5,6.83,t,.22))
    }else view=storyFrame(t,aspect)
    // 第一段在靠近小屋前完成转向，下降时始终沿着同一方向。
    return view
  }
  if(t>24.05&&t<25.96){
    const crown=storyFrame(24.05,aspect)
    const basket=storyFrame(25.96,aspect)
    const u=glide(24.05,25.96,t,.215)
    const view=blendViews(crown,basket,u)
    view.shift=(crown.shift??0)*(1-u)
    return view
  }
  const view=storyFrame(t,aspect)
  if(t>75.973)return blendViews(view,front,smooth(75.973,78.273,t))
  return view
}
function storyFrame(t,aspect) {
  const [x,y,z,d,yaw,pitch,lens,width,macro,focus]=storyRail(t)
  // 窄屏把画幅留给探头的兔耳、扶盒的两只手。控制横移和画宽，不改变角色的落点。
  const vertical=1-smooth(.77,1.19,aspect)
  const rabbit=hold(6.134,6.986,7.731,8.397,t)
  const sprout=hold(8.766,10.137,13.591,15.736,t)
  const ears=hold(12.17,13.81,14.84,16.69,t)
  const spread=hold(12.117,13.293,16.654,18.436,t)
  const basket=hold(19.26,22.75,24.05,24.53,t)
  const hand=hold(64.638,65.42,66.659,67.448,t)
  const step=hold(66.12,66.919,67.213,67.976,t)
  const lean=hold(67.39,68.223,70.187,70.818,t)
  const push=hold(73.156,73.755,74.028,74.8,t)
  const offset=globeOffset(t)+vertical*(-.233*rabbit-.234*sprout-.134*ears-.51*basket+.119*hand+.641*step-.195*lean-.148*push)
  const field=width+.474*rabbit+(.763-.533*smooth(11.78,14.71,t))*sprout+
    (.259+.174*smooth(14.52,16.32,t))*spread+.158*basket+.312*hand+.978*step+.851*lean+.238*push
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
  return view
}

// 审片接口保留遮罩读数，正片中每一帧都使用真实场景。
export const veilAt=()=>0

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
  const side=g.id==='train'?-u.x:g.id==='musicBox'?u.x:0
  const rise=giftGlide(side,.02,1.175,.16)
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
    return parcelLens(frame(aspect,aim,5.048,photo?.057:angle,photo?.31:.463,34,photo?2.952:2.548,.604),aspect,5.048)
  }
  const settle=smooth(.085,photo?1.554:1.227,age)
  const open=smooth(1.041,2.358,age)
  const side=g.slot==='green'?-.018:.067
  const top=id==='cleats'||id==='letter'||id==='whale'
  aim.y+=scale*mix(-.162,.173,open)
  aim.z-=(photo?2.984:.648)*(1-settle)
  if(photo)aim.x+=angle*1.173*(1-settle)
  const yaw=angle*(.754+.246*settle)+mix(side,.124,open)
  const width=Math.max(spec.w+.681,photo?2.2:1.884)+(1-settle)*.665
  const radius=3.392+.424*scale+(1-settle)*(photo?1.777:1.126)+open*.57+(g.slot==='ivory'?.34:0)
  const pitch=.373+.055*settle+(top?.182:.116)*open
  const view=parcelLens(frame(aspect,aim,radius,yaw,pitch,34,width,.604),aspect,radius)
  if(photo){
    const tan=Math.max(.347,.337/aspect)
    view.radius*=Math.tan(view.fov*rad*.5)/tan
    view.focus=view.radius
    view.fov=2*Math.atan(tan)/rad
  }
  return view
}

// 径向速度按画中物体的相对大小计算，焦平面随镜头走，防止拉远时先突然退一大步。
function dolly(a,b,f,lens) {
  if(f<=0&&lens==null)return a
  if(f>=1)return b
  const view=f<=0?{...a}:blendViews(a,b,f)
  if(lens!=null)view.fov=lens
  const width=o=>o.radius*Math.tan(o.fov*rad*.5)
  view.radius=width(a)**(1-f)*width(b)**f/Math.tan(view.fov*rad*.5)
  view.focus=view.radius*mix((a.focus??a.radius)/a.radius,(b.focus??b.radius)/b.radius,f)
  view.pitch=Math.max(view.pitch,Math.asin(clamp((.445-view.aim.y)/view.radius,-.9,.72)))
  return view
}



export function giftView(g,pack,item,entry,aspect,reduced=false,exit=entry,height=Infinity) {
  if(g.age<=0)return g.close?exit:entry
  const closing=g.close>0&&g.before>0
  // 关盒保留按下返回瞬间的视角。盖板和盒子仍照各自轨迹运动。
  const pose=closing?{...g,age:g.before,close:0}:g
  const {age,id}=pose
  const from=wrappingView(pose,pack,aspect,reduced)
  let view=entry?blendViews(entry,from,smooth(0,1.93,age)):from
  if(entry&&age>0&&age<1.93){
    view.aim.lerpVectors(entry.aim,from.aim,smooth(0,1.58,age))
    view.radius*=1+.146*Math.sin(Math.PI*age/1.93)**2
    view.focus=view.radius
  }
  const photo=id==='camera'&&!reduced
  const blend=reduced?giftGlide(age,2.387,3.746):photo?giftGlide(age,1.374,untying+2.688):smooth(2.194,3.722,age)
  if(blend){
    const requested=reduced?{...pose,reduced,show:performances[id].show,action:null}:pose
    const local=item.view?.(requested,aspect,height)??{aim:v(0,.217,0),radius:2.81,yaw:.18,pitch:.53,fov:32}
    const wide=id==='train'||id==='whale'?1.73:id==='cleats'?1.59:1.47
    const stage=miniature(pack,local,aspect,local.wide??wide)
    if((id==='cleats'||id==='whale')&&pose.action&&g.orbit&&!reduced){
      // 大幅回正时保留球与鲸的跟焦，少叠一道同向摇镜。重新接手后继续沿实际角度取景。
      const progress=pose.elapsed/(pose.locked||performances[id].duration)
      const keep=.767*smooth(.045,.738,Math.abs(g.orbit.x))*(1-smooth(.62,1,progress))
      if(keep>0){
        const start=item.view({...requested,elapsed:0},aspect,height)
        stage.yaw=mix(stage.yaw,start.yaw+pack.body.rotation.y,keep)
      }
    }
    if(local.insert){
      const side=miniature(pack,local.insert,aspect,local.insert.wide)
      if(photo&&pose.show<local.insert.start){
        // 先在盒沿缓慢打开视场。镜筒出盒后才退到侧面，保持初升的相机清晰可见。
        const lens=mix(view.fov,side.fov,blend)
        view=dolly(view,side,giftGlide(age,3.179,untying+2.688),lens)
      }else{
        const step=photo?1-giftGlide(pose.show,local.insert.start,performances.camera.show,.101):local.insert.weight
        view=dolly(stage,side,step)
      }
    }else view=reduced?dolly(view,stage,blend):blendViews(view,stage,blend)
    if(g.orbit&&age>=untying)inspectGift(view,requested,pack.body.rotation.y,pack.scale)
  }
  if(!closing)return view
  const f=g.before<untying?1-g.age/g.before:g.age>=untying?g.close*.48:1-.55*g.age/untying
  if(g.before<untying)return dolly(view,exit,giftGlide(f,0,1))
  if(f<.48)return blendViews(view,from,giftGlide(f,0,.48))
  return blendViews(from,exit,giftGlide(f,.48,1))
}

// 角色的入场和退场单用实际秒。先靠近再开演，演完退到用户原来的方位。
export function actorView(act,work,entry,aspect,reduced=false,exit=entry,height=768,room=height<=460?64:78,progress) {
  const end=characterDuration(act)
  if(progress==null&&act.t<=0)return entry
  if(progress==null&&act.t>=end)return exit
  const view=performer(act,work,aspect,reduced,exit,height,room,end)
  if(progress==null)return view
  return act.t<end?approachView(entry,view,progress):approachView(view,exit,progress)
}
function performer(act,work,aspect,reduced,exit,height,room,end) {
  const {id,t,variant}=act
  if(reduced){
    if(id==='santa'&&variant===2&&act.box==='red'){
      // 鹿在竖屏靠左，横屏会从红盒旁向右退。两种站位共用一幅定镜，随画幅渐留右侧空地。
      const pair=smooth(.639,.77,aspect)
      const side=mix(.591,1.22,pair)*(1-smooth(1.027,1.176,aspect))
      // 以整棵树和雪面为基准。底栏所占高度从雪面下方补足，双排控件也不盖住敲击点。
      const span=12.32/Math.max(.46,1-room/height)
      const aim=v(side,4.742-(span-12.32)*.5,1.54)
      const width=Math.max(mix(9.512,10.915,pair),span*aspect)
      const still=frame(aspect,aim,18.821,0,-.047,36.25,width)
      still.pitch=Math.max(still.pitch,minimumPitch(still.radius,aim))
      return still
    }
    if(id!=='deer'||!variant||aspect>=.77)return exit
    // 来回绕经三盒外沿。减动版在同一台全景机位看完，不把视线拉到鹿鼻前再退回。
    return frame(aspect,v(.171,2.687,3.263),15.23,.186,.097,31,10.124,.35)
  }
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
  // 回应两端稍微拉开，给跳跃和转身留出余量。
  const settle=1-hold(0,1.136,end-1.047,end,t)
  view.radius*=1+.095*settle
  view.focus*=1+.095*settle
  view.pitch=Math.max(view.pitch,minimumPitch(view.radius,view.aim))
  return view
}

export function endingView(t,entry,front,aspect,globe,reduced=false) {
  const b=homeBeat
  const table=frame(aspect,v(0,.89,1.914),6.753,-.033,.259,35,6.658,.37)
  if(t<=b.steps)return approachView(entry,table,t/1.851)
  const close=frame(aspect,globe.clone().add(v(-.013,-.025,.034)),.965,-.605,.084,32.4,.79,.89,.859)
  if(reduced){
    close.fov=2*Math.atan(1.178*Math.tan(close.fov*rad*.5))/rad
    close.macro=.387
  }
  if(t>b.return){
    if(t>=b.end)return front
    // 从门灯退回整棵树。近处留出辨认挂环的距离，沿同一视线逐渐加大步幅。
    const q=glide(b.return,b.end,t,.12)
    const pull=mix(close.radius**.2,front.radius**.2,q)**5
    const u=(pull-close.radius)/(front.radius-close.radius)
    const view=blendViews(close,front,u)
    view.aim.lerpVectors(close.aim,front.aim,mix(u,q,.4))
    view.yaw=mix(close.yaw,front.yaw,q)
    view.pitch=mix(close.pitch,front.pitch,q)
    view.fov=mix(close.fov,front.fov,q)
    return view
  }
  if(reduced)return approachView(table,close,(t-b.lift)/(b.arrive-b.lift))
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
  return blendViews(ball,close,smooth(stop,b.open,t))
}
