import * as T from 'three'
import { clamp, group, mesh, mix, smooth, surface, TAU, v } from '../shared.js'
import { etching, joinParts, ring } from '../craft.js'
import { block, cylinder, ellipsoid, line, pulse, range, sample, weave } from './atelier.js'

// 由跟腱至鞋头的截面。每一站分别控制足宽、足弓离地高度和鞋背曲率。
const last=[
  [0,0,.041,.147],[.023,.043,.038,.151],[.079,.063,.034,.146],
  [.165,.068,.033,.137],[.265,.063,.036,.133],[.374,.059,.042,.127],
  [.469,.062,.048,.111],[.58,.074,.039,.101],[.69,.082,.034,.093],
  [.767,.083,.034,.083],[.847,.078,.036,.072],[.923,.066,.042,.063],
  [.969,.047,.048,.047],[.993,.025,.052,.032],[1,0,.054,.002],
]

function shape(t) {
  let i=1
  while(i<last.length-1&&last[i][0]<t)i++
  const p=last[Math.max(0,i-2)],a=last[i-1],b=last[i],q=last[Math.min(i+1,last.length-1)]
  const f=(t-a[0])/(b[0]-a[0])
  function read(k){
    const s=b[0]-a[0]
    const u=s*(b[k]-p[k])/(b[0]-p[0])
    const w=s*(q[k]-a[k])/(q[0]-a[0])
    return mix(a[k],b[k],f*f*(3-2*f))+u*f*(1-f)**2-w*f*f*(1-f)
  }
  return {width:read(1),base:read(2),rise:read(3)}
}

const footLength=.42
const arch=s=>Math.exp(-(((s-.401)/.153)**2))
const axis=(s,foot)=>foot*(.012*arch(s)-.014*smooth(.75,1,s))
function reach(s,foot,side) {
  const {width}=shape(s)
  return width*(side===foot?1.01:1-.216*arch(s))
}

// 内侧足弓收进、拇趾一侧前伸，镜像只用于形体取样，不反转物体矩阵或贴图法线。
export function shoeSurface(s,foot,side,angle,rim=0) {
  const {base,rise}=shape(s)
  const width=reach(s,foot,side)
  const x=axis(s,foot)+side*(width+rim)*Math.sin(angle)
  const y=base+(rise+rim)*Math.pow(Math.max(0,Math.cos(angle)),.81)
  return v(x,y,footLength*(.5-s))
}

function gap(s,loose) {
  const aperture=Math.sqrt(Math.max(0,1-((s-.204)/.179)**2))
  const tongue=smooth(.288,.384,s)*(1-smooth(.65,.786,s))
  return .73*aperture+(.266+.211*loose)*tongue
}

function toeSide(s,foot,side,q,offset=0) {
  return shoeSurface(s,foot,side,Math.PI*.5*q,offset)
}

function trimSkin(root,foot,side,m) {
  const outside=side===foot
  const accent=outside?m.wine:m.control
  const patch=(u,t,k=0)=>{
    const s=.302+.586*u
    const wave=.71-.368*Math.sin(u*3.83+.19)+.056*Math.cos(u*6)
    const q=outside?wave:wave+.067*Math.cos(u*5.5)
    const w=(outside?.13:.184)*Math.sin(u*Math.PI)**.64*(1-.42*u)
    return toeSide(s,foot,side,clamp(q+w*(t*2-1)+.053,.26,.957),.0024+k)
  }
  mesh(root,surface(53,7,patch),accent)
  line(root,m.gold,sample(35,t=>patch(t,0,.0005)),.00135,43)
  if(!outside){
    for(let i=0;i<17;i++){
      const u=.062+i*.0517
      line(root,m.rubber,sample(5,t=>patch(u+t*.012,.17+t*.66,.001)),.0018,6)
    }
  }else{
    // 外侧两道窄滚边沿脚弓一起向上收拢。
    line(root,m.wine,sample(27,t=>patch(.038+t*.745,1.329,.0001)),.0022,37)
  }
  const seam=s=>toeSide(s,foot,side,.952,.002)
  line(root,m.gold,sample(45,t=>seam(.012+t*.981)),.0011,61)
  for(let j=0;j<39;j++){
    const s=.027+j*.0246
    line(root,m.pearl,[.0,.013].map(u=>seam(s+u)),.00073,2,false,4)
  }
}

function toeStitch(root,foot,m) {
  for(const side of [-1,1]) {
    for(let j=0;j<4;j++){
      const seam=t=>toeSide(.79+j*.04+.048*(1-t*t),foot,side,t*.768,.0018)
      line(root,m.thread,sample(16,seam),.00137,19)
      for(let i=0;i<9;i++){
        const a=(i+.15)/9
        line(root,m.pearl,[seam(a),seam(a+.054)],.000684,3,false,4)
      }
    }
    for(let j=0;j<5;j++)for(let k=0;k<4;k++){
      const s=.796+j*.036+.008*(k%2)
      const point=toeSide(s,foot,side,.274+k*.091,.0018)
      ellipsoid(root,m.grip,...point,.0021,.0019,.0016,7)
    }
  }
}

function heel(root,foot,m) {
  const cap=surface(42,8,(u,t)=>{
    const side=u<.5?-1:1
    const a=Math.abs(u*2-1)
    const s=.291*a**2
    const q=mix(.14+.338*a,1,t)
    const p=toeSide(s,foot,side,Math.min(1,q),.0036)
    p.z+=.004*(1-a)
    return p
  })
  mesh(root,cap,m.plate)
  block(root,m.wine,.033,.094,.007,.0005,.115,.211,.003)
  mesh(root,etching(.012),m.gold,v(0,.12,.216))
  for(const s of [-1,1])line(root,m.gold,[v(s*.041,.133,.202),v(s*.014,.15,.211)],.0018,11)
  const loop=mesh(root,ring(.018,.0033,19),m.wine,v(0,.176,.213))
  loop.scale.y=.663
  // 里衬向下收进鞋口。鞋口本身留空，可以从上方真正看到鞋垫。
  ellipsoid(root,m.lining,.001,.062,.121,.057,.013,.079)
  const a=[]
  for(const side of [1,-1]){
    for(let j=0;j<30;j++){
      const f=(side>0?j:30-j)/30
      const s=.025+.33*(1-Math.cos(f*Math.PI))*.5
      a.push(shoeSurface(s,foot,side,gap(s,0),.003))
    }
  }
  line(root,m.lining,a,.007,70,true,8)
  line(root,m.wine,a.map(p=>p.clone().add(v(0,.005,0))),.002,69,true)
  mesh(root,surface(a.length,5,(s,t)=>{
    const p=a[Math.round(s*a.length)%a.length]
    return v(mix(p.x,p.x*.978,t),mix(p.y,.059,t),mix(p.z,.121+(p.z-.121)*.93,t))
  }),m.lining)
}

function plate(root,foot,m) {
  const mid=surface(89,32,(u,q)=>{
    const s=(1-Math.cos(Math.PI*u))*.5
    const side=q<.5?-1:1
    const a=q*TAU
    const {base}=shape(s)
    const z=(.5-s)*footLength
    const x=axis(s,foot)-reach(s,foot,side)*Math.sin(a)
    return v(x,base-.0064+.009*Math.cos(a),z)
  })
  mesh(root,mid,m.plate)
  for(const side of [-1,1]){
    line(root,m.gold,sample(48,u=>{
      const s=.003+.992*u
      const p=toeSide(s,foot,side,1)
      p.y-=.005
      return p
    }),.0042,64)
    line(root,m.rubber,sample(26,u=>{
      const s=.091+.787*u
      return v(axis(s,foot)+side*reach(s,foot,side)*(.31+.24*arch(s)),
        shape(s).base-.015,footLength*(.5-s))
    }),.0028,33)
  }
  const points=[]
  for(const s of [.108,.25,.579,.731,.871]){
    for(const side of [-1,1]){
      const q=s<.4?.526:.604
      points.push([s,side,side*q])
    }
  }
  points.push([.665,1,0])
  const soles=[]
  for(const [i,[s,side,q]] of points.entries()){
    const x=axis(s,foot)+reach(s,foot,side)*q
    const z=(.5-s)*footLength
    const h=shape(s).base-.009
    // 从底板到尖端共三层，前掌混用刃钉与圆钉，后跟四钉保留较粗的根座。
    const blade=i===4||i===5||i===8||i===9
    const pivot=group(root,v(x,0,z))
    pivot.rotation.y=side*(s<.4?.19:-.39)
    const mount=cylinder(pivot,m.gold,.016,.008,0,h,0,'y',18,.021)
    const stud=cylinder(pivot,m.plate,.0098,h-.004,0,h*.5+.0008,0,'y',blade?6:13,.0146)
    const tip=cylinder(pivot,m.wine,.009,.005,0,.0025,0,'y',blade?6:13,.0104)
    if(blade)for(const piece of [mount,stud,tip]){
      piece.scale.x=.67
      piece.scale.z=1.24
    }
    soles.push(v(x,0,z))
  }
  return soles
}

function throat(parent,foot,side,m) {
  const point=(s,q,slack)=>shoeSurface(s,foot,side,mix(gap(s,slack),Math.PI*.5,q))
  const sections=101, rows=18
  const section=i=>(1-Math.cos(i*Math.PI))*.5
  const skin=surface(sections,rows,(s,t)=>point(section(s),t,0))
  mesh(parent,skin,m.pearl)
  const pos=skin.attributes.position
  const base=pos.array.slice()
  const loose=new Float32Array(base.length)
  const delay=[]
  for(let i=0;i<=sections;i++){
    const s=section(i/sections)
    delay.push((.748-s)*1.24)
    for(let j=0;j<=rows;j++){
      point(s,j/rows,1).toArray(loose,3*(j*(sections+1)+i))
    }
  }
  pos.setUsage(T.DynamicDrawUsage)
  const rings=range(6,()=>new T.Object3D())
  const rims=new T.InstancedMesh(ring(.0066,.0018,16).rotateX(-Math.PI/2),m.gold,6)
  const holes=new T.InstancedMesh(new T.CylinderGeometry(.005,.005,.002,14),m.rubber,6)
  parent.add(rims,holes)
  const eye=(i,value)=>{
    const s=.736-i*.068
    const slack=1-smooth(i*.086,.196+i*.086,value)
    const p=point(s,.069,slack)
    p.y+=.002
    return p
  }
  function adjust(t) {
    for(let i=0;i<=sections;i++){
      const s=1-smooth(delay[i],delay[i]+.199,t)
      for(let j=0;j<=rows;j++){
        const k=3*(j*(sections+1)+i)
        for(let q=0;q<3;q++)pos.array[k+q]=mix(base[k+q],loose[k+q],s)
      }
    }
    pos.needsUpdate=true
    skin.computeVertexNormals()
    for(const [i,o] of rings.entries()){
      o.position.copy(eye(i,t))
      o.rotation.z=-side*.489
      o.rotation.x=-.287
      o.updateMatrix()
      rims.setMatrixAt(i,o.matrix)
      holes.setMatrixAt(i,o.matrix)
    }
    rims.instanceMatrix.needsUpdate=true
    holes.instanceMatrix.needsUpdate=true
  }
  return {adjust,rings}
}

function lacing(root,foot,m) {
  const upper=[-1,1].map(s=>throat(root,foot,s,m))
  const tongue=group(root,v(0,0,-.107))
  mesh(tongue,surface(11,33,(x,t)=>{
    const s=.298+.448*t
    const q=x*2-1
    const w=.036-.009*t
    const {base,rise}=shape(s)
    return v(axis(s,foot)+q*w,base+rise-.009*q*q+.009*(1-t)**5-.003,footLength*(.5-s)+.107)
  }),m.grip)
  const plaque=block(tongue,m.wine,.038,.003,.028,.009,.181,.183,.0014)
  plaque.rotation.x=-.121
  const tongueStar=mesh(tongue,etching(.009),m.gold,v(.009,.185,.183))
  tongueStar.rotation.x=-Math.PI*.5-.121
  joinParts(tongue)
  // 两股织带从第一对鞋眼连续穿过，逐段消除余量。最后一段本身绕出两个环。
  const links=[]
  const cord=(a,b,row,cross)=>{
    links.push({a,b,row,cross,band:weave(root,m.wine,17,v(0,1,0),4)})
  }
  const eye=(i,j)=>upper[i].rings[j].position
  cord(eye(0,0),eye(1,0),0,0)
  for(let i=0;i<5;i++)for(let j=0;j<2;j++)cord(eye(j,i),eye(1-j,i+1),i,j)
  const roots=[-1,1].map((side,i)=>({
    tail:weave(root,m.wine,48,v(0,1,0),5),points:range(13,()=>v()),side,a:eye(i,5),
    end:cylinder(root,m.gold,.0035,.016,0,0,0,'y',12),
  }))
  const knot=weave(root,m.wine,27,v(1,0,0),4,true)
  const up=v(0,1,0)
  const center=v(.008,.183,.052)
  let previous=-10,oldShake=-1
  return (t,shake)=>{
    t=clamp(t,-.28,2.09)
    if(previous===t&&oldShake===shake)return
    if(previous!==t){
      upper.forEach(o=>o.adjust(t))
      tongue.rotation.x=-.082*(1-smooth(-.15,.17,t))
      for(const {a,b,row,cross,band} of links){
        const half=a.clone().lerp(b,.5)
        const slack=1-smooth(row*.089,row*.089+.21,t)
        const s=.5-half.z/footLength
        const {base,rise}=shape(s)
        half.y=base+rise+.005+cross*.0056+.028*slack
        half.z+=.012*slack
        band.set([a,half,b],.0093,.153+slack*.33)
      }
      const loop=sample(16,u=>v(.008,.182+.007*Math.sin(u*TAU),.053+.009*Math.cos(u*TAU)))
      knot.set(loop,.015*smooth(.711,1.171,t),.06)
      knot.o.visible=t>.711
    }
    previous=t
    oldShake=shake
    for(const {tail,points,end,a,side} of roots) {
      const cross=smooth(.48,.889,t)
      const arc=smooth(.788+(side===1?.13:0),1.414,t)
      const cinch=smooth(1.34,1.728,t)
      const flick=Math.sin(29*(t-1.69))*pulse(t,1.61,1.72,1.74,2.052)*.016+shake
      const fold=[
        [.0,.0,0],[-.008,.005,.001],[-.012,.008,.006],
        [.014,.017,-.014],[.044,.022,-.023],[.063,.028,-.005],[.059,.024,.008],
        [.029,.014,.007],[.008,.002,.002],[.014,.002,.013],
        [.046,-.005,.032],[.07,-.009,.036],[.081,-.012,.041],
      ]
      for(let i=0;i<points.length;i++){
        const q=i/(points.length-1),p=points[i]
        p.copy(a)
        if(i===0)continue
        p.x+=side*q*(.089-cross*.144)
        p.y+=.017+.047*Math.sin(q*4.31+.25)-q*.018
        p.z+=.048*q
        if(i<=2)p.lerp(center,cross)
        const [x,y,z]=fold[i]
        const path=v(center.x+side*x*(.66+.34*cinch),center.y+y+(1-cinch)*.026,
          center.z+z+side*.007)
        p.lerp(path,arc)
        p.y+=flick*smooth(.63,1,q)
      }
      tail.set(points,.0098,.431)
      end.position.copy(points.at(-1))
      end.quaternion.setFromUnitVectors(up,points.at(-1).clone().sub(points.at(-2)).normalize())
    }
  }
}

export function makeBoot(parent,foot,m) {
  const root=group(parent)
  const fixed=group(root)
  const studs=plate(fixed,foot,m)
  for(const side of [-1,1])trimSkin(fixed,foot,side,m)
  heel(fixed,foot,m)
  toeStitch(fixed,foot,m)
  joinParts(fixed)
  const lace=lacing(root,foot,m)
  root.rotation.order='YXZ'
  const pick=group(root,v(0,.087,.023))
  return {root,foot,studs,lace,pick}
}

