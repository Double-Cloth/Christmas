import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, Line3, Matrix4, Quaternion } from 'three'
import { v } from '../src/shared.js'
import { planTree } from '../src/layout.js'
import { growFir } from '../src/branches.js'
import { makeCast } from '../src/cast/index.js'
import { drive, globeLoad, hanger, rigging } from '../src/cast/hoist.js'
import { makeOrnaments } from '../src/ornaments.js'
import { materials } from '../src/materials.js'

const scene=new Group(),plan=planTree()
growFir(plan)
const cast=makeCast(scene,{},plan)
const decor=makeOrnaments(scene,plan,materials())
const {rabbit}=cast.actors
const {rig,bar,yoke,latch,socket,lift,driver,rolls,mounts,stopper}=cast.bench.pulley
const {taut,rise,stop,hook,release}=rigging
const {eyeY,spacing,drum}=hanger
const site=plan.ornaments[0]
const ring=decor.root.children.find(m=>m.isInstancedMesh&&m.geometry.parameters?.radius===.093)
const at=n=>n.getWorldPosition(v())
function run(story) {
  const stage=cast.update({story,time:story,quality:1,aspect:16/9})
  decor.update(story,-1,false,story,stage)
  return stage.rig
}
const p=v(),q=v(),r=v()
const equal=(x,y,error=1e-6)=>assert.ok(Math.abs(x-y)<=error,`${x} 与 ${y} 的差超过 ${error}`)

// 沿图元三角边截取环所在的平面。销钉圆柱只有首尾两圈顶点，单查顶点会漏掉穿过铜耳的中段。
function sections(node) {
  const out=[]
  for(const {geometry}of rig.blocks){
    const {position,bone}=geometry.attributes
    const index=geometry.index.array,seen=new Set()
    for(let i=0;i<index.length;i+=3){
      if(bone.getX(index[i])!==node.userData.bone)continue
      for(let j=0;j<3;j++){
        const a=index[i+j],b=index[i+(j+1)%3]
        const key=Math.min(a,b)*position.count+Math.max(a,b)
        if(seen.has(key))continue
        seen.add(key)
        out.push([v().fromBufferAttribute(position,a),v().fromBufferAttribute(position,b)])
      }
    }
  }
  assert.ok(out.length>100)
  const local=new Matrix4(),matrix=new Matrix4()
  const bones=rig.mat.uniforms.bones.value
  return center=>{
    local.copy(decor.entries[0].pivot.matrixWorld).invert()
    matrix.multiplyMatrices(local,bones[node.userData.bone])
    center.applyMatrix4(local)
    let extent=-1
    for(const [a,b]of out){
      p.copy(a).applyMatrix4(matrix).sub(center)
      q.copy(b).applyMatrix4(matrix).sub(center)
      if(p.z*q.z>0)continue
      p.lerp(q,p.z===q.z?0:p.z/(p.z-q.z))
      extent=Math.max(extent,Math.hypot(p.x,p.y))
    }
    return extent
  }
}

test('活动钩先穿右耳，落枝后闩销穿左耳承重，再退出活动钩',()=>{
  const bolt=sections(latch),carrier=sections(lift)
  const {position}=ring.geometry.attributes
  let bore=Infinity
  for(let i=0;i<position.count;i++){
    p.fromBufferAttribute(position,i)
    if(Math.abs(p.x)<1e-6&&p.y>0)bore=Math.min(bore,p.y*hanger.eyeScale)
  }
  assert.ok(bore>.019&&bore<.021)
  const frame=new Matrix4()
  const centers=()=>[0,1].map(i=>{
    ring.getMatrixAt(i,frame)
    const center=v().setFromMatrixPosition(frame)
    const expected=decor.entries[0].pivot.localToWorld(v(i*spacing,eyeY,0))
    assert.ok(center.distanceTo(expected)<1e-6)
    return center
  })
  const times=[taut,rise,stop,hook,release]
  for(let i=0;i<=176;i++)times.push(45.19+i/60)
  for(let i=0;i<95;i++)times.push(47.512+i/240)
  for(const direction of [1,-1]){
    for(const t of times.sort((a,b)=>(a-b)*direction)){
      const d=run(t)
      const [left,right]=centers()
      const pin=bolt(left),hookTip=carrier(right)
      const height=site.anchor.y-globeLoad(t)
      equal(socket.position.y,height)
      if(t>=hook)equal(d.loop.y,height)
      if(t<rigging.land)assert.equal(pin,-1)
      if(t<45.332||t>=47.866)assert.equal(hookTip,-1)
      assert.ok(pin<=bore+.000001&&hookTip<=bore+.000001,t+' 秒卡住铜耳')
      if(t>=taut&&t<=hook)equal(hookTip,bore,.00004)
      if(t>=hook)equal(pin,bore,.00004)
    }
  }
})

// 沿实际条带的每圈顶点求轴线，避免用驱动函数的结果验证驱动函数本身。
function sampleLine(index) {
  const {cloth,slices,sides}=cast.bench.cords
  const g=cloth.geometry,points=g.attributes.position
  assert.ok(g.drawRange.count<=g.index.count&&(index+1)*slices*sides*6<=g.drawRange.count)
  const offset=index*(slices+1)*sides
  const list=Array.from({length:slices+1},(_,i)=>{
    const pt=v()
    for(let j=0;j<sides;j++)pt.add(q.fromBufferAttribute(points,offset+i*sides+j))
    return pt.multiplyScalar(1/sides)
  })
  let length=0
  for(let i=1;i<list.length;i++)length+=list[i].distanceTo(list[i-1])
  return {length,axis:new Line3(list[0],list.at(-1)),list}
}

test('四只卷筒从切点出绳，按各自绳长转动，停绳回库不跳角',()=>{
  assert.equal(rolls.length,4)
  assert.ok(rig.nodes.length<=48)
  run(43.8)
  const rest=sampleLine(0).length,restLift=sampleLine(3).length
  const rail=sampleLine(2)
  for(const [j,point]of [rail.axis.start,rail.axis.end].entries()){
    const radius=point.clone().sub(at(rolls[2+j]))
    equal(radius.length(),drum)
    equal(radius.dot(rail.axis.delta(q)),0)
  }
  assert.ok(mounts[0].localToWorld(v(-drive.side,-.03,drum-drive.radius)).distanceTo(drive.exit)<1e-7)
  for(const direction of [1,-1])for(let i=0;i<=300;i++){
    const t=43.733+(direction===1?i:300-i)/60
    const d=run(t)
    const slings=[sampleLine(0),sampleLine(1)]
    const load=sampleLine(3)
    for(const [j,line]of slings.entries()){
      equal(line.length,rest+rolls[j].rotation.x*drum)
      if(d)equal(line.length,d.length)
      assert.ok(yoke.localToWorld(v((2*j-1)*(rigging.width*.5-.018),-.03,0)).distanceTo(line.axis.start)<1e-6)
      assert.ok(bar.localToWorld(v((2*j-1)*(rigging.width*.5-.018),.018,0)).distanceTo(line.axis.end)<1e-6)
    }
    for(const wheel of rolls.slice(2))equal(load.length,restLift+wheel.rotation.x*drum)
    assert.ok(lift.localToWorld(v(0,.052,.028)).distanceTo(load.axis.end)<1e-6)
    if(t>=taut&&t<=hook)equal(load.length,load.axis.distance())
    if(t<43.85||t>=48.51)for(const wheel of rolls)equal(wheel.rotation.x,0)
  }
})

// 在腕关节局部空间截取真实掌垫的中线。最接近绳芯的点在三角边中央，单取顶点会漏掉。
function padFront(hand) {
  let front=0
  for(const {geometry}of rabbit.blocks){
    const {position,bone}=geometry.attributes
    const index=geometry.index.array
    for(let i=0;i<index.length;i+=3){
      if(bone.getX(index[i])!==hand.userData.bone)continue
      for(let j=0;j<3;j++){
        p.fromBufferAttribute(position,index[i+j])
        q.fromBufferAttribute(position,index[i+(j+1)%3])
        if((p.y+.023)*(q.y+.023)>0)continue
        if(q.y!==p.y)p.lerp(q,(-.023-p.y)/(q.y-p.y))
        front=Math.max(front,p.z)
      }
    }
  }
  assert.ok(front>.038&&front<.04)
  return front
}

test('雪兔双爪握在同一受力线上，回簧轮跟随短绳，牵绳不穿玻璃',()=>{
  const pads=rabbit.arms.map(arm=>padFront(arm.end))
  for(const direction of [1,-1])for(let i=0;i<=204;i++){
    const t=44.51+(direction===1?i:204-i)/60
    const d=run(t)
    const cord=sampleLine(5)
    const power=t>=45.781&&t<=47.708
    assert.ok(cord.axis.start.distanceTo(drive.exit)<1e-6)
    const segment=new Line3()
    for(let i=1;i<cord.list.length;i++){
      segment.set(cord.list[i-1],cord.list[i])
      const nearest=segment.closestPointToPoint(d.ball,true,r)
      assert.ok(nearest.distanceTo(d.ball)>=site.radius+.0074,t+' 秒兔绳碰到纪念球')
    }
    equal(cord.length,-driver.rotation.x*drive.radius)
    assert.ok(at(stopper).distanceTo(cord.axis.end)<1e-6)
    if(!power)continue
    for(const [j,arm]of rabbit.arms.entries()){
      const pad=arm.end.localToWorld(v(0,-.023,.039))
      const near=cord.axis.closestPointToPoint(pad,true,r)
      equal(pad.distanceTo(near),.0074,.001)
      assert.ok(near.distanceTo(j?d.haul.high:d.haul.low)<.001)
      const surface=arm.end.localToWorld(v(0,-.023,pads[j]))
      const gap=cord.axis.closestPointToPoint(surface,true,q).distanceTo(surface)-.0074
      assert.ok(gap>=0&&gap<.00004,t+' 秒掌垫没有贴紧绳面')
      assert.equal(arm.upper.userData.stretch,1)
    }
  }
})
test('托球换手和拉绳回程的双肘连续弯曲，掌垫离开玻璃后不翻面',()=>{
  const joints=rabbit.arms.flatMap(arm=>[arm.upper,arm.lower,arm.end])
  for(const direction of [1,-1]){
    let prior
    for(let i=0;i<=162;i++){
      const t=45.48+(direction===1?i:162-i)/60
      run(t)
      const current=joints.map(n=>n.getWorldQuaternion(new Quaternion()))
      if(prior)current.forEach((pose,j)=>{
        const degrees=pose.angleTo(prior[j])*180/Math.PI
        assert.ok(degrees<(j%3===2?23:18),t+' 秒第 '+j+' 节翻臂 '+degrees)
      })
      prior=current
      for(const arm of rabbit.arms)assert.equal(arm.upper.userData.stretch,1)
    }
  }
})
