import assert from 'node:assert/strict'
import test from 'node:test'
import { Group } from 'three'
import { growFir } from '../src/branches.js'
import { goldBeat, liftFrame } from '../src/cast/blocking.js'
import { makeCast } from '../src/cast/index.js'
import { terrain } from '../src/clearing.js'
import { planTree, stringLights } from '../src/layout.js'
import { v } from '../src/shared.js'

const plan=planTree()
const tree=growFir(plan)
Object.assign(plan,stringLights(plan,tree.twigs))
const cast=makeCast(new Group(),{},plan)
const {rabbit}=cast.actors
const {bin,lift}=cast.bench
const props=bin.parent.parent.children.filter(n=>n.isMesh)
const run=story=>cast.update({story,aspect:16/9,time:story,seed:52,quality:1})
const world=(node,p=v())=>node.localToWorld(p.clone())

function points(node,blocks=rabbit.blocks) {
  const result=[]
  for(const {geometry} of blocks){
    const {bone,position}=geometry.attributes
    for(let i=0;i<bone.count;i++){
      if(bone.getX(i)===node.userData.bone&&!bone.getZ(i))result.push(v().fromBufferAttribute(position,i))
    }
  }
  assert.ok(result.length)
  return result
}

test('雪兔越过踏台前沿，落地击掌的两只脚停在同一双雪印上',()=>{
  const {length,depth,thick}=liftFrame
  const {deck}=lift
  const sample=[rabbit.body,...rabbit.legs.map(x=>x.end)].map(node=>({node,mesh:points(node)}))
  const at=v()
  const start=goldBeat.snow-.24
  let previous=null
  for(let i=0;i<=240;i++){
    const t=start+i/120,b=run(t)
    if(t<=goldBeat.snow){
      const inverse=deck.matrixWorld.clone().invert()
      for(const {node,mesh} of sample){
        for(const point of mesh){
          at.copy(point).applyMatrix4(node.matrixWorld).applyMatrix4(inverse)
          if(at.x< -length||at.x>0||Math.abs(at.z)>depth*.5)continue
          assert.ok(Math.abs(at.y)>thick*.5,'退跳时碰到翻板 '+t)
        }
      }
    }
    if(t<goldBeat.snow)continue
    const feet=rabbit.legs.map(leg=>world(leg.end,leg.pad))
    for(const [j,foot] of feet.entries()){
      assert.equal(b.rabbitFeet[j].weight,1)
      assert.ok(Math.abs(terrain(foot.x,foot.z)-foot.y)<.001)
      if(previous)assert.ok(previous[j].distanceTo(foot)<.00001,'击掌时脚下滑动 '+t)
    }
    previous=feet
  }
})

test('木篮经过身后，踏台沿原铰页回到托槽，两侧铜钉不再冒出雪面',()=>{
  const {length,pivot}=liftFrame
  const {deck}=lift
  const wood=points(deck,props)
  const tip=v(-length,0,0)
  let angle=-Math.PI/2
  for(let i=0;i<=108;i++){
    run(29.65+i/60)
    const root=world(deck)
    assert.ok(root.distanceTo(world(bin,pivot))<1e-10)
    assert.ok(Math.abs(world(deck,tip).distanceTo(root)-length)<1e-10)
    assert.ok(deck.rotation.z>=angle&&deck.rotation.z-angle<.068)
    if(!i)assert.equal(deck.rotation.z,angle)
    angle=deck.rotation.z
  }
  assert.ok(Math.abs(angle)<1e-10)
  for(const t of [32.76,34.65,39.94]){
    const b=run(t)
    assert.ok(deck.visible&&bin.visible&&bin.parent.parent.visible)
    assert.ok(Math.abs(b.basket.y-bin.position.y-.791)<1e-10)
    for(const q of wood){
      const p=world(deck,q)
      assert.ok(p.y<terrain(p.x,p.z),'篮板露出雪面 '+t)
    }
  }
})
