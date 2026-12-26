import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { Group } from 'three'
import { growFir } from '../src/branches.js'
import { makeCast } from '../src/cast/index.js'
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
  const {view,camera}=rig
  const {x,y,z}=camera.position
  near(eyeOf(view).distanceTo(camera.position),0)
  near(view.fov,camera.fov)
  assert.ok(y>terrain(x,z)+.4&&Math.hypot(x,z)>span(y)+.45)
}

test('正面和待机巡游留住老人、鹿与树梢，转至背面仍在雪坡和林线以内',()=>{
  const tree=planTree()
  growFir(tree)
  const cast=makeCast(new Group(),{},tree),rig=makeCamera()
  const p=v(),q=v()
  for(const [w,h,room] of [[320,960,125],[390,844,125],[390,760,125],[280,320,125],[320,320,125],
    [768,1024,78],[769,1000,78],[770,1000,78],[830,1000,78],[960,960,78],[1392,2000,78],[1366,768,78]]){
    rig.resize(w,h,room)
    cast.update({story:null,time:4.681,aspect:w/h,quality:1,seed:7177})
    for(const yaw of [0,-.113,.113]){
      rig.frame(yaw)
      const star=v(0,10,0).project(rig.camera)
      assert.ok(star.y<.969)
      for(const actor of [cast.actors.deer,cast.actors.santa]){
        const mats=actor.mat.uniforms.bones.value
        let gap=1
        for(const {geometry} of actor.blocks){
          const {position,bone}=geometry.attributes
          for(let i=0;i<bone.count;i++){
            p.fromBufferAttribute(position,i).applyMatrix4(mats[bone.getX(i)])
            if(bone.getZ(i))p.lerp(q.fromBufferAttribute(position,i).applyMatrix4(mats[bone.getY(i)]),bone.getZ(i))
            gap=Math.min(gap,(1-Math.abs(p.project(rig.camera).x))*.5)
          }
        }
        assert.ok(gap>(yaw?.007:.012),actor.name+' 在 '+w+'×'+h+' 距边 '+gap*w)
      }
    }
    for(let i=0;i<24;i++){
      rig.frame(i*Math.PI/12,rig.distance*1.37,-.32)
      inspect(rig)
      const {x,z}=rig.camera.position
      assert.ok(Math.hypot(x,z)<26.01)
    }
  }
})

test('矮屏为底栏让位后恢复原仰角，手动拖转、缩放与复位仍可接管',()=>{
  const rig=makeCamera()
  const small=[320,240,121]
  for(const first of [[770,1000,78],[1366,768,78],[390,844,125]])for(const pitch of [-.061,-.047,.217]){
    rig.resize(...first)
    rig.frame(.11,rig.distance,pitch)
    const saved=rig.freeView()
    for(const size of [small,[390,844,125],[769,1000,78],[1366,768,78],first]){
      rig.resize(...size)
      inspect(rig)
    }
    same(rig.freeView(),saved)
    rig.resize(...small)
    rig.drag(.16,.085)
    rig.zoom(.87)
    const manual=rig.freeView()
    rig.resize(...first)
    near(rig.freeView().pitch,manual.pitch)
    near(rig.freeView().yaw,manual.yaw)
    near(rig.state.radius,rig.distance*.87)
    rig.resize(...small)
    same(rig.freeView(),manual)
    rig.reset(1)
    rig.update(.15,1.15,false)
    rig.resize(...first)
    rig.update(2,3.15,false)
    same(rig.view,rig.front())
  }
})

const durationLimit=22
const single=rig=>{
  assert.ok(!rig.view.dissolve&&!rig.alternate,'应始终使用同一摄影机')
  assert.equal(!!rig.camera.view?.enabled,!!rig.view.shift)
}
function atRest(rig,start,hz=60,watch=()=>{}){
  let t=start
  for(let i=1;rig.moving&&i<=durationLimit*hz;i++){
    t=start+i/hz
    const previous=rig.view
    rig.update(1/hz,t)
    single(rig)
    inspect(rig)
    watch(previous,rig.view,t-start)
  }
  assert.ok(!rig.moving,'未在短弧允许的时间内停稳')
  return t
}

test('背向靠近、退出和复位沿同一条短弧，逐帧核对眼位、转向、拾取和安全边界',()=>{
  for(const fps of [30,60,120])for(const size of sizes){
    const rig=makeCamera()
    rig.resize(...size)
    rig.frame(Math.PI)
    const initial=rig.freeView(),eye=rig.camera
    let time=0
    for(const operation of ['靠近','退出','复位']){
      const begin=time
      const entering=operation==='靠近',leaving=operation==='退出'
      if(entering)rig.focus(point,time)
      else if(leaving)rig.leave(time)
      else rig.reset(time)
      const target=entering?-.25:leaving?initial.yaw:0
      const delta=angle(target,rig.view.yaw)
      let total=0
      time=atRest(rig,time,fps,(a,b)=>{
        assert.equal(eye,rig.camera)
        const turn=angle(b.yaw,a.yaw)
        const rate=Math.hypot(turn,b.pitch-a.pitch)*fps*180/Math.PI
        total+=Math.abs(turn)
        assert.ok(rate<12,'单机转向过快 '+rate)
        assert.ok(b.aim.distanceTo(a.aim)*fps<3)
        assert.ok(eyeOf(b).distanceTo(eyeOf(a))*fps<18)
        assert.ok(Math.abs(b.fov-a.fov)*fps<20)
        const pixel=b.aim.clone().project(eye)
        near(pixel.x,0)
        near(pixel.y,0)
      })
      near(total,Math.abs(delta))
      const fastest=Math.abs(delta)*180/Math.PI/12
      assert.ok(time-begin>=fastest&&time-begin<fastest+1.1,'匀速段应直接接入收势，不能空等')
      if(entering){
        near(rig.state.aim.distanceTo(point),0)
        near(rig.state.radius,rig.closeRadius)
      }else if(leaving)same(rig.view,initial)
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

test('短弧两端和侧面来回换屏可逆，拖动与缩放从画面中的机位接手',()=>{
  for(const elapsed of [.27,.44,.47,.66,1.2,1.37,1.42,1.59,4.8,8.3,13.1]){
    const rig=makeCamera()
    rig.resize(1366,768)
    rig.frame(2.706)
    const original=rig.view
    rig.focus(point,0)
    let time=0
    if(elapsed>1){
      time=atRest(rig,0)
      rig.leave(time)
    }
    const t=elapsed+time
    rig.update(1/60,t)
    const before=rig.view
    assert.ok(rig.moving)
    rig.resize(390,844)
    inspect(rig)
    rig.resize(1366,768)
    same(before,rig.view)
    rig.drag(.009,0)
    assert.ok(!rig.moving)
    near(angle(rig.view.yaw,before.yaw),.009)
    near(rig.view.radius,before.radius)
    rig.zoom(.98)
    near(rig.view.radius,before.radius*.98)
    rig.update(.2,t+.2)
    single(rig)
    rig.leave(t+.2)
    atRest(rig,t+.2)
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
  let time=atRest(rig,0)
  for(const [go,goal]of [[rig.leave,previous],[rig.reset,rig.front()]]){
    go(time)
    let i=0
    time=atRest(rig,time,60,(_,__,t)=>{if(++i%7===0)go(time+t)})
    assert.ok(!rig.focused)
    same(rig.view,goal)
  }
  rig.frame(-3.14)
  rig.focus(point,time)
  time=atRest(rig,time)
  rig.leave(time)
  time+=1.4
  rig.update(1.4,time)
  const crossing=rig.view
  rig.reset(time)
  same(crossing,rig.view)
  atRest(rig,time)
  same(rig.view,rig.front())
})

test('出口换向、转入另一次表演及失焦恢复时保留眼位和原来的自由视角',()=>{
  const rig=makeCamera()
  rig.resize(390,844)
  rig.frame(-3.02)
  const entry=rig.view
  rig.focus(point,0)
  rig.update(.46,.46)
  const before=rig.view
  rig.update(0,.46)
  same(rig.view,before)
  single(rig)
  rig.leave(.46)
  rig.update(0,.46)
  same(rig.view,before)
  single(rig)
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
  single(rig)
  rig.frame(0)
  single(rig)
})

test('拖停在推镜中段后反复横竖换屏，保持同一构图，归还原来的远景',()=>{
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
      single(rig)
    }
    rig.leave(time)
    atRest(rig,time)
    same(entry,rig.view)
  }
})

test('减动及中途切换偏好时也沿连续短弧运行，失焦时不补转，松手没有滑行',()=>{
  const rig=makeCamera()
  rig.resize(1366,768)
  rig.frame(Math.PI)
  const entry=rig.view
  rig.focus(point,0)
  rig.update(.83,.83)
  const current=rig.view
  preference.matches=true
  try{
    rig.update(0,.83)
    same(current,rig.view)
    let t=atRest(rig,.83,60,(a,b)=>{
      assert.ok(Math.hypot(angle(a.yaw,b.yaw),a.pitch-b.pitch)*60<Math.PI/15)
    })
    near(rig.state.aim.distanceTo(point),0)
    const kept=rig.view
    rig.release(1,1)
    rig.update(.2,t+.2)
    same(kept,rig.view)
    t+=.2
    rig.leave(t)
    atRest(rig,t,120,(a,b)=>{
      assert.ok(Math.hypot(angle(a.yaw,b.yaw),a.pitch-b.pitch)*120<Math.PI/15)
      assert.ok(eyeOf(a).distanceTo(eyeOf(b))*120<18)
    })
    same(entry,rig.view)
    assert.ok(!rig.focused)
  }finally{preference.matches=false}
})

test('带移轴与滚转的分镜交回手势时保留画面、焦平面和真实拾取射线',()=>{
  for(const size of sizes){
    const rig=makeCamera()
    rig.resize(...size)
    const view={...rig.view,shift:.074,roll:.048,macro:.35,focus:13.405}
    rig.direct(view)
    const before=rig.camera.projectionMatrix.clone()
    const point=v(1.58,2.14,3.07).project(rig.camera)
    const ray=v(.43,-.7,.15).unproject(rig.camera)
    rig.take()
    rig.update(0,0)
    same(view,rig.view)
    near(view.focus,rig.view.focus)
    near(view.macro,rig.view.macro)
    near(view.roll,rig.view.roll)
    near(view.shift,rig.view.shift)
    near(v(.43,-.7,.15).unproject(rig.camera).distanceTo(ray),0)
    near(v(1.58,2.14,3.07).project(rig.camera).distanceTo(point),0)
    before.elements.forEach((n,i)=>near(n,rig.camera.projectionMatrix.elements[i]))
    rig.drag(.013,.015)
    near(rig.view.yaw,view.yaw+.013)
    near(rig.view.shift,view.shift)
    rig.reset(0)
    atRest(rig,0)
    same(rig.view,rig.front())
    assert.ok(!rig.camera.view?.enabled)
  }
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
    const end=atRest(rig,0)
    rig.leave(end)
    atRest(rig,end,60,(last,next,i)=>{
      assert.ok(eyeOf(last).distanceTo(eyeOf(next))*60<24,id+' 在 '+i+' 秒跳位')
    })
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

test('照亮纪念球和展示祝福从最后一段推镜计时，拖停时不再等待整圈路程',()=>{
  const rig=makeCamera()
  rig.resize(1366,768)
  rig.frame(0)
  rig.focus(point,3)
  near(rig.focusAge(3.7),.7)
  rig.frame(Math.PI)
  rig.focus(point,6)
  rig.update(.1,12)
  near(rig.focusAge(12),0)
  rig.focus(point,12)
  const end=atRest(rig,12)
  assert.ok(rig.focusAge(end)>=1.85&&rig.focusAge(end)<1.87)
  rig.leave(end)
  const back=atRest(rig,end)
  near(rig.focusAge(back),0)
  rig.focus(point,back)
  rig.update(1,back+1)
  rig.drag(.04,0)
  near(rig.focusAge(back+1.4),.4)
})

test('极窄画幅与树背外沿镜头的眼距、焦距各自还原，推近时不得越过林线',()=>{
  for(const [width,height] of [[390,844],[320,960]]){
    const rig=makeCamera()
    rig.resize(width,height)
    for(const radius of [25.002105,25.78,25.853,25.994]){
      const pose={...rig.view,radius,focus:radius-.32,aim:v(-.077,4.704,.085),
        yaw:-2.63,pitch:-.037,shift:.027,fov:38.848,macro:.027}
      rig.direct(pose)
      rig.take()
      same(pose,rig.view)
      rig.update(0,0)
      same(pose,rig.view)
      rig.drag(0,0)
      same(pose,rig.view)
    }
    for(const yaw of [-.75,.28]){
      rig.frame(yaw)
      rig.zoom(2)
      const entry=rig.view
      const watch=(a,b)=>{
        assert.ok(Math.hypot(rig.camera.position.x,rig.camera.position.z)<26.01)
        assert.ok(eyeOf(a).distanceTo(eyeOf(b))*60<18)
        assert.ok(Math.abs(a.fov-b.fov)*60<20)
      }
      rig.focus(point,0)
      const end=atRest(rig,0,60,watch)
      rig.leave(end)
      atRest(rig,end,60,watch)
      same(entry,rig.view)
    }
  }
})
