import assert from 'node:assert/strict'
import test from 'node:test'
import { Group, Ray } from 'three'
import { growFir } from '../src/branches.js'
import { goldBeat, liftFrame } from '../src/cast/blocking.js'
import { makeCast } from '../src/cast/index.js'
import { sled } from '../src/cast/reel.js'
import { WOOD } from '../src/cast/sculpt.js'
import { snowSampler, terrain } from '../src/clearing.js'
import { planTree, stringLights } from '../src/layout.js'
import { v } from '../src/shared.js'

const plan=planTree()
const tree=growFir(plan)
Object.assign(plan,stringLights(plan,tree.twigs))
const cast=makeCast(new Group(),{},plan)
const {rabbit}=cast.actors
const {bin,lift,spool}=cast.bench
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

test('两片弯橇分别着雪，手掌抵住实际铜柄，换步前后腕肘与后足都不延长',()=>{
  const floor=snowSampler()
  const {skids,root,drum}=spool
  assert.equal(skids.length,2)
  const shoes=skids.map(foot=>points(foot,props).map(q=>q.applyMatrix4(foot.userData.bind)))
  const wood=points(drum.parent,props)
  const palms=rabbit.arms.map(arm=>points(arm.end))
  const p=v(),last=[null,null]
  let grips=0,landings=0
  for(let i=0;i<=544;i++){
    const t=30.75+i/60,b=run(t)
    for(const [j,leg] of rabbit.legs.entries()){
      const step=b.rabbitFeet[j]
      assert.equal(leg.upper.userData.stretch,1)
      if(!step.weight){last[j]=null;continue}
      const pad=world(leg.end,leg.pad)
      if(last[j])assert.ok(last[j].distanceTo(pad)<.00001,'橇前滑时脚印移动 '+t)
      else if(!j)landings++
      last[j]=pad
      assert.ok(step.point.distanceTo(pad)<.00001)
      assert.ok(Math.abs(pad.y-floor(pad.x,pad.z))<.005)
    }
    if(t<33.683||t>39.243)continue
    const gap=(node,surface)=>{
      let d=Infinity
      for(const q of surface){
        p.copy(q).applyMatrix4(node.matrixWorld)
        d=Math.min(d,p.y-floor(p.x,p.z))
      }
      return d
    }
    for(const [j,foot] of skids.entries()){
      const d=gap(foot,shoes[j])
      assert.ok(d<0&&d>-.009,'滑橇没有压住雪面 '+d+'，原片 '+t)
    }
    assert.ok(gap(drum.parent,wood)>.008,'木盘碰雪 '+t)
    if(t<33.88||t>38.633)continue
    const inv=root.matrixWorld.clone().invert()
    for(const [j,arm] of rabbit.arms.entries()){
      assert.equal(arm.upper.userData.stretch,1)
      let d=Infinity
      for(const q of palms[j]){
        p.copy(q).applyMatrix4(arm.end.matrixWorld).applyMatrix4(inv)
        const dz=Math.max(0,Math.abs(p.z-(j?-1:1)*sled.side)-.068)
        d=Math.min(d,Math.hypot(p.x+sled.reach,p.y-sled.grip,dz)-sled.radius)
      }
      assert.ok(d>=0&&d<.001,'掌垫未贴铜柄 '+t)
    }
    assert.equal(drum.rotation.y,b.reel.spin)
    grips++
  }
  assert.ok(grips>=284&&landings>=18)
})

test('十六枚铆钉的下方都有木料，线卷内外两圈始终让开轴颈和挡板',()=>{
  const {drum}=spool
  const coil=points(drum,props)
  const thin=run(39.8).reel.scale
  let radius=Infinity,limit=0
  for(const q of coil){
    radius=Math.min(radius,Math.hypot(q.x,q.z)*thin)
    limit=Math.max(limit,Math.abs(q.y))
  }
  assert.ok(radius>.026&&limit<.109)
  const panel=[]
  for(const {geometry:g} of props){
    const index=g.index.array
    const {position,bone,finish}=g.attributes
    for(let i=0;i<index.length;i+=3){
      const k=index[i]
      if(bone.getX(k)!==drum.parent.userData.bone||finish.getX(k)!==WOOD)continue
      panel.push([0,1,2].map(j=>v().fromBufferAttribute(position,index[i+j])))
    }
  }
  const hit=v()
  for(const side of [-1,1])for(let j=0;j<8;j++){
    const angle=j*Math.PI/4
    const ray=new Ray(v(.109*Math.sin(angle),side*.16,.109*Math.cos(angle)),v(0,-side,0))
    let face=0,back=Infinity
    for(const points of panel){
      if(!ray.intersectTriangle(...points,false,hit)||hit.y*side<0)continue
      face=Math.max(face,hit.y*side)
      back=Math.min(back,hit.y*side)
    }
    assert.ok(Math.abs(face-.145)<.003,'铆钉没有落在木盘上')
    assert.ok(back>limit&&back<.113,'转动线卷与木盘内侧没有留够间隙')
  }
})
