import * as T from 'three'
import { v } from './shared.js'
import { slots } from './selection.js'

function shown(node){
  for(let obj=node;obj;obj=obj.parent)if(!obj.visible)return false
  return true
}

export function projector(camera,plan,tree,ornaments,cast,gifts,contents,house,story) {
  const world=v(),ndc=v(),direction=v()
  const probe=new T.Ray()
  const onRay=v(),onBranch=v()
  const {s}=story
  const banks=[]
  for(const a of tree.snow){
    if(a.width<.092||Math.hypot(a.center.x,a.center.z)<1.42)continue
    if(banks.every(p=>p.distanceToSquared(a.center)>.361))banks.push(a.center)
  }
  function project(p,r=.01){
    ndc.copy(p).project(camera)
    const z=-world.copy(p).applyMatrix4(camera.matrixWorldInverse).z
    return {
      x:(ndc.x*.5+.5)*innerWidth,y:(.5-ndc.y*.5)*innerHeight,
      radius:r*innerHeight*camera.projectionMatrix.elements[5]/(2*z),depth:z,
      inView:ndc.z<1&&ndc.z>-1,
    }
  }
  // 只对屏幕上真正候选的点做枝叶遮挡检测，三根近针束才视为实遮挡。
  function visible(pos,r,front=true,light=false) {
    const eye=camera.position
    direction.subVectors(pos,eye)
    const distance=direction.length()
    if(front&&direction.x*pos.x+direction.z*pos.z>.08*distance)return false
    probe.set(eye,direction.normalize())
    const limit=(distance-r*.93)**2
    for(const {item,body,pivot} of ornaments.entries) {
      if(!pivot.visible)continue
      const center=body.getWorldPosition(world)
      if(pos.distanceToSquared(center)<.01)continue
      if(probe.distanceSqToPoint(center)<item.size**2&&eye.distanceToSquared(center)<limit)return false
    }
    for(const {a,b,r} of tree.wood) {
      if(r<.017||eye.distanceToSquared(a)>limit+2.)continue
      if(probe.distanceSqToSegment(a,b,onRay,onBranch)<r*r&&eye.distanceToSquared(onRay)<limit)return false
    }
    let hits=0
    for(const {center,a,b,scale} of tree.twigs) {
      if(eye.distanceToSquared(center)>limit+1.5||probe.distanceSqToPoint(center)>.36)continue
      const d=probe.distanceSqToSegment(a,b,onRay,onBranch)
      if(d<.0043*scale*scale&&eye.distanceToSquared(onRay)<limit&&++hits>=(light?10:3))return false
    }
    return true
  }
  const actors=Object.entries(cast.actors)
  const cabin=v(-.114,.844,.55)
  const position=node=>node.getWorldPosition(v())
  function ornamentKey(e){return e.item.special??'decor:'+e.index}
  function ornamentRadius(item) {
    return item.radius*(item.type==='bow'?.453:item.type==='ice'?1.664:1)
  }
  function target(key) {
    if(key==='star')return project(position(ornaments.star),.546)
    if(key==='house')return project(house.localToWorld(cabin.clone()),1.942)
    if(slots.includes(key)){
      const p=gifts.boxes[key]
      return project(position(p.anchor),p.spec.w*.42)
    }
    const actor=cast.actors[key]
    if(actor){
      const spot=actor.targets[0]
      return project(position(spot.node),spot.radius)
    }
    if(String(key).startsWith('snow:'))return project(banks[Number(key.slice(5))],.168)
    const e=typeof key==='number'?ornaments.special[key]:
      String(key).startsWith('decor:')?ornaments.entries[Number(key.slice(6))]:null
    if(e)return project(position(e.body),ornamentRadius(e.item))
    const g=s.gift
    if(!g)return null
    const part=contents.models[g.slot].targets.find(piece=>piece.action===key)
    return part?project(position(part.node),part.radius*gifts.boxes[g.slot].scale):null
  }
  const raycaster=new T.Raycaster()
  const ray=new T.Ray(),inverse=new T.Matrix4(),bounds=new T.Box3()
  function pick(x,y,touch=false) {
    const g=s.gift
    const playing=s.mode==='story'
    const pad=touch?24:15
    const candidates=[]
    function consider(id,p,r,check=0,extra=0,rating=0) {
      const pos=project(p,r)
      if(!pos.inView)return
      const d=Math.hypot(pos.x-x,pos.y-y)
      if(d>Math.max(pad+extra,pos.radius+4+extra))return
      const edge=Math.max(0,d-pos.radius)
      if(check&&(s.mode!=='story'||s.t>=24)&&!visible(p,r,check===1,check===2))return
      // 先取实际轮廓内最近的一层，再比较扩大后的可触区域。
      candidates.push({id,score:pos.depth-r+edge*(edge>2?.49:.077)+rating,miss:d/Math.max(9,pos.radius),edge})
    }
    if(g&&s.mode==='gift'){
      const pack=gifts.boxes[g.slot]
      const item=contents.models[g.slot]
      for(const {node,radius,action} of item.targets){
        if(!shown(node)||!contents.enabled(g,action))continue
        consider(action,position(node),radius*pack.scale,0,touch?4:2)
      }
      if(candidates.length) {
        candidates.sort((a,b)=>a.miss-b.miss+.196*(a.score-b.score))
        return story.ready()?candidates[0].id:'inside'
      }
    }
    if(!g&&!playing){
      consider('star',position(ornaments.star),.546,0,3)
      for(const entry of ornaments.entries){
        if(!entry.pivot.visible)continue
        const p=position(entry.body)
        consider(ornamentKey(entry),p,ornamentRadius(entry.item),1)
      }
    }
    if(!g)for(const [id,a] of actors) {
      if(!a.root.visible)continue
      for(const hit of a.targets){
        if(shown(hit.node))consider(id,position(hit.node),hit.radius,2,2)
      }
    }
    if(!playing) {
      raycaster.setFromCamera({x:x/innerWidth*2-1,y:1-y/innerHeight*2},camera)
      for(const slot of slots) {
        const {body,anchor,focus,spec:{w,d,h}}=gifts.boxes[slot]
        if(!shown(body))continue
        inverse.copy(body.matrixWorld).invert()
        ray.copy(raycaster.ray).applyMatrix4(inverse)
        bounds.min.set(-w*.51,0,-d*.51)
        bounds.max.set(w*.51,h+.091,d*.51)
        const id=g?.slot===slot?'inside':slot
        if(ray.intersectBox(bounds,onRay)) {
          const p=onRay.applyMatrix4(body.matrixWorld)
          if(g?.slot===slot||visible(p,.017,false,true)){
            candidates.push({id,score:project(p).depth,edge:0,miss:0})
          }
        }
        consider(id,position(focus),w*.164,g?.slot===slot?0:2)
        if(!g)consider(id,position(anchor),Math.min(h,w)*.445,2)
      }
    }
    if(!playing&&!g) {
      consider('house',house.localToWorld(cabin.clone()),1.942,2)
      if(!candidates.some(x=>x.edge<6)){
        for(const [i,p] of banks.entries())consider('snow:'+i,p,.129,1,-3,.74)
      }
    }
    if(candidates.length) {
      candidates.sort((a,b)=>Number(a.edge>4)-Number(b.edge>4)||a.score-b.score)
      return candidates[0].id
    }
    if(g){
      const pack=gifts.boxes[g.slot]
      // 点击盖衬或展台中间，不把没有功能的纸角当作空白雪地。
      const center=pack.root.localToWorld(v(0,.218,0))
      const zone=project(center,.712*pack.scale)
      if(zone.inView&&Math.hypot((x-zone.x)*.91,y-zone.y)<zone.radius)return 'inside'
    }
    return null
  }
  return {target,pick,visible,project,banks,ornamentKey}
}
