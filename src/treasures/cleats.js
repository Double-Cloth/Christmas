import * as T from 'three'
import { clamp, group, mix, smooth, TAU, v } from '../shared.js'
import { joinParts } from '../craft.js'
import {
  block, cylinder, ellipsoid, finishMat, line, pulse, rad, shade, shot, tissue,
} from './atelier.js'
import { makeBoot } from './atelierBoot.js'
import { ballRadius, football, frost, makePitch, spotZ, turfY } from './atelierPitch.js'

const release=1.04
const ramp=new T.CatmullRomCurve3([
  v(.387,.071,-.136),v(.329,.059,-.103),v(.236,.024,-.104),
  v(.115,.003,-.089),v(0,0,spotZ),
])
const gutter=new T.CatmullRomCurve3([
  v(.233,.006,-.259),v(.346,.006,-.273),v(.407,.007,-.213),
  v(.381,.001,-.148),v(.268,0,-.137),v(.119,0,-.123),v(.047,0,-.077),v(0,0,spotZ),
])

// 左右脚用同一段动作的两个力学方向。支撑动作到位后保持绝对落点不动，直至回球。
export function footMotion(side,active,t) {
  const ready={x:side*.164,y:0,z:.17,yaw:-side*.096,pitch:0,roll:0}
  if(t<=0||t>=3.6)return ready
  if(side!==active){
    const press=pulse(t,.018,.437,2.86,3.54)
    const lift=Math.sin(Math.PI*press)
    return {
      x:side*mix(.164,.16,press),y:.027*lift,z:mix(.17,.126,press),
      yaw:-side*.096*(1-press),pitch:-.078*lift,roll:side*.043*lift,
    }
  }
  const lift=smooth(.13,.65,t)
  const swing=clamp((t-.65)/.39)**2
  const follow=smooth(1.035,1.412,t)
  const settle=smooth(1.39,2.04,t)
  const recover=smooth(2.603,3.573,t)
  function phase(base,high,hit,knee,held) {
    return mix(mix(mix(mix(mix(base,high,lift),hit,swing),knee,follow),held,settle),base,recover)
  }
  return {
    x:side*phase(.164,.187,.1639,.097,.123),
    y:phase(0,.151,.018,.119,.091)+.014*Math.sin(recover*Math.PI),
    z:phase(.17,.263,.101,.012,.071),
    yaw:side*phase(-.096,-.184,.212,.339,.21),
    pitch:phase(0,-.36,-.11,.264,.139),
    roll:side*phase(0,.193,.007,-.067,-.114),
  }
}

export function ballMotion(side,t) {
  const o={point:v(0,ballRadius+.005,spotZ),spin:0,squash:pulse(t,1.033,1.04,1.045,1.124)}
  if(t<release)return o
  const f=clamp((t-release)/(1.95-release))
  o.point.set(-side*(.233*f+.016*Math.sin(f*Math.PI)),
    ballRadius+.005+.144*f+.203*f*(1.-f),mix(spotZ,-.263,f))
  o.spin=f*TAU*1.163
  if(t<=1.95)return o
  const dt=t-1.95
  const sink=smooth(2.128,2.658,t)
  o.point.z-=.122*Math.sin(dt*17.1)*Math.exp(-dt*5.21)*(1-sink)-.004*sink
  o.point.y=mix(.198,ballRadius+.006,sink)
  o.spin+=sink*2.18
  if(t>=2.658) {
    const f=smooth(2.658,3.6,t)
    gutter.getPointAt(f,o.point)
    o.point.x*=-side
    o.point.y+=ballRadius+.005*smooth(.128,.911,f)
    o.spin+=gutter.getLength()*f/ballRadius
  }
  return o
}

function shoeLift(root,shoe,m,seed) {
  const {foot,studs}=shoe
  const sled=group(root)
  const support=group(sled)
  block(support,m.velvet,.203,.022,.465,0,.005,0,.01)
  block(support,m.brass,.208,.018,.47,0,-.009,0,.008)
  const underside=group(support,v(0,-.027,0))
  underside.rotation.z=Math.PI
  block(underside,m.grass,.207,.011,.469,0,-.004,0,.005)
  frost(underside,seed+397+foot,.206,.468,0,m.blades)
  for(const s of [-1,1]){
    line(support,m.gold,[v(.093*s,.016,-.192),v(.096*s,.014,0),v(.093*s,.016,.192)],.0023)
  }
  joinParts(support)
  const piston=cylinder(root,m.bronze,.024,1,0,0,0,'y',17)
  const footbed=shade(root,.271,.481,0,turfY+.005,0,.64)
  const marks=group(root)
  for(const p of studs)ellipsoid(marks,m.dent,p.x,.005,p.z,.012,.002,.014,7)
  joinParts(marks)
  return ({show,close,reduced},active,t)=>{
    const lead=foot===-1?0:.182
    // 收纳不是瞬间复位。先把脚顺势带回鞋托，再回转左鞋成头尾交错的摆放。
    const lift=smooth(1.283+lead,2.347+lead,show)*(1-smooth(.692,.935,close))
    const flip=smooth(1.604+lead,2.26+lead,show)*(1-smooth(.571,.819,close))
    const present=flip*(1-smooth(2.701+lead*.3,3.537+lead*.3,show))
    const face=smooth(2.77,3.513,show)*(1-smooth(.628,.842,close))
    const align=smooth(5.003,6.216,show)*(1-smooth(.413,.614,close))
    const release=smooth(4.993,5.584,show)*(1-smooth(.634,.714,close))
    const spin=smooth(5.431,5.966,show)*(1-smooth(.469,.602,close))
    const land=smooth(6.679+lead,7.241+lead,show)*(1-smooth(.323,.521,close))
    const movement=footMotion(foot,active,t)
    const effort=1-smooth(.01,.284,close)
    const x=foot*mix(.129,.226,lift)+foot*.022*present
    const z=mix(.0,.064,lift)
    const y=mix(-.282,.192,lift)+present*.033
    const kickX=mix(.164*foot,movement.x,effort)
    const kickZ=mix(.17,movement.z,effort)
    const aim=mix(foot<0?Math.PI:0,foot<0?.544:.503,flip)
    const yaw=mix(aim,mix(-foot*.096,movement.yaw,effort),face)
    const rebound=pulse(show,7.051+lead,7.251+lead,7.292+lead,7.434+lead)
    const ground=turfY+.003+movement.y*effort+(reduced?0:.007*rebound)
    shoe.root.position.set(mix(x,kickX,align),mix(y,ground,land),mix(z,kickZ,align))
    shoe.root.rotation.set((foot<0?.061:.184)*present+movement.pitch*effort,
      yaw,(foot<0?-rad(55):rad(-14))*present+movement.roll*effort)
    shoe.lace(Math.min(2.11,show-3.132-(foot<0?0:.25))-2.46*smooth(.452,.721,close),
      active===foot&&!reduced?.022*Math.sin((t-1.02)*23)*pulse(t,.982,1.153,1.174,1.739)*effort:0)
    const platform=mix(-.298,.176,lift)
    const clearance=Math.sin(spin*Math.PI)
    sled.position.set(mix(x,foot*.14,release),
      mix(platform,turfY-.027,release)-.08*present-.021*clearance,
      mix(z-.115*present,.016,release))
    sled.rotation.y=mix(mix(aim,-foot*.096,face),0,release)
    sled.rotation.z=foot*spin*Math.PI
    // 翻底时鞋托略退，露出整排鞋钉。翻为草皮时顶杆先收回，等锁定后再托住。
    const bearing=sled.position.y-.02-.097*clearance
    piston.position.set(sled.position.x,(bearing-.469)*.5,sled.position.z)
    piston.scale.y=bearing+.469
    footbed.visible=land>.1
    marks.visible=land>.985&&movement.y<.004
    if(footbed.visible){
      footbed.position.x=shoe.root.position.x
      footbed.position.z=shoe.root.position.z
      footbed.rotation.z=yaw
      footbed.material.uniforms.density.value=.81*land*(1-smooth(.002,.143,movement.y))
    }
    if(marks.visible){
      marks.position.copy(shoe.root.position)
      marks.position.y=turfY
      marks.rotation.y=yaw
    }
  }
}

function rollBall(ctx,m) {
  const {root}=ctx
  const ball=group(root)
  const turntable=group(ball)
  const panels=football(turntable,m)
  const socket=group(root)
  block(socket,m.brass,.112,.031,.114,0,-.021,0,.008)
  block(socket,m.grass,.107,.009,.11,0,-.003,0,.004)
  frost(socket,ctx.seed+16,.11,.112,0,m.blades)
  joinParts(socket)
  const strut=cylinder(root,m.bronze,.017,1,.387,0,-.136)
  const rails=[-1,1].map(s=>line(root,m.gold,[v(.39,0,-.136+s*.026),v(.331,-.013,-.106+s*.026),
    v(.237,-.045,-.103+s*.026),v(.118,-.067,-.089+s*.026)],.0028,23))
  const shadeSpot=shade(root,.134,.137,0,turfY+.007,0,.68)
  function update({show,close},foot,t){
    const out=smooth(6.58,7.417,show)*(1-smooth(.094,.235,close))
    const up=smooth(6.157,6.596,show)*(1-smooth(.23,.315,close))
    const motion=ballMotion(foot,t)
    const track=ramp.getPointAt(out)
    const strutY=mix(-.39,turfY,up)
    const cancel=smooth(0,.119,close)
    if(t<0||cancel>=1){
      ball.position.copy(track)
      ball.position.y+=strutY+ballRadius+.005
    }else {
      ball.position.copy(motion.point)
      ball.position.y+=turfY
      ball.position.lerp(v(0,turfY+ballRadius+.005,spotZ),cancel)
    }
    const rotation=out*ramp.getLength()/ballRadius
    const spin=motion.spin*(1-cancel)
    // 受力轴独立于拼片滚动轴。总压缩量 4.2%，两侧只鼓起约 2%。
    ball.rotation.y=foot*.922
    turntable.rotation.y=-ball.rotation.y
    panels.rotation.set(-.26-rotation*.217-spin*.78,.317+foot*spin*.744,
      .427+rotation*.983+foot*spin*.173)
    const squash=motion.squash*(1-cancel)
    ball.scale.set(1+.018*squash,1+.022*squash,1-.042*squash)
    const pitch=1-smooth(.324,.789,out)
    socket.position.set(.386,strutY+.07*pitch,-.136)
    const y=socket.position.y-.035
    strut.position.y=(y-.47)*.5
    strut.scale.y=y+.47
    for(const rail of rails) {
      rail.position.y=socket.position.y+.007
      rail.visible=up>.829&&pitch>.05
      rail.scale.y=pitch
    }
    shadeSpot.position.x=ball.position.x
    shadeSpot.position.z=ball.position.z
    shadeSpot.visible=up>=.99
    shadeSpot.material.uniforms.density.value=.73*(1-smooth(.041,.225,ball.position.y-turfY))
  }
  return {ball,update}
}

// 左鞋翻底时放低，随后顺势升到鞋带上方。翻板和球门都由同一个中景交代。
const reveal=[
  [0,0,.018,0,2.567,.081,.782,32],
  [1.143,.004,-.096,.024,1.889,-.061,.836,30],
  [2.525,-.053,.245,.044,1.858,-.282,.446,29],
  [2.87,-.025,.252,.062,1.78,-.273,.451,29],
  [3.759,-.026,.287,.06,1.597,-.154,.725,29],
  [4.68,-.078,.315,.098,1.382,-.071,.904,28],
  [5.247,.006,.292,.131,1.63,.067,.794,29],
  [6.62,.0,.21,.082,2.254,.218,.482,31],
  [7.6,.031,.085,.054,2.578,.086,.508,30],
]

// 触球后看着球入网即开始后退，留出雪兔与松鼠落脚的空间。
const shooting=[
  [0,.031,.085,.054,2.578,.086,.508,30],
  [.723,.036,.165,.039,1.827,-.046,.412,29],
  [1.046,.016,.174,.017,1.708,-.084,.37,29],
  [1.562,.009,.191,-.061,1.976,-.037,.376,29],
  [1.941,-.024,.127,-.092,2.573,.023,.411,30],
  [2.403,-.012,.009,-.022,3.017,.046,.441,31],
  [2.605,-.014,.027,-.028,3.007,.059,.45,31],
  [3.6,.031,.085,.054,2.578,.086,.508,30],
]

function strike(frame) {
  const {state,action,elapsed}=frame
  if(!action)return {foot:1,t:-1}
  const foot=action==='left'?-1:action==='replay'?state.foot??1:1
  const t=action==='replay'?elapsed*.5:elapsed
  return {foot,t}
}

export function makeCleats(ctx) {
  const {root,mats,width,depth}=ctx
  const m={...mats,
    pearl:finishMat('#efe6d7',.343,.033,5),grip:finishMat('#d5cbbb',.49,.097,5),
    thread:finishMat('#aa8752',.43,.126,3),plate:finishMat('#f5ca82',.27,.656,1),
    wine:finishMat('#982337',.48,.081,3),brass:finishMat('#d7af73',.332,.752,1),
    rubber:finishMat('#15352e',.56),control:finishMat('#1e5c49',.44,.022,4),
    lining:finishMat('#562330',.788,.018,3),velvet:finishMat('#2b252a',.84,0,3),
    grass:finishMat('#135038',.784,0,2),blades:finishMat('#b8c9b9',.63,0,3),
    chalk:finishMat('#edbb6a',.42,.468,3),
    frost:finishMat('#deefff',.3),dent:finishMat('#0d231b',.837),
    ball:finishMat('#eee9d9',.46,0,2),black:finishMat('#1e2226',.412,0,2),
  }
  m.chalk.uniforms.emit.value=.32
  const field=makePitch(ctx,m)
  const boots=[-1,1].map(side=>makeBoot(root,side,m))
  const lifts=boots.map(shoe=>shoeLift(root,shoe,m,ctx.seed))
  const ball=rollBall(ctx,m)
  const wrap=tissue(root,width,depth)
  const targets=[
    {action:'kick',node:ball.ball,radius:.061,label:'用右脚射门'},
    {action:'left',node:boots[0].pick,radius:.128,label:'用左脚射门'},
    {action:'right',node:boots[1].pick,radius:.128,label:'用右脚射门'},
    {action:'replay',node:field.bar,radius:.081,label:'慢动作回看射门'},
  ]
  function onAction(action,state) {
    if(action!=='replay')state.foot=action==='left'?-1:1
  }
  function update(frame) {
    const {show,close,reduced}=frame
    const {foot,t}=strike(frame)
    wrap(Math.min(show*.72,.96)*(1-smooth(.768,1,close)))
    for(const lift of lifts)lift(frame,foot,t)
    field.update(show,close,t,foot,reduced)
    ball.update(frame,foot,t)
    frame.match=ball.ball.getWorldPosition(v())
  }
  function view(frame){
    const {foot,t}=strike(frame)
    const small=ctx.slot==='red'
    if(frame.reduced)return {
      aim:v(.119,small?.128:.036,0),radius:small?3.78:3.447,
      yaw:.04,pitch:.459,fov:31,wide:small?3.558:3.236,
    }
    if(t<0){
      const wide=1.26-.243*pulse(frame.show,1.042,2.391,4.846,6.613)+1.067*smooth(5.164,7.436,frame.show)
      return {...shot(frame.show,reveal),wide}
    }
    const o=shot(t,shooting)
    const cheer=pulse(t,.94,2.172,2.55,3.6)
    const width=2.327-1.032*pulse(t,0,.993,2.091,3.6)
    o.wide=width*((small?3.538:3.19)/width)**cheer
    o.radius+=cheer*(small?.787:.432)
    if(foot<0)o.aim.x=mix(o.aim.x,-o.aim.x,pulse(t,0,.61,2.13,3.42))
    o.aim.x+=cheer*(small?.186:.118)
    if(small)o.aim.y+=cheer*.187
    if(foot<0)o.yaw=mix(o.yaw,-o.yaw,pulse(t,0,1.04,2.41,3.6))
    return o
  }
  return {
    primary:'kick',targets,onAction,update,view,
    enabled:(action,frame)=>action!=='replay'||!!frame.state.foot,
  }
}

