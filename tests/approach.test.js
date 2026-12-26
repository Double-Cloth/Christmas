import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { makeCamera } from '../src/camera.js'
import { actorView, approachView, entryTime, eyeOf } from '../src/cinematography.js'
import { stage } from '../src/cast/staging.js'
import { terrain } from '../src/clearing.js'
import { planTree, span } from '../src/layout.js'
import { characterDuration } from '../src/story.js'

const pref={matches:false}
globalThis.matchMedia=()=>pref
after(()=>{delete globalThis.matchMedia})
const plan=planTree()
function inspect(w,h,room,reduced){
  pref.matches=reduced
  const rig=makeCamera()
  rig.resize(w,h,room)
  const aspect=w/h
  function actor(id,f=0,variant=0){
    const action={id,t:0,box:'red',variant}
    action.t=characterDuration(action)*f
    const work=stage(plan,{action,story:null,time:action.t,aspect,reduced})
    return actorView(action,work,rig.view,aspect,reduced,rig.front(),h,room,f===1?0:1)
  }
  function pass(a,b,hz){
    const duration=entryTime(a,b,reduced)
    if(!duration){assert.deepEqual(a,b);return}
    const count=Math.ceil(hz*duration)
    let prev=a
    for(let i=0;i<=count;i++){
      const frame=approachView(a,b,i/count)
      if(!i)assert.deepEqual(frame,a)
      if(i===count)assert.deepEqual(frame,b)
      assert.ok(!frame.dissolve)
      const {x,y,z}=eyeOf(frame)
      assert.ok(y>terrain(x,z)+.4)
      assert.ok(Math.hypot(x,z)>span(y)+.45)
      assert.ok(Math.hypot(x,z)<26.01)
      const delta=frame.yaw-prev.yaw
      const yaw=Math.atan2(Math.sin(delta),Math.cos(delta))
      assert.ok(Math.hypot(yaw,frame.pitch-prev.pitch)*hz*180/Math.PI<20)
      assert.ok(frame.aim.distanceTo(prev.aim)*hz<3.85)
      assert.ok(Math.abs(frame.radius-prev.radius)*hz<9.8)
      assert.ok(Math.abs(Math.log(frame.radius/prev.radius))*hz<1.94)
      assert.ok(Math.abs(frame.fov-prev.fov)*hz<28)
      rig.direct(frame)
      rig.take()
      rig.update(0,0,false)
      rig.drag(0,0)
      assert.ok(eyeOf(frame).distanceTo(rig.camera.position)<1e-6)
      assert.ok(Math.abs(frame.fov-rig.camera.fov)<1e-6)
      prev=frame
    }
  }
  return {rig,actor,pass}
}

test('从树背近景跨到伙伴与礼物，转身和退回时都可从当前眼位继续拖动',()=>{
  for(const reduced of [false,true])for(const [w,h,room]of [[320,960,125],[320,240,69],[390,844,125],[1366,768,78]]){
    const {rig,actor,pass}=inspect(w,h,room,reduced)
    for(const tilt of [-.92,.016,.88]){
      rig.frame(-2.61)
      rig.zoom(.08,.97)
      rig.drag(0,tilt)
      const entry=rig.view
      pass(entry,actor('rabbit'),60)
      pass(actor('rabbit',1),entry,60)
      pass(entry,rig.front(),60)
      pass(rig.front(),entry,60)
    }
    rig.frame(0)
    rig.focus(plan.ornaments[0].point,0)
    rig.update(2,2,false)
    rig.drag(-.86,-.8)
    rig.zoom(.1)
    const close=rig.view
    pass(close,actor('santa',0,2),120)
    pass(actor('santa',1,2),close,120)
  }
})

test('换屏时在下一帧之前拾取或接手，仍沿用屏幕上的眼位与焦距',()=>{
  for(const reduced of [false,true]){
    const {rig,actor}=inspect(1366,768,78,reduced)
    rig.frame(-2.61)
    rig.zoom(.08,.97)
    rig.drag(0,.016)
    const a=rig.view,b=actor('rabbit')
    for(const f of [0,.036,.46,.97,1])for(const [w,h,room]of [[390,844,125],[1366,768,78],[320,960,125],[568,320,77]]){
      const frame=approachView(a,b,f)
      rig.direct(frame)
      const eye=rig.camera.position.clone(),look=rig.camera.quaternion.clone()
      rig.resize(w,h,room)
      assert.equal(rig.camera.aspect,w/h)
      assert.deepEqual(rig.view,frame)
      assert.ok(eye.distanceTo(rig.camera.position)<1e-6)
      assert.ok(look.angleTo(rig.camera.quaternion)<1e-6)
      rig.take()
      rig.drag(0,0)
      assert.ok(eye.distanceTo(rig.camera.position)<1e-6)
      assert.ok(Math.abs(frame.fov-rig.camera.fov)<1e-6)
    }
  }
})

test('雪兔转松鼠、鹿背到开盒和近处环视，检查中途退让与侧面转向的真实落点',()=>{
  for(const [w,h,room]of [[568,320,77],[320,240,69],[1366,768,78]]){
    const {rig,actor,pass}=inspect(w,h,room,false)
    for(const [id,f,turn,pitch,zoom,at]of [
      ['rabbit',.67,-2.57,-.04,1,.5],['deer',.19,-2.94142,-.15272,.056,.069],
      ['deer',.87,3.21497,.96556,.203,.126],['santa',.87,-.22682,.86576,.068,.606],
    ]){
      rig.direct(actor(id,f))
      rig.take()
      rig.drag(turn,pitch)
      rig.zoom(zoom,at)
      const entry=rig.view
      pass(entry,actor('squirrel'),120)
      pass(actor('squirrel',1),entry,120)
      pass(entry,actor('rabbit',0,1),120)
      pass(entry,rig.front(),120)
    }
  }
})
