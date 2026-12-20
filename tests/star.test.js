import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, Raycaster } from 'three'
import { v } from '../src/shared.js'
import { growFir } from '../src/branches.js'
import { planTree } from '../src/layout.js'
import { makeCast } from '../src/cast/index.js'
import { makeOrnaments } from '../src/ornaments.js'
import { materials } from '../src/materials.js'
import { cradle, guideStar, starBeat } from '../src/cast/star.js'

const plan=planTree()
growFir(plan)
const cast=makeCast(new Group(),{},plan)
const {tray,tab,rig}=cast.bench.pulley
const {robin}=cast.actors
const decor=makeOrnaments(new Group(),plan,materials()),{star}=decor
const at=n=>n.getWorldPosition(v())
const near=(a,b,eps=1e-5)=>assert.ok(a.distanceTo(b)<eps,`${a.toArray()} 未对齐 ${b.toArray()}`)
function run(t) {
  const b=cast.update({story:t,aspect:16/9,quality:1,time:t??0})
  decor.update(t??0,-1,false,t,b)
  star.updateMatrixWorld(true)
  return b
}

test('金星随支座转出，套筒唇口安放在真实铜托平肩，向上提清短销才向外飞',()=>{
  const {depth,pin}=cradle
  run(23.2)
  assert.equal(star.visible,false)
  assert.equal(rig.root.visible,false)
  const {enter,clear}=starBeat
  const ray=new Raycaster()
  run(enter)
  // 托台和短销按实际关节查截面，不能只把两个空的轴心放在相同位置。
  const vertices=[]
  for(const mesh of rig.blocks){
    const {position,bone}=mesh.geometry.attributes
    for(let i=0;i<position.count;i++)if(bone.getX(i)===tray.userData.bone){
      vertices.push(v().fromBufferAttribute(position,i))
    }
  }
  assert.ok(vertices.filter(p=>Math.abs(p.y)<1e-6&&Math.hypot(p.x,p.z)>.072).length>=24)
  assert.ok(Math.abs(Math.max(...vertices.map(p=>p.y))-pin)<1e-6)
  assert.ok(vertices.filter(p=>p.y>0).every(p=>Math.hypot(p.x,p.z)<.025))
  const rest=at(tray)
  for(let j=0;j<12;j++){
    const a=j*Math.PI/6
    ray.set(rest.clone().add(v(.048*Math.sin(a),-.11,.048*Math.cos(a))),v(0,1,0))
    const hit=ray.intersectObject(star)[0]
    assert.ok(Math.abs(hit.point.y-rest.y)<1e-5)
  }
  const elapsed=[23.24,23.56,23.92,31.181,33.14,37.48,40.653,...Array.from({length:242},(_,i)=>44+i/60),enter,clear]
  const bands=cast.root.children.find(o=>o.geometry?.attributes.tint)
  for(const t of [...elapsed,...elapsed.toReversed()]){
    const b=run(t)
    assert.ok(star.visible&&rig.root.visible&&tray.visible)
    assert.ok(bands.geometry.drawRange.count<=bands.geometry.index.count)
    const rim=star.localToWorld(v(0,-depth,0))
    if(t<=enter)near(rim,at(tray))
    if(t>=enter&&t<=clear){
      assert.ok(Math.hypot(rim.x-rest.x,rim.z-rest.z)<1e-5)
      assert.ok(rim.y>=rest.y-1e-6)
      assert.equal(b.starRig.rotation.z,0)
    }
    if(t>=clear)assert.ok(rim.y>rest.y+pin+.04)
  }
})

test('知更鸟先衔铜耳再提星，牵住时喙尖、铜耳和绳长一致，松喙后卷簧回收',()=>{
  const {catch:grasp,enter,release,free}=starBeat
  const start=run(grasp).star
  const rim=[]
  for(const mesh of rig.blocks){
    const {position,bone}=mesh.geometry.attributes
    for(let i=0;i<position.count;i++)if(bone.getX(i)===tab.userData.bone)rim.push(v().fromBufferAttribute(position,i))
  }
  assert.ok(Math.min(...rim.map(p=>p.length()))<.0046)
  for(const dir of [1,-1]){
    let previous
    const n=Math.ceil((free-grasp)*60)
    for(let j=0;j<=n;j++){
      const t=grasp+(dir===1?j:n-j)*(free-grasp)/n
      const b=run(t)
      const eye=star.localToWorld(v(0,.547,.004)),ring=at(tab)
      const length=eye.distanceTo(ring)
      if(t<=enter)near(start,b.star)
      if(t<=release){
        near(ring,at(robin.bill))
        assert.ok(Math.abs(length-.346)<1e-6)
      }
      if(previous)assert.ok((length-previous)*dir<1e-6)
      previous=length
    }
  }
  for(const t of [free,null,0,4.588,78.46,free]){
    run(t)
    near(star.position,v(.003,9.442,0))
    near(at(tab),star.localToWorld(v(0,.598,.004)))
    assert.equal(star.visible,true)
    assert.equal(star.scale.x,1)
  }
  for(const rate of [30,60,120]){
    for(const cut of [grasp,enter,starBeat.clear,release,free]){
      const a=guideStar(cut-1/rate),b=guideStar(cut+1/rate)
      assert.ok(a.star.distanceTo(b.star)<.23)
      const l=guideStar(cut-.00001),r=guideStar(cut+.00001)
      near(l.star,r.star,.0001)
    }
  }
})
