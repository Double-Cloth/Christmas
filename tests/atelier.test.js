import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { group, v } from '../src/shared.js'
import { materials } from '../src/materials.js'
import { performances } from '../src/selection.js'
import { makeCameraGift } from '../src/treasures/camera.js'
import { makeCleats, ballMotion, footMotion } from '../src/treasures/cleats.js'
import { shoeSurface } from '../src/treasures/atelierBoot.js'
import { ballRadius } from '../src/treasures/atelierPitch.js'
import { makeWhale } from '../src/treasures/whale.js'
import { whalePose } from '../src/treasures/atelierCetacean.js'
import { seaMotion } from '../src/treasures/atelierSea.js'

function miniature(slot='red') {
  const scene=new T.Scene(),gifts=group(scene),root=group(gifts),lid=group(gifts,v(0,.515,-.654))
  lid.rotation.x=-.406
  return {scene,gifts,root,lid,slot,width:1,depth:.78,height:.49,seed:479,mats:materials()}
}

function frame(show,action=null,elapsed=0,state={},serial=1,close=0) {
  return {show,action,elapsed,time:show+elapsed,state,serial,close,reduced:false,hover:null}
}

function bounds(root) {
  root.updateMatrixWorld(true)
  const point=v(),box=new T.Box3()
  const matrix=new T.Matrix4(),instance=new T.Matrix4()
  root.traverseVisible(obj=>{
    if(!obj.geometry)return
    const positions=obj.geometry.attributes.position
    for(let i=0;i<(obj.isInstancedMesh?obj.count:1);i++){
      matrix.copy(obj.matrixWorld)
      if(obj.isInstancedMesh){
        obj.getMatrixAt(i,instance)
        matrix.multiply(instance)
      }
      for(let k=0;k<positions.count;k++){
        point.fromBufferAttribute(positions,k).applyMatrix4(matrix)
        box.expandByPoint(point)
      }
    }
  })
  return box
}

test('三款新礼物在最小净空内装箱，开箱、半程退出和重复收纳均无新增物体',()=>{
  const list={camera:makeCameraGift,cleats:makeCleats,whale:makeWhale}
  for(const [id,create] of Object.entries(list)){
    const ctx=miniature()
    const model=create(ctx)
    const {show,core,duration}=performances[id]
    assert.equal(model.primary,core[0])
    for(const action of core)assert.ok(model.targets.some(t=>t.action===action))
    const state={}
    const count=()=>{
      let n=0
      ctx.scene.traverse(()=>n++)
      return n
    }
    const inventory=count()
    const check=()=>{
      const b=bounds(ctx.root)
      const limits=[ctx.width*.5,ctx.height,ctx.depth*.5]
      for(const [j,k] of ['x','y','z'].entries()){
        const range=b.min[k]>=-limits[j]-.00001&&b.max[k]<=(j===1?0:limits[j])+.00001
        assert.ok(range,`${id} ${k} [${b.min[k]}, ${b.max[k]}]`)
      }
    }
    model.update(frame(-.58))
    check()
    for(const t of [.15,.49,.93]){
      for(const f of [frame(show*t),frame(show,core[0],duration*t,state)]){
        for(const c of [0,.62,1]){
          f.close=c
          model.update(f)
          const shot=model.view(f)
          assert.ok([...shot.aim,shot.fov,shot.radius,shot.yaw,shot.pitch].every(Number.isFinite))
        }
        check()
        assert.equal(count(),inventory)
      }
    }
    model.dispose?.()
  }
})

test('鞋面和足弓镜像，支撑脚静止，触球时机、侧旋方向及回球符合左右脚动作',()=>{
  for(const u of [.1,.33,.53,.673,.829,.962]){
    const l=shoeSurface(u,-1,1,.774)
    const r=shoeSurface(u,1,-1,.774)
    r.x*=-1
    assert.ok(l.distanceTo(r)<1e-8)
  }
  for(const side of [-1,1]) {
    const at=t=>ballMotion(side,t)
    const support=footMotion(-side,side,.634)
    for(let i=0;i<21;i++)assert.deepEqual(footMotion(-side,side,.58+i*.106),support)
    assert.ok(at(1.04).point.distanceTo(at(0).point)<1e-8)
    assert.ok(at(1.05).point.y>at(0).point.y)
    assert.ok(at(1.95).point.x*side<-.21)
    assert.ok(at(1.95).spin>2*Math.PI)
    assert.ok(at(3.6).point.distanceTo(at(0).point)<1e-8)
    for(const t of [.655,1,.01+1,1.04,1.068,1.134,1.191,1.277,3.34]){
      for(const foot of [side,-side]){
        const shoe=footMotion(foot,side,t)
        const rotation=new T.Euler(shoe.pitch,shoe.yaw,shoe.roll,'YXZ')
        const point=at(t).point.sub(v(shoe.x,shoe.y+.003,shoe.z))
          .applyQuaternion(new T.Quaternion().setFromEuler(rotation).invert())
        let gap=1
        for(let u=.625;u<=1;u+=.009)for(let a=0;a<=1.572;a+=.064){
          gap=Math.min(gap,point.distanceTo(shoeSurface(u,foot,-foot,a))-ballRadius)
        }
        assert.ok(gap>=-.0008,`碰撞时间 ${t}，脚 ${foot}，最近距离 ${gap}`)
        if(foot===side&&t===1.04)assert.ok(gap<.0012)
      }
    }
  }
})

test('蓝鲸跃起保留蓄势停顿、45 度破浪与 20 度侧滚，头先入水且尾鳍延迟',()=>{
  const at=t=>whalePose(frame(7,'moon',t))
  const surface=t=>seaMotion(frame(7,'moon',t)).level
  const nose=t=>at(t).y+.267*Math.sin(at(t).angle)
  const tail=t=>{
    const p=at(t)
    return p.y-.31*Math.sin(p.angle)+(p.bend+p.tail)*Math.cos(p.angle)
  }
  for(const t of [1.19,1.27,1.36,1.43]){
    assert.ok(at(t).y+.11<surface(t))
    if(t>1.229)assert.equal(seaMotion(frame(7,'moon',t)).quiet,0)
  }
  assert.ok(nose(1.8)>surface(1.8)&&tail(1.8)<surface(1.8))
  assert.ok(Math.abs(at(1.8).angle-Math.PI*.25)<.04)
  assert.ok(tail(2.445)>surface(2.445))
  assert.ok(Math.abs(at(2.74).roll+Math.PI/9)<.007)
  assert.ok(nose(3.535)<surface(3.535)&&tail(3.535)>surface(3.535))
  assert.ok(tail(4.033)<surface(4.033))
  assert.deepEqual(at(5.8),whalePose({...frame(7),time:12.8}))
})

test('键盘探索能区分足球、左右鞋和回看，选项所说的脚与实际射门脚一致',()=>{
  const model=makeCleats(miniature())
  const labels=new Map(model.targets.map(({action,label})=>[action,label]))
  assert.equal(new Set(labels.values()).size,labels.size)
  assert.match(labels.get('kick'),/足球/)
  assert.match(labels.get('replay'),/回看/)
  for(const action of ['kick','left','right']){
    const state={}
    model.onAction(action,state)
    assert.ok(labels.get(action).includes(state.foot===1?'右脚':'左脚'))
  }
})

test('左脚慢回放保留上一脚轨迹、球面相位和支撑点',()=>{
  const model=makeCleats(miniature())
  const state={}
  assert.equal(model.enabled('replay',frame(7.6,null,0,state)),false)
  model.onAction('left',state)
  assert.ok(model.enabled('replay',frame(7.6,null,0,state)))
  const pose=(action,t)=>{
    model.update(frame(7.6,action,t,state))
    const poses=model.targets.map(target=>target.node.getWorldPosition(v()).toArray())
    model.targets[0].node.traverse(obj=>poses.push(obj.quaternion.toArray()))
    return poses
  }
  for(const t of [.033,.67,1.04,1.568,2.047,2.633,3.178,3.588]){
    const first=pose('left',t)
    model.onAction('replay',state)
    assert.deepEqual(pose('replay',t*2),first)
  }
  model.onAction('right',state)
  assert.equal(state.foot,1)
})

test('相机曝光单次读回，归档只保留两张，重开保留成片且取消释放草稿',()=>{
  const ctx=miniature()
  ctx.clearing={value:1}
  let reads=0,renders=0,before=0,after=0
  const screen={}
  let target=screen
  ctx.renderer={
    getRenderTarget(){return target},
    setRenderTarget(t){target=t},
    render(scene,camera){
      assert.equal(scene,ctx.scene)
      assert.equal(ctx.gifts.visible,true)
      assert.equal(ctx.clearing.value,1)
      assert.ok(camera.isPerspectiveCamera)
      assert.equal(camera.aspect,1)
      const lens=ctx.root.getObjectByName('前镜片')
      assert.ok(lens.localToWorld(v(0,0,.071)).distanceTo(camera.position)<1e-8)
      assert.ok(camera.getWorldDirection(v()).distanceTo(lens.getWorldDirection(v()))<1e-8)
      renders++
    },
    readRenderTargetPixels(active,x,y,w,h,bytes){
      assert.equal(target,active)
      assert.equal(w,768)
      assert.equal(w,h)
      assert.equal(bytes.length,4*w*h)
      bytes[0]=++reads
    },
  }
  ctx.beforeCapture=()=>before++
  ctx.afterCapture=()=>after++
  const model=makeCameraGift(ctx)
  const state={}
  const paper=model.targets.find(t=>t.action==='flip').node.parent
  const print=paper.children.find(t=>t.material?.uniforms?.image).material.uniforms
  const at=(serial,t)=>frame(5.6,'shutter',t,state,serial)
  const expose=serial=>{
    model.onAction('shutter',state,serial)
    model.update(at(serial,.599))
    model.capture(at(serial,.6))
    model.capture(at(serial,.76))
    assert.equal(reads,serial)
    assert.equal(renders,serial)
    assert.equal(target,screen)
    assert.equal(ctx.gifts.visible,true)
    assert.equal(ctx.clearing.value,1)
    model.update(at(serial,1.89))
    assert.equal(print.development.value,0)
    model.update(at(serial,3.28))
    assert.ok(print.development.value>0&&print.development.value<1)
    return print.image.value
  }
  const finish=serial=>{
    model.update(at(serial,4.8))
    model.capture(at(serial,4.8))
    assert.equal(reads,serial)
    assert.equal(print.development.value,1)
    assert.ok(model.enabled('flip',at(serial,4.8)))
  }
  let disposed=0
  const watch=texture=>texture.addEventListener('dispose',()=>disposed++)
  watch(expose(1))
  assert.equal(model.enabled('flip',at(1,4.25)),false)
  finish(1)
  model.onAction('flip',state)
  model.update(frame(5.6,'flip',.66,state))
  assert.equal(state.back,true)
  watch(expose(2))
  finish(2)
  assert.ok(model.enabled('previous',at(2,4.8)))
  model.onAction('previous',state)
  model.update(frame(5.6,'previous',.72,state))
  assert.equal(print.image.value.image.data[0],1)
  watch(expose(3))
  finish(3)
  assert.equal(disposed,1)
  watch(expose(4))
  model.update(frame(5.6,'shutter',3.28,state,4,.26))
  assert.equal(disposed,1)
  model.update(frame(5.6,'shutter',3.28,state,4,.36))
  assert.equal(disposed,2)
  model.update(frame(-.44,null,0,state))
  model.update(frame(5.6,null,0,state))
  assert.equal(disposed,2)
  assert.equal(print.image.value.image.data[0],3)
  assert.equal(before,4)
  assert.equal(after,4)
  model.dispose()
  assert.equal(disposed,4)
})

test('相纸从压辊外侧立起，重拍时旧片让出轨道，夹爪随翻面绕下沿转动',()=>{
  const ctx=miniature('green')
  ctx.renderer={getRenderTarget(){},setRenderTarget(){},render(){},readRenderTargetPixels(){}}
  const model=makeCameraGift(ctx),state={}
  const [front,rear]=model.targets.filter(t=>t.surface).map(t=>t.surface)
  const clipper=ctx.root.getObjectByName('出片夹')
  const slot=clipper.parent
  const point=v(),matrix=new T.Matrix4()
  function paper(page){
    matrix.copy(slot.matrixWorld).invert().multiply(page.matrixWorld)
    const box=new T.Box3(),position=page.geometry.attributes.position
    let nearest=Infinity
    for(let i=0;i<position.count;i++){
      point.fromBufferAttribute(position,i).applyMatrix4(matrix)
      nearest=Math.min(nearest,point.z)
      // 取竖起相纸法线的近似方向，把前后两页投影到同一把深度尺。
      point.z+=point.y*.16
      box.expandByPoint(point)
    }
    assert.ok(nearest>.005,'纸边触碰机背')
    return box
  }
  for(const serial of [1,2]){
    model.onAction('shutter',state)
    for(let i=72;i<=576;i++){
      const f=frame(5.6,'shutter',i/120,state,serial)
      model.update(f)
      if(i===72)model.capture(f)
      ctx.root.updateMatrixWorld(true)
      if(!front.parent.parent.visible)continue
      const current=paper(front)
      if(serial===2){
        const stored=paper(rear)
        assert.ok(Math.max(stored.min.x-current.max.x,current.min.z-stored.max.z)>.01,
          `两个纸面在 ${i}/120 秒相交`)
      }
    }
    model.onAction('flip',state)
    for(let i=0;i<=80;i++){
      model.update(frame(5.6,'flip',i/120,state,serial))
      const edge=front.localToWorld(v(.207,-.306,0))
      assert.ok(clipper.getWorldPosition(v()).distanceTo(edge)<1e-7)
    }
  }
  model.dispose()
})

test('两次换片、从正背面连拍与任意时刻收回时，纸面不穿插，合影和夹爪随纸移动',()=>{
  const ctx=miniature('green')
  ctx.renderer={getRenderTarget(){},setRenderTarget(){},render(){},readRenderTargetPixels(){}}
  const camera=makeCameraGift(ctx),state={}
  const pages=camera.targets.filter(t=>t.surface).map(t=>t.surface)
  const clips=['出片夹','旧片夹'].map(name=>ctx.root.getObjectByName(name))
  const slot=clips[0].parent
  const local=new T.Matrix4(),p=v()
  let serial=0,last=new Map()

  function inspect(action,t,close){
    ctx.root.updateMatrixWorld(true)
    const now=new Map(),boxes=[]
    for(const [i,page] of pages.entries()){
      if(!page.parent.parent.visible)continue
      const image=page.material.uniforms.image.value
      const attr=page.geometry.attributes.position
      local.copy(slot.matrixWorld).invert().multiply(page.matrixWorld)
      const box=new T.Box3(),corners=[]
      for(let k=0;k<attr.count;k++){
        p.fromBufferAttribute(attr,k).applyMatrix4(local)
        assert.ok(p.z>.005,'相纸抵住机背')
        if(k===0||k===2||k===attr.count-3||k===attr.count-1)corners.push(p.clone())
        p.z+=p.y*.16
        box.expandByPoint(p)
      }
      boxes.push(box)
      if(close)continue
      if(action!=='shutter'||t>=2){
        const grip=v(.207,-page.parent.position.y,0).applyMatrix4(local)
        const anchor=slot.worldToLocal(clips[i].getWorldPosition(p))
        assert.ok(clips[i].visible&&anchor.distanceTo(grip)<1e-7,'夹子离开纸边')
      }
      // 用曝光得到的纹理身份追踪四角。两只夹子在任何交接帧都不能靠换图代替移动。
      const before=last.get(image)
      if(before)for(const [j,q] of corners.entries())
        assert.ok(q.distanceTo(before[j])<.08,`${action} 第 ${t} 秒成片跳位`)
      assert.ok(!now.has(image))
      now.set(image,corners)
    }
    if(boxes.length===2){
      const [a,b]=boxes
      assert.ok(Math.max(a.min.x-b.max.x,b.min.x-a.max.x,a.min.z-b.max.z,b.min.z-a.max.z)>.01,
        `${action} 第 ${t} 秒收起 ${close} 时相纸交叠`)
    }
    if(close)return
    if(action==='previous'||(serial>=3&&action==='shutter'&&t<.54)){
      assert.equal(now.size,2)
      for(const image of last.keys())assert.ok(now.has(image),'尚在交接的照片突然消失')
    }
    last=now
  }

  for(const action of ['shutter','flip','shutter','previous','flip','previous','shutter','previous','flip','shutter']){
    if(action==='shutter')serial++
    camera.onAction(action,state)
    const duration={shutter:4.8,previous:.72,flip:.66}[action]
    for(let i=0;i<=Math.ceil(duration*120);i++){
      const t=Math.min(duration,i/120),shot=frame(5.6+t,action,t,state,serial)
      camera.update(shot)
      if(action==='shutter'&&i===72){camera.capture(shot);camera.update(shot)}
      inspect(action,t,0)
      if(i%6===0)for(const close of [.084,.157,.216,.286,.326]){
        camera.update({...shot,close})
        inspect(action,t,close)
      }
    }
  }
  camera.dispose()
})

