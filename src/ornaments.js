import * as T from 'three'
import { bow, etching, joinParts, ring, sphere, starPoint, tube, polygon } from './craft.js'
import { attribute, common, group, mesh, surface, TAU, v, shader, clamp, smooth, up, random, uniforms } from './shared.js'
import { GOLD, RED, ICE, threadBeat, goldBeat, goldLoad, hold } from './cast/blocking.js'
import { globeLoad, hanger, rigging } from './cast/hoist.js'
import { bowBeat, crystalTop, hookDrop, hookScale, hookWind, lacePin, pinRoll, silk } from './cast/climb.js'
import { cradle, guideStar, starBeat, unfold } from './cast/star.js'
import { reflection, worldVertex } from './materials.js'

function faces(triangles) {
  const geo=new T.BufferGeometry()
  const points=[],tex=[]
  for(const tri of triangles)for(const p of tri){
    points.push(...p)
    tex.push(p.x,p.y)
  }
  attribute(geo,'position',points,3)
  attribute(geo,'uv',tex,2)
  geo.computeVertexNormals()
  return geo
}

function makeStar(parent,m) {
  const g=group(parent,v(.003,9.442,0))
  g.rotation.y=starBeat.yaw
  const main=[],border=[]
  const eye=shader(worldVertex,reflection+/* glsl */`
    void main(){
      vec3 N=normalize(n), V=normalize(cameraPosition-p);
      float a=sat(dot(N,V));
      float t=1.-uBreath;
      float frost=.81+.32*noise2(st*vec2(187.,89.));
      float diffuse=.047+.953*pow(a,2.66);
      float glow=uStar*mix(pow(a,13.),diffuse,t)*frost*(7.62+10.*finale());
      vec3 edge=mix(vec3(.51,.28,.062),vec3(.93,.74,.51),sat(N.y));
      gl_FragColor=vec4(vec3(1.,.67,.33)*glow+edge*.66,1.);
    }
  `)
  for(const sign of [-1,1]){
    const center=v(0,0,sign*.188)
    for(let i=0;i<10;i++){
      const a=starPoint(i,.533,.034*sign)
      const b=starPoint(i+1,.533,.034*sign)
      const c=starPoint(i,.56,.022*sign)
      const d=starPoint(i+1,.56,.022*sign)
      const wallA=starPoint(i,.56,-.022)
      const wallB=starPoint(i+1,.56,-.022)
      if(sign>0){
        main.push([center,b,a])
        border.push([a,b,c],[b,d,c],[c,d,wallA],[d,wallB,wallA])
      }else{
        main.push([center,a,b])
        border.push([a,c,b],[b,c,d])
      }
      if(i%2===0) {
        const ridge=[center.clone(),center.clone().lerp(a,.55),a]
        mesh(g,tube(ridge,.0049,6,6),m.edging)
      }
    }
    mesh(g,sphere(.042,24),eye,v(0,0,sign*.184))
    mesh(g,ring(.047,.005),m.metal,v(0,0,sign*.187))
    mesh(g,etching(.009),m.bronze,v(.014,-.22,sign*.035))
  }
  mesh(g,faces(main),m.star)
  mesh(g,faces(border),m.edging)
  // 星尖的小转轴收起系绳，松喙后铜耳停在轴套上方。
  mesh(g,sphere(.021,16),m.metal,cradle.spindle)
  for(const side of [-1,1]){
    mesh(g,ring(.013,.003),m.edging,v(0,cradle.spindle.y,.021*side))
    mesh(g,sphere(.0073,10),m.bronze,v(0,cradle.spindle.y,.022*side))
  }
  // 下口外翻、内壁渐收。顶芽穿过整段管腔，抵住上端内肩，金属外壁不贯穿木料。
  const profile=[[.045,-cradle.depth],[.052,-cradle.depth],[.052,-.443],[.038,-.222],[.038,-.2175],
    [0,-.2175],[0,-.277],[.031,-.277],[.031,-.333],[.039,-.431],[.045,-cradle.depth]]
  mesh(g,new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),32),m.metal)
  for(const y of [-.255,-.41,-.44]){
    mesh(g,ring(y===-.255?.041:.05,.006),m.edging,v(0,y,0)).rotation.x=Math.PI/2
  }
  mesh(g,etching(.027),m.bronze,v(0,-.353,.049))
  joinParts(g)
  return g
}

function crystalGeometry(){
  const triangles=[]
  const ringPt=(k,h,r,angle=0)=>v(Math.sin(k*TAU/7+angle)*r,h,Math.cos(k*TAU/7+angle)*r)
  for(let i=0;i<7;i++){
    const a=ringPt(i,2.87,.185)
    const b=ringPt(i+1,2.87,.185)
    const c=ringPt(i,-.83,1,.32)
    const d=ringPt(i+1,-.83,1,.32)
    const e=ringPt(i,-1.54,.764)
    const f=ringPt(i+1,-1.54,.764)
    const h=v(0,-3.06,0)
    triangles.push([a,c,b],[c,d,b],[c,e,f],[c,f,d],[e,h,f])
  }
  const geo=faces(triangles)
  const edges=triangles.flatMap(()=>[1,0,0,0,1,0,0,0,1])
  attribute(geo,'corner',edges,3)
  return geo
}

function snowflake(ball,item) {
  const mat=shader(worldVertex,reflection+/* glsl */`
    uniform float hover;
    uniform vec3 origin;
    void main(){
      vec3 q=local-origin;
      float trace=1.-smoothstep(.001,.026,abs(q.x+q.y*.62-.071*sin(uTime*3.1)));
      trace=mix(trace,.45,uStill);
      float glint=hover*trace;
      vec3 C=vec3(.68,.42,.163)*(.71+.12*sin(local.y*67.))+vec3(1.,.87,.63)*glint;
      gl_FragColor=vec4(C,1.);
    }
  `,{hover:{value:0},origin:{value:v()}})
  const g=group(ball)
  const a=item.type==='glass'?-.74:.02
  const b=item.type==='glass'?.27:.062
  function trace(x,y) {
    const R=item.radius+.0014
    const q=x*(item.type==='glass'?.147:.306)
    const phi=y*(item.type==='glass'?.147:.306)
    return v(Math.sin(q+a)*Math.cos(phi+b),Math.sin(phi+b),Math.cos(q+a)*Math.cos(phi+b)).multiplyScalar(R)
  }
  mat.uniforms.origin.value.copy(trace(0,0))
  const stroke=(x1,y1,x2,y2)=>{
    const path=Array.from({length:4},(_,i)=>trace(x1+(x2-x1)*i/3,y1+(y2-y1)*i/3))
    mesh(g,tube(path,item.radius*.0105,5,4),mat)
  }
  for(let j=0;j<6;j++) {
    const x=Math.sin(j*TAU/6),y=Math.cos(j*TAU/6)
    stroke(0,0,x,y)
    for(const side of [-1,1])stroke(x*.54,y*.54,x*.76+side*.22*y,y*.76-side*.22*x)
  }
  joinParts(g)
  return mat.uniforms.hover
}

function capGeometry() {
  const cap=surface(80,9,(s,t)=>{
    const angle=s*TAU
    const waves=(.5+.5*Math.cos(20*angle))
    const r=.196+.041*t+.016*waves
    return v(Math.sin(angle)*r,1.215-t*.251+waves*.049*t**7,Math.cos(angle)*r)
  })
  return cap
}

// 所有球由同一支点携带绳、环、压花帽与球身。普通件按原型实例化，移动时只改矩阵。
function hardware(root) {
  const sets=new Map(), all=[]
  const m=new T.Matrix4()
  function fit(node,entry,geo,mat,offset=v(),scale=1,theta=0) {
    const key=geo.uuid+mat.uuid
    if(!sets.has(key))sets.set(key,{geo,mat,items:[]})
    const local=new T.Matrix4().makeRotationX(theta)
    local.scale(typeof scale==='number'?v(scale,scale,scale):scale)
    local.setPosition(offset)
    const part={node,entry,local}
    sets.get(key).items.push(part)
    return part
  }
  function prepare() {
    for(const set of sets.values()){
      const layer=new T.InstancedMesh(set.geo,set.mat,set.items.length)
      layer.frustumCulled=false
      layer.instanceMatrix.setUsage(T.DynamicDrawUsage)
      root.add(layer)
      all.push({...set,layer})
    }
  }
  function update() {
    for(const {items,layer} of all){
      let count=0
      for(const {entry,node,local} of items){
        if(!entry.pivot.visible)continue
        layer.setMatrixAt(count++,m.multiplyMatrices(node.matrixWorld,local))
      }
      layer.count=count
      if(count)layer.instanceMatrix.needsUpdate=true
    }
  }
  return {fit,prepare,update,all}
}

// 承重环套在木杈外端，环的法向与外挑木梢同向。下耳固定绕回的第一道绒带。
function tieClip(root,item,m,wood) {
  const {anchor,angle}=item
  const g=group(root,anchor)
  const axis=v(.195*Math.sin(angle),.095,.195*Math.cos(angle)).normalize()
  const drop=axis.clone().multiplyScalar(axis.y).sub(up).normalize()
  const ringAt=axis.clone().multiplyScalar(.021).addScaledVector(drop,.00754)
  mesh(g,ring(.025,.0042),m.bronze,ringAt).quaternion.setFromUnitVectors(v(0,0,1),axis)
  const p=ringAt.clone().addScaledVector(drop,.025)
  mesh(g,tube([p,v(0,-.033,.009),v(0,-.04,.023)],.0038,15,8),m.bronze)
  mesh(g,ring(.012,.003),m.bronze,v(0,-.04,.035)).rotation.y=Math.PI*.5
  joinParts(g)
  g.userData.mature=wood?.find(w=>w.b===anchor)?.end??22.344
  return g
}

function tieBow(entry,t,hit,story,work) {
  const {ribbon,point,radius}=entry.item
  const {loops,ends,knot}=ribbon.userData
  const main=entry.index===3
  const opening=main&&story>=bowBeat.feed&&story<33.87
  const band=main?silk(entry.item,work?.bow??point,t):null
  ribbon.position.copy(band?.center??point)
  const squeeze=Math.max(0,Math.sin(hit*9))*Math.exp(-hit*3.4)
  ribbon.rotation.z=.055*squeeze+(band?.tilt??0)
  const start=main?bowBeat.feed:entry.install-.45
  const width=band?.width??smooth(start,start+.45,t)
  for(let i=0;i<2;i++) {
    const side=i*2-1
    const f=opening?smooth(32.022+i*.126,32.936+i*.132,story):1
    const g=opening?smooth(32.48+.13*i,33.41+.111*i,story):1
    loops[i].scale.set(.18+.82*f,(.28+.72*f)*(1-.31*squeeze),.37+.63*f)
    loops[i].rotation.y=side*(1-f)*(main?-.372:.76)
    if(main) {
      if(i===1)loops[i].rotation.z=-.125
      else loops[i].position.y=-.041*(1-f)
    }
    const k=Math.max(0,hit-.09*i)
    const flick=Math.sin(k*10.)*Math.exp(-k*2.24)
    const breeze=main?hold(1.86,2.07,2.34,3.06,uniforms.uWish.value):0
    ends[i].rotation.x=(1-g)*(main?-.166:-1.31)-.18*flick-.29*breeze+uniforms.uWind.value*(.35+.29*i)
    if(main&&i===0)ends[i].rotation.x+=.037
    ends[i].rotation.z=(1-g)*side*(main?.128:1.83)+side*.17*flick+.082*breeze
    if(main)ends[i].scale.set(.143+.857*g,.346+.654*g,.41+.59*g)
    else ends[i].scale.set(.32+.68*g,.19+.81*g,.41+.59*g)
  }
  if(main){
    entry.cinch.position.copy(lacePin).multiplyScalar(band.tight)
    entry.cinch.scale.setScalar(band.tight)
  }
  knot.scale.setScalar(band?.tight??1)
  ribbon.scale.setScalar(radius*Math.max(.001,width))
}

function secret(root,m,plan) {
  const anchor=plan.ornaments[39].anchor
  const g=group(root,anchor)
  const hook=group(g)
  // 背侧的双股细绳偏向承重枝根，避开同枝的蝴蝶结。
  const p=v(.22,-.394,.156)
  mesh(hook,tube([v(),v(.179,.018,.144),p],.005,19),m.bronze)
  const bell=group(hook,p)
  mesh(bell,ring(.024,.006),m.metal)
  mesh(bell,new T.LatheGeometry([[0,-.024],[.044,-.031],[.066,-.053],[.073,-.125],
    [.101,-.164],[.103,-.172],[.087,-.17],[.063,-.138],[.053,-.062],[0,-.041]]
    .map(q=>new T.Vector2(...q)),36),m.polish)
  mesh(bell,ring(.098,.006),m.gold,v(0,-.161,0)).rotation.x=Math.PI/2
  mesh(bell,sphere(.032),m.bronze,v(0,-.172,0))
  mesh(bell,etching(.029),m.bronze,v(0,-.093,-.072))
  joinParts(g)
  return g
}

export function makeOrnaments(scene,plan,m) {
  const root=group(scene)
  const star=makeStar(root,m)
  const special=[],entries=[]
  const cap=capGeometry(),ice=crystalGeometry(),hero=plan.ornaments[0]
  const cord=new T.CylinderGeometry(1,1,1,6)
  const rim=ring(.203,.018),hook=ring(.093,.022)
  const seal=etching(.053)
  const lid=new T.CylinderGeometry(.188,.215,.044,32)
  const bead=sphere(.058,12),ball=sphere(1,30)
  const parts=hardware(root)
  const {fit}=parts
  const times=random(1589)
  for(const [i,item] of plan.ornaments.entries()) {
    const {type,point,anchor,radius:r,drop,angle,special:id}=item
    const install=34.34+point.y*.508+times(-.42,.39)
    const entry={index:i,item,since:-99,phase:times(0,TAU),install,original:type}
    entries.push(entry)
    if(type==='bow') {
      const ribbon=bow(root,m.velvet,m.metal,r,{short:r<1.05,hem:i===3?.158:0})
      ribbon.position.copy(point)
      ribbon.rotation.y=i===3?.17:angle
      if(i===3){
        entry.clasp=tieClip(root,item,m,plan.wood)
        const {knot}=ribbon.userData
        knot.rotation.x=pinRoll
        // 压在结面上的铜眼，带耳沿同一孔口收口。
        entry.cinch=mesh(knot.parent,ring(.017,.0031),m.bronze,lacePin)
        entry.cinch.rotation.x=pinRoll-.717
      }
      item.ribbon=ribbon
      entry.pivot=entry.body=ribbon
      continue
    }
    const pivot=group(root,anchor)
    pivot.rotation.order='YXZ'
    pivot.rotation.y=angle
    const body=group(pivot,v(0,-drop,0))
    entry.pivot=pivot
    entry.body=body
    const top=type==='ice'?2.96:1.39
    const length=Math.max(.02,drop-r*top)
    if(i===GOLD||i===RED||i===ICE){
      const line=group(pivot)
      const loop=group(pivot)
      entry.tether={line,loop}
      fit(line,entry,cord,m.string)
      // 挂环内径大于实际承重枝，在枝梢上套进后向分叉处滑动。
      fit(loop,entry,hook,m.bronze,v(),i===GOLD?r*1.76:hookScale)
      if(i===RED||i===ICE){
        // 吊杆从铜环下沿摆动，环本身留在木梢的受力点。
        const seat=hookDrop+.093*hookScale
        const joint=group(pivot,v(0,-seat,0))
        joint.add(body)
        body.position.y+=seat
        entry.joint=joint
      }
    }else if(i===0){
      // 双耳保持竖直。球在横销下端摆动，两只耳不会跟着球壳晃出闩销。
      const {eyeScale,eyeY,spacing,seat}=hanger
      const joint=group(pivot,v(0,-seat,0))
      joint.add(body)
      body.position.y+=seat
      entry.joint=joint
      for(const x of [0,spacing])fit(pivot,entry,hook,m.bronze,v(x,eyeY,0),eyeScale)
      const bridge=fit(pivot,entry,cord,m.metal)
      bridge.local.makeRotationZ(Math.PI*.5).scale(v(.007,spacing+.009,.007)).setPosition(spacing*.5,-seat,0)
      fit(pivot,entry,bead,m.bronze,v(0,-seat,0),.174)
      const end=drop-r*1.4
      fit(joint,entry,cord,m.string,v(0,(seat-end)*.5,0),v(.0051,end-seat+.008,.0051))
    }else{
      fit(pivot,entry,cord,m.string,v(0,-length*.5,0),v(r*.009+.002,length+.019,r*.009+.002))
      fit(pivot,entry,hook,m.bronze,v(),r*.79)
    }
    if(type==='ice') {
      fit(body,entry,ice,m.crystal,v(),r)
      fit(body,entry,hook,m.metal,v(0,2.96*r,0),r)
      fit(body,entry,bead,m.polish,v(0,2.89*r,0),r*2.96)
      continue
    }
    fit(body,entry,cap,m.metal,v(),r)
    fit(body,entry,lid,m.metal,v(0,1.21*r,0),r)
    fit(body,entry,rim,m.gold,v(0,1.18*r,0),r,Math.PI/2)
    fit(body,entry,hook,m.metal,v(0,1.321*r,0),r)
    fit(body,entry,seal,m.bronze,v(0,1.097*r,.249*r),r)
    if(type!=='glass') {
      if(id!==undefined)mesh(body,sphere(r,42),m[type])
      else entry.skin=fit(body,entry,ball,m[type],v(),r)
    }
    if(id!==undefined) {
      entry.hover=snowflake(body,item)
      special[id]=entry
      if(type==='glass')hero.body=body
    }
  }
  parts.prepare()
  const trinket=secret(root,m,plan)
  function vary(seed) {
    const rng=random((seed|0)+5268)
    for(const entry of entries)entry.item.type=entry.original
    const pairs=[[21,10],[30,37],[43,35],[50,47],[28,33]]
    for(const [i,j] of pairs){
      const a=entries[i],b=entries[j]
      if(rng()>.48||!a?.skin||!b?.skin||Math.abs(a.item.radius-b.item.radius)>.021)continue
      if(!['gold','red'].includes(a.original)||!['gold','red'].includes(b.original))continue
      a.item.type=b.original
      b.item.type=a.original
    }
    for(const set of parts.all)if(set.geo===ball)set.items=[]
    for(const entry of entries)if(entry.skin){
      parts.all.find(set=>set.geo===ball&&set.mat===m[entry.item.type]).items.push(entry.skin)
    }
    trinket.rotation.y=rng(-.23,.23)
  }
  function update(time,hoverIndex=-1,reduced=false,story=null,work=null) {
    const past=story!=null&&story>=5&&story<54
    const t=past?story:80
    const open=unfold(t)
    star.visible=open>0
    star.scale.setScalar(open)
    const flight=work??guideStar(t)
    star.position.copy(flight.star)
    if(flight.starRig)star.rotation.copy(flight.starRig.rotation)
    else star.rotation.set(0,starBeat.yaw,0)
    trinket.visible=t>=38.4
    for(const e of entries) {
      const {item,pivot,index:i}=e
      const start=i===GOLD?5:i===RED||i===ICE?16:i===3?31.16:i===0?threadBeat.uncover:e.install-.46
      if(e.clasp){
        const ready=e.clasp.userData.mature
        e.clasp.visible=t>=ready
        e.clasp.scale.setScalar(Math.max(.001,smooth(ready,ready+.273,t)))
        e.clasp.position.copy(item.anchor).add(hookWind(item))
      }
      pivot.visible=i===0?t>start:t>=start
      if(!pivot.visible)continue
      if(i===0)pivot.scale.setScalar(work?.offer?.open??1)
      if(i===RED)pivot.scale.setScalar(work?.redScale??1)
      if(i===ICE){
        pivot.scale.setScalar(work?.iceScale??1)
        pivot.rotation.y=item.angle+(work?.iceTurn??0)
      }
      const hit=reduced?99:Math.max(0,time-e.since)
      if(item.type==='bow'){
        tieBow(e,t,hit,story,work)
        continue
      }
      const held=i===GOLD?'gold':i===RED?'red':i===ICE?'ice':i===0?'globe':null
      const release=held==='gold'?goldBeat.hook:held==='red'?36.95:held==='ice'?39.35:held==='globe'?rigging.hook:e.install
      const age=t-release
      if(held&&work&&age<0)pivot.position.copy(work[held]).addScaledVector(up,item.drop*pivot.scale.y)
      else {
        pivot.position.copy(item.anchor)
        // 其余挂件从枝丛内部随镜头掠过向外勾到枝梢。
        if(age<0) {
          const amount=1-smooth(start,release,t)
          pivot.position.x-=Math.sin(item.angle)*.697*amount
          pivot.position.z-=Math.cos(item.angle)*.697*amount
          pivot.position.y+=.31*amount
        }
      }
      if(e.hover)e.hover.value=hoverIndex===item.special?1:0
      if(i===0&&age>=0)pivot.position.y-=globeLoad(t)
      const f=Math.max(0,i===0?t-rigging.release:age)
      // 手刚松开时惯性先由指腹卸到吊杆，随后才绕铜环摆动。
      const sway=i===ICE?smooth(0,.106,f):1
      const settle=sway*(i===GOLD?.146:.067+.03*Math.sin(e.phase))*Math.sin((9+Math.sin(e.phase)*2)*f)*Math.exp(-(1.37+.29*Math.sin(e.phase))*f)
      const swing=.096*Math.sin(9.5*hit)*Math.exp(-1.71*hit)*(1-smooth(1.65,2.13,hit))
      const wind=i%7===2?uniforms.uWind.value*.62*Math.sin(time*2.13+e.phase):0
      const moving=e.joint??pivot
      moving.rotation.z=reduced?0:swing+settle*.57+wind
      moving.rotation.x=reduced?0:settle*.87
      if(e.tether){
        if(age>=0){
          if(i===GOLD)pivot.position.y-=goldLoad(t)
          else pivot.position.add(hookWind(item))
        }
        const {line,loop}=e.tether
        const carried=i===GOLD?work?.lift?.ring:i===ICE?work?.iceLoop:work?.redLoop
        if(age<0&&carried)loop.position.copy(pivot.worldToLocal(carried.clone()))
        else loop.position.set(0,i===GOLD?0:-hookDrop,0)
        const eye=loop.position.clone()
        if(i!==GOLD)eye.y-=hookScale*.093
        const top=i===ICE?crystalTop:1.414
        const tip=i!==GOLD?pivot.worldToLocal(e.body.localToWorld(v(0,item.radius*top,0))):
          v(0,item.radius*1.334-item.drop,0)
        const direction=eye.clone().sub(tip)
        line.position.lerpVectors(tip,eye,.5)
        const gauge=i===GOLD?.0039:.00283
        line.scale.set(gauge,direction.length()+(i===GOLD?.005:.003),gauge)
        line.quaternion.setFromUnitVectors(up,direction.normalize())
      }
    }
    for(const entry of entries)if(entry.pivot.visible) {
      entry.pivot.updateMatrixWorld(true)
    }
    parts.update()
  }
  update(0)
  return {root,star,hero,special,entries,vary,update}
}
