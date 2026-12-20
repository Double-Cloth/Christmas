import * as T from 'three'
import { v } from './shared.js'

export function projector(camera,plan,tree,ornaments) {
  const world=v(),ndc=v(),direction=v()
  const probe=new T.Ray()
  const onRay=v(),onBranch=v()
  const star=ornaments.star.position
  const project=(p,r)=>{
    ndc.copy(p).project(camera)
    const z=-world.copy(p).applyMatrix4(camera.matrixWorldInverse).z
    return {
      x:(ndc.x*.5+.5)*innerWidth,y:(.5-ndc.y*.5)*innerHeight,
      radius:r*innerHeight*camera.projectionMatrix.elements[5]/(2*z),
      inView:ndc.z<1&&ndc.z>-1,
    }
  }
  function visible(pos,r) {
    const eye=camera.position
    direction.subVectors(pos,eye)
    const distance=direction.length()
    if(direction.x*pos.x+direction.z*pos.z>.08*distance) return false
    probe.set(eye,direction.normalize())
    const limit=(distance-r*.93)**2
    for(const o of plan.ornaments) {
      if(pos.distanceToSquared(o.point)<.01) continue
      if(probe.distanceSqToPoint(o.point)<o.size**2&&eye.distanceToSquared(o.point)<limit) return false
    }
    for(const {a,b,r} of tree.wood) {
      if(r<.017 || eye.distanceToSquared(a)>limit+2.) continue
      if(probe.distanceSqToSegment(a,b,onRay,onBranch)<r*r&&eye.distanceToSquared(onRay)<limit) return false
    }
    let hits=0
    for(const {center,a,b,scale} of tree.twigs) {
      if(eye.distanceToSquared(center)>limit+1.5||probe.distanceSqToPoint(center)>.36)continue
      const d=probe.distanceSqToSegment(a,b,onRay,onBranch)
      if(d<.0043*scale*scale&&eye.distanceToSquared(onRay)<limit&&++hits>=3)return false
    }
    return true
  }
  function target(i) {
    if(i==='star')return project(star,.546)
    const entry=ornaments.special[i]
    return project(entry.body.getWorldPosition(v()),entry.item.radius)
  }
  function pick(x,y,touch) {
    const pad=touch?24:15
    const shape=target('star')
    if(shape.inView&&Math.hypot(shape.x-x,shape.y-y)<Math.max(shape.radius+6,pad))return 'star'
    let best=null,dist=Infinity
    for (const [i,s] of ornaments.special.entries()){
      const p=s.body.getWorldPosition(v())
      const q=project(p,s.item.radius)
      const d=Math.hypot(q.x-x,q.y-y)
      if(!q.inView||d>Math.max(pad,q.radius+5)||d>dist)continue
      if(visible(p,s.item.radius)){
        best=i
        dist=d
      }
    }
    return best
  }
  return {target,pick,visible}
}
