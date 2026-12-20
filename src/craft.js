import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { group, mesh, smooth, surface, TAU, v } from './shared.js'

export const box=(w,h,d)=>new T.BoxGeometry(w,h,d)
export const sphere=(r,detail=24)=>new T.SphereGeometry(r,detail,Math.max(8,Math.floor(detail*.67)))
export const tube=(pts,r,segments=32,sides=6,closed=false)=>new T.TubeGeometry(
  new T.CatmullRomCurve3(pts,closed),segments,r,sides,closed)
export const ring=(radius,width,n=32)=>new T.TorusGeometry(radius,width,7,n)

export function starPoint(i, radius, depth=0) {
  const a=i*Math.PI/5
  const w=i%2===0?radius:radius*.427
  return v(Math.sin(a)*w,Math.cos(a)*w,depth)
}

export function etching(radius) {
  const points=Array.from({length:10},(_,i)=>starPoint(i,radius))
  return new T.TubeGeometry(new T.CurvePath().copy(polygon(points)),30,radius*.063,4,true)
}

export function polygon(points) {
  const curve=new T.CurvePath()
  points.forEach((p,i)=>curve.add(new T.LineCurve3(p,points[(i+1)%points.length])))
  return curve
}

// 静态小件按材质合批；独立移动部件在各自父物体下合批。
export function joinParts(root) {
  root.updateWorldMatrix(true,true)
  const inverse=new T.Matrix4().copy(root.matrixWorld).invert()
  const parts=new Map()
  root.traverse(obj=>{
    if(!obj.isMesh) return
    if(!parts.has(obj.material)) parts.set(obj.material,[])
    const g=(obj.geometry.index?obj.geometry.toNonIndexed():obj.geometry.clone())
    g.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse,obj.matrixWorld))
    parts.get(obj.material).push(g)
  })
  root.clear()
  for(const [material,pieces] of parts){
    mesh(root,mergeGeometries(pieces),material)
    for(const g of pieces) g.dispose()
  }
  return root
}

// 以一整条带面从结心出发再绕回原点。前唇上提，背面下垂，低机位可看见中空的翼腔。
export function bow(parent,material,trim,width,{short=false,hem=0}={}) {
  const g=group(parent)
  const wings=group(g)
  const loops=[],ends=[]
  for(const side of [-1,1]){
    const piece=group(wings)
    loops.push(piece)
    const loop=(t,s)=>{
      const q=(1-2*s)*side, h=Math.sin(t*Math.PI)
      const roll=Math.sin(t*TAU), outward=side<0?1.038:.96
      const x=side*(.022+.483*h*outward-.055*h*q*q+.029*roll*q+.005*roll)
      const y=h*(.077+.018*side)+q*(.047+.16*h**.82)
        +.053*roll*(.41-.84*q)+.017*h*Math.sin(t*8.7+side*.61)
      const pinch=Math.cos(q*5.95-.92*h+.41*side)*(.027+.011*roll)
      const lip=.029*h*q*q*roll
      const z=.009+.129*roll+.041*h+pinch*(.72+.37*h)+.027*h*q*side-lip
      return v(x,y,z)
    }
    mesh(piece,surface(92,28,loop),material)
    const edge=Array.from({length:73},(_,i)=>loop(i/72,side>0?1:0))
    mesh(piece,tube(edge,.0023,80,5),trim)
  }
  const middle=surface(22,36,(s,t)=>{
    const a=-t*TAU
    const x=s-.5
    const r=.081+.052*x*x+.0051*Math.sin(x*14.+Math.cos(a+.25)*1.1)
    return v(x*.15-.017*Math.sin(a),.023+r*Math.sin(a)+.011*x,.087+r*Math.cos(a))
  })
  const knot=mesh(wings,middle,material)
  for(const side of [-1,1]){
    const right=side>0
    const path=new T.CatmullRomCurve3((right?[
      [.025,.01,.03],[.132,-.125,.112],[.193,-.29,.185],[.326,-.443,.224],
      [.409,-.614,.184],[.42,-.767,.068],[.38,-.887,-.014+hem*.721],[.474,-1.029,.082+hem],
    ]:[
      [-.015,0.,.0],[-.113,-.097,.064],[-.155,-.227,.155],[-.291,-.381,.215],
      [-.317,-.503,.148],[-.227,-.61,.036],[-.265,-.729,-.079],
    ]).map(([x,y,z],i)=>{
      // 主枝的大结从下口出带，起头两道折痕收进结芯，避免金边穿出上翼。
      if(hem&&i<2)return i?v(side*(right?.096:.071),right?-.145:-.128,.103):v(side*.012,-.024,.084)
      return v(x,y*(short?.683:1),z)
    }))
    const ribbon=(t,s)=>{
      const q=(.5-s)*2
      const p=path.getPoint(t)
      const tangent=path.getTangent(t)
      const edge=v(0,0,1).cross(tangent).normalize()
      const twist=side*(.19+Math.sin(t*4.13)*.27+Math.PI*(.5+.5*Math.tanh(7.21*(t-(right?.70:.583)))))
      edge.applyAxisAngle(tangent,twist)
      const normal=tangent.clone().cross(edge)
      const w=(.051+.038*Math.sin(Math.PI*t)+.029*t)*(hem?.36+.64*smooth(.077,.323,t):1)
      p.addScaledVector(edge,w*q)
      p.addScaledVector(normal,.018*(Math.cos(q*4.8+t*3.)-.63*q*q))
      p.y+=(.029*(1.-Math.abs(q))-.033*q)*t**21
      return p
    }
    const tail=group(wings)
    ends.push(tail)
    mesh(tail,surface(104,20,ribbon),material)
    const seam=Array.from({length:96},(_,i)=>ribbon(i/95,1))
    mesh(tail,tube(seam,.0023,109,5),trim)
  }
  g.userData={loops,ends,knot}
  wings.rotation.z=-.183
  wings.rotation.x=.091
  g.scale.setScalar(width)
  return g
}
