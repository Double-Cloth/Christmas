import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, Line3, Matrix4, Ray, Triangle } from 'three'
import { growFir } from '../src/branches.js'
import { makeCast } from '../src/cast/index.js'
import { METAL } from '../src/cast/sculpt.js'
import { ICE, RED } from '../src/cast/blocking.js'
import { planTree } from '../src/layout.js'
import { materials } from '../src/materials.js'
import { makeOrnaments } from '../src/ornaments.js'
import { smooth, uniforms, v } from '../src/shared.js'

const group=new Group(),plan=planTree()
const {wood}=growFir(plan)
const cast=makeCast(group,{},plan),decor=makeOrnaments(group,plan,materials())
const actor=cast.actors.squirrel
const red=decor.entries[RED]
const at=node=>node.getWorldPosition(v())
function run(story,wind=0) {
  uniforms.uWind.value=wind
  uniforms.uTime.value=story
  const b=cast.update({story,time:story,quality:1,aspect:16/9})
  decor.update(story,-1,false,story,b)
  return b
}

// 按关节取掌垫和头部的真实表面，保留手指、鼻头和眼睑。
function points(nodes) {
  const out=[]
  for(const {geometry:g}of actor.blocks){
    const {position,bone}=g.attributes
    for(let i=0;i<position.count;i++){
      if(bone.getZ(i)!==0)continue
      const joint=actor.nodes[bone.getX(i)]
      if(nodes.includes(joint))out.push({p:v().fromBufferAttribute(position,i),joint})
    }
  }
  assert.ok(out.length>50)
  return out
}
const hands=actor.arms.map(arm=>points([arm.end]))
const head=points([actor.head,actor.nose,...actor.eyes,...actor.ears])
const q=v()
function gap(surface,center,radius) {
  let d=Infinity
  for(const {p,joint} of surface)d=Math.min(d,q.copy(p).applyMatrix4(joint.matrixWorld).distanceToSquared(center))
  return Math.sqrt(d)-radius
}

test('捧球、套环、松爪和回程落脚时，头面始终让开红球，承重时双掌同时贴住球壳',()=>{
  for(const [a,b]of [[35.6,37.318],[57.717,57.22]]){
    const n=Math.ceil(Math.abs(b-a)*120)
    for(let j=0;j<=n;j++){
      const t=a+(b-a)*j/n
      run(t)
      assert.ok(red.pivot.visible)
      const c=at(red.body),r=red.item.radius
      assert.ok(gap(head,c,r)>.003,'脸部贴进球壳 '+t)
      for(const hand of hands){
        const d=gap(hand,c,r)
        assert.ok(d>0,'指尖压进玻璃 '+t)
        if(t<=36.95)assert.ok(d<.001,'手掌悬空 '+d+'，原片 '+t)
      }
    }
  }
})

test('红球挂环从枝尖外侧套入，吊杆定长，松手后铜环随枝而动',()=>{
  const {anchor,radius,drop}=red.item
  const hook=wood.find(w=>w.a.distanceToSquared(anchor)<1e-12)
  assert.ok(hook)
  const bore=.241*(.093-.022)
  const cap=1.414*radius,seat=.093*.241
  const length=drop-.0011-seat-cap
  const stem=new Line3()
  for(const wind of [-.046,0,.046]){
    for(let i=0;i<=120;i++){
      const t=37.41-i/100
      run(t,wind)
      assert.ok(red.tether,'缺少独立挂环与吊杆')
      const {loop,line}=red.tether
      const d=at(loop),end=loop.localToWorld(v(0,-seat,0))
      const top=red.body.localToWorld(v(0,cap,0))
      assert.ok(Math.abs(end.distanceTo(top)-length)<1e-6,'吊杆伸缩 '+t)
      assert.ok(at(line).distanceTo(top.clone().lerp(end,.5))<1e-6)
      assert.ok(line.localToWorld(v(0,.5,0)).distanceTo(end)<.002)
      const {x,y,z}=anchor
      const breeze=wind*.39*smooth(.18,1.81,Math.hypot(x,z))*(.65+.35*Math.sin(z*2+y*3.7+t*1.9-x*.53))
      const move=v(1,.3,-.35).multiplyScalar(breeze)
      stem.start.copy(hook.a).add(move)
      stem.end.copy(hook.b).add(move)
      const f=stem.closestPointToPointParameter(d,false)
      if(t>=36.949){
        assert.ok(Math.abs(d.distanceTo(stem.start)-.0011)<1e-6)
        const outward=stem.delta(v()).setY(0).normalize()
        assert.ok(loop.getWorldDirection(v()).distanceTo(outward)<1e-6,'环孔不应跟球身摆动')
      }else if(t>=36.65){
        const r=hook.r+(hook.tip-hook.r)*Math.min(1,Math.max(0,f))
        assert.ok(stem.at(f,q).distanceTo(d)+r<bore,'挂环未对准枝条 '+t)
      }else if(t>=36.591)assert.ok(f>1.06)
    }
  }
  run(80)
})

test('树梢展开到松鼠踩实，红球与铜托圈同步下沉，双掌托牢才离座',()=>{
  const {sprigs,beds}=cast.bench.roost
  const {twig,nest:{cradle}}=sprigs.find(s=>s.id==='red')
  const bed=beds.find(rig=>rig.nodes.includes(twig)),rim=[]
  for(const {geometry:g}of bed.blocks){
    const {bone,position,finish}=g.attributes
    for(let i=0;i<position.count;i++){
      if(bed.nodes[bone.getX(i)]===cradle&&finish.getX(i)===METAL)rim.push(v().fromBufferAttribute(position,i))
    }
  }
  assert.ok(rim.length>=224)
  const contact=()=>{
    const center=at(red.body)
    const matrix=bed.mat.uniforms.bones.value[cradle.userData.bone]
    let d=Infinity
    for(const p of rim)d=Math.min(d,q.copy(p).applyMatrix4(matrix).distanceTo(center))
    return d/red.pivot.scale.y-red.item.radius
  }
  let partial=0
  for(let j=0;j<=90;j++){
    run(19.5+j/20)
    const scale=red.pivot.scale.y
    assert.ok(red.pivot.visible)
    assert.ok(Math.abs(scale-twig.scale.x*cradle.scale.x)<1e-7)
    if(scale>.05&&scale<.95)partial++
    if(scale>.05)assert.ok(Math.abs(contact())<.0008)
  }
  assert.ok(partial>3)
  run(35.27)
  const idle=at(red.body)
  for(let j=0;j<=95;j++){
    const t=35.25+j/240
    run(t)
    const c=at(red.body)
    if(t<35.613)assert.ok(Math.abs(contact())<.0008)
    if(t>=35.46&&t<35.613)assert.ok(Math.abs(idle.y-c.y-.027)<1e-6)
    for(const hand of hands){
      const d=gap(hand,c,red.item.radius)
      assert.ok(d>0,'取球时拇指擦进玻璃 '+t)
      if(t>=35.605)assert.ok(d<.001)
    }
  }
  for(const t of [35.77,36.22,36.48,36.95,37.14,57.413,57.476,80]){
    run(t)
    assert.ok(contact()>.009,'铜托圈擦进红球 '+t)
  }
})

const ice=decor.entries[ICE]
// 取批次中承受实际光照的七棱晶面。锥尖、宽肩和上段的截面不同。
const crystal=decor.root.children.find(o=>o.isInstancedMesh&&!o.geometry.index&&
  o.geometry.attributes.position.count===105&&o.geometry.attributes.corner)
const faces=Array.from({length:35},(_,i)=>new Triangle(...[0,1,2].map(j=>
  v().fromBufferAttribute(crystal.geometry.attributes.position,3*i+j).multiplyScalar(ice.item.radius))))
const inverse=new Matrix4()
const finger=v(),near=v(),castRay=new Ray(v(),v(1,.0003,.00071).normalize())

function contact(surface) {
  let best=Infinity
  for(const {p,joint}of surface){
    finger.copy(p).applyMatrix4(joint.matrixWorld).applyMatrix4(inverse)
    const lower=Math.hypot(finger.x,finger.z)-ice.item.radius
    if(lower>best||lower>.06)continue
    castRay.origin.copy(finger)
    let count=0
    for(const f of faces){
      const d=f.closestPointToPoint(finger,near).distanceTo(finger)
      best=Math.min(best,d)
      if(castRay.intersectTriangle(f.a,f.b,f.c,false,near))count++
    }
    if(count%2)return -best
  }
  return best
}

test('七棱冰晶先由两掌接实，再提离托座。双向过枝、举环、松手，指腹贴合且没有陷入晶面',()=>{
  for(const dir of [1,-1]){
    for(let i=0;i<=262;i++){
      const t=37.57+(dir===1?i:262-i)/120
      const b=run(t,dir*.046)
      assert.ok(ice.pivot.visible&&ice.body.matrixWorld.determinant()>.99)
      inverse.copy(ice.body.matrixWorld).invert()
      if(t>=37.743&&t<=39.35){
        assert.ok(at(ice.body).distanceTo(b.ice)<1e-6)
        for(const arm of actor.arms)assert.equal(arm.upper.userData.stretch,1)
      }
      for(const hand of hands){
        const d=contact(hand)
        assert.ok(d>0,'指尖穿过晶面 '+t)
        if(t>=37.743&&t<=39.35)assert.ok(d<.0001,'未贴紧晶面 '+d+'，原片 '+t)
        if(t>39.58)assert.ok(d>.008)
      }
      assert.ok(contact(head)>.03,'低头碰到冰晶 '+t)
    }
  }
})

test('冰晶挂环越过枝尖落到分叉处，吊杆接稳后才起摆，送出时不会伸缩',()=>{
  const {anchor,radius,drop}=ice.item
  const hook=wood.find(w=>w.a.distanceToSquared(anchor)<1e-12)
  assert.ok(hook&&ice.tether)
  const {line,loop}=ice.tether
  const top=3.053*radius,seat=.093*.241,length=drop-.0011-top-seat
  const stem=new Line3()
  for(const wind of [-.046,0,.046]){
    for(let i=0;i<=226;i++){
      const t=39.74-i/100
      run(t,wind)
      const end=loop.localToWorld(v(0,-seat,0))
      const cap=ice.body.localToWorld(v(0,top,0))
      assert.ok(Math.abs(end.distanceTo(cap)-length)<1e-6,'伸缩吊杆 '+t)
      assert.ok(at(line).distanceTo(cap.clone().lerp(end,.5))<1e-6)
      assert.ok(line.localToWorld(v(0,.5,0)).distanceTo(end)<.002)
      if(t<39.15)continue
      const {x,y,z}=anchor
      const gust=wind*.39*smooth(.18,1.81,Math.hypot(x,z))*(.65+.35*Math.sin(z*2+y*3.7+t*1.9-x*.53))
      const drift=v(1,.3,-.35).multiplyScalar(gust)
      stem.start.copy(anchor).add(drift)
      stem.end.copy(hook.b).add(drift)
      const center=at(loop),s=stem.closestPointToPointParameter(center,false)
      if(t>=39.35){
        assert.ok(Math.abs(center.distanceTo(stem.start)-.0011)<1e-6)
        assert.ok(loop.getWorldDirection(v()).distanceTo(stem.delta(v()).setY(0).normalize())<1e-6)
        if(t>39.43&&t<39.53)assert.ok(at(ice.body).distanceTo(ice.item.point.clone().add(drift))>.003)
      }else if(t>=39.17){
        const r=hook.r+(hook.tip-hook.r)*Math.min(1,Math.max(0,s))
        assert.ok(stem.at(s,q).distanceTo(center)+r<.241*(.093-.022),'没有对准环孔 '+t)
      }else assert.ok(s>1.06,'起挂时挂环未完全越过梢尖 '+t)
    }
  }
  run(80)
})

test('铜托随叉枝长出，卸重回弹，七条冰棱均匀落在内圈，踩实、合掌后才离座',()=>{
  const {sprigs,beds}=cast.bench.roost
  const {twig,nest:{cradle}}=sprigs.find(s=>s.id==='ice1')
  const bed=beds.find(rig=>rig.nodes.includes(twig))
  const ring=[],matrix=bed.mat.uniforms.bones.value[cradle.userData.bone]
  for(const {geometry:g}of bed.blocks){
    const {bone,position,finish}=g.attributes
    for(let j=0;j<g.index.count;j+=3){
      const i=g.index.getX(j)
      if(bed.nodes[bone.getX(i)]!==cradle||finish.getX(i)!==METAL)continue
      ring.push([0,1,2].map(k=>v().fromBufferAttribute(position,g.index.getX(j+k))))
    }
  }
  assert.equal(ring.length,35*7*2)
  let partial=0
  const frame=new Matrix4(),relative=new Matrix4()
  run(37)
  frame.copy(ice.body.matrixWorld).invert().multiply(matrix)
  const base=at(ice.body),seat=at(cradle)
  for(let i=0;i<=122;i++){
    run(19.25+i/32)
    const size=ice.pivot.scale.y
    assert.ok(ice.pivot.visible)
    assert.ok(Math.abs(size-twig.scale.x*cradle.scale.x)<1e-7)
    if(size>.01&&size<.99)partial++
    relative.copy(ice.body.matrixWorld).multiply(frame)
    for(let k=0;k<16;k++)assert.ok(Math.abs(matrix.elements[k]-relative.elements[k])<1e-6)
  }
  assert.ok(partial>5)
  for(let j=0;j<=100;j++){
    const t=37.354+j/240
    run(t)
    if(t<37.747){
      assert.ok(at(ice.body).distanceTo(base)<=.024001)
      if(t>=37.61)assert.ok(Math.abs(base.y-at(ice.body).y-.024)<1e-6)
      relative.copy(ice.body.matrixWorld).multiply(frame)
      for(let k=0;k<16;k++)assert.ok(Math.abs(matrix.elements[k]-relative.elements[k])<1e-6)
    }else if(t>37.76)assert.ok(at(ice.body).y>base.y-.023)
  }
  // 逐一检查从冰尖到肩部的七条棱与铜圈实面。托圈自身有厚度与倒角。
  for(let j=0;j<7;j++){
    const {a,b}=faces[j*5+4]
    castRay.origin.copy(b)
    castRay.direction.subVectors(a,b).normalize()
    let d=Infinity
    for(const tri of ring){
      const [p0,p1,p2]=tri.map(p=>p.clone().applyMatrix4(frame))
      assert.ok(!castRay.intersectTriangle(p0,p1,p2,false,q),'冰棱穿过铜圈')
      d=Math.min(d,castRay.distanceSqToSegment(p0,p1),castRay.distanceSqToSegment(p1,p2),castRay.distanceSqToSegment(p2,p0))
    }
    assert.ok(Math.sqrt(d)<.00001,'第 '+j+' 条棱未靠实 '+Math.sqrt(d))
  }
  run(38.097)
  assert.ok(seat.distanceTo(at(cradle))<1e-7)
})
