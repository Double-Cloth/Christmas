import * as T from 'three'
import { clamp, group, mesh, mix, smooth, surface, TAU, v } from '../shared.js'
import { joinParts, ring, starPoint } from '../craft.js'
import { block, cylinder, ellipsoid, finishMat, line, sample } from './atelier.js'

// 分站切面取鲸头、上颌、腹囊、尾柄的纵向轮廓。弧长方向从鼻尖指向尾鳍。
const profile=[
  [0,.004,.0005,.0005],[.008,.005,.021,.032],[.029,.007,.048,.054],
  [.079,.008,.069,.078],[.158,.009,.081,.094],[.257,.013,.088,.099],
  [.352,.012,.088,.094],[.439,.006,.082,.083],[.545,.002,.071,.067],
  [.658,-.003,.056,.049],[.774,-.014,.039,.033],[.887,-.017,.024,.021],
  [.958,-.014,.015,.014],[1,-.011,.012,.012],
]

function interpolate(t,keys) {
  let i=1
  while(i<keys.length-1&&t>keys[i][0])i++
  const a=keys[i-1],b=keys[i],p=keys[Math.max(0,i-2)],n=keys[Math.min(keys.length-1,i+1)]
  const d=b[0]-a[0], f=clamp((t-a[0])/d)
  const result=[]
  for(let j=1;j<a.length;j++){
    const k=(b[j]-a[j])/d
    const l=(a[j]-p[j])/(a[0]-p[0]||1)
    const r=(n[j]-b[j])/(n[0]-b[0]||1)
    const u=l*k>0?2*l*k/(l+k):0
    const w=r*k>0?2*r*k/(r+k):0
    result.push(mix(a[j],b[j],f*f*(3-2*f))+d*(u*f*(1-f)**2-w*f*f*(1-f)))
  }
  return result
}

function skin(t,a,r=0) {
  const [y,h,w]=interpolate(t,profile)
  const squash=n=>Math.sign(n)*Math.abs(n)**.935
  return v(.267-.479*t,y+(h+r)*squash(Math.cos(a)),(w+r)*squash(Math.sin(a)))
}

const lip=u=>1.57+.47*smooth(.012,.179,u)-.157*smooth(.175,.301,u)+
  .315*smooth(.29,.714,u)+.469*smooth(.74,1,u)

function head(shell,m) {
  for(const s of [-1,1]){
    const orbit=group(shell,skin(.249,s*1.482,.0012))
    orbit.rotation.y=s===1?0:Math.PI
    orbit.rotation.x=-s*.083
    ellipsoid(orbit,m.navy,0,0,-.0008,.0155,.014,.005,22)
    ellipsoid(orbit,m.gold,0,0,.001,.0128,.0128,.006,22)
    ellipsoid(orbit,m.eye,.001*s,.0008,.0035,.009,.01,.006,20)
    ellipsoid(orbit,m.sheen,.003*s,.004,.009,.003,.003,.0016,10)
    ellipsoid(orbit,m.sheen,-.003*s,-.002,.009,.0013,.0013,.001,9)
    line(shell,m.silver,sample(14,u=>skin(.217+.056*u,s*(1.287-.065*Math.sin(u*Math.PI)),.0021)),.0012,18)
    for(let j=0;j<3;j++){
      const p=skin(.179+j*.016,s*(1.394-j*.019),.0015)
      ellipsoid(shell,m.mint,...p,.0023,.0014,.0016,8)
    }
    const seam=u=>skin(u,s*lip(u),.0007)
    line(shell,m.navy,sample(49,u=>seam(.361*u)),.0027,54,false,7)
    // 象牙色喉褶包住下颌，向胸鳍之后收束。
    for(let j=0;j<9;j++){
      const q=(j+.35)/9
      const trough=t=>{
        const u=.022+t*(.615-.17*q)
        const a=mix(Math.PI,lip(u)+.039,q)
        return skin(u,s*a,.0009)
      }
      line(shell,j===8?m.gold:m.fold,sample(33,trough),.0016,43)
    }
    const blow=group(shell,skin(.313,s*.087,.0006))
    blow.rotation.x=.105*s
    ellipsoid(blow,m.navy,0,0,0,.012,.0021,.004,15)
    const nostril=mesh(blow,ring(.0099,.0011,18),m.ocean)
    nostril.rotation.x=Math.PI*.5
    nostril.scale.y=.432
  }
}

function pectoral(root,s,m){
  const pivot=group(root,v(.063,-.022,.067*s))
  const fixed=group(pivot)
  function blade(u,a){
    const b=Math.PI*u
    const taper=Math.sin(b)**.69
    const w=.012*(1-u)+.024*taper
    const c=Math.cos(a)*w
    return v(-.143*u+.527*c,-.042*u-.011*Math.sin(b)+.009*Math.sin(a)*taper-.13*c,
      s*(.091*u+.019*Math.sin(b)+.827*c))
  }
  for(const side of [-1,1]){
    const geo=surface(41,10,(u,q)=>blade(u,q*Math.PI*side))
    mesh(fixed,geo,side>0?m.blue:m.belly)
  }
  line(fixed,m.silver,sample(32,u=>blade(u,0)),.0014,39)
  line(fixed,m.gold,sample(32,u=>blade(u,Math.PI)),.0011,39)
  joinParts(fixed)
  return pivot
}

function fins(shell,m){
  const crest=surface(30,23,(u,s)=>{
    const r=.031*(1-u)**.73
    const a=s*TAU
    return v(-.067-u*.035+r*Math.cos(a),.046+.053*u-.01*Math.cos(a)*u,
      .294*r*Math.sin(a))
  })
  mesh(shell,crest,m.blue)
  for(const side of [-1,1]){
    function fluke(u,a){
      const f=-.181-.129*u**1.67
      const back=-.231-.079*u-.008*Math.sin(u*TAU)
      const span=(f-back)
      const width=.114*u
      const y=-.01-.019*u+.029*u**3+.001*Math.sin(u*TAU)
      return v(mix(f,back,.5+.5*Math.cos(a)),y+.179*span*Math.sin(a),side*width)
    }
    for(const s of [-1,1]){
      const geo=surface(37,12,(u,q)=>fluke(u,s*q*Math.PI))
      mesh(shell,geo,s===1?m.blue:m.ocean)
    }
    line(shell,m.gold,sample(32,u=>fluke(u,0)),.00148,41)
    line(shell,m.silver,sample(33,u=>fluke(u,Math.PI)),.00118,42)
    line(shell,m.mint,sample(24,u=>fluke(u*.873+.02,.561)),.00124,28)
  }
}

// 在变形前统一合批。曲率由头尾两段分别驱动，末端接到上一拍的波形。
// 各段之间的铜丝、腹纹和尾鳍与珐琅共用相同的局部形变，避免活动处开缝。
function articulate(shell) {
  joinParts(shell)
  const wave={value:v()}
  for(const part of shell.children){
    const source=part.material
    const mat=source.clone()
    mat.uniforms={...source.uniforms,flexion:wave}
    mat.vertexShader='uniform vec3 flexion;\n'+source.vertexShader.replace('p=(modelMatrix',`
      float t=clamp((.077-pt.x)/.387,0.,1.);
      float w=t*t*(3.-2.*t);
      float k=-6.*t*(1.-t)/.387;
      float dy=k*flexion.x-3.*t*t*flexion.y/.387;
      float dz=k*flexion.z;
      pt.x-=(pt.y*dy+pt.z*dz)*.83;
      pt.y+=flexion.x*w+flexion.y*t*t*t;
      pt.z+=flexion.z*w;
      norm=normalize(vec3(norm.x-dy*norm.y-dz*norm.z,
         norm.y+.83*dy*norm.x,norm.z+.83*dz*norm.x));
      p=(modelMatrix`)
    part.material=mat
    part.frustumCulled=false
  }
  return wave.value
}

function silverStar(parent,size,m) {
  const star=group(parent)
  const color=finishMat('#e3eeff',.21,.618)
  const shape=new T.Shape()
  shape.moveTo(0,size)
  for(let i=1;i<10;i++){
    const p=starPoint(i,size)
    shape.lineTo(p.x,p.y)
  }
  shape.closePath()
  const g=new T.ExtrudeGeometry(shape,{depth:.00062,bevelThickness:.0012,bevelSize:.00078,bevelSegments:2})
  mesh(star,g,color)
  ellipsoid(star,m.sheen,0,0,.0025,size*.22,size*.22,.00135,8)
  return {star,color}
}

function seven(root,m) {
  const jewels=[
    [.109,1.061,.0073],[.19,.699,.011],[.318,.997,.0081],[.398,.48,.0126],
    [.489,.906,.0079],[.574,.682,.0096],[.71,.938,.0062],
  ].map(([u,a,size])=>{
    const node=silverStar(root,size,m)
    const origin=skin(u,a,.002)
    const dx=skin(u+.001,a).sub(skin(u-.001,a))
    const da=skin(u,a+.001).sub(skin(u,a-.001))
    const normal=dx.cross(da).normalize()
    const dir=origin.clone().sub(v(origin.x,0,0))
    if(dir.dot(normal)<0)normal.negate()
    return {...node,origin,normal}
  })
  const n=v(),axis=v(0,0,1)
  function update(wave,lights) {
    for(const [i,{star,color,origin,normal}] of jewels.entries()) {
      const t=clamp((.077-origin.x)/.387)
      const w=t*t*(3.-2.*t),k=-6*t*(1-t)/.387
      const dy=k*wave.x-3*t*t*wave.y/.387,dz=k*wave.z
      star.position.set(origin.x-.83*(dy*origin.y+dz*origin.z),
        origin.y+w*wave.x+t**3*wave.y,origin.z+w*wave.z)
      n.set(normal.x-dy*normal.y-dz*normal.z,normal.y+.83*dy*normal.x,
        normal.z+.83*dz*normal.x)
      star.quaternion.setFromUnitVectors(axis,n.normalize())
      star.rotateZ(i*.67)
      color.uniforms.emit.value=.18+lights[i]*2.011
    }
  }
  return {stars:jewels.map(o=>o.star),update}
}

// 每个控制点依次是时间、位置、偏航、仰角、侧滚、主脊弯曲、尾柄曲率和胸鳍展开量。
const presentation=[
  [0,.003,-.302,.002,0,0,0,0,0,0],
  [1.43,.003,-.092,.004,0,0,0,0,0,0],
  [2.9,.003,-.092,.004,0,0,0,0,0,0],
  [3.228,-.031,.026,.013,-.051,.034,.137,-.011,-.017,0],
  [3.681,-.08,.151,.069,-.184,.296,.24,-.049,-.044,.27],
  [4.12,-.012,.216,.07,.043,.079,.115,.012,.012,.91],
  [4.448,.06,.197,.029,.304,-.113,.219,.04,.043,1],
  [4.88,.062,.185,-.026,.395,-.018,.119,-.017,.013,.76],
  [5.46,-.012,.2,-.023,.116,.097,.063,-.024,-.024,.83],
  [6.011,-.017,.186,.011,-.129,.053,.063,.002,.011,.91],
  [7,.003,.191,.026,-.12,.066,.077,-.016,.007,.89],
]
const jump=[
  [0,...presentation.at(-1).slice(1)],
  [.331,.034,.18,.02,-.124,-.158,.107,.012,.013,.734],
  [.647,.056,.099,.023,-.066,-.431,.011,.043,.023,.193],
  [.944,.021,.003,.021,.007,-.28,-.037,.029,.048,0],
  [1.188,-.067,-.081,.028,.044,.03,0,.006,.014,0],
  [1.447,-.114,-.081,.028,.044,.03,0,.006,.014,0],
  [1.798,-.126,.081,.033,.021,.768,-.039,-.032,-.046,.337],
  [2.177,-.063,.376,.048,-.042,.671,-.153,-.046,-.048,1],
  [2.482,-.017,.548,.061,-.058,.381,-.29,-.02,.014,1],
  [2.739,.017,.622,.062,-.031,.084,-.349,.008,.012,.983],
  [2.938,.052,.574,.058,.031,-.222,-.315,.035,-.007,.916],
  [3.296,.113,.304,.041,.089,-.738,-.087,.04,.014,.57],
  [3.559,.124,.075,.03,.069,-.647,.025,.009,.029,.13],
  [3.784,.108,-.039,.028,.022,-.388,.018,.025,.055,0],
  [4.048,.067,-.079,.023,.007,-.086,0,.014,.001,0],
  [4.386,.012,.103,.026,-.071,.104,.193,-.021,-.038,.291],
  [4.887,-.018,.197,.024,-.137,.038,.207,-.024,.011,.832],
  [5.8,...presentation.at(-1).slice(1)],
]

export function whalePose(frame) {
  const {show,action,elapsed,time,close,reduced}=frame
  const t=action==='moon'?elapsed:-1
  const [x,y,z,yaw,angle,roll,bend,tail,fins]=t<0?
    interpolate(show,presentation):interpolate(t,jump)
  const exposure=1-smooth(.049,.493,close)
  const berth=smooth(.551,.967,close)
  const stowed=mix(-.092,-.302,berth)
  const idle=(reduced?0:1)*smooth(5.48,6.95,show)*
    (t<0?1:1-smooth(0,.379,t)+smooth(4.923,5.8,t))*exposure
  const bob=Math.sin(time*2.39)*idle
  const wave=Math.sin(time*3.62)*idle
  return {
    x:mix(.003,x,exposure),y:mix(Math.min(y,stowed),y,exposure)+.009*bob,
    z:mix(.002,z,exposure),yaw:yaw*exposure-.041*bob,
    angle:angle*exposure+.024*bob,roll:roll*exposure+.019*wave,
    bend:bend*exposure+.017*wave,tail:tail*exposure+.022*Math.sin(time*3.62-.935)*idle,
    turn:.013*bob+.018*Math.sin(yaw*4.2)*exposure,fins:fins*exposure,flex:.089*wave,
  }
}

function elevator(root,m) {
  const mount=group(root,v(.159,.034,.004))
  const arm=group(root)
  const joint=group(arm)
  const saddle=group(arm)
  for(const [i,knob] of [mount,joint,saddle].entries()){
    cylinder(knob,m.navy,.015,.022,0,0,0,'z',19)
    cylinder(knob,m.brass,.012,.026,0,0,0,'z',16)
    cylinder(knob,m.gold,.005,.028,0,0,0,'z',17)
    if(i===2)block(knob,m.brass,.06,.009,.046,0,.007,0,.004)
    joinParts(knob)
  }
  const span=.286
  const bows=[1,-1].map(s=>{
    const link=group(arm)
    const path=sample(22,u=>v(u*span,s*.042*Math.sin(Math.PI*u),0))
    line(link,m.brass,path,.0068,25,false,9)
    line(link,m.gold,path.map(p=>v(p.x,p.y,.0054)),.00215,25)
    for(const q of [.102,.897]){
      const cuff=cylinder(link,m.navy,.009,.012,span*q,
        s*.042*Math.sin(Math.PI*q),0,'x',15)
      cuff.rotation.z+=s*.474*Math.cos(Math.PI*q)
    }
    return joinParts(link)
  })
  const axis=v(1,0,0),d=v(),n=v()
  return (whale,level)=>{
    mount.position.y=level-.06
    const end=saddle.position.set(.037,-.074,0).applyQuaternion(whale.quaternion).add(whale.position)
    saddle.quaternion.copy(whale.quaternion)
    const base=mount.position
    d.subVectors(end,base)
    const len=d.length()
    arm.visible=end.y>-.072
    if(!arm.visible)return
    n.set(-d.y,d.x,0).normalize()
    joint.position.lerpVectors(base,end,.5).addScaledVector(n,
      Math.sqrt(Math.max(0,span*span-len*len*.25)))
    for(let i=0;i<2;i++){
      const a=i?joint.position:base,b=i?end:joint.position
      const link=bows[i]
      link.position.copy(a)
      d.subVectors(b,a)
      link.scale.x=d.length()/span
      link.quaternion.setFromUnitVectors(axis,d.normalize())
    }
  }
}

export function makeCetacean(parent,m) {
  const root=group(parent)
  root.rotation.order='YZX'
  const shell=group(root)
  const sides=[-1,1]
  for(const s of sides){
    const ocean=surface(92,26,(u,q)=>{
      const t=.5-.5*Math.cos(u*Math.PI)
      return skin(t,s*lip(t)*q)
    })
    const ivory=surface(92,21,(u,q)=>{
      const t=.5-.5*Math.cos(u*Math.PI)
      return skin(t,s*mix(lip(t),Math.PI,q))
    })
    mesh(shell,ocean,m.blue)
    mesh(shell,ivory,m.belly)
    line(shell,m.gold,sample(67,t=>skin(t,s*lip(t),.001)),.0014,85)
    for(const t of [.383,.551,.714,.847]){
      const seam=u=>skin(t+.018*Math.sin(u*Math.PI),s*lip(t)*u,.0011)
      line(shell,m.navy,sample(29,seam),.0021,33)
      line(shell,m.brass,sample(30,u=>seam(u).add(v(.0012,.0007,0))),.00077,33)
    }
  }
  head(shell,m)
  fins(shell,m)
  const curve=articulate(shell)
  const plates=sides.map(s=>pectoral(root,s,m))
  const gems=seven(root,m)
  const breath=group(root,skin(.313,0,.0012))
  const spot=group(root,v(.077,.036,.029))
  const crank=elevator(parent,m)
  function update(frame,lights,level) {
    const q=whalePose(frame)
    root.position.set(q.x,q.y,q.z)
    root.rotation.set(q.roll,q.yaw,q.angle)
    curve.set(q.bend,q.tail,q.turn)
    for(const [i,s] of sides.entries()){
      plates[i].rotation.set(s*(.208*q.fins+.076+q.flex),s*(-.519+.652*q.fins),
        .125*(1-q.fins))
    }
    gems.update(curve,lights)
    crank(root,level)
  }
  return {root,spot,breath,stars:gems.stars,update}
}

