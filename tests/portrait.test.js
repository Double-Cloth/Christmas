import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { v } from '../src/shared.js'
import { materials } from '../src/materials.js'
import { makeGifts } from '../src/gifts.js'
import { makeContents } from '../src/contents.js'
import { makeCast } from '../src/cast/index.js'
import { makeRound } from '../src/selection.js'
import { planTree } from '../src/layout.js'
import { untying } from '../src/story.js'

function studio() {
  const scene=new T.Scene(),mats=materials(),plan=planTree()
  const clearing={contact(){},value:1}
  const cast=makeCast(scene,mats,plan)
  const gifts=makeGifts(scene,mats,clearing)
  const round=makeRound({pool:['camera'],seed:777},7177)
  const captures=[]
  const renderer={
    getRenderTarget(){return null},
    setRenderTarget(){},
    render(frame,eye){
      assert.equal(frame,scene)
      assert.ok(gifts.packs.visible)
      assert.equal(clearing.value,1)
      captures.push(eye)
    },
    readRenderTargetPixels(sink,x,y,w,h,target){
      assert.equal(w,768)
      assert.equal(h,768)
      target[0]=captures.length
    },
  }
  const contents=makeContents(gifts,{scene,mats,cast,clearing,renderer})
  contents.prepare(round)
  function sample(gift,aspect,time){
    const frame={story:null,time,round,gift,aspect,reduced:false,quality:1}
    gifts.update(frame)
    contents.update(frame)
    cast.update(frame)
    scene.updateMatrixWorld(true)
    contents.expose(gift)
  }
  return {sample,cast,gifts,contents,captures}
}

function checkOptics(pack,gifts,cast,camera) {
  const lens=pack.root.getObjectByName('前镜片')
  const point=lens.localToWorld(v(0,0,.071))
  const axis=lens.getWorldDirection(v())
  const obstacles=[]
  gifts.packs.traverseVisible(o=>{
    if(o.isMesh&&o.material.depthWrite!==false)obstacles.push(o)
  })
  const heads=Object.values(cast.actors).map(a=>a.head.getWorldPosition(v()))
  const center=heads.reduce((s,h)=>s.add(h),v()).divideScalar(5)
  const delta=center.sub(point)
  const error=axis.angleTo(delta)*180/Math.PI
  assert.ok(error<1,`${pack.slot} 五个头部中心偏离光轴 ${error}°`)
  const clear=(d,distance)=>{
    const ray=new T.Raycaster(point.clone().addScaledVector(d,.0005),d,0,distance-.0005)
    const obstacle=ray.intersectObjects(obstacles,false)[0]
    assert.ok(!obstacle,`${pack.slot} 光路在 ${obstacle?.distance} 处受阻`)
  }
  clear(axis,delta.length())
  for(const h of heads)clear(h.clone().sub(point).normalize(),h.distanceTo(point))
  if(!camera)return
  assert.ok(camera.position.distanceTo(point)<1e-8)
  assert.ok(camera.getWorldDirection(v()).distanceTo(axis)<1e-8)
  const inFrame=(p,margin)=>{
    const {x,y,z}=p.project(camera)
    assert.ok(z>-1&&z<1&&Math.max(Math.abs(x),Math.abs(y))<1-margin,
      `${pack.slot} 取景余量不足 ${x}, ${y}, ${z}`)
  }
  inFrame(v(0,10.002,0),.035)
  for(const [id,a] of Object.entries(cast.actors)){
    const p=a.head.getWorldPosition(v())
    inFrame(p.clone(),.12)
    const top={deer:.649,santa:.575,robin:.204,rabbit:.531,squirrel:.36}[id]
    inFrame(p.add(v(0,top,0)),.055)
    inFrame(a.root.getWorldPosition(v()),.03)
  }
}

test('桌面和窄屏的三只相机均从镜片透过盒口瞄准五张脸，重拍和恢复不重复曝光',()=>{
  for(const aspect of [16/9,390/844]){
    const {sample,cast,gifts,contents,captures}=studio()
    for(const [slot,pack] of Object.entries(gifts.boxes)){
      const gift={slot,id:'camera',show:4.1,age:4.1+untying,action:null,elapsed:0,serial:0,close:0,operation:0,state:{}}
      const model=contents.models[slot]
      assert.ok(model.targets.filter(t=>t.action==='shutter').length===2)
      for(const show of [4.1,5.6]){
        Object.assign(gift,{show,age:show+untying})
        sample(gift,aspect,show)
        checkOptics(pack,gifts,cast)
      }
      for(const serial of [1,2]){
        const start=captures.length
        Object.assign(gift,{action:'shutter',serial,operation:serial})
        for(const elapsed of [.599,.6,.796,1.9,4.8]){
          Object.assign(gift,{elapsed,show:5.6+elapsed,age:5.6+untying+elapsed})
          sample(gift,aspect,elapsed+serial*11)
          assert.equal(captures.length,start+Number(elapsed>=.6))
          if(elapsed===.6)checkOptics(pack,gifts,cast,captures.at(-1))
        }
        assert.ok(model.enabled('flip',gift))
        assert.equal(model.enabled('previous',gift),serial===2)
      }
      const paper=model.targets.find(t=>t.action==='flip').node.parent
      const image=paper.children.find(t=>t.material?.uniforms?.image).material.uniforms.image
      const original=image.value
      contents.releaseBuffers()
      sample(gift,aspect,32)
      assert.equal(image.value,original)
      assert.equal(original.image.data[0],captures.length)
    }
    assert.equal(captures.length,6)
  }
})
