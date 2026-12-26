import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { v } from '../src/shared.js'
import { materials } from '../src/materials.js'
import { makeGifts } from '../src/gifts.js'
import { makeContents } from '../src/contents.js'
import { makeCast } from '../src/cast/index.js'
import { makeRound, performances } from '../src/selection.js'
import { planTree } from '../src/layout.js'
import { untying } from '../src/story.js'
import { playSeconds } from '../src/beats.js'
import { eyeOf, giftView } from '../src/cinematography.js'
import { photoLayout } from '../src/treasures/atelierPhoto.js'

function studio() {
  const scene=new T.Scene(),mats=materials(),plan=planTree()
  const clearing={contact(){},value:1}
  const cast=makeCast(scene,mats,plan)
  const gifts=makeGifts(scene,mats,clearing)
  let round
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
  function prepare(slot){
    round=makeRound({fixed:{[slot]:'camera'},seed:777},7177)
    contents.prepare(round)
  }
  function sample(gift,aspect,time){
    const frame={story:null,time,round,gift,aspect,reduced:false,quality:1}
    gifts.update(frame)
    contents.update(frame)
    cast.update(frame)
    scene.updateMatrixWorld(true)
    contents.expose(gift)
  }
  return {prepare,sample,cast,gifts,contents,captures}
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
    const {prepare,sample,cast,gifts,contents,captures}=studio()
    for(const [slot,pack] of Object.entries(gifts.boxes)){
      prepare(slot)
      const gift={slot,id:'camera',show:4.1,age:4.1+untying,action:null,elapsed:0,serial:0,close:0,operation:0,state:{}}
      const model=contents.models[slot]
      assert.ok(model.targets.filter(t=>t.action==='shutter').length===2)
      for(const show of [4.1,5.6,performances.camera.show]){
        Object.assign(gift,{show,age:show+untying})
        sample(gift,aspect,show)
        checkOptics(pack,gifts,cast)
      }
      for(const serial of [1,2]){
        const start=captures.length
        Object.assign(gift,{action:'shutter',serial,operation:serial})
        for(const elapsed of [.599,.6,.796,1.9,4.8]){
          Object.assign(gift,{elapsed,show:performances.camera.show+elapsed,age:untying+performances.camera.show+elapsed})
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

test('三盒合影侧拍保留整只礼盒和五位伙伴，复开出片也不裁鹿尾或猛退机位',()=>{
  const {prepare,sample,cast,gifts,contents}=studio()
  const screens=[[390,844],[768,1024],[1366,768],[1024,768],[568,320],[320,240]]
  const src=v(),other=v(),p=v(),camera=new T.PerspectiveCamera(30,1,.055,178)
  const check=(pack,shot,w,h,where)=>{
    camera.aspect=w/h
    camera.fov=shot.fov
    camera.updateProjectionMatrix()
    camera.position.copy(eyeOf(shot))
    camera.lookAt(shot.aim)
    camera.updateMatrixWorld()
    const matrix=camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse)
    let edge=0,bottom=1
    function addPoint(){
      p.applyMatrix4(matrix)
      edge=Math.max(edge,Math.abs(p.x),Math.abs(p.y))
      bottom=Math.min(bottom,p.y)
    }
    pack.body.traverseVisible(node=>{
      if(!node.isMesh||node.material.depthWrite===false)return
      const {position}=node.geometry.attributes
      for(let i=0;i<position.count;i++){
        p.fromBufferAttribute(position,i).applyMatrix4(node.matrixWorld)
        addPoint()
      }
    })
    if(h<=320)assert.ok((bottom+1)*h*.5>56,where+' 盒底进入按键区')
    // 鹿尾、鸟翼和蓬尾都越过头部包围球，按着色器相同的双骨权重逐点投影。
    for(const actor of Object.values(cast.actors)){
      const joints=actor.mat.uniforms.bones.value
      for(const block of actor.blocks){
        const {position,bone}=block.geometry.attributes
        for(let i=0;i<position.count;i++){
          src.fromBufferAttribute(position,i)
          p.copy(src).applyMatrix4(joints[bone.getX(i)])
          const weight=bone.getZ(i)
          if(weight)p.lerp(other.copy(src).applyMatrix4(joints[bone.getY(i)]),weight)
          addPoint()
        }
      }
    }
    assert.ok(edge<.97,where+' 缺少安全边距 '+edge)
  }
  for(const [slot,pack]of Object.entries(gifts.boxes)){
    prepare(slot)
    const model=contents.models[slot]
    for(const saved of [false,true]){
      const g={slot,id:'camera',state:{},serial:Number(saved),elapsed:0,action:null,close:0,orbit:{x:0,y:0,zoom:1}}
      for(const show of [2.689,3.241,4.47,4.957,5.036]){
        Object.assign(g,{show,age:untying+show})
        sample(g,390/844,playSeconds('gift',g.age))
        assert.equal(g.hasPhoto,saved)
        for(const [w,h]of screens){
          const view=giftView(g,pack,model,null,w/h,false,null,h)
          assert.ok(!view.dissolve)
          check(pack,view,w,h,`${slot} ${w}×${h} ${show} 秒`)
          assert.ok(!giftView(g,pack,model,null,w/h,true,null,h).dissolve)
        }
      }
      // 每秒取 120 个样本。以实际秒计算焦段变化率和移机加速度，始终取观众实际看到的唯一机位。
      const dt=playSeconds('gift',2.347),count=Math.ceil(dt*120),hz=count/dt
      for(const [w,h]of screens){
        let last,velocity
        for(let i=0;i<=count;i++){
          const show=2.689+2.347*i/count
          const frame={...g,show,age:untying+show,portrait:null}
          const view=giftView(frame,pack,model,null,w/h,false,null,h)
          assert.ok(!view.dissolve)
          const shot=view
          if(last){
            const speed=eyeOf(shot).sub(eyeOf(last)).multiplyScalar(hz)
            assert.ok(Math.abs(shot.fov-last.fov)*hz<12,`${slot} ${show} 秒视场变化过快`)
            if(velocity)assert.ok(speed.distanceTo(velocity)*hz<3,`${slot} ${show} 秒移机突跳`)
            velocity=speed
          }
          last=shot
        }
      }
      if(saved)continue
      Object.assign(g,{action:'shutter',operation:1,serial:1})
      for(const elapsed of [.6,4.8]){
        Object.assign(g,{elapsed,show:performances.camera.show+elapsed,age:untying+performances.camera.show+elapsed})
        sample(g,390/844,playSeconds('gift',g.age))
      }
    }
  }
})

test('全角逗号和句号只收右侧空白，九格题字仍在一行内，标点与下一个字间留出墨迹间隔',()=>{
  const measure=(char,size)=>({
    width:size,actualBoundingBoxLeft:-.04*size,
    actualBoundingBoxRight:size*('，。'.includes(char)?.31:.944),
  })
  const sample=photoLayout('这一刻，大家都在。',measure)
  assert.equal(sample.rows.length,1)
  assert.ok(sample.size>=90&&sample.width<810)
  const [row]=sample.rows
  for(let i=1;i<row.length;i++){
    const gap=row[i].x-row[i].metric.actualBoundingBoxLeft-row[i-1].x-row[i-1].metric.actualBoundingBoxRight
    assert.ok(gap>sample.size*.12)
  }
  assert.ok(row[4].x-row[3].x<row[5].x-row[4].x)
})

test('翻面送出题字仍可点快门与旧片，窄屏近看留住墨迹，重拍途中纸角不出画',()=>{
  const {prepare,sample,gifts,contents}=studio()
  const camera=new T.PerspectiveCamera(30,1,.055,178),ray=new T.Raycaster()
  const screens=[[320,568],[390,844],[768,1024],[1280,1170],[1024,768],[1366,768]]
  for(const [slot,pack] of Object.entries(gifts.boxes)){
    prepare(slot)
    const model=contents.models[slot]
    const gift={slot,id:'camera',state:{},close:0,operation:0,serial:0}
    const [front,rear]=model.targets.filter(t=>t.surface).map(t=>t.surface)
    const shutter=model.targets.find(t=>t.action==='shutter').node
    const corner=model.targets.find(t=>t.action==='previous').node
    function shoot(t){
      Object.assign(gift,{elapsed:t,show:performances.camera.show+t,age:untying+performances.camera.show+t})
      sample(gift,1.33,t)
    }
    for(const action of ['shutter','flip','shutter','flip','previous','flip','shutter']){
      gift.action=action
      gift.operation++
      const shooting=action==='shutter'
      if(shooting)gift.serial++
      for(const elapsed of shooting?[.175,.434,.6,4.8]:action==='previous'?[.31,.72]:[.34,.66]){
        shoot(elapsed)
        const pages=rear.parent.parent.visible?[front,rear]:[front]
        for(const [w,h]of screens)for(const reduced of [false,true]){
          const sampleView=zoom=>{
            const g={...gift,orbit:{x:0,y:0,zoom}}
            const view=giftView(g,pack,model,null,w/h,reduced)
            camera.aspect=w/h
            camera.fov=view.fov
            camera.updateProjectionMatrix()
            camera.position.copy(eyeOf(view))
            camera.lookAt(view.aim)
            camera.updateMatrixWorld()
            return view
          }
          sampleView(1)
          for(const page of pages){
            if(!page.parent.parent.visible)continue
            const attr=page.geometry.attributes.position
            for(const i of [0,2,attr.count-3,attr.count-1]){
              const p=page.localToWorld(v().fromBufferAttribute(attr,i)).project(camera)
              assert.ok(Math.max(Math.abs(p.x),Math.abs(p.y))<.97,`${slot} ${action} ${elapsed} 纸角越界`)
            }
          }
          if(action!=='flip'||elapsed!==.66)continue
          // 以真实纸面射线检查。题字居中时快门在左边，另一张纸的右上角仍能直接命中。
          for(const node of [shutter,front,...(pages.length===2?[corner]:[])]){
            const d=node.getWorldPosition(v()).sub(camera.position)
            ray.set(camera.position,d.clone().normalize())
            const hit=ray.intersectObjects(pages,false)[0]
            if(node===shutter)assert.ok(!hit||hit.distance>d.length(),'相纸遮住快门')
            else assert.equal(hit?.object,node===front?front:rear)
          }
          const edge=x=>front.localToWorld(v(x,0,0)).project(camera).x
          if(w===320)assert.ok(Math.abs(edge(.2665)-edge(-.2665))*.5>(reduced?.36:.56))
          for(const zoom of [1,.654]){
            const lens=sampleView(zoom)
            const z=-front.getWorldPosition(v()).applyMatrix4(camera.matrixWorldInverse).z
            assert.ok(Math.abs(1-lens.focus/z)<.165,'题字离开清晰景深')
          }
          for(const x of [-.218,.218])for(const y of [-.12,.146]){
            const p=front.localToWorld(v(x,y,0)).project(camera)
            assert.ok(Math.max(Math.abs(p.x),Math.abs(p.y))<.97,'放大后墨迹被截断')
          }
        }
      }
    }
  }
})
