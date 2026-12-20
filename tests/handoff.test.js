import assert from 'node:assert/strict'
import test from 'node:test'
import { Group, Triangle } from 'three'
import { growFir } from '../src/branches.js'
import { makeCast } from '../src/cast/index.js'
import { socketArm } from '../src/cast/hoist.js'
import { WOOL } from '../src/cast/sculpt.js'
import { snowSampler } from '../src/clearing.js'
import { makeKeepsake } from '../src/keepsake.js'
import { planTree, stringLights } from '../src/layout.js'
import { materials } from '../src/materials.js'
import { makeOrnaments } from '../src/ornaments.js'
import { v } from '../src/shared.js'

const plan=planTree(),tree=growFir(plan)
Object.assign(plan,stringLights(plan,tree.twigs))
const root=new Group(),cast=makeCast(root,{},plan),m=materials()
const decor=makeOrnaments(root,plan,m)
const {pivot}=decor.entries[0]
const {globe,house,snow,update,window}=makeKeepsake(decor.hero,m)
const {rabbit,squirrel,robin}=cast.actors
const {offer,rig}=cast.bench.pulley
const ground=snowSampler()
const center=()=>globe.getWorldPosition(v())
const radius=()=>globe.getWorldScale(v()).x

function show(story,reduced=false) {
  const time=story??0
  const b=cast.update({story,time,eye:v(-2,.9,5),quality:reduced?.7:1,aspect:reduced?390/844:16/9,reduced})
  decor.update(time,-1,reduced,story,b)
  update(story,null,!reduced)
  return b
}

test('开场有家，回忆中的玻璃先空后亮，来回拖过 39.81 和 40 秒都不闪出房屋',()=>{
  const [land,first,second]=globe.children
  const times=[null,0,4.999,5,23.92,33.42,33.61,34.27,39.809,39.81,39.99,40,40.01,41.326,
    42.181,42.19,42.716,42.73,43.73,44.031,44.23,44.26,44.75,44.76,47.62,54,79.99]
  for(const reduced of [false,true])for(const t of [...times,...times.toReversed()]){
    const b=show(t,reduced)
    const home=t==null||t<5
    const at=home?80:t
    assert.equal(pivot.visible,at>33.42,'玻璃球 '+t)
    assert.equal(land.visible,at>42.181,'雪地 '+t)
    assert.equal(house.visible,at>42.716,'小屋 '+t)
    if(at<=42.716){
      // window 是开场种子取光的空坐标组，只有它保留定位。所有实际门窗都要独立复位。
      const visible=house.children.filter(piece=>piece.visible)
      assert.equal(visible.length,1,'空球里仍有旧门窗 '+t)
      assert.equal(visible[0],window)
      assert.equal(window.children.length,0)
    }
    assert.equal(first.visible,at>44.031)
    assert.equal(second.visible,at>44.251)
    assert.equal(snow.visible,!reduced&&at>44.75)
    if(at>=34.27)assert.ok(Math.abs(radius()-.347)<1e-8,'倒拖后球径没有还原 '+t)
    if(at>33.42&&at<47.62)assert.ok(center().distanceTo(b.globe)<1e-8,'球壳偏离支点 '+t)
  }
})

function seatGap() {
  const tri=new Triangle(),q=v(),p=center()
  let gap=Infinity
  for(const {geometry} of rig.blocks){
    const {position,bone,finish}=geometry.attributes
    const ids=geometry.index.array
    for(let i=0;i<ids.length;i+=3){
      if(bone.getX(ids[i])!==offer.cup.userData.bone||finish.getX(ids[i])!==WOOL)continue
      tri.setFromAttributeAndIndices(position,ids[i],ids[i+1],ids[i+2])
      for(const point of [tri.a,tri.b,tri.c])point.applyMatrix4(offer.cup.matrixWorld)
      gap=Math.min(gap,tri.closestPointToPoint(p,q).distanceTo(p)-radius())
    }
  }
  assert.ok(Number.isFinite(gap),'绒圈承重面缺失')
  return gap
}

test('摇臂托住空球，柱塞卸重后才回转，已收回的座圈不露出雪面',()=>{
  let last
  const moments=[33.44,33.74,34.27,36.75,37.92,38.875,39.213,39.45999,39.46,39.81,39.984,39.996,
    40.018,40.088,40.162,40.421,40.797,41.53]
  for(const t of moments){
    const b=show(t)
    const gap=seatGap()
    assert.ok(gap>=-1e-7,'绒圈切入球壳 '+t)
    if(t<=39.984)assert.ok(gap<1e-7,'掌垫合拢前离托 '+t)
    if(t>=40.162)assert.ok(gap>.03,'卸重后未让开 '+t)
    if(t>=34.27&&t<40.81){
      const p=offer.beam.worldToLocal(offer.cup.getWorldPosition(v()))
      assert.ok(Math.hypot(p.x,p.z-socketArm.length)<1e-8)
      assert.ok(p.y-.104>-.041&&p.y-.104<.019&&p.y-.046>.019,'柱塞碰底或脱出 '+t)
    }
    if(t===39.46)assert.ok(center().distanceTo(last)<1e-8,'切给起吊解算时位置跳变')
    if(t>41.5){
      assert.equal(b.offer.stow,1)
      const p=v()
      for(const {geometry} of rig.blocks){
        const {position,bone}=geometry.attributes
        for(let j=0;j<bone.count;j++){
          if(bone.getX(j)<offer.base.userData.bone)continue
          p.fromBufferAttribute(position,j).applyMatrix4(rig.mat.uniforms.bones.value[bone.getX(j)])
          assert.ok(p.y<ground(p.x,p.z),'回收后遗留部件')
        }
      }
    }
    last=center()
  }
})

// 两批几何同查，羽片和脸颊按实际的两关节权重变换。接掌只允许掌面最近点贴近玻璃。
function clearance(actor) {
  const bones=actor.mat.uniforms.bones.value,p=center(),r=radius()
  const palms=actor.arms?.map(arm=>arm.end.userData.bone)??[]
  const q=v(),tmp=v(),dist=[Infinity,Infinity,Infinity]
  for(const {geometry} of actor.blocks){
    const {position,bone}=geometry.attributes
    for(let i=0;i<position.count;i++){
      const a=bone.getX(i),w=bone.getZ(i)
      q.fromBufferAttribute(position,i).applyMatrix4(bones[a])
      if(w)q.lerp(tmp.fromBufferAttribute(position,i).applyMatrix4(bones[bone.getY(i)]),w)
      const j=palms.indexOf(a)+1
      dist[j]=Math.min(dist[j],p.distanceToSquared(q))
    }
  }
  return dist.map(d=>Math.sqrt(d)-r)
}

test('翼尖绕过空球，兔鼻与侧跳双臂不碰壳，四只掌垫在摇臂、悬绳和挂钩交替时贴合',()=>{
  for(const t of [34.296,34.385,34.421,34.468,34.564]){
    show(t)
    assert.ok(Math.min(...clearance(robin))>.1,'鸟翼碰球 '+t)
  }
  for(const hz of [30,60,120])for(const [actor,from,to,hold,release] of [
    [rabbit,39.28,40.119,39.984,45.643],
    [squirrel,41.29,41.537,41.51,47.693],
  ]){
    const times=[hold,hold+.001,44.444,release-.001,release,release+.0003,release+.0045,release+.043]
    for(let i=0;i<=(to-from)*hz;i++)times.push(from+i/hz)
    for(const t of times){
      const b=show(t,hz===60)
      const [body,left,right]=clearance(actor)
      assert.ok(body>.007,'衣饰或五官碰球 '+t)
      assert.ok(Math.min(left,right)>=0,'掌面穿入玻璃 '+t)
      if(t>=hold&&t<=release)assert.ok(Math.max(left,right)<.0001,'承重时离手 '+t)
      for(const arm of actor.arms)assert.equal(arm.upper.userData.stretch,1)
      if(actor===rabbit&&t>=39.706){
        assert.ok(b.rabbitFeet.some(mark=>mark.weight===1))
        for(const {point,weight} of b.rabbitFeet)if(weight===1)
          assert.ok(Math.abs(point.y-ground(point.x,point.z))<.004)
      }
    }
  }
})
