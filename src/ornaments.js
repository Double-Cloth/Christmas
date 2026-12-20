import * as T from 'three'
import { bow, etching, joinParts, ring, sphere, starPoint, tube, polygon } from './craft.js'
import { attribute, common, group, mesh, surface, TAU, v, shader } from './shared.js'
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
  g.rotation.y=-.087
  const main=[],border=[]
  const eye=shader(worldVertex,reflection+/* glsl */`
    void main(){
      vec3 N=normalize(n), V=normalize(cameraPosition-p);
      float a=sat(dot(N,V));
      float t=1.-smoothstep(0.,.61,uWish)*(1.-smoothstep(4.4,4.59,uWish));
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
  const sleeve=mesh(g,new T.CylinderGeometry(.038,.052,.231,20),m.metal,v(0,-.333,0))
  for(const y of [-.255,-.41,-.44]){
    mesh(g,ring(.05,.006),m.edging,v(0,y,0)).rotation.x=Math.PI/2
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

export function makeOrnaments(scene,plan,m) {
  const root=group(scene)
  const star=makeStar(root,m)
  const staticParts=group(root)
  const ornamentSets={}
  const special=[]
  const cap=capGeometry()
  const ice=crystalGeometry()
  const hero=plan.ornaments[0]
  const cord=new T.CylinderGeometry(1,1,1,6)
  const rim=ring(.203,.018)
  const hook=ring(.093,.022)
  const seal=etching(.053)
  const lid=new T.CylinderGeometry(.188,.215,.044,32)
  const bead=sphere(.058,12)
  for(const item of plan.ornaments) {
    const { type, point, anchor, radius:r, drop, angle, special:id }=item
    const interactive=id!==undefined
    if(type==='bow') {
      const ribbon=bow(root,m.velvet,m.metal,r,{short:r<1.05})
      ribbon.position.copy(point)
      ribbon.rotation.y=point.y===5.29?.17:angle
      item.ribbon=ribbon
      continue
    }
    const pivot=group(interactive?root:staticParts,anchor)
    pivot.rotation.y=angle
    const body=group(pivot,v(0,-drop,0))
    const top=type==='ice'?2.96:1.39
    const length=Math.max(.02,drop-r*top)
    const line=mesh(pivot,cord,m.string,v(0,-length*.5,0))
    line.scale.set(r*.009+.002,length+.019,r*.009+.002)
    mesh(pivot,hook,m.bronze).scale.setScalar(r*.79)
    const detail=group(body)
    detail.scale.setScalar(r)
    if(type==='ice') {
      mesh(detail,ice,m.crystal)
      mesh(detail,hook,m.metal,v(0,2.96,0))
      mesh(detail,bead,m.polish,v(0,2.89,0)).scale.setScalar(2.96)
      continue
    }
    mesh(detail,cap,m.metal)
    mesh(detail,lid,m.metal,v(0,1.21,0))
    mesh(detail,rim,m.gold,v(0,1.18,0)).rotation.x=Math.PI/2
    mesh(detail,hook,m.metal,v(0,1.321,0))
    mesh(detail,seal,m.bronze,v(0,1.097,.249))
    if(type!=='glass') {
      if(interactive) mesh(body,sphere(r,42),m[type])
      else (ornamentSets[type]??=[]).push(item)
    }
    if(interactive) {
      const hover=snowflake(body,item)
      special[id]={pivot,body,hover,item,since:-10}
      if(type==='glass') {
        // 木屋相对于世界的朝向独立于挂环，取景时露出右侧墙面。
        hero.body=body
      }
    }
  }
  joinParts(staticParts)
  for(const [name,set] of Object.entries(ornamentSets)) {
    const layer=new T.InstancedMesh(sphere(1,26),m[name],set.length)
    const mat=new T.Matrix4()
    for(const [i,{point,radius:r}] of set.entries())layer.setMatrixAt(i,mat.makeScale(r,r,r).setPosition(point))
    root.add(layer)
  }
  function update(time,hoverIndex=-1,reduced=false) {
    for(const [i,s] of special.entries()){
      const t=time-s.since
      s.hover.value=hoverIndex===i?1:0
      s.pivot.rotation.z=reduced||t>2.1?0:.096*Math.sin(9.5*t)*Math.exp(-1.71*t)*(1-Math.max(0,t-1.6)*2)
    }
  }
  return {root,star,hero,special,update}
}
