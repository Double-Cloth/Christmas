import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, Line3 } from 'three'
import { growFir } from '../src/branches.js'
import { makeCast } from '../src/cast/index.js'
import { METAL } from '../src/cast/sculpt.js'
import { RED } from '../src/cast/blocking.js'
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
