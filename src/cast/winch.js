import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { up, v } from '../shared.js'
import { catchLine, drive, fulcrum, globeLoad, hanger, rigging, socketArm, wait } from './hoist.js'
import { cradle, starBeat, swing, unfold } from './star.js'
import { hold } from './track.js'
import { METAL, WOOD, WOOL, workshop } from './sculpt.js'

const {pin,anchor,guide,width,thick,depth}=rigging
const {drum}=hanger
const sides=[-1,1],gilt='#d3a968',mahogany='#69381e',brass='#cd9455'
const spacing=width*.5-.018
const sideways=[0,0,Math.PI/2],flat=[Math.PI/2,0,0]

// 一只固定在承重枝上的闩座和一只可脱开的吊钩。针脚、弯钩与卷轴同属原有两批几何。
function clasp(s,site) {
  const {eyeY,bore,bolt,toe}=hanger
  const socket=s.joint(s.base,...site.anchor)
  const latch=s.joint(socket,0,eyeY+bore-bolt-.000012,0)
  const lift=s.joint(s.base)
  socket.rotation.y=lift.rotation.y=site.angle
  const tilt=-Math.atan2(.095,.195)
  s.band(socket,brass,METAL,.0175,.0048,[0,.0095,.0195],{rot:[tilt,0,0],sides:18})
  s.band(socket,gilt,METAL,.0168,.0041,[0,.0152,.0312],{rot:[tilt,0,0],sides:18})
  s.string(socket,brass,METAL,[
    [0,.003,.031,.009],[0,-.009,.015,.011],[0,-.018,-.041,.01],
    [0,-.034,-.064,.012],[0,-.062,-.067,.011],[0,latch.position.y,-.067,.013],
  ],{sides:10,rings:22})
  s.part(socket,new T.CylinderGeometry(.015,.015,.048,18),mahogany,WOOD,
    {pos:[0,latch.position.y,-.067],rot:flat})
  for(const z of [-.084,-.049])s.band(socket,brass,METAL,.014,.0035,[0,latch.position.y,z])
  s.part(latch,new T.CylinderGeometry(bolt,bolt,.102,18),gilt,METAL,{rot:flat})
  s.lens(latch,gilt,METAL,[0,0,.051],[bolt,bolt,.0045])
  s.lens(latch,brass,METAL,[0,0,-.051],[.012,.012,.005])
  // 钩尖沿环轴直进直出。弯头留在环外，沿正面的小铜脊把重量交到绳结。
  s.string(lift,gilt,METAL,[
    [0,0,-.019,.004],[0,0,-.014,toe],[0,0,-.008,toe],[0,0,0,toe],[0,0,.008,toe],[0,0,.013,toe],
    [0,.004,.024,.0068],[0,.015,.028,.007],[0,.04,.028,.0065],
  ],{sides:12,rings:40})
  s.band(lift,brass,METAL,.0114,.004,[0,.046,.028])
  s.lens(lift,'#982619',WOOL,[0,.054,.028],[.009,.008,.009])
  // 固定闩芯从套筒后面推进。销尾压住的簧圈随行程逐渐展开。
  const back=s.joint(socket,0,latch.position.y,-.168)
  const spring=s.joint(back)
  s.string(socket,brass,METAL,[[0,-.061,-.067,.007],[0,-.064,-.141,.007],
    [0,-.077,-.167,.007],[0,latch.position.y,-.168,.008]],{sides:8,rings:12})
  s.part(back,new T.CylinderGeometry(.015,.015,.007,14),brass,METAL,{rot:flat})
  s.string(spring,gilt,METAL,Array.from({length:57},(_,i)=>{
    const u=i/56,a=u*Math.PI*10
    return [.008*Math.cos(a),.008*Math.sin(a),.088*u,.0016]
  }),{sides:6,rings:76})
  return {socket,latch,lift,spring}
}

// 转臂的支柱插入雪面，铜销承受回簧力矩。绒圈内沿按多边形内切圆贴合玻璃。
function turntable(s,radius) {
  const {spindle,length,axis,offer,rim}=socketArm
  const base=s.joint(s.base,...spindle)
  const beam=s.joint(base,0,axis-spindle.y,0)
  const rimHeight=offer.y-axis-Math.sqrt(radius**2-rim**2)
  const cup=s.joint(beam,0,rimHeight,length)
  const lathe=(node,color,kind,profile,sides=20,z=0)=>{
    s.part(node,new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),sides),color,kind,{pos:[0,0,z]})
  }
  const rise=axis-spindle.y
  lathe(base,mahogany,WOOD,[
    [.105,-.049],[.105,.024],[.089,.031],[.055,.039],[.043,rise-.039],
    [.018,rise-.039],[.018,rise+.041],[0,rise+.041],
  ])
  s.band(base,brass,METAL,.102,.008,[0,.023,0],{rot:flat,sides:20})
  lathe(beam,brass,METAL,[
    [.019,-.037],[.055,-.037],[.055,-.024],[.051,-.021],[.051,.026],[.055,.029],
    [.055,.036],[.039,.041],[.019,.041],[.019,-.037],
  ])
  lathe(base,gilt,METAL,[
    [0,rise+.041],[.016,rise+.041],[.016,rise+.042],[.028,rise+.042],
    [.028,rise+.047],[.021,rise+.053],[0,rise+.055],
  ],14)
  s.string(beam,'#8c4a28',WOOD,[
    [0,0,.031,.039,.026],[.013,.003,.115,.043,.028],[.039,.014,length*.39,.03,.021],
    [.027,.019,length*.716,.027,.019],[0,0,length-.062,.028,.018],[0,0,length-.026,.023,.015],
  ],{sides:10,rings:15})
  s.string(beam,gilt,METAL,[
    [0,.023,.031,.004],[.013,.029,.115,.004],[.039,.034,length*.39,.004],
    [.027,.037,length*.716,.004],[0,.017,length-.062,.004],[0,.012,length-.027,.004],
  ],{sides:6,rings:16,detail:true})
  // 托圈由一节小柱塞上下滑动。放低后仍在铜套里，不靠缩放改变木头长度。
  lathe(beam,brass,METAL,[
    [0,-.043],[.031,-.043],[.034,-.035],[.034,.019],[.0165,.019],[.0165,-.041],[0,-.041],
  ],16,length)
  lathe(cup,'#965127',WOOD,[
    [0,-.104],[.015,-.104],[.015,-.046],[.048,-.038],[.136,-.029],[.146,-.012],
    [.125,-.009],[.09,-.024],[.051,-.032],[0,-.032],
  ],24)
  const contact=rim/Math.cos(Math.PI/32)
  lathe(cup,'#a52523',WOOL,[
    [contact,-.014],[.146,-.013],[.148,-.003],[.14,.0027],[contact,0],[.122,-.009],[contact,-.014],
  ],32)
  return {base,beam,cup,rimHeight}
}

export function winch(root,strip,actor,site) {
  const s=workshop(root,'winch')
  for(const leg of actor.legs)s.volume(leg.end,.049,0,0,.045)
  const bar=s.joint(s.base)
  const yoke=s.joint(s.base,...pin)
  const rolls=[],eyes=[]
  const block=(node,code,w,h,d,pos,kind=WOOD)=>{
    s.part(node,new RoundedBoxGeometry(w,h,d,2,.006),code,kind,{pos})
  }
  function wheel(parent,x,z) {
    const y=.081
    const axle=s.joint(parent,x,y,z)
    s.part(axle,new T.CylinderGeometry(.046,.046,.071,24),mahogany,WOOD,{rot:sideways})
    for(const side of sides){
      s.part(axle,new T.CylinderGeometry(.059,.059,.012,26),brass,METAL,
        {pos:[side*.032,0,0],rot:sideways})
      s.lens(axle,'#51281c',METAL,[side*.041,0,0],[.008,.022,.022])
      s.lens(axle,gilt,METAL,[side*.056,0,0],[.008,.013,.013])
      // 轮缘留一个偏心铆钉，可以看清两路绳芯以各自的速度转动。
      s.lens(axle,gilt,METAL,[side*.039,.035,0],[.004,.006,.006])
      block(parent,brass,.011,.101,.023,[x+side*.05,.04,z],METAL)
    }
    for(let j=-1;j<=1;j++)s.band(axle,'#b17b46',WOOD,drum,.0073,[j*.0153,0,0],{rot:[0,Math.PI/2,0]})
    rolls.push(axle)
    if(parent!==yoke&&z>0)return
    // 从卷筒切点垂直引到过线环，横摆只从环口开始。
    s.string(parent,'#d6a25c',WOOL,[[x,y,0,.0075],[x,-.03,0,.0075]],{sides:10,rings:3})
    s.band(parent,brass,METAL,.016,.0045,[x,-.03,0],{rot:flat,sides:18})
    s.string(parent,gilt,METAL,[[x,0,z,.007],[x,-.029,z,.007],[x,-.03,Math.sign(z)*.015,.005]],{sides:9,rings:10})
  }
  // 中央防滑踏板与两侧同厚木梁榫接，脚掌在接缝以内，铜套压紧绳眼。
  const plank=.398
  const wing=(width-plank)*.5
  for(const side of sides){
    block(bar,side<0?'#ad6734':'#be824a',plank,thick,depth*.5-.001,[0,-thick*.5,side*depth*.25])
    for(let k=-2;k<=2;k++)block(bar,'#905225',.006,.0015,.063,[k*.061,-.0002,side*depth*.25])
    const x=spacing*side
    block(bar,mahogany,wing+.008,thick,.098,[side*(plank+wing)*.5,-thick*.5,0])
    for(const band of [side*(plank*.5-.013),x]){
      const under=band===x?.108:depth+.002
      block(bar,brass,.024,thick+.004,under,[band,-thick*.5,0],METAL)
      for(const z of [-1,1])s.lens(bar,gilt,METAL,[band,.002,z*under*.332],[.007,.004,.007])
    }
    const eye=s.joint(bar,x,.018,0)
    s.band(eye,gilt,METAL,.019,.005,[0,0,0])
    s.lens(eye,'#733a1f',WOOL,[0,0,0],[.008,.009,.021])
    eyes.push(eye)
    wheel(yoke,x,-drum)
  }
  block(yoke,brass,width+.087,.029,.021,[0,0,-drum],METAL)
  s.part(yoke,new T.CylinderGeometry(.028,.028,.061,18),mahogany,WOOD)
  s.band(yoke,gilt,METAL,.028,.004,[0,-.017,0],{rot:flat})
  block(yoke,brass,.031,.029,.059,[0,0,-drum*.5],METAL)

  // 两只定滑轮同处一个竖直平面。切线从同一侧越过轮顶，缆绳不穿轮心。
  const yaw=drive.yaw
  const mounts=[guide,anchor].map((at,i)=>{
    const mount=s.joint(s.base,...at)
    mount.rotation.y=yaw
    const z=-sides[i]*drum
    wheel(mount,0,z)
    block(mount,mahogany,.115,.023,.03,[0,0,z])
    block(mount,brass,.02,.017,.047,[0,0,z*.64],METAL)
    return mount
  })
  // 左侧同轴的回簧卷筒由短绳驱动。棘齿允许松爪回程，主绳仍由另一槽承重。
  const driver=s.joint(mounts[0],-drive.side,.081,drum)
  s.part(mounts[0],new T.CylinderGeometry(.009,.009,.064,16),brass,METAL,
    {rot:sideways,pos:[-.077,.081,drum]})
  s.part(driver,new T.CylinderGeometry(.017,.017,.042,18),mahogany,WOOD,{rot:sideways})
  for(const side of sides){
    s.part(driver,new T.CylinderGeometry(.03,.03,.006,18),brass,METAL,
      {rot:sideways,pos:[side*.018,0,0]})
  }
  for(let i=0;i<9;i++){
    const a=i*Math.PI*2/9
    s.lens(driver,gilt,METAL,[-.021,.026*Math.sin(a),.026*Math.cos(a)],[.003,.003,.003],{sides:8})
  }
  const feedX=-drive.side,feedZ=drum-drive.radius
  for(const d of [-1,1])s.band(driver,'#bc864f',WOOD,drive.radius,.0074,[d*.0075,0,0],{rot:[0,Math.PI/2,0]})
  s.string(mounts[0],'#c9924c',WOOL,[[feedX,.081,feedZ,.0074],[feedX,-.03,feedZ,.0074]],{sides:10,rings:3})
  s.band(mounts[0],brass,METAL,.016,.0045,[feedX,-.03,feedZ],{rot:flat})
  s.string(mounts[0],gilt,METAL,[[0,0,drum,.007],[-.05,-.022,drum,.008],
    [feedX+.015,-.03,feedZ,.006]],{sides:9,rings:11})
  const rail=mounts.map((m,i)=>rolls[i+2].getWorldPosition(v()))
  const normal=rail[1].clone().sub(rail[0]).normalize()
  const crown=up.clone().addScaledVector(normal,-normal.y).setLength(drum)
  for(const p of rail)p.add(crown)
  // 导轮外端的弯木支座接住星底。短铜销插进套筒，外翻边坐在平肩上。
  const post=s.joint(s.base,...guide)
  const arm=s.joint(post,...cradle.pivot.clone().sub(guide))
  const top=cradle.center.clone().sub(cradle.pivot)
  top.y-=cradle.depth
  const tray=s.joint(arm,...top)
  s.part(post,new T.CylinderGeometry(.021,.021,.059,18),brass,METAL,
    {pos:[-.074,0,0],rot:[0,0,Math.PI/2]})
  s.part(arm,new T.CylinderGeometry(.032,.032,.117,22),brass,METAL)
  for(const y of [-.052,.043])s.band(arm,gilt,METAL,.032,.005,[0,y,0],{rot:[Math.PI/2,0,0]})
  s.string(arm,'#875032',WOOD,[
    [0,.036,0,.029],[-.037,.117,-.014,.037],[-.121,.191,-.024,.031],
    [-.169,.284,-.031,.027],[-.225,.384,-.021,.023],[top.x,top.y-.059,top.z,.026],
  ],{sides:14,rings:22})
  // 斜撑卷进木梁，用铆钉接在座圈和销轴下，摆出时仍是同一个刚体。
  s.string(arm,brass,METAL,[
    [0,.017,0,.012],[-.145,.067,-.004,.013],[-.207,.136,-.017,.011],[-.207,.207,-.025,.009],
    [-.161,.224,-.026,.009],[-.118,.199,-.028,.008],
  ],{sides:9,rings:26})
  s.lens(arm,gilt,METAL,[-.128,.202,-.029],[.016,.016,.037])
  const profile=[[.024,-.086],[.034,-.059],[.042,-.028],[.074,-.012],
    [.074,0],[.024,0],[.024,cradle.pin-.009],[.017,cradle.pin],[0,cradle.pin]]
  s.part(tray,new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),24),brass,METAL)
  s.band(tray,gilt,METAL,.073,.0038,[0,-.007,0],{rot:[Math.PI/2,0,0]})
  s.band(tray,gilt,METAL,.033,.0048,[0,-.054,0],{rot:[Math.PI/2,0,0]})
  const tab=s.joint(s.base)
  s.band(tab,gilt,METAL,.0124,.0038,[0,-.0124,0],{sides:17})
  s.lens(tab,'#a53422',WOOL,[0,-.027,0],[.009,.009,.008])
  s.band(tab,gilt,METAL,.0082,.0024,[0,-.032,0],{rot:[Math.PI/2,0,0],sides:12})
  const {socket,latch,lift,spring}=clasp(s,site)
  // 短绳端有一枚包线木珠。绳扣从过线口放出，收回时恰好停回孔中。
  const stopper=s.joint(s.base)
  s.lens(stopper,'#722514',WOOD,[0,0,0],[.0107,.0145,.0107])
  s.band(stopper,gilt,METAL,.0097,.0013,[0,0,0],{rot:flat,sides:14})
  const offer=turntable(s,site.radius)
  const rig=s.finish()
  const packed=wait.distanceTo(fulcrum)
  const {exit,knot}=catchLine(80,site)
  const wrap=exit.distanceTo(knot)
  const rope=(a,b,size)=>strip.add([a,a.clone().lerp(b,.5),b],size,.94*size,'#d6a25c')
  function update(f,b) {
    const t=f.story??80
    const hoist=b.rig
    const open=unfold(t)
    rig.root.visible=open>0
    if(!open)return
    offer.base.scale.setScalar(b.offer.open)
    offer.base.position.y=socketArm.spindle.y-.386*b.offer.stow
    offer.beam.rotation.y=b.offer.angle
    offer.cup.position.y=offer.rimHeight-b.offer.drop
    bar.position.copy(pin).lerp(hoist?.top??wait,open)
    bar.rotation.y=yoke.rotation.y=hoist?.yaw??4.712
    for(const body of [bar,yoke,post,lift,socket,...mounts])body.scale.setScalar(open)
    arm.rotation.y=swing(t)
    tab.scale.setScalar(open)
    if(b.starRig){
      const {ring,pull}=b.starRig
      tab.position.copy(ring)
      tab.quaternion.setFromUnitVectors(up,pull)
    }else{
      tab.position.copy(cradle.spindle).addScaledVector(up,cradle.stop).applyAxisAngle(up,starBeat.yaw).add(b.star)
      tab.quaternion.identity()
    }
    const line=catchLine(t,site,hoist)
    socket.position.y=site.anchor.y-globeLoad(t)
    latch.position.z=-.084+.055*line.lock
    lift.position.copy(anchor).lerp(line.grip,open)
    spring.scale.z=(.033+.055*line.lock)/.088
    for(const [i,eye]of eyes.entries()){
      const from=yoke.localToWorld(v(sides[i]*spacing,-.03,0))
      rope(from,eye.getWorldPosition(v()),.0076*open)
    }
    const from=guide.clone().lerp(rail[0],open),to=anchor.clone().lerp(rail[1],open)
    rope(from,to,.0074*open)
    const exit=mounts[1].localToWorld(v(0,-.03,0))
    const end=lift.localToWorld(v(0,.052,.028))
    const bend=anchor.clone().lerp(line.bend,open)
    const length=strip.add([exit,bend,end],.0074*open,.007*open,'#d6a25c')
    stopper.position.copy(mounts[0].localToWorld(v(-drive.side,-.03,drum-drive.radius)))
    stopper.scale.setScalar(open)
    stopper.quaternion.identity()
    const draw=hoist?handleLine(t,hoist,line):0
    driver.rotation.x=-draw/drive.radius
    const feed=(hoist?.length??packed)-packed
    for(const [i,axle]of rolls.entries())axle.rotation.x=(i<2?feed:length-wrap*open)/drum
    rig.update(f.eye,f.quality)
  }
  function handleLine(t,hoist,line) {
    const tassel=hold(43.95,44.43,47.997,48.446,t)
    if(tassel){
      const knot=bar.localToWorld(v(spacing,-.027,.037))
      const tip=knot.clone().add(v(.038*Math.cos(t*10.21),-.119,.042))
      strip.add([knot,tip.clone().lerp(knot,.313),tip],.018*tassel,.0061,'#9d2633',v(1,0,0),.17,true)
    }
    if(!line.reach)return 0
    const cord=.0074
    const handle=stopper.position.clone()
    const {tip}=hoist.haul
    const z=handle.clone().lerp(tip,line.reach)
    stopper.position.copy(z)
    stopper.quaternion.slerp(new T.Quaternion().setFromUnitVectors(up,hoist.haul.axis),line.reach)
    const q=handle.clone().lerp(z,.5)
    q.x-=.052*(1-hoist.tension)*line.reach
    return strip.add([handle,q,z],cord,cord,'#c9924c',hoist.haul.side)
  }
  return {bar,yoke,eyes,rig,offer,tray,tab,update,rolls,lift,latch,socket,mounts,spring,driver,stopper}
}
