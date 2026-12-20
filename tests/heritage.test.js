import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { trainDistance, makeTrain, railLength, railPoint, trainHead } from '../src/treasures/train.js'
import { gearAngle, dialAngle, makeMusicBox, melody } from '../src/treasures/musicBox.js'
import { letterPose, makeLetter } from '../src/treasures/letter.js'
import { performances } from '../src/selection.js'
import { gifts } from '../src/layout.js'
import { clearances } from '../src/gifts.js'

function sceneFor(make) {
  const root=new T.Group(),lid=new T.Group()
  const item=make({root,lid,width:1,depth:.78,height:.49,seed:0})
  const state={}
  const sample=(opts={})=>{
    const frame={time:0,show:8,close:0,reduced:false,action:null,elapsed:0,serial:1,state,...opts}
    item.update(frame)
    root.updateMatrixWorld(true)
    lid.updateMatrixWorld(true)
    return frame
  }
  const point=action=>item.targets.find(t=>t.action===action).node.getWorldPosition(new T.Vector3())
  const box=()=>{
    const bounds=new T.Box3()
    root.traverseVisible(o=>{
      if(o.isMesh&&!o.material.transparent)bounds.expandByObject(o,true)
    })
    return bounds
  }
  item.onOpen?.(state)
  return {root,item,state,sample,point,box}
}

function near(a,b,tolerance=1e-6){
  assert.ok(Math.abs(a-b)<tolerance,`${a} 与 ${b} 的偏差超过 ${tolerance}`)
}

test('雪兔双脚落在踏台上，踏台翻出和收回时始终避开三种内壁与止口',()=>{
  for(const [i,slot] of ['green','ivory','red'].entries()){
    const {width,depth,height,scale}=clearances(gifts[i])
    const root=new T.Group()
    const item=makeTrain({root,slot,width,depth,height})
    const seat=root.getObjectByName('观车踏台').children[0]
    const p=new T.Vector3()
    const sample=(show,close)=>{
      item.update({show,close,state:{},elapsed:0})
      seat.updateWorldMatrix(true,false)
      const attr=seat.geometry.attributes.position
      for(let j=0;j<attr.count;j++){
        p.fromBufferAttribute(attr,j).applyMatrix4(seat.matrixWorld)
        assert.ok(Math.abs(p.z)<depth*.5&&p.y>=-height)
        if(p.x<-width*.5)assert.ok(p.y>.0015/scale)
      }
    }
    for(let j=0;j<=40;j++)sample(j*.04,0)
    const bounds=new T.Box3().expandByObject(seat,true)
    for(const side of [-1,1]){
      p.set(side*.101,0,.024).applyAxisAngle(new T.Vector3(0,1,0),1.875).divideScalar(scale)
      p.x+=[-gifts[0].w*.5/scale+.008,-.609,-.68][i]
      p.z+=[.246,.16,.09][i]
      assert.ok(p.x>bounds.min.x&&p.x<bounds.max.x&&p.z>bounds.min.z&&p.z<bounds.max.z)
      near(bounds.max.y,.008+.00074/scale,.0015)
    }
    for(let j=0;j<=40;j++)sample(7,j/40)
  }
})

test('轨道真弧长等距，扳杆停拍、发条加速和两圈终点可复现',()=>{
  const step=railLength/600
  for(let i=0;i<600;i++){
    const p=railPoint(i*step)
    near(p.distanceTo(railPoint((i+1)*step)),step,5e-7)
    near(p.distanceTo(railPoint(i*step-railLength)),0)
  }
  const run=(elapsed,state={})=>({action:'engine',show:7,elapsed,state})
  const at=(t,s)=>trainDistance(run(t,s))
  near(at(.91,{pause:true}),at(1.074,{pause:true}))
  assert.ok(at(.91,{pause:true})<at(.91))
  assert.ok(at(2.12,{fast:true})>at(2.12))
  for(const state of [{},{pause:true},{fast:true},{pause:true,fast:true}]){
    let previous=at(0,state)
    for(let i=1;i<=456;i++){
      const value=at(i/60,state)
      assert.ok(value>=previous)
      previous=value
    }
    near(previous-at(0,state),2*railLength)
    near(trainHead(run(0)).distanceTo(trainHead(run(7.6,state))),0)
  }
})

test('八音盒按齿数配比啮合，音筒拨片和外盘共用可重复的绝对时钟',()=>{
  for(let i=0;i<=70;i++){
    const drive=i*.161
    const teeth=[10,24,14]
    const turns=teeth.map((n,j)=>(gearAngle(j,drive)-gearAngle(j,0))*n)
    near(turns[0]+turns[1],0)
    near(turns[1]+turns[2],0)
  }
  near(dialAngle(6)-dialAngle(2),2*Math.PI/3)
  near(dialAngle(8),1.2*Math.PI)
  near(dialAngle(8),dialAngle(79))
  assert.ok(melody.every(([at],i)=>at>0&&at<8&&(!i||at>melody[i-1][0])))
  const {root,item,sample,state,point}=sceneFor(makeMusicBox)
  const reeds=[]
  root.traverse(node=>{
    const p=node.geometry?.attributes.position
    if(p?.usage===T.DynamicDrawUsage)reeds.push(p)
  })
  const keys=[...new Set(melody.map(([,n])=>n))].sort((a,b)=>a-b)
  assert.equal(reeds.length,keys.length)
  sample()
  const neutral=reeds.map(p=>p.array.slice())
  const before=point('lamp')
  item.onAction('wind',state)
  for(const [elapsed,key] of melody){
    sample({action:'wind',elapsed})
    const j=keys.indexOf(key)
    assert.notDeepEqual(reeds[j].array,neutral[j])
  }
  sample({action:'wind',elapsed:8})
  near(point('lamp').distanceTo(before),0)
  const spread=point('figures').x
  sample({action:'figures',elapsed:1.33})
  assert.ok(point('figures').x>spread)
  item.onAction('lamp',state)
  assert.equal(state.lamp,true)
  item.onAction('lamp',state)
  assert.equal(state.lamp,false)
})

test('提灯在演奏前和四格全亮后都能平缓切换明暗，减少动态也有清楚反馈',()=>{
  for(const reduced of [false,true]){
    const {item,state,sample}=sceneFor(makeMusicBox)
    const grip=item.targets.find(t=>t.action==='wind').node
    const level=(action,elapsed)=>{
      sample({action,elapsed,reduced})
      return grip.children[0].material.uniforms.lamps.value.toArray()
    }
    const change=(action,before,up)=>{
      item.onAction(action,state)
      assert.deepEqual(level(action,0),before)
      const mid=level(action,.14),end=level(action,.3)
      for(let i=0;i<4;i++){
        const sign=up?1:-1
        if(before[i]===end[i])near(mid[i],end[i])
        else assert.ok(sign*(mid[i]-before[i])>0&&sign*(end[i]-mid[i])>0)
      }
      return end
    }
    const initial=level(null,0)
    assert.equal(initial.filter(v=>v>.5).length,1)
    const bright=change('lamp',initial,true)
    const dim=change('lamp',bright,false)
    assert.ok(dim.every((v,i)=>v>0&&v<bright[i]*.2))
    assert.deepEqual(change('lamp',dim,true),bright)
    const rest=change('wind',bright,false)
    assert.ok(rest.every(v=>v<.13))
    for(let i=1;i<=4;i++)assert.equal(level('wind',i*2).filter(v=>v>2).length,i)
    const played=level('wind',8)
    const low=change('lamp',played,false)
    assert.ok(low.every((v,i)=>v<played[i]*.2))
    assert.deepEqual(change('lamp',low,true),played)
  }
})

// 钥匙和柄杆已压成一张网格，包含装在最外侧的两颗铜珠。
// 用每个已变换顶点求精确包围盒，各轴或柱面上的正分离量是实体间隙下界。
test('八音盒三种内衬内翻架、上弦、回松和提前收盒的整个钥匙包络有正间隙',t=>{
  const {root,sample,item}=sceneFor(makeMusicBox)
  const grip=item.targets.find(target=>target.action==='wind').node
  const spindle=grip.parent,pivot=spindle.parent,bearing=pivot.parent,base=bearing.parent
  const part=name=>root.getObjectByName(name)
  const foot=part('发条支座'),socket=part('发条轴套'),pawl=part('发条棘爪')
  const rim=part('转盘外缘'),drum=part('音筒与音梳'),velvet=part('丝绒底台')
  const shell=part('穹顶铰座'),wheel=part('发条棘轮')
  const narrow=gifts.map(clearances)
  assert.equal(narrow.length,3)
  const temp=new T.Vector3()
  function vertices(obj,visit) {
    const inverse=base.matrixWorld.clone().invert()
    obj.traverseVisible(node=>{
      if(!node.isMesh)return
      const matrix=inverse.clone().multiply(node.matrixWorld)
      const pos=node.geometry.attributes.position
      const m=new T.Matrix4(),instance=new T.Matrix4()
      for(let i=0;i<(node.isInstancedMesh?node.count:1);i++){
        m.copy(matrix)
        if(node.isInstancedMesh){node.getMatrixAt(i,instance);m.multiply(instance)}
        for(let j=0;j<pos.count;j++)visit(temp.fromBufferAttribute(pos,j).applyMatrix4(m))
      }
    })
  }
  const bound=obj=>{
    const b=new T.Box3()
    vertices(obj,p=>b.expandByPoint(p))
    return b
  }
  const radius=obj=>{
    let r=0
    vertices(obj,p=>{r=Math.max(r,Math.hypot(p.x,p.z))})
    return r
  }
  const gap={}
  let count=0,previous=null
  let show=6.8,elapsed=0,close=0
  const measure=(key,value)=>{
    if(!(value>0))assert.fail(`${key} 余量 ${value}，展示 ${show}，上弦 ${elapsed}，收盒 ${close}`)
    if(!gap[key]||value<gap[key].value)gap[key]={value,show,elapsed,close}
  }
  sample({show})
  const support=bound(foot),axle=bound(socket),latch=bound(pawl)
  const cylinder=bound(drum),rimRadius=radius(rim),coverRadius=radius(shell)
  const body=bound(grip)
  // 正对观众的静止帧，可直接测输出轴方向上的间隙。其余角度随翻架刚性转动。
  measure('轴套',body.min.z-axle.max.z)
  measure('棘爪',body.min.z-latch.max.z)
  assert.ok(body.max.x-body.min.x>.12&&body.max.y-body.min.y>.11)
  assert.ok(item.targets.find(t=>t.action==='wind').radius>=.07)
  let surface=-Infinity,plinth=-Infinity,plinthRadius=0,cornerRadius=0
  vertices(velvet,p=>{
    const r=Math.hypot(p.x,p.z+.049)
    if(r>.333){
      surface=Math.max(surface,p.y)
      if(p.x<-.38&&p.z>.28&&p.y>.015)cornerRadius=Math.max(cornerRadius,Math.hypot(p.x+.412,p.z-.31))
    }else{
      plinth=Math.max(plinth,p.y)
      plinthRadius=Math.max(plinthRadius,r)
    }
  })
  let sole=0
  vertices(foot,p=>{sole=Math.max(sole,Math.hypot(p.x-bearing.position.x,p.z-bearing.position.z))})
  near(support.min.y,.013)
  assert.ok(cornerRadius>.02)
  measure('底座与角星',Math.hypot(bearing.position.x+.412,bearing.position.z-.31)-cornerRadius-sole)
  measure('底座与金边',Math.min(.438+bearing.position.x,.334-bearing.position.z)-sole)
  const pose=new T.Matrix4()
  const points=grip.children[0].geometry.attributes.position
  const envelope=new T.Box3()
  function check(frame){
    sample(frame)
    count++
    show=frame.show
    elapsed=frame.elapsed??0
    close=frame.close??0
    if(previous){
      // 高速区额外加密，保留绝对时间采样，不允许在归位和折叠交界跳角。
      assert.ok(Math.abs(spindle.rotation.z-previous.z)<=Math.PI/90)
      assert.ok(Math.abs(pivot.rotation.x-previous.x)<=Math.PI/90)
    }
    previous={x:pivot.rotation.x,z:spindle.rotation.z}
    if(Math.abs(pivot.rotation.x)>1e-8)near(spindle.rotation.z,0)
    if(close>=.225)near(spindle.rotation.z,0)
    near(spindle.position.x,wheel.position.x)
    near(spindle.position.y,wheel.position.y)
    assert.ok(grip.visible&&spindle.visible&&pivot.visible&&foot.visible&&rim.visible)
    pose.copy(base.matrixWorld).invert().multiply(grip.children[0].matrixWorld)
    envelope.makeEmpty()
    for(let i=0;i<points.count;i++)envelope.expandByPoint(temp.fromBufferAttribute(points,i).applyMatrix4(pose))
    const {min,max}=envelope
    assert.ok(max.x<0&&min.z>0)
    measure('支座',Math.max(min.y-support.max.y,min.z-support.max.z))
    measure('音筒',cylinder.min.x-max.x)
    measure('台面与角饰',min.y-surface)
    measure('升降盘座',Math.max(min.y-plinth,Math.hypot(max.x,min.z+.049)-plinthRadius))
    measure('转盘',Math.hypot(max.x,min.z)-rimRadius)
    measure('弧窗',Math.hypot(max.x,min.z)-coverRadius)
    // 所有盒位沿用同一套机构，差异只有缩放和内壁尺寸。逐帧与各自内口和内底对照。
    for(const [i,{width,height,depth}] of narrow.entries()){
      measure(['绿盒','白盒','红盒'][i],Math.min(width/2+min.x,depth/2-max.z,min.y+base.position.y+height))
    }
    if(close>=.45/.48||show<0)measure('合盖',-max.y-base.position.y)
  }
  const wind=(elapsed,close=0)=>({action:'wind',show:6.8+elapsed,elapsed,close})
  for(let i=-1;i<=816;i++)check({show:i/120})
  for(let i=0;i<=3840;i+=i<360?1:4)check(wind(i/480))
  for(const age of [.096,.227,.362,.463,.59,2,3,4,6,8]){
    previous=null
    for(let i=0;i<=1200;i+=i<600?1:5)check(wind(age,i/1200))
    near(pivot.rotation.x,-Math.PI/2)
  }
  for(const stage of [1.8,3.8,5.53]){
    previous=null
    for(let i=0;i<=1200;i+=i<600?1:5)check({show:stage,close:i/1200})
  }
  t.diagnostic(`共 ${count} 个姿态，局部空间分离下界 `+Object.entries(gap).map(([k,s])=>
    `${k} ${s.value.toFixed(6)}（展示 ${s.show.toFixed(3)}、上弦 ${s.elapsed.toFixed(3)}、收盒 ${s.close.toFixed(3)}）`).join('，'))
})

test('上弦前锁紧翻架，后侧棘爪沿八齿齿面升落，21 次音梳与四灯顺序保留',()=>{
  const {root,sample,item}=sceneFor(makeMusicBox)
  const wheel=root.getObjectByName('发条棘轮'),pawl=root.getObjectByName('发条棘爪')
  const grip=root.getObjectByName('双环钥匙'),spindle=grip.parent
  const sleeve=root.getObjectByName('发条轴套')
  assert.equal(melody.length,21)
  assert.ok(!item.enabled('wind',sample({show:5.53})))
  assert.ok(!item.enabled('wind',sample({show:6.799})))
  assert.ok(item.enabled('wind',sample({show:6.8})))
  assert.ok(!item.enabled('wind',sample({show:6.8,close:.001})))
  const axis=new T.Vector3(),tip=new T.Vector3()
  const ray=new T.Raycaster()
  let low=Infinity,high=-Infinity
  for(let i=0;i<=300;i++){
    const elapsed=i/480
    sample({action:'wind',show:6.8+elapsed,elapsed})
    near(sleeve.rotation.z,0)
    pawl.getWorldPosition(tip)
    wheel.getWorldPosition(axis)
    ray.set(tip.clone().add(new T.Vector3(0,.012,0)),axis.sub(tip).normalize())
    const touch=ray.intersectObject(wheel,true)[0]
    assert.ok(touch)
    near(touch.distance,.012,2e-7)
    low=Math.min(low,tip.y)
    high=Math.max(high,tip.y)
  }
  assert.ok(high-low>.0039&&high-low<.0041)
  for(const [elapsed,angle] of [[.227,-Math.PI/2],[.463,-Math.PI],[7.74,0],[8,0]]){
    sample({action:'wind',elapsed})
    near(spindle.rotation.z,angle)
  }
  const lights=grip.children[0].material.uniforms.lamps.value
  for(let k=1;k<=4;k++){
    sample({action:'wind',elapsed:2*k})
    assert.equal(lights.toArray().filter(n=>n>2).length,k)
  }
})

test('回信按门缝、开门、读信、杯口相遇顺序展开，收纳先关门再折墙',()=>{
  const {item,sample,point,state}=sceneFor(makeLetter)
  const start=sample()
  assert.ok(item.enabled('door',start))
  assert.ok(!item.enabled('cups',start))
  const home=point('door')
  const shot=age=>sample({action:'door',elapsed:age})
  item.onAction('door',state)
  near(letterPose(shot(.61)).open,0)
  const gap=letterPose(shot(.949)).open
  assert.ok(gap>.07&&gap<.129)
  near(letterPose(shot(1.74)).open,1)
  const reading=shot(6.62)
  assert.ok(item.enabled('cups',reading))
  assert.ok(!item.enabled('door',reading))
  assert.ok(point('door').distanceTo(home)>.08)
  const page=item.paper.getWorldPosition(new T.Vector3())
  assert.ok(page.z>.6&&page.y<0)
  assert.ok(item.paperSize[0]>.8&&item.paperSize[1]>.5)
  const cups=sample({action:'cups',elapsed:1.21})
  near(letterPose(cups).blend,1)
  near(item.paper.getWorldPosition(new T.Vector3()).distanceTo(page),0)
  const closed=letterPose({...cups,close:.279})
  near(closed.open,0)
  near(closed.t,7.2)
  near(letterPose({...cups,close:1}).t,0)
})

test('门环两声都敲到铜砧，回弹不入木，提前收盒不重敲',()=>{
  const {item,sample}=sceneFor(makeLetter)
  const pivot=item.targets.find(x=>x.action==='door').node.parent
  const panel=pivot.parent.children.find(n=>n!==pivot).children[0]
  const hammer=pivot.children[0].children[0]
  const axis=new T.Vector3(0,0,-1)
  const ray=new T.Raycaster(new T.Vector3(-.441,.237,.5),axis)
  const surface=ray.intersectObject(new T.Mesh(panel.geometry,panel.material))[0].point
  const matrix=new T.Matrix4(),p=new T.Vector3(),contact=p.clone()
  const vertices=hammer.geometry.attributes.position
  function gap(elapsed,close=0){
    sample({action:'door',elapsed,close})
    matrix.copy(panel.matrixWorld).invert().multiply(hammer.matrixWorld)
    let distance=Infinity
    for(let i=0;i<vertices.count;i++){
      p.fromBufferAttribute(vertices,i)
      if(p.y>-.17)continue
      p.applyMatrix4(matrix)
      const d=p.z-surface.z
      if(d<distance){
        distance=d
        contact.copy(p)
      }
    }
    return distance
  }
  for(const hit of [.281,.587]){
    assert.ok(gap(hit-.001)>.002)
    for(const t of [hit,hit+.8/30]){
      near(gap(t),0,1e-7)
      assert.ok(contact.distanceTo(surface)<.00021)
      near(pivot.parent.rotation.y,0)
    }
    assert.ok(gap(hit+.043)>.003)
  }
  for(let t=0;t<=1.75;t+=1/240)assert.ok(gap(t)>=-1e-7)
  for(const elapsed of [.16,.484,6.6]){
    let last=gap(elapsed)
    if(elapsed<.6)assert.ok(last>.13)
    for(let n=1;n<=80;n++){
      const d=gap(elapsed,n/80)
      assert.ok(d>=-1e-7&&d<=last+1e-7)
      last=d
    }
    near(last,0,1e-7)
  }
})

for(const [id,make] of Object.entries({train:makeTrain,musicBox:makeMusicBox,letter:makeLetter})){
  test(id+' 在最小盒内完整收合，切换姿势、降动态和反复开关无新增节点',()=>{
    const {root,item,sample,state,box}=sceneFor(make)
    const spec=performances[id]
    const sizes=()=>{
      let meshes=0,vertices=0
      root.traverse(o=>{
        if(!o.geometry)return
        meshes++
        vertices+=o.geometry.attributes.position.count
      })
      return {meshes,vertices}
    }
    const initial=sizes()
    assert.equal(item.primary,spec.core[0])
    const closed=new T.Box3(new T.Vector3(-.5,-.49,-.39),new T.Vector3(.5,0,.39))
    sample({show:-1})
    assert.ok(closed.containsBox(box()))
    for(let j=0;j<10;j++){
      const reduced=!!(j%2)
      const show=spec.show*(j<4?j*.291:1)
      item.onOpen(state)
      const action=j<4?null:item.primary
      const elapsed=action?spec.duration*(j-4)/5:0
      if(action)item.onAction(action,state,j)
      for(const close of [0,.224,.579,.83,1]){
        const frame=sample({action,show,elapsed,close,reduced})
        const {aim,radius,pitch,yaw,fov}=item.view(frame)
        assert.ok([...aim,radius,pitch,yaw,fov].every(Number.isFinite))
        root.traverseVisible(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)))
      }
      assert.ok(closed.containsBox(box()),`${id} 第 ${j+1} 次中途收纳超出盒壁`)
      assert.deepEqual(sizes(),initial)
    }
  })
}
