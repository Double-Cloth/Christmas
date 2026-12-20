import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Group } from 'three'
import { planTree } from '../src/layout.js'
import { seedBed, seedRoot, snowAt, snowRise } from '../src/clearing.js'
import { makeCone } from '../src/pinecone.js'
import { growFir, trunkHeight } from '../src/branches.js'
import { makeMemory } from '../src/memory.js'
import { random, uniforms, v } from '../src/shared.js'
import { soundCues } from '../src/soundScore.js'

const plan=planTree()
const score=soundCues({mode:'story'})
const times=(rows,tone,from=0,to=Infinity)=>rows.filter(([t,name])=>name===tone&&t>=from&&t<to).map(([t])=>t)
const near=(actual,target,epsilon=1e-7)=>assert.ok(Math.abs(actual-target)<epsilon,actual+' 应接近 '+target)

test('轻响来自种子两次触雪，退跳声在其间，压窝和裂雪分别对齐最低点与破口',()=>{
  const cone=makeCone(new Group()),p=v()
  const pos=cone.kernel.geometry.attributes.position
  function clearance(t){
    cone.update(t)
    cone.root.updateMatrixWorld()
    let bottom=Infinity
    for(let i=0;i<pos.count;i++){
      p.fromBufferAttribute(pos,i).applyMatrix4(cone.kernel.matrixWorld)
      bottom=Math.min(bottom,p.y-snowAt(p.x,p.z,seedBed))
    }
    return bottom
  }
  const taps=times(score,'pat',9,10)
  assert.equal(taps.length,2)
  for(const t of taps){
    assert.ok(clearance(t-.008)>0)
    near(clearance(t),-.002)
  }
  assert.ok(clearance((taps[0]+taps[1])/2)>.012)
  const [rabbit,dent]=times(score,'snow',9,10.6)
  assert.ok(taps[0]<rabbit&&rabbit<taps[1])
  const surface=t=>snowAt(seedRoot.x,seedRoot.z,snowRise(t))
  near(surface(dent),seedRoot.y-.023)
  assert.ok(surface(dent-.01)>surface(dent))
  const crack=times(score,'split',9.6,11)
  assert.equal(crack.length,1)
  const [t]=crack
  assert.ok(trunkHeight(t-.004)<surface(t-.004)&&trunkHeight(t)>surface(t))
  assert.ok(snowRise(t).w>.97)
})

test('展枝由低到高，三次落粉声都有承雪后正在下落的实体，成树留出空拍',t=>{
  const fir=growFir(plan)
  const first=times(score,'grain',14,15)[0],spread=times(score,'leaf',16,17)[0]
  const opening=time=>fir.wood.filter(p=>p.layer>0&&p.begin<=time&&p.end>time).length
  assert.ok(opening(first)>0)
  assert.ok(opening(spread)>opening(first))
  assert.ok(fir.twigs.filter(p=>p.begin<spread&&p.end>spread).length>300)
  const memory=makeMemory(new Group(),null,null,fir,plan)
  const dust=memory.root.children.find(o=>o.isPoints&&o.material.defines.POWDER)
  const prior=uniforms.uVariant.value
  t.after(()=>{uniforms.uVariant.value=prior})
  const powder=times(score,'powder',18,24)
  assert.equal(powder.length,3)
  for(const seed of [7177,317,12697]){
    uniforms.uVariant.value=random(seed+3176)(0,628)
    let previous=0
    for(const at of powder){
      memory.update({story:at,effects:true})
      assert.ok(dust.visible)
      const {attributes,drawRange}=dust.geometry
      const count=drawRange.count
      let height=0
      for(let i=0;i<count;i++)height+=attributes.position.getY(i)
      assert.ok(count>0&&height/count>previous+.5)
      previous=height/count
    }
  }
  assert.ok(!score.some(([t])=>t>=23&&t<23.8))
})
