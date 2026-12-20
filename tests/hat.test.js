import assert from 'node:assert/strict'
import test from 'node:test'
import { Group } from 'three'
import { growFir } from '../src/branches.js'
import { forks } from '../src/cast/climb.js'
import { makeCast } from '../src/cast/index.js'
import { capLift, pressureUniforms } from '../src/cast/pressure.js'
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
