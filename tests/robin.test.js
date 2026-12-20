import test from 'node:test'
import assert from 'node:assert/strict'
import { Group } from 'three'
import { growFir } from '../src/branches.js'
import { makeCast } from '../src/cast/index.js'
import { boughs, talon } from '../src/cast/perch.js'
import { planTree } from '../src/layout.js'
import { v } from '../src/shared.js'

const plan=planTree()
growFir(plan)
const cast=makeCast(new Group(),{},plan)
const {robin}=cast.actors
const run=(story,frame={})=>cast.update({story,time:story??0,seed:7177,aspect:16/9,quality:1,...frame})

test('同一张梨形胸腹曲面随颈项转动，衔星、侧望和低头追光均不翻面',()=>{
  const bones=robin.mat.uniforms.bones.value
  const {index,attributes:{position,bone,normal}}=robin.blocks[0].geometry
  const cloth=[]
  for(let i=0;i<position.count;i++){
    if(bone.getX(i)!==robin.body.userData.bone)continue
    const w=bone.getZ(i)
    cloth[i]={a:bones[bone.getX(i)],b:bones[bone.getY(i)],w,
      p:v().fromBufferAttribute(position,i),n:v().fromBufferAttribute(normal,i),q:v(),m:v()}
  }
  const surface=cloth.filter(Boolean)
  assert.ok(surface.some(o=>o.w===0&&o.p.y<-.08))
  assert.ok(surface.some(o=>o.w===1&&o.p.y>.17))
  assert.ok(surface.some(o=>o.w>.3&&o.w<.7&&o.p.z>.14))
  const u=v(),d=v(),n=v()
  const area=(a,b,c)=>u.subVectors(b,a).cross(d.subVectors(c,a))
  const triangles=[]
  for(let j=0;j<index.count;j+=3){
    const a=cloth[index.getX(j)],b=cloth[index.getX(j+1)],c=cloth[index.getX(j+2)]
    if(!a)continue
    assert.ok(b&&c)
    triangles.push({a,b,c,rest:area(a.p,b.p,c.p).length()})
  }
  for(const t of [41.92,45.733,46.951,47.564,51.547,54.075,4.98,5.5,6.5,6.967]){
    if(t>10)run(t)
    else run(null,{time:t,ending:t,spark:v(-.61,1.22,3.7)})
    for(const {a,b,w,p,n,q,m} of surface){
      q.copy(p).applyMatrix4(a).lerp(u.copy(p).applyMatrix4(b),w)
      m.copy(n).transformDirection(a).lerp(d.copy(n).transformDirection(b),w).normalize()
    }
    for(const {a,b,c,rest} of triangles){
      const normal=area(a.q,b.q,c.q)
      const scale=normal.length()/rest
      assert.ok(scale>.25&&scale<1.8,'胸腹截面局部塌缩或拉长')
      n.copy(a.m).add(b.m).add(c.m).normalize()
      assert.ok(normal.normalize().dot(n)>.45,'颈部转向后羽面法向翻转')
    }
  }
})

test('滑翔摊开主飞羽，落枝前展尾，收翼时腕下次飞羽回到腹侧，远近两批共用姿态',()=>{
  const spread=()=>robin.fan[0].localToWorld(v(0,.039,-.171))
    .distanceTo(robin.fan.at(-1).localToWorld(v(0,.039,-.171)))
  const primary=()=>{
    const {wings,body}=robin
    const tip=side=>body.worldToLocal(wings[side].primaries[0].localToWorld(v(side?.126:-.126,.003,-.041)))
    return tip(1).x-tip(0).x
  }
  run(58.66)
  const closed=primary(),tail=spread()
  assert.ok(closed<.236&&tail<.119)
  assert.ok(robin.wings.every(w=>Math.abs(w.second.rotation.y)>.65))
  run(39.15)
  assert.ok(primary()>.535&&spread()>tail*1.52)
  assert.ok(robin.wings.every(w=>Math.abs(w.second.rotation.y)<.001))
  run(58.24)
  assert.ok(spread()>tail*2)
  assert.equal(robin.blocks.length,2)
  assert.ok(robin.nodes.length<=48)
  const pose=()=>robin.nodes.flatMap(n=>n.matrixWorld.elements)
  run(47.816,{eye:v(-2.4,6,3)})
  assert.ok(robin.blocks.every(o=>o.visible))
  const hooked=pose()
  for(const quality of [.7,.86,1]){
    run(17.5)
    run(47.816,{quality,eye:v(0,-30,20)})
    assert.ok(robin.blocks[0].visible&&!robin.blocks[1].visible)
    assert.deepEqual(pose(),hooked)
  }
})

test('240 Hz 检查落枝与蹬离前后的每一节趾爪，双足先抬离横枝再收入腹下',()=>{
  const bones=robin.mat.uniforms.bones.value
  const toes=[]
  const keys=['lower','end','front','rear','fingers','hallux']
  const ids=new Set(robin.legs.flatMap(leg=>keys.map(key=>leg[key].userData.bone)))
  for(const {geometry} of robin.blocks){
    const {position,bone}=geometry.attributes
    for(let i=0;i<position.count;i++){
      const id=bone.getX(i)
      if(ids.has(id))toes.push({p:v().fromBufferAttribute(position,i),pose:bones[id]})
    }
  }
  assert.ok(toes.length>500)
  const up=v(0,1,0),q=v()
  for(const [id,at,free] of [
    ['watch',41.85],['watch',45.537],['spire',53.19],['spire',55],['nest',58.35],
    ['nest',.19,true],['nest',4.091,true],
  ]){
    const {tip}=cast.bench.roost.sprigs.find(s=>s.bird===id)
    const branch=boughs[id]
    const axis=branch.at.clone().add(v(0,talon.sag-talon.radius,talon.offset).applyAxisAngle(up,branch.yaw))
    for(let j=-32;j<=32;j++){
      const t=at+j/240
      const b=free?run(null,{action:{id:'robin',t},time:t}):run(t)
      const center=axis.clone().applyMatrix4(tip.userData.bind).applyMatrix4(tip.matrixWorld)
      let gap=Infinity
      for(const {p,pose} of toes){
        q.copy(p).applyMatrix4(pose).sub(center).applyAxisAngle(up,-branch.yaw)
        if(Math.abs(q.x)>.084)continue
        gap=Math.min(gap,Math.hypot(q.y,q.z)-talon.radius)
      }
      assert.ok(gap>-.00002,at+' 秒趾尖进入横枝 '+gap)
      if(b.robinRest)assert.ok(gap<.00002)
    }
  }
})
