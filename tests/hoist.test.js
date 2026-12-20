import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, Line3, Matrix4 } from 'three'
import { v } from '../src/shared.js'
import { planTree } from '../src/layout.js'
import { growFir } from '../src/branches.js'
import { makeCast } from '../src/cast/index.js'
import { rigging } from '../src/cast/hoist.js'

const plan=planTree()
growFir(plan)
const cast=makeCast(new Group(),{},plan)
const {bar,eyes,yoke}=cast.bench.pulley
const {squirrel}=cast.actors
const {width,depth,thick,anchor}=rigging
const {radius}=plan.ornaments[0]
const at=node=>node.getWorldPosition(v())
const run=story=>cast.update({story,aspect:16/9,quality:1,time:story})

function surface(batch,nodes) {
  const out=[]
  const bones=batch.mat.uniforms.bones.value
  const ids=new Set(nodes.map(n=>n.userData.bone))
  for(const block of batch.blocks){
    const {position,bone}=block.geometry.attributes
    for(let i=0;i<position.count;i++){
      const k=bone.getX(i)
      if(ids.has(k))out.push({local:v().fromBufferAttribute(position,i),
        a:bones[k],b:bones[bone.getY(i)],w:bone.getZ(i)})
    }
  }
  return out
}

function branches(matches) {
  const {beds,sprigs}=cast.bench.roost
  const list=[]
  for(const {id,twig,tip}of sprigs){
    if(!matches(id))continue
    list.push(...surface(beds.find(b=>b.nodes.includes(twig)),[twig,tip]))
  }
  assert.ok(list.length>1000)
  return list
}

const p=v(),q=v(),r=v()
function sample({local,a,b,w}) {
  p.copy(local).applyMatrix4(a)
  if(w)p.lerp(q.copy(local).applyMatrix4(b),w)
  return p
}

test('下行四跳先伸腿后压膝，收颏避开绞盘、枝尖与迎面的玻璃',()=>{
  const {base,head,nose}=squirrel
  const points=surface(squirrel,[head,nose,...squirrel.eyes])
  const forks=branches(id=>id?.startsWith('down'))
  const pulley=surface(cast.bench.pulley.rig,cast.bench.pulley.rig.nodes)
  assert.ok(points.length>500&&pulley.length>500)
  for(const land of [40.013,40.439,40.86,41.284]){
    run(land)
    const first=base.position.y
    run(land+.044)
    assert.ok(first-base.position.y>.05&&squirrel.legs.every(a=>a.upper.userData.stretch===1))
    run(land+.165)
    assert.ok(Math.abs(base.position.y)<1e-6)
  }
  for(const direction of [1,-1]){
    for(let i=0;i<=116;i++){
      const t=39.642+(direction===1?i:116-i)/60
      const {globe}=run(t)
      const center=at(head),snout=at(nose)
      if(t>=41.06)for(const pt of points){
        if(sample(pt).distanceToSquared(globe)<radius**2)assert.fail(t+' 秒收颏过晚')
      }
      for(const list of [forks,pulley])for(const pt of list){
        if(Math.abs(sample(pt).y-center.y)>.23)continue
        if(p.distanceToSquared(center)<.111**2||p.distanceToSquared(snout)<.023**2)
          assert.fail(t+' 秒下行擦脸')
      }
    }
  }
})

function boardCords() {
  return eyes.map((eye,i)=>{
    const from=yoke.localToWorld(v((2*i-1)*(width*.5-.018),-.03,0))
    return new Line3(from,at(eye))
  })
}

test('空蹬下放、牵绳和满载回收时下行枝杈均让开横板、绳索和纪念球',()=>{
  const list=branches(id=>id?.startsWith('down'))
  const local=new Matrix4()
  for(let i=0;i<=274;i++){
    const t=43.916+i/60
    const {globe,rig}=run(t)
    const lines=boardCords()
    lines.push(new Line3(globe,rig.loop))
    if(t>45.372&&t<rigging.hook)lines.push(new Line3(rig.loop,anchor))
    local.copy(bar.matrixWorld).invert()
    for(const pt of list){
      if(sample(pt).distanceToSquared(globe)<(radius+.002)**2)assert.fail(t+' 秒球壳碰枝')
      for(const line of lines){
        if(line.closestPointToPoint(p,true,r).distanceToSquared(p)<.008**2)
          assert.fail(t+' 秒绳索碰枝')
      }
      p.applyMatrix4(local)
      if(Math.abs(p.x)<width*.5&&Math.abs(p.z)<depth*.5&&p.y<=0&&p.y>=-thick)
        assert.fail(t+' 秒脚蹬碰枝')
    }
  }
})
