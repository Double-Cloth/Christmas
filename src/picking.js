import * as T from 'three'
import { shown, v } from './shared.js'
import { slots } from './selection.js'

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
  const ray=new T.Ray(),inverse=new T.Matrix4(),bounds=new T.Box3(),onBox=v()
  function intersect(body) {
    if(!shown(body))return []
    const surfaces=[]
    body.traverseVisible(obj=>{
      const mat=obj.material
      if(!obj.isMesh||!mat?.visible||mat.opacity===0||mat.blending===T.AdditiveBlending)return
      if(obj.geometry.isInstancedBufferGeometry&&!obj.isInstancedMesh)return
      surfaces.push(obj)
    })
    return raycaster.intersectObjects(surfaces,false)
  }
  // 角色的顶点由关节着色器摆放。使用同一组随骨骼走的实心拾取球。
  function behindActor(hit) {
    for(const [,actor] of actors)for(const {node,radius} of actor.targets){
      if(!shown(node))continue
      const center=position(node)
      if(center.distanceTo(camera.position)-radius<hit.distance&&
        raycaster.ray.distanceSqToPoint(center)<radius*radius)return true
    }
    return false
  }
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
    if(!playing)raycaster.setFromCamera({x:x/innerWidth*2-1,y:1-y/innerHeight*2},camera)
    if(g){
      if(s.mode!=='gift'||g.show<0)return 'inside'
      const pack=gifts.boxes[g.slot]
      const item=contents.models[g.slot]
      const layers=intersect(pack.body)
      const first=layers[0]
      // 透过弧窗可以点盒内的提灯。纸面则挡住取景窗，按最上面那张纸的真实轮廓翻换。
      const solid=layers.find(hit=>!hit.object.material.transparent)
      const ready=story.ready()
      for(let obj=solid?.object;obj&&obj!==pack.body;obj=obj.parent){
        const part=item.targets.find(t=>t.surface===obj)
        if(part)return ready&&contents.enabled(g,part.action)?part.action:'inside'
      }
      // 长鞋尖可能比拾取球更靠近镜头。先认整只鞋的实体，再给小屏保留原来的触摸余量。
      // 相纸不扩大范围，空白处不会把下面的纸翻出来。
      for(const {node,radius,action,surface,padded} of item.targets){
        if(!shown(node)||surface&&!padded||!contents.enabled(g,action))continue
        const p=position(node),r=radius*pack.scale
        if(solid&&solid.distance+r<camera.position.distanceTo(p))continue
        consider(action,p,r,0,touch?4:2)
      }
      if(candidates.length) {
        candidates.sort((a,b)=>a.miss-b.miss+.196*(a.score-b.score))
        return ready?candidates[0].id:'inside'
      }
      if(first)return 'inside'
      // 特写中换盒只认另一盒当下可见的实体。即使沿透明边缘，也不穿过当前展台。
      let next=null
      for(const slot of slots)if(slot!==g.slot){
        const hit=intersect(gifts.boxes[slot].body)[0]
        if(hit&&(!next||hit.distance<next.hit.distance))next={slot,hit}
      }
      if(next)return ready&&!behindActor(next.hit)&&visible(next.hit.point,.017,false)?
        next.slot:'inside'
      const zone=project(pack.root.localToWorld(v(0,.218,0)),.712*pack.scale)
      return zone.inView&&Math.hypot((x-zone.x)*.91,y-zone.y)<zone.radius?'inside':null
    }
    if(!playing){
      consider('star',position(ornaments.star),.546,0,3)
      for(const entry of ornaments.entries){
        if(!entry.pivot.visible)continue
        const p=position(entry.body)
        consider(ornamentKey(entry),p,ornamentRadius(entry.item),1)
      }
    }
    for(const [id,a] of actors) {
      if(!a.root.visible)continue
      for(const hit of a.targets){
        if(shown(hit.node))consider(id,position(hit.node),hit.radius,2,2)
      }
    }
    if(!playing) {
      for(const slot of slots) {
        const {body,anchor,focus,spec:{w,d,h}}=gifts.boxes[slot]
        if(!shown(body))continue
        inverse.copy(body.matrixWorld).invert()
        ray.copy(raycaster.ray).applyMatrix4(inverse)
        bounds.min.set(-w*.51,0,-d*.51)
        bounds.max.set(w*.51,h+.091,d*.51)
        if(ray.intersectBox(bounds,onBox)) {
          // 遮挡检测也会写入 onRay，须单独保留实际盒面交点来比较前后层。
          const p=onBox.applyMatrix4(body.matrixWorld)
          if(visible(p,.017,false,true)){
            candidates.push({id:slot,score:project(p).depth,edge:0,miss:0})
          }
        }
        consider(slot,position(focus),w*.164,2)
        consider(slot,position(anchor),Math.min(h,w)*.445,2)
      }
      consider('house',house.localToWorld(cabin.clone()),1.942,2)
      if(!candidates.some(x=>x.edge<6)){
        for(const [i,p] of banks.entries())consider('snow:'+i,p,.129,1,-3,.74)
      }
    }
    if(candidates.length) {
      candidates.sort((a,b)=>Number(a.edge>4)-Number(b.edge>4)||a.score-b.score)
      return candidates[0].id
    }
    return null
  }
  return {target,pick,visible,project,banks,ornamentKey}
}
