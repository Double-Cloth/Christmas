import * as T from 'three'
import { attribute, group, mesh, mix, sequence, smooth, TAU, v } from '../shared.js'
import { joinParts } from '../craft.js'
import { block, cylinder, ellipsoid, finishMat, halo, line, range, sample } from './atelier.js'

export const turfY=.073
export const ballRadius=.049
export const spotZ=-.047
const netW=.69,netH=.27,netZ=-.291
const hitX=.233,hitY=.198

// 取正二十面体的每条棱三等分，拼成十二块黑色五边形和二十块白色六边形。
// 每块拼片独立起拱并在缝合边缘压低，球高速旋转时依旧有清晰的片间分界。
export function football(parent,m) {
  const sphere=group(parent),panels=group(sphere)
  const phi=(1+Math.sqrt(5))/2
  const source=[
    [-1,phi,0],[1,phi,0],[-1,-phi,0],[1,-phi,0],
    [0,-1,phi],[0,1,phi],[0,-1,-phi],[0,1,-phi],
    [phi,0,-1],[phi,0,1],[-phi,0,-1],[-phi,0,1],
  ].map(p=>v(...p))
  const mid=(a,b)=>a.clone().lerp(b,1/3)
  function panel(poly,material) {
    const center=poly.reduce((sum,p)=>sum.add(p),v()).divideScalar(poly.length)
    const g=new T.BufferGeometry(),points=[],uv=[],index=[]
    for(const [i,p] of poly.entries()){
      const next=poly[(i+1)%poly.length]
      const corner=points.length/3
      for(const [t,r] of [[0,1],[.51,.997],[.913,.988],[.985,.963],[1,.939]]) {
        for(let j=0;j<=4;j++) {
          const q=p.clone().lerp(next,j/4).lerp(center,1-t).setLength(r*ballRadius)
          points.push(...q)
          uv.push(t,j/4)
        }
      }
      for(let j=0;j<4;j++)for(let k=0;k<4;k++){
        const a=corner+j*5+k
        index.push(a,a+5,a+1,a+5,a+6,a+1)
      }
    }
    attribute(g,'position',points,3)
    attribute(g,'uv',uv,2)
    g.setIndex(index)
    g.computeVertexNormals()
    mesh(panels,g,material)
  }
  for(const [i,a] of source.entries()){
    const neighbours=source.filter(b=>Math.abs(a.distanceTo(b)-2)<.00001)
    const u=neighbours[0].clone().projectOnPlane(a).normalize()
    const w=a.clone().normalize().cross(u)
    const angle=p=>Math.atan2(p.dot(w),p.dot(u))
    neighbours.sort((a,b)=>angle(a)-angle(b))
    panel(neighbours.map(b=>mid(a,b)),m.black)
    for(const [k,b] of neighbours.entries()){
      const c=neighbours[(k+1)%5]
      if(i>=source.indexOf(b)||i>=source.indexOf(c))continue
      panel([mid(a,b),mid(b,a),mid(b,c),mid(c,b),mid(c,a),mid(a,c)],m.ball)
    }
  }
  ellipsoid(panels,m.black,0,0,0,ballRadius*.95,ballRadius*.95,ballRadius*.95,24)
  joinParts(panels)
  return sphere
}

export function frost(parent,seed,w,d,x,m,z=0) {
  const rng=sequence(seed)
  const geo=new T.BufferGeometry(),verts=[],uv=[]
  for(let j=0;j<Math.ceil(w*d*5100);j++){
    const px=x+rng(-w*.49,w*.49),pz=z+rng(-d*.497,d*.497)
    const h=rng(.001,.0067)
    const r=rng(.0006,.0019)
    verts.push(px-r,0,pz,px+r,0,pz,px+rng(-.002,.002),h,pz+.0011)
    uv.push(0,0,1,0,.5,1)
  }
  attribute(geo,'position',verts,3)
  attribute(geo,'uv',uv,2)
  geo.computeVertexNormals()
  mesh(parent,geo,m)
}

function turf(parent,m,seed){
  const root=group(parent)
  const base=group(root)
  // 两块鞋托反面恰好填满中央开口。转轴先收短，绕鞋托的长边翻面，再落入金属框。
  for(const [w,d,z] of [[.492,.133,.318],[.492,.133,-.286],[.071,.471,.016]]) {
    block(base,m.plate,w,.032,d,0,-.02,z,.009)
    block(base,m.grass,w,.012,d,0,-.005,z,.005)
    frost(base,seed+119+Math.round(z*1e3),w,d,0,m.blades,z)
  }
  const sides=[-1,1].map((s,i)=>{
    const pivot=group(root,v(s*.245,-.023,.016))
    const wing=group(pivot,v(0,.02,0))
    // 右侧留出完整方孔，侧槽可从下方升起并锁回场地。
    const panels=s<0?[[.21,.739,-.105,0]]:[
      [.21,.16,.105,-.2895],[.21,.464,.105,.1375],[.084,.115,.042,-.152],[.012,.115,.204,-.152],
    ]
    for(const [w,d,x,z] of panels){
      block(wing,m.plate,w,.021,d,x,-.013,z,.005)
      block(wing,m.grass,w,.011,d,x,-.0025,z,.003)
      frost(wing,seed+41*i+Math.round(x*1e3),w,d,x,m.blades,z)
    }
    for(let j=0;j<3;j++)cylinder(pivot,m.gold,.011,.052,0,-.008,(j-1)*.221,'z',12)
    const channel=sample(38,t=>{
      const x=s*(.073+.109*Math.sin(t*Math.PI)**.69)
      const z=-.291+.183*t
      return v(x,.004,z)
    })
    line(wing,m.rubber,channel,.0063,34)
    line(wing,m.gold,channel.map(a=>v(a.x,.009,a.z)),.0018,32)
    return joinParts(pivot)
  })
  for(const s of [-1,1])block(base,m.brass,.003,.033,.471,s*.245,-.021,.016,.001)
  joinParts(base)
  const guides=[
    [v(-.426,.006,.372),v(-.426,.006,-.315),v(.426,.006,-.315),v(.426,.006,.372)],
    [v(-.23,.006,-.294),v(-.23,.006,-.159),v(.23,.006,-.159),v(.23,.006,-.294)],
    sample(20,t=>v(Math.sin(t*TAU)*.083,.006,spotZ+Math.cos(t*TAU)*.083)),
  ]
  const trim=guides.map((points,i)=>{
    const path=new T.CurvePath()
    for(let k=1;k<points.length;k++)path.add(new T.LineCurve3(points[k-1],points[k]))
    const g=new T.TubeGeometry(i===2?new T.CatmullRomCurve3(points):path,68,.0032,6)
    return mesh(root,g,m.chalk)
  })
  const spot=cylinder(root,m.chalk,.014,.002,0,.006,spotZ)
  const rams=range(2,i=>cylinder(parent,m.bronze,.021,1,(i-.5)*.326,-.203,.318))
  return (show,close)=>{
    const lift=smooth(5.41,6.13,show)*(1-smooth(.431,.614,close))
    root.position.y=mix(-.394,turfY,lift)
    const unfold=smooth(5.647,6.243,show)*(1-smooth(.324,.492,close))
    for(const [i,p] of sides.entries())p.rotation.z=(i?-1:1)*(1-unfold)*Math.PI*.99
    for(const rod of rams){
      rod.position.y=(root.position.y-.5)*.5
      rod.scale.y=root.position.y+.424
    }
    for(const [i,line] of trim.entries()){
      const fraction=smooth(6.123+i*.076,6.696+i*.076,show)*(1-smooth(.249,.342,close))
      line.geometry.setDrawRange(0,Math.floor(fraction*68)*6*6)
    }
    spot.visible=show>=6.697&&close<.282
    return root.position.y
  }
}

function createNet(parent,m) {
  const pts=[],links=[]
  const cols=28,rows=11
  const geom=new T.BufferGeometry()
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const k=i+(cols+1)*j
    pts.push(0,0,0)
    if(i>0)links.push(k-1,k)
    if(j>0)links.push(k-(cols+1),k)
  }
  attribute(geom,'position',pts,3)
  geom.setIndex(links)
  const mesh=new T.LineSegments(geom,new T.LineBasicMaterial({
    color:'#d8d1bb',transparent:true,opacity:.73,depthWrite:false,
  }))
  mesh.frustumCulled=false
  parent.add(mesh)
  const pos=geom.attributes.position
  pos.setUsage(T.DynamicDrawUsage)
  let previous=NaN
  return (strength,t,foot,a)=>{
    const hit=t>=1.946&&t<2.778
    const current=hit?(t+4)*foot:strength-a
    if(previous===current)return
    previous=current
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const u=i/cols,q=j/rows
      const x=(u-.5)*(netW-2*q*netH*Math.sin(a))
      let y=q*netH
      const edge=Math.min(1,Math.sin(u*Math.PI)*2.8)*Math.min(1,Math.sin(q*Math.PI)*2.7)
      const loose=1-strength
      y-=loose*edge*.113
      let z=-.009-edge*.013-loose*edge*.041
      if(hit){
        // 四边固定，冲量从触球点径向传播，第二次回摆比第一次弱。
        const d=Math.hypot(x+foot*hitX,y-hitY)
        const dt=Math.max(0,t-1.946-d*.46)
        const wave=Math.sin(dt*17.1)*Math.exp(-dt*5.21)
        z-=edge*wave*.122*Math.exp(-((d/.177)**2))
      }
      pos.setXYZ(j*(cols+1)+i,x,y*Math.cos(a),z)
    }
    pos.needsUpdate=true
  }
}

function goal(parent,m,seed){
  const base=group(parent,v(0,turfY+.004,netZ))
  const frame=group(base)
  const corners=[]
  for(const s of [-1,1]){
    const pivot=group(frame,v(s*.5*netW,0,0))
    cylinder(pivot,m.pearl,.009,netH,0,netH*.5,0)
    for(let j=0;j<3;j++)cylinder(pivot,m.gold,.011,.008,0,.019+.112*j,0,'y',15)
    cylinder(pivot,m.brass,.016,.036,0,.006,0,'x',13)
    cylinder(pivot,m.bronze,.007,.041,0,.006,0,'x',14)
    cylinder(pivot,m.wine,.013,.026,0,netH,0,'y',15)
    joinParts(pivot)
    const glow=finishMat('#ffaf43',.26,.31)
    ellipsoid(pivot,glow,0,netH+.019,0,.016,.02,.016)
    const aura=halo(pivot,v(0,netH+.019,.021),.085)
    corners.push({pivot,glow,aura})
  }
  const top=group(frame,v(0,netH,0))
  cylinder(top,m.pearl,.009,netW,0,0,0,'x',18)
  cylinder(top,m.gold,.011,.101,0,0,0,'x',19)
  const rng=sequence(seed+497)
  for(let j=0;j<29;j++)ellipsoid(top,m.frost,rng(-.334,.334),.009,rng(-.003,.003),
    rng(.007,.024),rng(.002,.006),.007,7)
  joinParts(top)
  const net=group(frame)
  const weave=createNet(net,m)
  function update(show,close,t,foot,deck){
    const up=smooth(5.964,6.842,show)*(1-smooth(.19,.327,close))
    const lock=smooth(6.438,7.21,show)*(1-smooth(.05,.228,close))
    base.position.y=deck+.014-up*.01
    base.position.z=mix(-.323,netZ,up)
    const a=(1-up)*Math.PI*.5
    for(const [i,{pivot,glow,aura}] of corners.entries()){
      pivot.rotation.z=(i?1:-1)*a
      const lit=smooth(2.17+i*.199,2.417+i*.199,t)*(1-smooth(.073,.299,close))
      glow.uniforms.emit.value=lit*5.3
      aura(lit)
    }
    net.visible=up>.061
    weave(lock,t,foot,a)
    top.position.y=netH*Math.cos(a)
    top.scale.x=(netW-2*netH*Math.sin(a))/netW
  }
  return {top,update}
}

function spray(parent,m,seed){
  const flakes=new T.InstancedMesh(new T.OctahedronGeometry(1),m.frost,36)
  const rng=sequence(seed+286)
  const tiny=new T.Object3D()
  flakes.frustumCulled=false
  parent.add(flakes)
  const specs=range(36,(i,n)=>({
    x:rng(-.04,.04),y:rng(.017,.082),z:rng(-.06,.073),lag:rng(0,.172),
    high:i>=11,place:mix(-netW*.42,netW*.42,i/n),size:rng(.0012,.0036),
  }))
  return (t,reduced)=>{
    let j=0
    if(!reduced&&t>1.031&&t<2.921)for(const {x,y,z,lag,high,place,size} of specs){
      const age=t-(high?1.95:1.04)-lag
      if(age<0||age>.52)continue
      const u=age/.52
      tiny.position.set((high?place:0)+x*u,
        turfY+(high?netH:0)+y*Math.sin(u*Math.PI)-(high?netH:0)*u*u,
        (high?netZ:spotZ)+z*u)
      tiny.rotation.set(t*.7,y*11,t*.8)
      tiny.scale.setScalar(size*(1-smooth(.65,1,u)))
      tiny.updateMatrix()
      flakes.setMatrixAt(j++,tiny.matrix)
    }
    flakes.count=j
    flakes.visible=!!j
    if(j)flakes.instanceMatrix.needsUpdate=true
  }
}

export function makePitch(ctx,m){
  const {root,seed}=ctx
  const raise=turf(root,m,seed)
  const gate=goal(root,m,seed)
  const flecks=spray(root,m,seed)
  return {
    bar:gate.top,
    update(show,close,t,foot,reduced){
      const deck=raise(show,close)
      gate.update(show,close,t,foot,deck)
      flecks(t,reduced||close>.03)
    },
  }
}

