import * as T from 'three'
import { clamp, group, mesh, mix, shader, smooth, surface, TAU, v } from '../shared.js'
import { etching, joinParts, ring } from '../craft.js'
import { reflection, worldVertex } from '../materials.js'
import { performances } from '../selection.js'
import { portrait } from '../cast/staging.js'
import {
  block, cylinder, finishMat, halo, line, pulse, range, shade, shot, tissue, weave,
} from './atelier.js'
import { makePrints } from './atelierPhoto.js'

function optics(body,m) {
  const root=group(body,v(.017,.168,.148))
  const first=group(root)
  const second=group(first)
  const control=group(second)
  const barrel=group(root)
  cylinder(barrel,m.silver,.157,.034,0,0,.001,'z',64)
  cylinder(barrel,m.black,.15,.038,0,0,.006,'z',64)
  for(const [r,size,z,mat] of [[.156,.002,.016,m.gold],[.142,.003,.025,m.brass],[.135,.004,.021,m.black]])
    mesh(barrel,ring(r,size,64),mat,v(0,0,z))
  for(const s of [-1,1])for(const h of [-1,1])
    cylinder(barrel,m.bronze,.006,.006,.118*s,.109*h,.002,'z',10)
  joinParts(barrel)
  const outer=group(first)
  cylinder(outer,m.graphite,.134,.071,0,0,-.01,'z',56)
  for(let i=0;i<3;i++)mesh(outer,ring(.134,.0023,64),m.black,v(0,0,.002+i*.009))
  mesh(outer,ring(.132,.0028,64),m.silver,v(0,0,.026))
  joinParts(outer)
  const inner=group(second)
  cylinder(inner,m.black,.127,.084,0,0,-.009,'z',64)
  cylinder(inner,m.graphite,.12,.016,0,0,.036,'z',64)
  for(const [r,z,mat] of [[.116,.042,m.silver],[.095,.045,m.gold],[.087,.046,m.black],[.081,.047,m.silver]])
    mesh(inner,ring(r,.0026,64),mat,v(0,0,z))
  cylinder(inner,m.black,.081,.004,0,0,.045,'z',64)
  joinParts(inner)
  // 对焦环内外刻线同轴。间隔五格加长，方便从反射中看清旋转角度。
  for(let i=0;i<80;i++) {
    const a=i*TAU/80,c=Math.cos(a),s=Math.sin(a)
    const mark=block(control,i%5?m.silver:m.gold,.0023,i%5?.006:.012,.001,
      s*.105,c*.105,.0444)
    mark.rotation.z=-a
    const bead=block(control,i%4?m.black:m.graphite,.004,.004,.027,s*.128,c*.128,.015)
    bead.rotation.z=-a
  }
  joinParts(control)
  const blade=surface(16,4,(s,t)=>{
    const r=.022+.05*t
    const a=s*1.69-.69+.37*t
    return v(Math.cos(a)*r,Math.sin(a)*r,.001*s)
  })
  const leaves=range(6,i=>{
    const petal=mesh(second,blade,i%2?m.aperture:m.graphite)
    petal.rotation.z=i*TAU/6
    return petal
  })
  const dome=shader(worldVertex,reflection+/* glsl */`
    uniform float slide;
    void main(){
      vec3 V=normalize(cameraPosition-p);
      vec3 N=normalize(n);
      if(dot(V,N)<0.)N=-N;
      vec3 R=reflect(-V,N);
      float rim=1.-sat(dot(V,N));
      vec2 q=local.xy/.079;
      vec2 a=q-vec2(-.28+.49*slide,.39);
      a.y+=.19*q.x*q.x;
      float glass=1.-smoothstep(.025,.049,max(abs(a.x)-.217,abs(a.y)-.162));
      glass*=smoothstep(.004,.038,min(abs(a.x),abs(a.y)));
      float hot=lobe(R,normalize(vec3(-.36,.26,.92)),.12);
      float band=exp(-sq((length(q)-.884)*41.));
      vec3 c=vec3(.017,.035,.106)+room(R,.08)*.14;
      c+=vec3(.59,.81,1.)*(hot*.34+band*.21);
      c+=vec3(.186,.04,.246)*(rim+.23*max(0.,q.x));
      c+=vec3(.92,.64,.36)*glass*.79;
      gl_FragColor=vec4(c,.4+.22*hot+.34*glass+.25*rim);
    }
  `,{slide:{value:0}},{transparent:true,depthWrite:false,side:T.DoubleSide})
  const lens=mesh(second,surface(68,18,(s,t)=>{
    const a=s*TAU
    return v(.079*t*Math.cos(a),.079*t*Math.sin(a),.053+.018*(1-t*t))
  }),dome)
  lens.renderOrder=4
  lens.name='前镜片'
  function apply({show,close,action,elapsed}){
    const t=action==='shutter'?elapsed:-1
    const a=smooth(1.3,1.83,show)*(1-smooth(.43,.62,close))
    const b=smooth(1.95,2.54,show)*(1-smooth(.31,.48,close))
    first.position.z=.060*a
    second.position.z=.062*b
    second.rotation.z=.417*b
    control.rotation.z=.489*b-second.rotation.z+.083*pulse(t,0,.21,.24,.46)
    const shut=pulse( show,1.84,2.18,2.21,2.62)+pulse(t,.433,.529,.57,.659)
    dome.uniforms.slide.value=b
    for(const [i,leaf] of leaves.entries()){
      const alpha=i*TAU/6
      const offset=.017-.038*shut
      leaf.position.set(Math.cos(alpha)*offset,Math.sin(alpha)*offset,.048+i*.0004)
      leaf.rotation.z=alpha+.18*shut
    }
  }
  return {apply,glass:lens}
}

function bodywork(body,m) {
  const chassis=group(body)
  block(chassis,m.silver,.703,.342,.264,0,.179,0,.033)
  block(chassis,m.forest,.709,.218,.27,0,.148,0,.021)
  block(chassis,m.graphite,.711,.008,.272,0,.257,0,.003)
  block(chassis,m.silver,.712,.094,.27,0,.305,0,.022)
  block(chassis,m.graphite,.697,.022,.256,0,.015,0,.01)
  block(chassis,m.brass,.683,.006,.255,0,.028,0,.003)
  for(const s of [-1,1]){
    block(chassis,m.forest,.099,.201,.042,s*.282,.147,.139,.019)
    block(chassis,m.brass,.006,.194,.006,s*.227,.147,.138,.002)
    // 皮面同色压线，绕到背面铰链。
    for(let i=0;i<16;i++)block(chassis,m.stitch,.0017,.006,.002,
      s*.244,.058+i*.011,.16)
    block(chassis,m.graphite,.016,.044,.067,s*.351,.229,.016,.007)
    cylinder(chassis,m.gold,.013,.008,s*.362,.229,.016,'x',16)
    mesh(chassis,ring(.024,.004,22),m.brass,v(s*.367,.232,.019)).rotation.y=Math.PI*.5
    for(const y of [.076,.167,.259])cylinder(chassis,m.silver,.009,.049,
      s*.312,y,-.143,'y',14)
  }
  // 景窗与机顶机械表。后盖单独做凹槽、锁舌、铰链和星形压印。
  for(const s of [-1,1]){
    const x=-.191
    block(chassis,m.black,.153,.078,.031,x,.303,s*.142,.011)
    block(chassis,m.brass,.137,.064,.012,x,.303,s*.16,.004)
    block(chassis,m.finder,.124,.052,.011,x,.303,s*.167,.005)
    block(chassis,m.silver,.056,.002,.001,x-.018,.321,s*.173)
    for(const x of [-.307,.043,.302]){
      cylinder(chassis,m.graphite,.008,.003,x,.309,s*.135,'z',12)
      block(chassis,m.silver,.011,.0017,.001,x,.309,s*.137).rotation.z=.7
    }
  }
  block(chassis,m.silver,.607,.195,.022,0,.149,-.14,.011)
  block(chassis,m.forest,.595,.185,.019,0,.149,-.149,.009)
  block(chassis,m.black,.566,.039,.024,0,.104,-.161,.011)
  for(const y of [.082,.126])block(chassis,m.brass,.567,.005,.006,0,y,-.17,.002)
  block(chassis,m.brass,.048,.088,.015,.302,.159,-.155,.004)
  block(chassis,m.black,.033,.054,.011,.302,.171,-.165,.003)
  for(const x of [-.282,.281])for(const y of [.061,.22])
    cylinder(chassis,m.silver,.005,.009,x,y,-.16,'z',10)
  mesh(chassis,etching(.025),m.gold,v(.006,.184,-.16))
  for(const s of [-1,1]){
    line(chassis,m.gold,[v(s*.034,.184,-.162),v(s*.115,.186,-.162),
      v(s*.18,.18,-.162)],.00165,14)
    for(let j=0;j<4;j++){
      const x=s*(.04+j*.023)
      for(const d of [-1,1])
        line(chassis,m.gold,[v(x,.185,-.162),v(x+s*.015,.185+.012*d,-.163)],.00125,3)
    }
  }
  // 机顶快门外圈与回片齿纹。
  cylinder(chassis,m.black,.063,.018,.246,.35,.003)
  cylinder(chassis,m.silver,.059,.012,.246,.364,.003)
  cylinder(chassis,m.graphite,.044,.006,.246,.372,.003)
  for(let i=0;i<34;i++){
    const a=i/34*TAU
    block(chassis,m.brass,.004,.014,.004,.246+Math.sin(a)*.059,.361,.003+Math.cos(a)*.059)
  }
  block(chassis,m.black,.068,.037,.008,-.032,.304,-.139,.004)
  block(chassis,m.graphite,.078,.045,.009,-.032,.304,.14,.005)
  mesh(chassis,etching(.018),m.gold,v(-.031,.304,.146))
  block(chassis,m.black,.068,.008,.046,-.257,.352,0,.002)
  for(const s of [-1,1])block(chassis,m.brass,.008,.006,.046,-.257+s*.03,.357,0)
  joinParts(chassis)
}

// 数字轮在小窗后方转过一格，窗口只露出一位数字。
function counter(body,m) {
  const wheel=group(body,v(-.032,.304,-.145))
  const strokes=['abcdef','bc','abged','abgcd','fgbc','afgcd','afedcg','abc','abcdefg','abcdfg']
  const lines={a:[0,.011,1],d:[0,-.011,1],g:[0,0,1],b:[-.007,.006,0],c:[-.007,-.006,0],
    f:[.007,.006,0],e:[.007,-.006,0]}
  const digits=strokes.map(code=>{
    const number=group(wheel)
    for(const k of code){
      const [x,y,h]=lines[k]
      block(number,m.ivory,h?.014:.003,h?.003:.009,.001,x,y,-.001)
    }
    return joinParts(number)
  })
  return (serial,f)=>{
    const prev=serial%10,next=(serial+1)%10
    for(const [i,d] of digits.entries()){
      d.visible=i===next&&f>0||i===prev&&f<1
      d.position.y=i===next?.015*(1-f):-.015*f
      d.scale.y=Math.max(.01,i===next?f:1-f)
    }
  }
}

function flashAndShutter(body,m) {
  const pivot=group(body,v(-.01,.351,.048))
  const luminous=finishMat('#ffedd2',.21,.21)
  block(pivot,m.graphite,.188,.101,.05,0,.052,0,.009)
  block(pivot,m.silver,.186,.101,.044,0,.054,.002,.01)
  block(pivot,m.black,.159,.073,.007,0,.054,.026,.003)
  block(pivot,luminous,.145,.059,.006,0,.054,.03,.002)
  for(let i=0;i<13;i++)block(pivot,m.silver,.0019,.052,.002,(i-6)*.01,.054,.034)
  for(const s of [-1,1]){
    cylinder(pivot,m.gold,.01,.013,s*.09,.009,0,'x')
    block(pivot,m.brass,.132,.003,.003,0,.055+s*.02,-.024)
  }
  joinParts(pivot)
  const glow=halo(pivot,v(0,.056,.041),.288,'#ffedd7')
  const button=group(body,v(.246,.386,.003))
  const brass=finishMat('#ffba56',.211,.81,1)
  cylinder(button,brass,.04,.019)
  mesh(button,ring(.034,.0023,32),m.gold,v(0,.009,0)).rotation.x=Math.PI/2
  mesh(button,etching(.016),m.bronze,v(0,.011,0)).rotation.x=-Math.PI/2
  joinParts(button)
  const finder=group(body,v(-.191,.303,-.176))
  // 旁轴测距镜中，暖窗的两组折射像先分开，半按之后在中心重合。
  const prism=shader(worldVertex,reflection+/* glsl */`
    uniform float strength;
    float paneImage(vec2 p,float b) {
      vec2 d=abs(p)-vec2(.29,.24);
      float win=1.-smoothstep(-b,b,max(d.x,d.y));
      return win*smoothstep(.002,b+.017,min(abs(p.x),abs(p.y)));
    }
    void main(){
      vec2 q=(st-.5)*vec2(2.45,1.);
      q.y+=q.x*q.x*.063;
      float b=.124-.107*strength;
      float split=.164*(1.-strength);
      float ghost=paneImage(q+vec2(split,0.),b)+paneImage(q-vec2(split,0.),b);
      vec3 C=vec3(.006,.031,.056)+vec3(.23,.132,.066)*ghost;
      vec3 V=normalize(cameraPosition-p);
      C+=room(reflect(-V,normalize(n)),b)*.166;
      gl_FragColor=vec4(C,1.);
    }
  `,{strength:{value:0}},{side:T.DoubleSide})
  mesh(finder,new T.PlaneGeometry(.121,.049),prism,v(0,0,.0016))
  const guide=[-1,1].map(s=>{
    const mark=group(finder)
    for(const d of [-1,1])block(mark,m.lit,.012,.0021,.002,s*.006,d*.013,0)
    block(mark,m.lit,.002,.028,.002,s*.012,0,0)
    return joinParts(mark)
  })
  const rollers=[-1,1].map(s=>{
    const shaft=group(body,v(0,.105+.011*s,-.17))
    cylinder(shaft,m.graphite,.009,.543,0,0,0,'x',18)
    for(let i=0;i<4;i++){
      const a=i*Math.PI/2
      block(shaft,m.silver,.511,.001,.001,0,Math.cos(a)*.009,Math.sin(a)*.009)
    }
    return joinParts(shaft)
  })
  const advance=counter(body,m)
  function apply({show,serial,action,elapsed,close,hover}) {
    const t=action==='shutter'?elapsed:-1
    const half=pulse(t,0,.19,.635,.85)
    const press=pulse(t,.42,.52,.625,.72)
    button.position.y=.386-.005*half-.008*press
    brass.uniforms.emit.value=pulse(show,4.88,5.16,5.18,5.57)*.76+(hover==='shutter'?.32:.031)
    const flash=pulse(t,.51,.575,.611,.753)
    luminous.uniforms.emit.value=flash*5+.15
    glow(flash*1.42)
    const up=smooth(2.37,2.731,show)*(1-smooth(.25,.41,close))
    pivot.rotation.x=-Math.PI*.5*(1-up)+.13*Math.sin((show-2.72)*28)*pulse(show,2.62,2.71,2.77,2.98)
    const focus=smooth(4.13,5.03,show)
    prism.uniforms.strength.value=.48*focus+.52*smooth(.014,.493,t)
    guide.forEach((mark,i)=>{
      mark.position.x=(i===0?-1:1)*(.035*(1-focus)+.008*pulse(t,0,.08,.24,.49))
    })
    rollers.forEach((o,i)=>o.rotation.x=(i?-1:1)*smooth(.588,2.064,t)*61)
    const count=action==='shutter'?smooth(.55,.89,t):smooth(4.51,4.91,show)
    advance(serial,count)
  }
  return {apply,targets:[
    {action:'shutter',node:button,radius:.071,label:'按下黄铜快门'},
    {action:'shutter',node:finder,radius:.095,label:'通过取景窗拍照'},
  ]}
}

function leatherStraps(body,m) {
  // 腕带穿过左侧吊耳，随机身转动。两侧固定皮扣抱住托板边缘。
  const strap=weave(body,m.wine,56,v(0,0,1),6)
  const edge=weave(body,m.brass,56,v(0,0,1),3)
  for(const s of [-1,1]){
    const x=s*.311
    const handle=weave(body,m.saddle,28,v(1,0,0),5,true)
    handle.set([v(x,-.012,.178),v(x,-.026,.175),v(x,-.031,.147),
      v(x,-.031,.006),v(x,-.031,-.132),v(x,-.026,-.157),v(x,-.012,-.166)],.046)
  }
  const path=range(17,()=>v())
  let last
  return (show,close)=>{
    const loosen=smooth(1.153,1.843,show)*(1-smooth(.34,.562,close))
    const fall=.034*Math.sin(show*13+.53)*pulse(show,1.153,1.83,2.16,2.62)*(1-close)
    const hem=mix(.051,Math.max(-.296,.051-body.position.y),loosen)
    const tick=hem+loosen+fall
    if(tick===last)return
    last=tick
    for(const [i,q] of path.entries()){
      const s=i/(path.length-1),k=Math.sin(s*Math.PI)
      q.set(-.367-(.081+.085*loosen+fall)*k,.232+(hem-.232)*k*k,
        .019+(.066+.026*loosen)*Math.sin(s*TAU))
    }
    strap.set(path,.032,.436)
    for(const q of path)q.y+=.002
    edge.set(path,.0025,.436)
  }
}

const axisHeight=.041
function mount(root,body,m,floor) {
  const tray=group(body)
  block(tray,m.saddle,.773,.021,.356,0,-.009,.008,.009)
  block(tray,m.brass,.765,.007,.354,0,-.02,.008,.003)
  for(let j=0;j<4;j++)block(tray,m.ivory,.525,.005,.323,.004*j,-.016+j*.005,.028+.014*j,.002)
  cylinder(tray,m.bronze,.02,.297,0,-axisHeight,0,'x')
  for(const s of [-1,1]){
    cylinder(tray,m.gold,.015,.01,s*.149,-axisHeight,0,'x')
    block(tray,m.brass,.029,.026,.039,s*.079,-.031,0,.006)
  }
  joinParts(tray)
  shade(body,.773,.376,0,.003,0,.76)
  const bearing=group(root)
  cylinder(bearing,m.graphite,.163,.012,0,-.024,0)
  cylinder(bearing,m.brass,.169,.005,0,-.028,0)
  for(const s of [-1,1]){
    cylinder(bearing,m.brass,.024,.024,s*.121,0,0,'x')
    block(bearing,m.bronze,.026,.022,.041,s*.121,-.012,0,.006)
  }
  joinParts(bearing)
  const feet=group(root)
  feet.name='升降架底脚'
  const rams=[-1,1].map(s=>{
    cylinder(feet,m.graphite,.054,.006,s*.098,floor+.003,.014)
    cylinder(feet,m.brass,.044,.004,s*.098,floor+.008,.014)
    const sleeve=cylinder(root,m.bronze,.029,1,s*.098,0,.014)
    const rod=cylinder(root,m.brass,.023,1,s*.098,0,.014)
    return {rod,sleeve}
  })
  joinParts(feet)
  return pivot=>{
    bearing.position.copy(pivot)
    bearing.rotation.y=body.rotation.y
    const base=floor+.01,span=pivot.y-.03-base
    for(const {rod,sleeve} of rams){
      sleeve.scale.y=span*.54
      sleeve.position.y=base+span*.27
      rod.scale.y=span*.46
      rod.position.y=base+span*.77
    }
  }
}

const setupEnd=performances.camera.show
const printShots=[
  [0,-.036,.301,.103,2.306,-.147,.365,30],
  [.64,-.065,.32,.128,2.149,-.187,.403,30],
  [1.643,.036,.248,.346,2.465,-.183,.501,31],
  [2.572,.059,.413,.287,2.536,-.11,.307,31],
  [4.8,.093,.424,.295,2.139,-.034,.178,29],
]

export function makeCameraGift(ctx) {
  const {root,mats,width,depth}=ctx
  const m={...mats,
    silver:finishMat('#cad1d2',.28,.77,1), brass:finishMat('#d9b170',.27,.76,1),
    graphite:finishMat('#303035',.33,.56,1), black:finishMat('#171820',.44,.19),
    aperture:finishMat('#58606e',.28,.54,1), forest:finishMat('#174838',.69,.033,2),
    saddle:finishMat('#713723',.53,.027,2), wine:finishMat('#99283d',.53,.03,3),
    stitch:finishMat('#b58e52',.64), ivory:finishMat('#f8e6cb',.69,.0,3),
    finder:finishMat('#172b3b',.162,.3,4), lit:finishMat('#f8bd6a',.18,.49),
  }
  m.lit.uniforms.emit.value=.98
  const body=group(root)
  body.rotation.order='YXZ'
  bodywork(body,m)
  const lens=optics(body,m)
  const shutter=flashAndShutter(body,m)
  const prints=makePrints(ctx,body,lens.glass)
  const strap=leatherStraps(body,m)
  const floor=ctx.spec?(.1095-ctx.spec.h)/root.scale.x:-ctx.height
  const folded=Math.max(-.454,floor+.083)
  const lift=mount(root,body,m,floor)
  const wrap=tissue(root,width,depth,-.029)
  const pivot=v(),target=v()
  body.name='相机机身'
  let height=.076
  function update(frame){
    const {show,close}=frame
    frame.hasPhoto=prints.count>0
    const plan=frame.portrait=portrait(frame,root)
    const raised=smooth(.41,1.355,show)*(1-smooth(.578,.98,close))
    const turn=smooth(2.49,4.073,show)*(1-smooth(.37,.745,close))
    height=clamp((1.08-plan.origin.y)/root.scale.x-.168,.22,.62)
    const base=mix(folded,.076,raised)+(height-.076)*turn
    pivot.set(0,base-axisHeight,.014)
    // 在盒口坐标中先绕竖轴、再绕水平销。偏心镜头在转轴右侧 .017，
    // 光轴高出水平销 .209；解横向和竖向投影，避免只让机身原点对准人群。
    target.copy(root.worldToLocal(plan.center.clone())).sub(pivot)
    const lateral=Math.max(.018,Math.hypot(target.x,target.z))
    const forward=Math.sqrt(lateral*lateral-.017**2)
    const direction=Math.atan2(target.x,target.z)-Math.asin(.017/lateral)
    const elevation=Math.asin(Math.min(1,(.168+axisHeight)/Math.hypot(forward,target.y)))
      -Math.atan2(target.y,forward)
    body.rotation.y=mix(.17,direction<0?direction+TAU:direction,turn)
    body.rotation.x=mix(-.05*raised,elevation,turn)
    body.position.set(0,axisHeight,0).applyQuaternion(body.quaternion).add(pivot)
    lift(pivot)
    strap(show,close)
    wrap(clampShow(show,close))
    lens.apply(frame)
    frame.photoEye=lens.glass.localToWorld(v(0,0,.071))
    shutter.apply(frame)
    prints.update(frame)
  }

  function view(frame,aspect=1,heightPx=Infinity) {
    const {show,action,elapsed}=frame
    // 后背、相夹和摆开的旧相纸随实际转轴居中。中间留一拍从右侧看清人、镜筒与盖板。
    const axis=frame.portrait??portrait(frame,root)
    const heading=root.getWorldDirection(v())
    const angle=Math.atan2(heading.x,heading.z)-Math.atan2(axis.origin.x,axis.origin.z)
    const c=Math.cos(angle),s=Math.sin(angle)
    if(frame.reduced){
      // 从高处绕到机身侧面时，瞄点向后背轴心靠拢，同时留住纸夹与实体快门。
      const {x:turn=0,y:lift=0,zoom=1}=frame.orbit??{}
      const top=smooth(.991,.692,zoom)*smooth(0,.216,Math.hypot(lift,turn))*(.655+.345*smooth(.142,.566,lift))
      const x=.269-.133*top,z=.354-.166*top
      return {aim:v(x*c-z*s,.362+height*.69,z*c+x*s),
        radius:2.635,yaw:-.127-angle,pitch:.244,fov:32,wide:1.673,focus:2.183}
    }
    const retake=action==='shutter'&&frame.state.retake
    const printing=printShots.map(([t,x,y,z,r,yaw,pitch,fov])=>
      [t,x*c-z*s,y+height-.076,z*c+x*s,r,yaw-angle,pitch,fov])
    const done=printing.at(-1)
    const wide=1.428
    if(!action&&show<setupEnd){
      const [,x,y,z,radius,yaw,pitch,fov]=prints.count?done:printing[0]
      const out={aim:v(x,y,z),radius,yaw,pitch,fov,wide}
      // 从盒沿缓退到队伍侧面，再沿背带推向快门，和就绪后的操作机位在同一点相接。
      {
        const aim=root.worldToLocal(axis.center.clone().lerp(axis.origin,.48))
        const turn=smooth(2.688,5.037,show)
        const yaw=.51+.08*turn
        // 先收住飞鸟和松鼠的弧顶，再随它们落位轻推到相机和队伍之间。
        // 红盒比另外两盒窄，复开时鹿又向外让路。沿画面右轴平移，留足盒底和尾尖的余量。
        const high=1-smooth(2.688,4.56,show)
        const spread=axis.waiting
        const shift=((frame.slot==='red'?.305:.165)+.31*high+.4*spread-.49*smooth(5.037,5.82,show))/root.scale.x
        aim.x+=shift*Math.cos(yaw)
        aim.z-=shift*Math.sin(yaw)
        // 横屏底栏占比越高，越从低处平视。窄竖屏本来就有足够的地面留白。
        const rail=clamp((60/heightPx-.073)/.162)*smooth(.874,1.11,aspect)
        aim.y=(mix(.862,.534,rail)+mix(.93,.59,rail)*high-axis.origin.y)/root.scale.x
        const pitch=mix(.206,.16,rail)+.03*turn
        const fov=mix(37.8,45.4,rail)+mix(15.95,17.14,rail)*high
        out.insert={aim,radius:6.5/root.scale.x,yaw,pitch,fov,
          wide:(6+2.1*high+.91*spread)/root.scale.x,start:5.037}
      }
      return out
    }
    // 只在读题字时沿相纸的前送行程移焦。换片先退回双页机位，重拍仍从当前构图接起。
    const state=frame.state
    let reading=0
    if(action==='flip'){
      const turn=smooth(0,.66,elapsed)
      reading=state.back?turn:1-turn
    }else if(action==='previous'&&state.turnBack)reading=1-smooth(0,.337,elapsed)
    else if(retake&&state.filedBack)reading=1-smooth(0,.53,elapsed)
    if(retake){
      printing[0]=[0,...done.slice(1)]
      printing[1][0]=.768
      printing[1][5]=-.136-angle
      printing[1][6]=.35
      for(const key of printing.slice(1,4)){
        const offset=key===printing[1]?.38:.27
        key[1]+=offset*c
        key[3]+=offset*s
        key[4]+=.19
      }
    }
    const e=action==='shutter'?elapsed:prints.count?4.8:0
    const file=retake?pulse(e,0,.648,2.292,3.374):0
    const out=shot(e,printing)
    out.focus-=.529*reading
    out.aim.x+=.103*c*reading
    out.aim.z+=.103*s*reading
    return {...out,wide:wide+.472*file-.255*reading}
  }
  return {
    primary:'shutter',targets:[...shutter.targets,...prints.targets],update,view,
    onAction:prints.onAction,enabled:prints.enabled,capture:prints.capture,dispose:prints.dispose,
  }
}

function clampShow(show,close){
  return Math.min(.975,show)*(1-smooth(.78,1,close))
}

