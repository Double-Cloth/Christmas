import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { group, mesh, surface, TAU, v } from './shared.js'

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

// 环形翼片绕结心翻折，边缘微微内卷；两条尾带分别沿空间曲线扭转。
export function bow(parent,material,trim,width,{gift=false,short=false}={}) {
  const g=group(parent)
  const wings=group(g)
  for(const side of [-1,1]){
    const loop=(t,s)=>{
      const across=(s-.5)*2, h=Math.sin(t*Math.PI)
      const roll=Math.sin(t*TAU)
      const x=side*(.025+.447*h*(side<0?1.06:.96)-.032*across*across*h)
      const y=.074*h+.008*roll+.036*side*h
        +across*(.052+(gift?.083:.145)*h**.82)+.011*Math.sin(roll*4.+side)*h
      const pleat=Math.cos(across*5.4+.49*side+.75*h)*(.033+.009*roll)
      const z=.012+.124*roll+.02*h+pleat*(.63+.39*h)+.029*h*across*side
      return v(x,y,z)
    }
    mesh(wings,surface(72,23,loop),material)
    const edge=Array.from({length:49},(_,i)=>loop(i/48,side===1?1:0))
    mesh(wings,tube(edge,.0021,64,4),trim)
  }
  const middle=surface(22,36,(s,t)=>{
    const a=t*TAU
    const x=s-.5
    const r=.082+.036*x*x+.006*Math.sin(x*17.)
    return v(x*.147,.019+r*Math.sin(a)+.013*x,.079+r*Math.cos(a))
  })
  mesh(wings,middle,material)
  if(!gift) {
    for(const side of [-1,1]){
      const right=side>0
      const path=new T.CatmullRomCurve3((right?[
        [.03,.01,.03],[.148,-.166,.038],[.208,-.32,.104],[.352,-.512,.13],
        [.43,-.68,.017],[.374,-.856,-.003],[.415,-1.027,.072],
      ]:[
        [-.015,0.,.0],[-.108,-.117,.043],[-.153,-.25,.125],[-.276,-.441,.167],
        [-.306,-.57,.063],[-.227,-.665,-.052],[-.242,-.787,-.158],
      ]).map(([x,y,z])=>v(x,y*(short?.683:1),z)))
      const ribbon=(t,s)=>{
        const q=(s-.5)*2
        const p=path.getPoint(t)
        const tangent=path.getTangent(t)
        const edge=v(0,0,1).cross(tangent).normalize()
        const twist=side*(.19+Math.sin(t*4.13)*.19+Math.PI*(.5+.5*Math.tanh(6.4*(t-.638))))
        edge.applyAxisAngle(tangent,twist)
        const normal=tangent.clone().cross(edge)
        const w=(.052+.041*Math.sin(Math.PI*t)+.028*t)
        p.addScaledVector(edge,w*q)
        p.addScaledVector(normal,.016*(Math.cos(q*4.1+t*3.)-.34*q*q))
        p.y+=(.033*(1.-Math.abs(q))-.016*q)*t**22
        return p
      }
      mesh(wings,surface(96,16,ribbon),material)
      const seam=Array.from({length:96},(_,i)=>ribbon(i/95,1))
      mesh(wings,tube(seam,.0024,112,5),trim)
    }
  }
  joinParts(wings)
  if(gift) wings.rotation.x=-Math.PI*.4
  else wings.rotation.z=-.125
  g.scale.setScalar(width)
  return g
}
