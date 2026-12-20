import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { makeCamera } from '../src/camera.js'
import { actorView, eyeOf } from '../src/cinematography.js'
import { stage } from '../src/cast/staging.js'
import { terrain } from '../src/clearing.js'
import { planTree, span } from '../src/layout.js'
import { v } from '../src/shared.js'

const preference={matches:false}
globalThis.matchMedia=()=>preference
after(()=>{delete globalThis.matchMedia})
const plan=planTree(),point=plan.ornaments[0].point
const sizes=[[1366,768],[390,844],[320,960],[568,320],[768,1024]]
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,`${a} 与 ${b} 不相邻`)
const angle=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b))
function same(a,b){
  near(eyeOf(a).distanceTo(eyeOf(b)),0)
  near(a.aim.distanceTo(b.aim),0)
  near(angle(a.yaw,b.yaw),0)
  near(a.pitch,b.pitch)
  near(a.fov,b.fov)
}
function inspect(rig){
  const {dissolve}=rig.view
  const views=[[rig.view,rig.camera,1-(dissolve?.weight??0)]]
  if(dissolve){
    assert.ok(dissolve.weight>0&&dissolve.weight<=.5)
    assert.ok(!dissolve.view.dissolve)
    views.push([dissolve.view,rig.alternate,dissolve.weight])
  }
  for(const [view,camera] of views){
    const {x,y,z}=camera.position
    near(eyeOf(view).distanceTo(camera.position),0)
    near(view.fov,camera.fov)
    near(camera.aspect,rig.camera.aspect)
    assert.ok(y>terrain(x,z)+.4&&Math.hypot(x,z)>span(y)+.45)
  }
  return views
}

test('背向靠近、退出和复位在远景叠化，每路镜头短弧连续，主机始终用于点选',()=>{
  for(const fps of [30,60,120])for(const size of sizes){
    const rig=makeCamera()
    rig.resize(...size)
    rig.frame(Math.PI)
    const initial=rig.freeView()
    let time=0
    for(const start of [()=>rig.focus(point,time),()=>rig.leave(time),()=>rig.reset(time)]){
      start()
      const begin=time
      let previous=inspect(rig),dual=0
      // 从背面切至正面时两台机位会交换主副次序，按原来的半球核对各自轨迹。
      for(let i=0;i<fps*2&&rig.moving;i++){
        time+=1/fps
        rig.update(1/fps,time)
        const views=inspect(rig)
        if(views.length===2)dual++
        for(const [view,,weight] of views){
          const last=previous.find(([a])=>Math.cos(a.yaw)*Math.cos(view.yaw)>0)
          assert.ok(Math.abs(weight-(last?.[2]??0))*fps<3.1)
          if(!last)continue
          const a=last[0]
          const rate=Math.hypot(angle(view.yaw,a.yaw),view.pitch-a.pitch)*fps*180/Math.PI
          assert.ok(rate<12,`同一机位转向过快 ${rate}`)
          assert.ok(view.aim.distanceTo(a.aim)*fps<3)
          assert.ok(eyeOf(view).distanceTo(eyeOf(a))*fps<18)
        }
        previous=views
      }
      assert.ok(!rig.moving&&!rig.view.dissolve)
      assert.ok(time-begin>=1.6&&time-begin<1.9&&dual/fps>.48)
      if(begin===0){
        near(rig.state.aim.distanceTo(point),0)
        near(rig.state.radius,rig.closeRadius)
      }else if(begin<2)same(rig.view,initial)
      else same(rig.view,rig.front())
    }
  }
})

test('正侧面保留实际推镜，短途复位和反复点按不重置进度',()=>{
  for(const yaw of [-.46,0,.28]){
    const rig=makeCamera()
    rig.resize(1366,768)
    rig.frame(yaw)
    const entry=rig.freeView()
    rig.focus(point,0)
    let previous=entry
    for(let i=1;i<=112;i++){
      if(i%4===0)rig.focus(point,i/60)
      rig.update(1/60,i/60)
      assert.ok(!rig.view.dissolve)
      assert.ok(rig.view.radius<=previous.radius)
      assert.ok(Math.hypot(angle(rig.view.yaw,previous.yaw),rig.view.pitch-previous.pitch)*60<.49)
      previous=rig.view
    }
    assert.ok(rig.focused&&!rig.moving)
    near(rig.state.radius,rig.closeRadius)
    rig.focus(point,2)
    assert.ok(!rig.moving)
    rig.leave(2.1)
    rig.update(1.9,4)
    same(rig.view,entry)
  }
  // 此处专测不超过 17° 的短距离复位。上面的 -.46 离纪念球很近，离树正面却有 26°。
  for(const yaw of [-.296,0,.28]){
    const rig=makeCamera()
    rig.resize(1366,768)
    rig.frame(yaw)
    rig.reset(4)
    if(!yaw)assert.ok(!rig.moving)
    rig.update(.83,4.83)
    assert.ok(!rig.focused&&!rig.moving)
    same(rig.view,rig.front())
  }
})

test('双机任一侧换屏可逆，拖动和缩放从所见的主机接手，弱画面继续淡出',()=>{
  for(const elapsed of [.27,.44,.47,.66,1.2,1.37,1.42,1.59]){
    const rig=makeCamera()
    rig.resize(1366,768)
    rig.frame(2.706)
    const original=rig.view
    rig.focus(point,0)
    if(elapsed>1){
      rig.update(2,2)
      rig.leave(2)
    }
    const t=elapsed+(elapsed>1?2:0)
    rig.update(1/60,t)
    const before=rig.view
    assert.ok(before.dissolve)
    rig.resize(390,844)
    inspect(rig)
    rig.resize(1366,768)
    same(before,rig.view)
    same(before.dissolve.view,rig.view.dissolve.view)
    rig.drag(.009,0)
    assert.ok(!rig.moving)
    near(angle(rig.view.yaw,before.yaw),.009)
    near(rig.view.radius,before.radius)
    near(rig.view.dissolve.weight,before.dissolve.weight)
    rig.zoom(.98)
    near(rig.view.radius,before.radius*.98)
    rig.update(.2,t+.2)
    assert.ok(!rig.view.dissolve)
    rig.leave(t+.2)
    rig.update(2,t+2.2)
    same(original,rig.view)
    assert.ok(!rig.focused)
  }
})

test('连续返回保留树背机位，连续复位保留正面目标，返回途中仍能改为复位',()=>{
  const rig=makeCamera()
  rig.resize(390,844)
  rig.frame(-3.14)
  const previous=rig.view
  rig.focus(point,0)
  rig.update(2,2)
  for(const [start,go,goal] of [[2,rig.leave,previous],[4,rig.reset,rig.front()]]){
    go(start)
    for(let i=1;i<=114;i++){
      if(i%7===0)go(start+i/60)
      rig.update(1/60,start+i/60)
    }
    assert.ok(!rig.moving&&!rig.view.dissolve&&!rig.focused)
    same(rig.view,goal)
  }
  rig.frame(-3.14)
  rig.focus(point,6)
  rig.update(2,8)
  rig.leave(8)
  rig.update(1.4,9.4)
  const crossing=rig.view
  rig.reset(9.4)
  same(crossing,rig.view)
  near(crossing.dissolve.weight,rig.view.dissolve.weight)
  rig.update(2,11.4)
  same(rig.view,rig.front())
})

test('出口换向、转入另一次表演及失焦恢复不遗留第三台摄影机',()=>{
  const rig=makeCamera()
  rig.resize(390,844)
  rig.frame(-3.02)
  const entry=rig.view
  rig.focus(point,0)
  rig.update(.46,.46)
  const before=rig.view
  rig.update(0,.46)
  same(rig.view,before)
  same(rig.view.dissolve.view,before.dissolve.view)
  rig.leave(.46)
  rig.update(0,.46)
  same(rig.view,before)
  near(rig.view.dissolve.weight,before.dissolve.weight)
  rig.update(.08,.54)
  inspect(rig)
  rig.focus(point,.54)
  rig.update(.3,.84)
  const actual=rig.view
  const handover=rig.depart()
  assert.ok(!handover.dissolve&&!rig.moving&&!rig.focused)
  same(actual,handover)
  same(entry,rig.freeView())
  rig.direct({...handover,aim:v(-1,3,2)})
  assert.ok(!rig.view.dissolve)
  rig.frame(0)
  assert.ok(!rig.view.dissolve)
})

test('拖停在推镜中段后反复横竖换屏，主机和余影保持同一构图，归还原来的远景',()=>{
  for(const time of [.36,.48,.92,1.24]){
    const rig=makeCamera()
    rig.resize(1366,768)
    rig.frame(2.8)
    const entry=rig.view
    rig.focus(point,0)
    rig.update(time,time)
    rig.drag(.01,-.01)
    const held=rig.view
    for(let i=0;i<5;i++){
      rig.resize(390,844)
      inspect(rig)
      rig.resize(1366,768)
      same(held,rig.view)
      if(held.dissolve)same(held.dissolve.view,rig.view.dissolve.view)
    }
    rig.leave(time)
    rig.update(2,time+2)
    same(entry,rig.view)
  }
})

test('减少动态只在两台静态机位间柔和交接，中途切换偏好不瞬移',()=>{
  const rig=makeCamera()
  rig.resize(1366,768)
  rig.frame(Math.PI)
  rig.focus(point,0)
  rig.update(.83,.83)
  const current=rig.view
  preference.matches=true
  try{
    rig.update(.01,.84)
    same(current,rig.view)
    rig.update(.1,.94)
    same(current,rig.view)
    const next=rig.view.dissolve.view
    rig.update(.12,1.06)
    same(next,rig.view)
    same(current,rig.view.dissolve.view)
    rig.update(.14,1.2)
    assert.ok(!rig.moving&&!rig.view.dissolve)
    rig.leave(1.2)
    rig.update(.12,1.32)
    same(next,rig.view)
    const back=rig.view.dissolve.view
    rig.update(.24,1.56)
    same(back,rig.view)
    assert.ok(!rig.moving&&!rig.focused)
  }finally{preference.matches=false}
})

test('从角色近景转到背面看纪念球，回程末帧不跳位，树冠和地面的余量全程保留',()=>{
  for(const [id,variant,t,turn] of [
    ['robin',0,3.45,2.48],['deer',0,1.5,-1.53],['deer',1,2.5,-1.53],
    ['santa',2,3.1,2.48],['squirrel',1,2.1,.86],['rabbit',0,1.5,.86],
  ])for(const [w,h]of sizes){
    const rig=makeCamera()
    rig.resize(w,h)
    rig.frame(Math.PI)
    const action={id,t,variant,box:'ivory'}
    const aspect=w/h
    const pose=actorView(action,stage(plan,{action,story:null,aspect}),rig.view,aspect)
    rig.direct(pose)
    rig.take()
    rig.drag(turn,0)
    const from=rig.view
    rig.focus(point,0)
    for(let i=1;i<=120;i++){
      rig.update(1/60,i/60)
      inspect(rig)
    }
    rig.leave(2)
    let last=rig.view
    for(let i=1;i<=120;i++){
      rig.update(1/60,2+i/60)
      inspect(rig)
      const next=rig.view
      if(!last.dissolve&&!next.dissolve){
        assert.ok(eyeOf(last).distanceTo(eyeOf(next))*60<24,`${id} 在 ${i}/60 秒跳位`)
      }
      last=next
    }
    same(rig.view,from)
    assert.ok(!rig.focused&&!rig.moving)
  }
})

test('窄屏鸟近景与纪念球之间即使距离相近也要给焦段转换留足时间',()=>{
  const rig=makeCamera()
  rig.resize(320,960)
  const aspect=1/3,action={id:'robin',variant:0,t:2.875}
  rig.direct(actorView(action,stage(plan,{action,story:null,aspect}),rig.view,aspect))
  rig.take()
  const original=rig.view
  for(const [start,go]of [[0,()=>rig.focus(point,0)],[2,()=>rig.leave(2)]]){
    go()
    let last=rig.view
    for(let i=1;i<=120;i++){
      rig.update(1/60,start+i/60)
      assert.ok(Math.abs(rig.view.fov-last.fov)*60<20)
      last=rig.view
    }
    assert.ok(!rig.moving)
  }
  same(rig.view,original)
})
