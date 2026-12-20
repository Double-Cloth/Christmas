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
