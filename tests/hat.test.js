import assert from 'node:assert/strict'
import test from 'node:test'
import { Group } from 'three'
import { growFir } from '../src/branches.js'
import { forks } from '../src/cast/climb.js'
import { makeCast } from '../src/cast/index.js'
import { capLift, parcelLift, pressureUniforms } from '../src/cast/pressure.js'
import { planTree, stringLights } from '../src/layout.js'
import { v } from '../src/shared.js'

const plan=planTree(),tree=growFir(plan)
Object.assign(plan,stringLights(plan,tree.twigs))
const cast=makeCast(new Group(),{},plan)
const {santa,squirrel}=cast.actors
const {sprigs,beds}=cast.bench.roost
const {twig,tip,origin}=sprigs.find(o=>o.id==='mirror')
const edge=forks.mirror.at.clone().sub(origin)
const shot=(box,t,aspect,reduced)=>cast.update({
  story:null,time:t,seed:7177,quality:1,aspect,reduced,action:box?{id:'santa',variant:2,box,t}:null,
})

// 按木杈两节的实际蒙皮权重重建针、雪、木芯，检查帽檐、松鼠和近处挂件的净空。
function mirrorBranch(){
  const bed=beds.find(b=>b.nodes.includes(twig))
  const records=[]
  const joints=bed.mat.uniforms.bones.value
  for(const {geometry} of bed.blocks){
    const {position,bone}=geometry.attributes
    for(let j=0;j<position.count;j++){
      const key=bone.getX(j)
      if(bed.nodes[key]!==twig&&bed.nodes[key]!==tip)continue
      records.push({point:v().fromBufferAttribute(position,j),a:joints[key],b:joints[bone.getY(j)],w:bone.getZ(j)})
    }
  }
  return records
}

test('叩白盒时镜球枝从帽顶上方绕行，枝长不变，卸力后恢复原位',()=>{
  const branch=mirrorBranch()
  assert.ok(branch.length>2000)
  const p=v(),q=v(),foot=v(),previous=v(),hat=v(),tuft=v()
  const ball=plan.ornaments[20],lamp=plan.lights[3]
  for(const [aspect,reduced] of [[16/9,false],[390/844,true]]){
    const history=[]
    for(let i=0;i<=210;i++){
      const t=1.5+i/60
      shot('ivory',t,aspect,reduced)
      twig.getWorldPosition(foot)
      assert.ok(Math.abs(foot.y-origin.y-capLift(origin))<1e-10)
      const end=tip.localToWorld(edge.clone())
      assert.ok(Math.abs(foot.distanceTo(end)-edge.length())<1e-10)
      if(i)assert.ok(end.distanceTo(previous)<.108)
      if(t>=1.975&&t<4.267)assert.ok(end.y>1.86)
      previous.copy(end)
      history.push(end)
      santa.crown.localToWorld(hat.set(.071,.137,-.026))
      squirrel.head.getWorldPosition(tuft)
      for(const {point,a,b,w} of branch){
        p.copy(point).applyMatrix4(a)
        if(w)p.lerp(q.copy(point).applyMatrix4(b),w)
        if(p.distanceToSquared(ball.point)<(ball.radius+.009)**2||p.distanceToSquared(lamp.center)<(lamp.radius+.01)**2||
          p.distanceToSquared(hat)<.16**2||p.distanceToSquared(tuft)<.121**2)assert.fail('枝梢净空不足，秒数 '+t)
      }
    }
    for(let i=210;i>=0;i--){
      shot('ivory',1.5+i/60,aspect,reduced)
      assert.ok(tip.localToWorld(edge.clone()).distanceTo(history[i])<1e-10)
    }
    for(const box of ['ivory','green','red',null]){
      shot(box,6.2,aspect,reduced)
      assert.ok(tip.localToWorld(edge.clone()).distanceTo(forks.mirror.at)<1e-9)
    }
  }
})

test('递盒侧肩让开下层球饰和灯座，帽顶与带雪树枝共用位移，倒拖无残留',()=>{
  const {nodes,blocks,hat}=santa
  const points=[]
  for(const {geometry}of blocks){
    const {position,bone}=geometry.attributes
    for(let i=0;i<position.count;i++){
      const owner=nodes[bone.getX(i)]
      let n=owner
      while(n&&n!==hat)n=n.parent
      if(n)points.push({owner,point:v().fromBufferAttribute(position,i)})
    }
  }
  assert.ok(points.length>5000)
  const surfaces=plan.lights.map(l=>({center:l.center,r:l.radius+.003}))
  for(const o of plan.ornaments)surfaces.push({center:o.point,r:o.radius+.013})
  const p=v(),crown=pressureUniforms.uCrownContact.value
  const sample=(story,reduced)=>{
    cast.update({story,time:story,seed:7177,quality:1,aspect:16/9,reduced})
    const center=hat.getWorldPosition(v())
    const close=surfaces.filter(s=>s.center.distanceToSquared(center)<.57)
    for(const {point,owner}of points){
      p.copy(point).applyMatrix4(owner.matrixWorld)
      for(const {center,r}of close)assert.ok(p.distanceToSquared(center)>r*r,'帽子压住挂饰 '+story)
    }
    for(const anchor of pressureUniforms.uFixedHook.value)assert.equal(parcelLift(anchor,story),0)
    if(story>71.414)assert.equal(parcelLift(forks.home.at,story),0)
    if(crown.w){
      const top=santa.crown.localToWorld(v(.083,.089,-.009))
      assert.ok(top.distanceTo(crown)<1e-8)
    }
    return [crown.w,...sprigs.map(({twig})=>twig.position.y)]
  }
  for(const reduced of [false,true]){
    const history=[]
    for(let n=0;n<=204;n++){
      const t=64.6+n/20
      const row=sample(t,reduced)
      if(t>=65.04&&t<66.58||t>=68.5&&t<70.19||t>=71.53&&t<74.24)assert.equal(row[0],1)
      history.push(row)
    }
    for(let n=204;n>=0;n-=6)assert.deepEqual(sample(64.6+n/20,reduced),history[n])
    shot('ivory',2.74,16/9,reduced)
    assert.equal(crown.w,0)
  }
})

test('叩绿盒出入时松针分别给帽边、帽尖让位，敲盖和红盒状态保持独立',()=>{
  const hat=pressureUniforms.uHatContact.value
  for(const aspect of [16/9,390/844])for(const reduced of [true,false]){
    for(const [time,min] of [[2.16,.63],[3.98,.808],[2.74,.531],[3.17,.531]]){
      shot('green',time,aspect,reduced)
      assert.ok(hat.w>min)
      if(time===2.74||time===3.17)assert.equal(hat.w,.532)
      shot('red',time,aspect,reduced)
      assert.equal(hat.w,0)
    }
  }
})
