import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { Group } from 'three'
import { makeCamera } from '../src/camera.js'
import { actorView, approachView, endingView, entryTime, storyEntry, eyeOf, giftView, storyView, veilAt, wishView } from '../src/cinematography.js'
import { growFir, trunkHeight, trunkPoint, trunkTime } from '../src/branches.js'
import { gifts, planTree, stringLights } from '../src/layout.js'
import { along, blocking } from '../src/cast/blocking.js'
import { rigging } from '../src/cast/hoist.js'
import { stage } from '../src/cast/staging.js'
import { makeCast } from '../src/cast/index.js'
import { v, wishLanding } from '../src/shared.js'
import { makePaths, starTips } from '../src/magic.js'
import { terrain } from '../src/clearing.js'
import { windPhase } from '../src/snow.js'
import { homeBeat, wishBeat, ascentProgress, playSeconds } from '../src/beats.js'
import { actors, makeStory, untying } from '../src/story.js'
import { giftIds, slots } from '../src/selection.js'
import { makeGifts } from '../src/gifts.js'
import { materials } from '../src/materials.js'
import { makeContents } from '../src/contents.js'

globalThis.matchMedia=()=>({matches:false})
after(()=>{delete globalThis.matchMedia})

const storySizes=[
  [1366,768,78],[390,844,149],[568,320,77],[320,960,125],[768,1024,78],[1920,1080,78],
  [740,500,125],[375,550,133],[1024,768,78],[720,720,125],[844,390,77],[384,640,127],
]
const sizes=[[1920,1080],[390,844],[320,960],[812,375]]
const near=(a,b,eps=1e-5)=>assert(Math.abs(a-b)<eps,`${a} 与 ${b} 之差应小于 ${eps}`)
function verify(view){
  const eye=eyeOf(view)
  assert([view.radius,view.focus,view.fov,view.yaw,view.pitch,...eye,...view.aim].every(Number.isFinite))
  assert(eye.y>.39&&view.radius>0&&view.focus>.05&&view.fov>0&&view.fov<146)
}

test('归家跟随实体星光到门口，全程单机，开门停稳后沿视线退到可操控的全景',()=>{
  const b=homeBeat,rig=makeCamera(),globe=v(-1.49,3,2.39)
  for(const [w,h,room]of storySizes)for(const reduced of [false,true]){
    rig.resize(w,h,room)
    const front=rig.front()
    const sample=t=>endingView(t,front,front,w/h,globe,reduced)
    assert.deepEqual(sample(0),front)
    let prev=front
    const close=sample(b.open)
    for(let i=1;i<=b.end*120;i++){
      const t=i/120,view=sample(t)
      verify(view)
      assert.ok(!view.dissolve&&!view.roll)
      assert.ok(Math.hypot(view.pitch-prev.pitch,view.yaw-prev.yaw)*120<.444,'转向突变 '+t)
      assert.ok(view.aim.distanceTo(prev.aim)*120<3.8,'焦点突变 '+t)
      assert.ok(Math.abs(view.fov-prev.fov)*120<28,'视场突变 '+t)
      assert.ok(Math.abs(Math.log(view.radius/prev.radius))*120<2.72,'推拉突变 '+t)
      if(t>=b.open&&t<=b.return)assert.deepEqual(view,close)
      if(t>b.return)assert.ok(view.radius>=prev.radius)
      prev=view
    }
    assert.deepEqual(prev,front)
  }
})
test('生长逆函数、树梢与积雪的绝对时序，父枝在承重前长到连接处',()=>{
  for(const [h,at] of [[.4,11],[1.8,14],[5.5,18],[8.4,20.76]])near(trunkTime(h),at)
  const plan=planTree(),{wood,twigs,snow}=growFir(plan)
  assert(wood.length>1000&&twigs.length>10000&&snow.length>1000)
  const linked=new Map(wood.map(b=>[b.b,b]))
  let count=0
  for(const piece of [...wood,...twigs,...snow]) {
    assert(piece.begin>9.9&&piece.end>piece.begin&&piece.end<24)
    const branch=linked.get(piece.a)
    if(branch&&branch.layer===piece.layer){
      count++
      assert(branch.end<=piece.begin+1e-5)
    }
  }
  assert(count>500)
  assert(snow.every(bank=>bank.begin>18))
})

test('横竖四档、两侧和背面入镜。九幕定位可逆，单镜头连续抵达终点全景',()=>{
  const rig=makeCamera()
  for(const [w,h] of sizes) {
    rig.resize(w,h)
    for(const angle of [0,1.33,Math.PI,-1.227]){
      rig.frame(angle)
      const base=rig.freeView(),front=rig.front()
      const view=t=>storyView(t,base,front,w/h)
      const a=view(41.747)
      for(let i=0;i<=80*24;i++)verify(view(i/24))
      assert.deepEqual(view(41.747),a)
      assert.deepEqual(view(80),front)
      assert.deepEqual(storyView(0,base,front,w/h,false,h,78,0),base)
      assert.deepEqual(view(0),storyEntry(base,front))
      for(let i=0;i<=80*8;i++){
        const t=i/8
        assert.equal(veilAt(t,angle),0)
        for(const reduced of [true,false]){
          const shot=storyView(t,base,front,w/h,reduced,h)
          verify(shot)
          assert.ok(!shot.dissolve)
          assert.equal(shot.roll??0,0)
        }
      }
    }
  }
})

test('常规和减动从同一视角出发，不遮挡、不叠化，减动保留更多视野与接管空间',()=>{
  const rig=makeCamera()
  for(const [w,h,room]of storySizes){
    rig.resize(w,h,room)
    for(const angle of [0,1.38,Math.PI,-1.227]){
      rig.frame(angle)
      const base=rig.freeView(),front=rig.front()
      const sample=(t,reduced)=>storyView(t,base,front,w/h,reduced,h,room)
      for(const t of [0,1.17,3.4,5,7,10.7,15,23.9,24.26,26.4,29.31,33.85,39.89,41.747,46.1,52.17,54.2,64,72.2,76.19,80]){
        const full=sample(t,false),quiet=sample(t,true)
        verify(full)
        verify(quiet)
        assert.ok(!full.dissolve&&!quiet.dissolve)
        assert.equal(veilAt(t,angle),0)
        assert.equal(veilAt(t,angle,true),0)
        assert.ok(quiet.fov>=full.fov-1e-6)
        assert.ok((quiet.macro??0)<=(full.macro??0))
        assert.ok(quiet.aim.equals(full.aim))
        assert.deepEqual(sample(t,true),quiet)
      }
      assert.deepEqual(sample(0,true),storyEntry(base,front))
      assert.deepEqual(sample(80,true),front)
    }
  }
})

test('主片按实际秒逐帧检查单机轨迹，跨场帧也满足原有四项速度上限',()=>{
  const rig=makeCamera()
  for(const [w,h] of [[1366,768],[390,844],[320,960],[568,320]]){
    rig.resize(w,h)
    for(const [rate,angle] of [[30,Math.PI],[60,0],[120,1.38]])for(const reduced of [false,true]){
      rig.frame(angle)
      const base=rig.freeView(),front=rig.front()
      const sample=t=>storyView(t,base,front,w/h,reduced,h)
      const length=entryTime(base,storyEntry(base,front),reduced)
      const frames=Math.ceil(length*rate)
      let previous=base
      for(let i=-frames;i<=100*rate;i++){
        const t=.8*Math.max(0,i)/rate
        const view=i>=0?sample(t):storyView(0,base,front,w/h,reduced,h,undefined,1+i/frames)
        if(t<=5){
          const eye=eyeOf(view)
          assert.ok(Math.hypot(eye.x,eye.z)>3.62,'开场进入树冠 '+angle+' / '+t)
        }
        assert.ok(!view.dissolve&&!veilAt(t,angle,reduced))
        const delta=view.yaw-previous.yaw
        const turn=Math.hypot(Math.atan2(Math.sin(delta),Math.cos(delta)),view.pitch-previous.pitch)*rate
        assert.ok(turn<.355,w+'×'+h+' 第 '+t+' 秒角速度 '+turn)
        assert.ok(view.aim.distanceTo(previous.aim)*rate<3.85,'目标点突变 '+t)
        assert.ok(Math.abs(view.radius-previous.radius)*rate<9.8,'镜头突变 '+t)
        assert.ok(Math.abs(view.fov-previous.fov)*rate<28,'视场突变 '+t)
        assert.ok(Math.abs((view.shift??0)-(previous.shift??0))*rate<.36,'移轴突变 '+t)
        previous=view
      }
      for(const [a,b]of [[22.75,24.05],[51.381,51.979],[72.302,72.792],[72.792,73.156]]) {
        assert.deepEqual(sample(a),sample(b))
        assert.deepEqual(sample(a),sample((a+b)/2))
      }
      assert.deepEqual(previous,front)
    }
  }
})

test('常规与减动都能容纳继续拔高的树梢，底部按横屏和竖屏安全区留地',()=>{
  const plan=planTree(),rig=makeCamera()
  for(const [w,h,room] of storySizes){
    rig.resize(w,h,room)
    const front=rig.front()
    for(let i=0;i<=600;i++){
      const t=14+i/60
      const foot=blocking(plan,t,w/h).rabbit
      for(const reduced of [false,true]){
        const shot=storyView(t,front,front,w/h,reduced,h,room)
        for(const view of [shot,shot.dissolve?.view]){
          if(!view)continue
          rig.direct(view)
          const top=(1-trunkPoint(trunkHeight(t)).project(rig.camera).y)/2
          const p=foot.clone().project(rig.camera)
          assert.ok(top>.08&&((reduced&&t<22.75)||top<.12),`${w}×${h} 第 ${t} 秒树梢余量 ${top}`)
          assert.ok(Math.abs(p.x)<.966&&(1+p.y)*h/2>room+6,`${w}×${h} 第 ${t} 秒兔脚 ${p.toArray()}`)
        }
      }
    }
  }
})

test('冷杉长高时横移二十到三十五度，远窗保持同侧，树梢和兔脚留有空间',()=>{
  const plan=planTree(),rig=makeCamera()
  for(const [w,h]of [[1920,1080],[1366,768],[568,320],[390,844],[320,960],[768,1024]]){
    rig.resize(w,h)
    rig.frame(0)
    const front=rig.front(),sample=t=>storyView(t,front,front,w/h,false,h)
    const arc=(sample(10.95).yaw-sample(24).yaw)*180/Math.PI
    assert.ok(arc>=20&&arc<=35)
    // 树种 7177 的幼梢、侧芽和第一层成年枝，取带风形变后最右端的三枚针尖。
    for(const [time,x,y,z] of [[13.6,.6182,1.349,-.0933],[13.975,.6336,1.661,.3353],[16.6,2.5495,1.6818,1.7419]]){
      rig.direct(sample(time))
      const edge=v(x,y,z).project(rig.camera)
      assert.ok(edge.x>0&&edge.x<.95,`${w}×${h} 第 ${time} 秒右梢贴边 ${edge.x}`)
    }
    let last=sample(10.95)
    for(let i=0;i<=260;i++){
      const t=11+i/20
      const shot=sample(t)
      rig.direct(shot)
      assert.ok(shot.yaw<=last.yaw)
      const cabin=v(14.1,.887,-26.45).project(rig.camera)
      assert.ok(cabin.x>0)
      if(t>=14){
        const tip=trunkPoint(trunkHeight(t)).project(rig.camera)
        const foot=blocking(plan,t,w/h).rabbit.clone().project(rig.camera)
        const gap=.5-tip.y*.5
        assert.ok(gap>.08&&gap<.12,`${w}×${h} 第 ${t} 秒树梢留白 ${gap}`)
        assert.ok((.5+foot.y*.5)*h>(h<460?60:80),`${w}×${h} 第 ${t} 秒脚底被遮`)
        assert.ok(Math.abs(foot.x)<.966,`兔子越界 ${w}×${h} 第 ${t} 秒 ${foot.x}`)
      }
      last=shot
    }
    rig.frame(0)
    assert.ok(!rig.camera.view?.enabled)
    assert.deepEqual(rig.freeView(),front)
  }
})

test('星愿逐灯顺序、主段单向短弧、零滚转、金星停顿与手势接管不跳位',()=>{
  const rig=makeCamera()
  for(let i=0;i<=300;i++){
    const t=wishBeat.join+i/300*(wishBeat.arrive-wishBeat.join)
    if(i)assert(ascentProgress(t)>ascentProgress(t-.013))
    if(i===0||i===300)near(ascentProgress(t),i/300)
  }
  for(const [w,h] of sizes)for(const angle of [0,.31,-.79,1.57,Math.PI,-Math.PI*4]){
    rig.resize(w,h)
    rig.frame(angle)
    const base=rig.freeView(),front=rig.front()
    const sample=t=>wishView(t,base,front,w/h)
    const first=sample(2.57),last=sample(11.3)
    // 叫唤演员途中点亮星愿时，第一帧还保留底栏腾出的取景空间。
    const lifted={...base,shift:.153}
    near(wishView(1/120,lifted,front,w/h).shift,.153,.0001)
    near(wishView(.73,lifted,front,w/h).shift,.0765)
    const travel=last.yaw-first.yaw
    assert(Math.abs(travel)>=Math.PI/4&&Math.abs(travel)<=Math.PI*5/12)
    near(first.yaw,base.yaw)
    assert.deepEqual(sample(0),base)
    assert.deepEqual(sample(14),{...front,yaw:last.yaw})
    let prev=base
    for(let i=0;i<=14*60;i++){
      const t=i/60
      const shot=sample(t)
      verify(shot)
      near(shot.roll,0)
      assert((shot.yaw-prev.yaw)*travel>=-1e-8)
      assert(Math.hypot(shot.yaw-prev.yaw,shot.pitch-prev.pitch)<.0045)
      if(t<=2.57)near(shot.yaw,base.yaw)
      if(t>=11.3)near(shot.yaw,last.yaw)
      prev=shot
    }
    for(const t of [1.66,3.66,5.17,7.31,10.8,11.9,14]){
      const shot=sample(t)
      rig.direct(shot)
      const start=rig.camera.position.clone()
      rig.take()
      near(rig.camera.position.distanceTo(start),0,.045)
      near(rig.camera.fov,shot.fov,.002)
      rig.drag(.07,0)
      near(rig.state.yaw,shot.yaw+.07)
    }
    assert.deepEqual(wishView(3.66,base,front,w/h,true),base)
  }
})

test('侧后方的落星、雪面星尖及上行光束连续，主光不离真实灯线',()=>{
  const plan=planTree()
  const {twigs}=growFir(plan)
  Object.assign(plan,stringLights(plan,twigs))
  for(const yaw of [0,Math.PI/2,Math.PI,-2.49,-Math.PI/2]) {
    const center=wishLanding(yaw)
    const path=makePaths(plan,center)
    if(yaw)assert.ok(center.x*Math.sin(yaw)+center.z*Math.cos(yaw)>3)
    const hit=path(yaw?1:0,wishBeat.land)
    near(hit.x,center.x)
    near(hit.z,center.z)
    for(let i=0;i<5;i++){
      const tip=path.tips[i]
      near(Math.hypot(tip.x-center.x,tip.z-center.z),.94)
      near(tip.y,terrain(tip.x,tip.z)+.034)
      if(i||!yaw)near(path(i,3.9).setY(tip.y).distanceTo(tip),0)
      near(path(i,wishBeat.points).distanceTo(starTips[i]),0)
      for(const t of [wishBeat.land,wishBeat.lift,wishBeat.join,wishBeat.arrive]){
        const gap=path(i,t-.00001).distanceTo(path(i,t+.00001))
        assert.ok(gap<.001,`第 ${i} 道光在 ${t} 秒跳移 ${gap}`)
      }
    }
    for(let j=0;j<300;j++){
      const t=wishBeat.join+(wishBeat.arrive-wishBeat.join)*j/300
      near(path(0,t).distanceTo(plan.ascent.getPoint(ascentProgress(t))),0)
    }
  }
})

test('礼物对入场和归位视角没有副作用，演员切换后回到自由机位',()=>{
  const pack={scale:1,body:new Group(),spec:{w:1.55},root:new Group(),rim:new Group()}
  pack.rim.position.set(-1.83,.75,3.8)
  const rig=makeCamera()
  for(const [w,h] of sizes){
    rig.resize(w,h)
    rig.frame(3.07)
    const base=rig.freeView(),expected=rig.freeView(),exit=rig.front()
    const g={age:0,id:'whale',slot:'green',show:-2.4,close:0,orbit:{x:0,y:0,zoom:1}}
    assert.deepEqual(giftView(g,pack,{},base,w/h),expected)
    for(let i=1;i<160;i++){
      g.age=i/60
      g.show=g.age-2.4
      verify(giftView(g,pack,{},base,w/h))
    }
    assert.deepEqual(base,expected)
    const last=actorView({id:'rabbit',t:3.5},{rabbit:v(-2,0,2.75)},base,w/h,false,exit)
    assert.deepEqual(last,exit)
  }
})

test('二十分钟风场各次主峰间隔保持在 15 到 35 秒之间',()=>{
  let prev=0,peak=0
  for(let i=0;i<12000;i++){
    const t=i/10
    if(windPhase(t)<5.73+peak*23)continue
    if(peak)assert(t-prev>=15&&t-prev<=35)
    prev=t
    peak++
  }
  assert(peak>=50)
})

test('托球中段到松爪保留上下滑轮、环、脚蹬与雪地上的双脚',()=>{
  const plan=planTree(),rig=makeCamera()
  for(const [w,h,room]of [...storySizes,[320,429,125],[375,320,123],[320,360,125],[390,468,149]]){
    rig.resize(w,h,room)
    const front=rig.front()
    for(const reduced of [false,true]){
      for(let i=0;i<=72;i++){
        const t=46.5+(rigging.release-46.5)*i/72
        const b=blocking(plan,t,w/h),r=b.rig
        const shot=storyView(t,front,front,w/h,reduced,h,room)
        for(const view of [shot,shot.dissolve?.view]){
          if(!view)continue
          rig.direct(view)
          for(const p of [r.pin,r.guide,r.anchor,r.loop,r.bar,r.ball,b.squirrel,b.rabbit]){
            const q=p.clone().project(rig.camera)
            const top=(1-q.y)*h/2
            assert.ok(Math.abs(q.x)<.94&&top>h*.05&&h-top>room+8,
              `${w}×${h} 第 ${t} 秒 ${p.toArray()} 距顶 ${top}，距栏 ${h-top-room}`)
          }
        }
      }
    }
  }
})

function edgeGap(actor,camera,w,h,room){
  const p=v(),q=v(),bones=actor.mat.uniforms.bones.value
  let gap=Infinity
  for(const block of actor.blocks){
    const {position,bone}=block.geometry.attributes
    for(let i=0;i<position.count;i++){
      p.fromBufferAttribute(position,i).applyMatrix4(bones[bone.getX(i)])
      const weight=bone.getZ(i)
      if(weight)p.lerp(q.fromBufferAttribute(position,i).applyMatrix4(bones[bone.getY(i)]),weight)
      p.project(camera)
      gap=Math.min(gap,(1-Math.abs(p.x))*w/2,(1-p.y)*h/2,(1+p.y)*h/2-room)
    }
  }
  return gap
}

test('脚蹬展开至起升，尾尖回勾和蹲身蓄力均在安全区内',()=>{
  const plan=planTree(),rig=makeCamera()
  growFir(plan)
  const cast=makeCast(new Group(),{},plan)
  const {squirrel}=cast.actors
  for(const [w,h,room] of storySizes){
    rig.resize(w,h,room)
    const front=rig.front()
    for(const reduced of [false,true]){
      for(const t of [44.85,rigging.enter,45.06,45.12,45.14,45.19,rigging.board,rigging.rise]){
        const shot=storyView(t,front,front,w/h,reduced,h,room)
        cast.update({story:t,time:t,eye:rig.camera.position,aspect:w/h,reduced,quality:1})
        for(const view of [shot,shot.dissolve?.view]){
          if(!view)continue
          rig.direct(view)
          const gap=edgeGap(squirrel,rig.camera,w,h,room)
          assert.ok(gap>9,`${w}×${h} 第 ${t} 秒松鼠距边仅 ${gap} 像素`)
        }
      }
    }
  }
})

test('从提耳转出到星亮，知更鸟抓环、拔销与越枝时保留展开的主飞羽',()=>{
  const plan=planTree(),rig=makeCamera()
  growFir(plan)
  const cast=makeCast(new Group(),{},plan)
  const {robin}=cast.actors
  // 衰减结束的脚蹬特写之后，固定机位与移动机位都要接住完整的鸟翼。
  for(const t of [46.13,46.6,46.92,47.18,47.33,47.386,47.44,47.52,47.564,47.67,
    47.813,47.941,48.062,48.36,48.72,49.28,50.6,50.853,51.04,51.26,51.547,51.96]){
    cast.update({story:t,time:t,eye:rig.camera.position,aspect:16/9,quality:1})
    for(const [w,h,room] of storySizes){
      rig.resize(w,h,room)
      const front=rig.front()
      for(const reduced of [false,true]){
        const shot=storyView(t,front,front,w/h,reduced,h,room)
        for(const view of [shot,shot.dissolve?.view]){
          if(!view)continue
          rig.direct(view)
          const gap=edgeGap(robin,rig.camera,w,h,room)
          assert.ok(gap>.012*h,`${w}×${h} 第 ${t} 秒翼尖距边 ${gap} 像素`)
        }
      }
    }
  }
})

test('连续跟住吊架起跳和扶星落脚，常规与减动均保留承重点',()=>{
  const rig=makeCamera(),plan=planTree()
  for(const [w,h,room] of storySizes){
    rig.resize(w,h,room)
    const front=rig.front()
    for(const reduced of [false,true]){
      for(let i=0;i<=254;i++){
        const t=47.736+i/60,b=blocking(plan,t,w/h)
        const shot=storyView(t,front,front,w/h,reduced,h,room)
        for(const view of [shot,shot.dissolve?.view]){
          if(!view)continue
          rig.direct(view)
          const points=[b.squirrel]
          if(t>=47.92)points.push(b.star,b.bird)
          for(const point of points){
            const p=point.clone().project(rig.camera)
            assert.ok(Math.abs(p.x)<.94&&p.y<.964&&(1+p.y)*h/2>room+6,
              `${w}×${h} 第 ${t} 秒 ${point.toArray()} 越界 ${p.toArray()}`)
          }
        }
      }
    }
  }
})

test('空球对准远窗期间横竖共用眼点和视线，窗口宽度只改变视场',()=>{
  const rig=makeCamera()
  for(const t of [41.68,41.76,42,42.45,42.86]){
    let ref
    for(const [w,h] of sizes){
      rig.resize(w,h)
      const shot=storyView(t,rig.front(),rig.front(),w/h)
      const eye=eyeOf(shot)
      ref??={eye,aim:shot.aim}
      near(eye.distanceTo(ref.eye),0)
      near(shot.aim.distanceTo(ref.aim),0)
    }
  }
})

test('六款三盒从侧后方开盖时容纳完整盖板与止口，减少动态时固定看整条雪道',()=>{
  const scene=new Group(),mats=materials(),clearing={contact(){},value:1}
  const gifts=makeGifts(scene,mats,clearing)
  const contents=makeContents(gifts,{scene,mats,clearing})
  const rig=makeCamera()
  for(const id of giftIds){
    const story=makeStory({pool:[id],seed:777},7177),{s}=story
    contents.prepare(s.round)
    for(const slot of slots){
      const pack=gifts.boxes[slot],item=contents.models[slot],{w,d}=pack.spec
      story.free()
      story.open(slot)
      const gift=s.gift
      for(let i=0;i<=144;i++){
        const frame={gift,story:null,round:s.round,time:gift.age,aspect:16/9,reduced:false}
        gifts.update(frame)
        if(!i||i>=129)contents.update(frame)
        if(i>=32)for(const [width,height]of sizes){
          rig.resize(width,height)
          rig.frame(2.98)
          const base=rig.freeView()
          for(const reduced of [false,true]){
            const view=giftView(gift,pack,item,base,width/height,reduced)
            verify(view)
            // 叠化后第二个机位已经看盒内舞台，封套仍在前一个机位检查。
            const shot=reduced&&gift.age>2.157?view.dissolve?.view:view
            if(!shot){
              assert.equal(i,144)
              continue
            }
            rig.direct(shot)
            for(const a of [-1,1])for(const b of [-1,1])for(const y of [0,.136]){
              const x=a*(w*.5+.011),z=b*(d*.5+.01)
              const points=[pack.body.localToWorld(v(x,y,z)),pack.hinge.localToWorld(v(x,y,z+d*.5+.014))]
              for(const point of points){
                point.project(rig.camera)
                if(Math.max(Math.abs(point.x),Math.abs(point.y))>=.98||Math.abs(point.z)>1)
                  assert.fail(`${id} ${slot} ${width}×${height} ${gift.age} 秒 减少动态 ${reduced} 盒角出画 ${point.toArray()}`)
              }
            }
          }
        }
        story.tick(playSeconds('gift',1/60))
      }
      near(gift.age,untying+1/60)
    }
  }
})

test('从特写立刻取消、半开返回及绕到盒侧后收起，叠化不跳回树前',()=>{
  const rig=makeCamera(),story=makeStory({pool:['whale'],seed:777},7177)
  const pack={body:new Group(),scale:1,root:new Group(),rim:new Group(),spec:{w:1.4}}
  pack.rim.position.set(0,.8,0)
  pack.root.position.set(-1.6,.8,3.8)
  pack.platform={point:v(-1.6,0,3.8),yaw:-.19}
  pack.body.rotation.y=-.19
  const item={view:()=>({aim:v(0,.2,0),radius:2.09,yaw:-.15,pitch:.28,fov:30})}
  for(const [w,h]of sizes)for(const reduced of [false,true]){
    rig.resize(w,h)
    rig.frame(-3.09)
    const exit=rig.freeView()
    const entry={...exit,radius:3.475,aim:v(-1.49,2.072,.56),yaw:.412}
    for(const before of [.041,.295,.521,.587,1.761,2.392,2.4,2.407,3.224,9.47]){
      story.open('green')
      const g=story.s.gift
      story.tick(playSeconds('gift',before))
      if(before>3)g.orbit={x:-1.69,y:.762,zoom:.654}
      const draw=()=>{
        const view=giftView(g,pack,item,entry,w/h,reduced,exit)
        verify(view)
        if(view.dissolve)verify(view.dissolve.view)
        // 对两幅画面按实际曝光权重取样。切换主副机位时权重互补，视线不能跳转。
        const a=eyeOf(view)
        return view.dissolve?a.lerp(eyeOf(view.dissolve.view),view.dissolve.weight):a
      }
      let last=draw()
      story.close()
      while(story.s.gift){
        story.tick(1/120)
        const eye=story.s.gift?draw():eyeOf(exit)
        assert.ok(eye.distanceTo(last)<exit.radius*.048,`开盒 ${before} 秒后返回在 ${story.s.t} 秒跳位`)
        last=eye
      }
      assert.equal(story.s.mode,'free')
      assert.deepEqual(rig.freeView(),exit)
    }
  }
})

test('横竖屏片尾的落脚点避开播放条，纪念球回程中换屏只换算一次',()=>{
  const plan=planTree(),rig=makeCamera()
  for(const [w,h,bar]of [[320,568,108],[375,667,108],[390,844,108],[320,960,108],
    [350,546,108],[568,320,55],[844,390,55],[1024,768,68],[1366,768,68]]){
    rig.resize(w,h)
    rig.frame(0)
    const scene=blocking(plan,80,w/h)
    for(const point of [scene.rabbit,scene.santa,scene.deer,...scene.boxes]) {
      const p=point.clone().project(rig.camera)
      const room=(p.y*.5+.5)*h
      assert(room>=bar+3,`${w}×${h} 树脚余量 ${room}`)
    }
    const start=rig.freeView()
    rig.focus(plan.ornaments[0].point,0)
    rig.update(.016,1.59)
    assert.ok(rig.moving)
    rig.update(.016,1.9)
    assert.ok(rig.focused&&!rig.moving)
    near(rig.state.radius,rig.closeRadius)
    rig.leave(1.91)
    rig.update(.016,2.74)
    rig.resize(1920,1080)
    rig.update(.016,3.5)
    assert.ok(rig.moving)
    rig.update(.016,3.82)
    assert.ok(!rig.focused&&!rig.moving)
    near(rig.state.radius,rig.distance)
    rig.resize(w,h)
    near(rig.freeView().radius,start.radius)
    near(rig.state.aim.distanceTo(start.aim),0)
  }
})

test('知更鸟越过前枝到落脚始终在画幅内，保留近景，退回原视角',()=>{
  const plan=planTree(),rig=makeCamera()
  for(const [w,h]of sizes) {
    rig.resize(w,h)
    rig.frame(0)
    const base=rig.front(),aspect=w/h
    for(let i=0;i<=276;i++){
      const action={id:'robin',variant:0,t:i/60}
      const work=stage(plan,{action,story:null,aspect})
      const view=actorView(action,work,base,aspect)
      verify(view)
      rig.direct(view)
      const pos=work.robin.clone().add(v(0,.172,0)).project(rig.camera)
      assert(Math.abs(pos.x)<.97&&Math.abs(pos.y)<.97,`${w}×${h} 飞行 ${i} 帧越过边缘`)
      if(i===213)assert(view.radius<3.6&&view.macro>.6)
      if(i===276)assert.deepEqual(view,base)
    }
  }
})

test('竖屏蹭掌拍进两人的来回，抚额处停住，避开底栏并平缓退回入口',()=>{
  const plan=planTree(),rig=makeCamera()
  growFir(plan)
  const cast=makeCast(new Group(),{},plan)
  const {deer,santa}=cast.actors
  const moments=[.052,.467,.743,1.013,1.36,1.612,1.831,2.084,2.114,2.52,2.81,3.21,3.59,
    3.74,4.17,4.27,4.542,4.831,5.039]
  for(const [w,h,bar] of [[390,844,77],[280,800,125],[320,568,78],[768,1024,79]]){
    const aspect=w/h
    rig.resize(w,h,bar)
    const entry=rig.front()
    for(const reduced of [false,true])for(const t of moments){
      const action={id:'deer',variant:1,t}
      const work=cast.update({story:null,action,time:t,reduced,eye:rig.camera.position,aspect,quality:1})
      const shot=actorView(action,work,entry,aspect,reduced)
      rig.direct(shot)
      for(const actor of [deer,santa]){
        const gap=edgeGap(actor,rig.camera,w,h,bar)
        assert.ok(gap>w*.029,`${w}×${h} 第 ${t} 秒${actor===deer?'驯鹿':'老人'}距安全边 ${gap}`)
      }
    }
    let last,still,fixed
    for(let i=0;i<=389;i++){
      const t=i*.8/60,action={id:'deer',variant:1,t}
      const work=stage(plan,{story:null,action,aspect})
      const shot=actorView(action,work,entry,aspect)
      verify(shot)
      const quiet=actorView(action,work,entry,aspect,true)
      verify(quiet)
      if(!i||t>=5.18){
        assert.deepEqual(quiet,entry)
        assert.deepEqual(shot,entry)
        continue
      }
      fixed??=quiet
      assert.deepEqual(quiet,fixed)
      assert.ok(!shot.dissolve&&!quiet.dissolve)
      if(t>2.31&&t<2.76){
        still??=shot
        assert.deepEqual(shot,still)
        const span=2*aspect*shot.radius*Math.tan(shot.fov*Math.PI/360)
        assert.ok(span>=3.3&&span<3.65)
      }
      if(last){
        near(shot.fov,last.fov)
        near(shot.pitch,last.pitch)
        near(shot.yaw,last.yaw)
        assert.ok(60*Math.abs(Math.log(shot.radius/last.radius))<.9,`第 ${t} 秒推拉过急`)
      }
      last=shot
    }
  }
})

// 相邻两帧上一个观察点在新画面里的位移，按短边和实际播放秒换算。
// 连续跟拍段与人物动身前的入场、站定后的退场各用自己的时间轴。
function checkFollow(id,variant,limit,delta,moments){
  const plan=planTree(),rig=makeCamera()
  growFir(plan)
  const cast=makeCast(new Group(),{},plan)
  for(const [w,h] of [[1366,768],[390,844],[320,960],[768,1024]]){
    const aspect=w/h
    rig.resize(w,h)
    const entry=rig.front()
    for(const t of moments){
      const action={id,variant,t}
      const work=cast.update({story:null,action,time:t,eye:rig.camera.position,aspect,quality:1})
      rig.direct(actorView(action,work,entry,aspect))
      const gap=edgeGap(cast.actors[id],rig.camera,w,h,0)
      assert.ok(gap>Math.min(w,h)*.034,`${w}×${h} ${id} 第 ${t} 秒距边 ${gap}`)
    }
    let prev,speed
    const rate=60,end=actors[id]
    for(let i=0;i<=Math.ceil(playSeconds('character',end)*rate);i++){
      const t=Math.min(end,end*i/(playSeconds('character',end)*rate))
      const action={id,variant,t}
      const work=stage(plan,{action,story:null,aspect})
      const shot=actorView(action,work,entry,aspect)
      if(!i||t>=end){assert.deepEqual(shot,entry);continue}
      verify(shot)
      rig.direct(shot)
      if(prev){
        const p=prev.aim.clone().project(rig.camera)
        const shift=v(p.x*w,p.y*h,0).multiplyScalar(.5*rate/Math.min(w,h))
        assert.ok(shift.length()<limit,`${w}×${h} ${id} 在 ${t} 秒跟拍过快 ${shift.length()}`)
        if(speed)assert.ok(shift.distanceTo(speed)<delta,
          `${w}×${h} ${id} 在 ${t} 秒突然变速 ${shift.distanceTo(speed)}`)
        speed=shift
      }
      prev=shot
    }
  }
}

test('照金球的两跳保留尾尖，摄影机沿枝间的弧线缓入缓出',()=>{
  checkFollow('squirrel',0,.86,.092,[.62,.83,.894,.96,1.174,1.95,2.49,2.88,3.16,3.34,3.59])
})

test('拍盖和捧果保持耳尖，视线经过两次起落和回身时不停顿抢拍',()=>{
  for(const variant of [0,1])checkFollow('rabbit',variant,.81,.083,[.563,.881,1.154,1.671,2.047,2.52,2.73,3.147,3.238,3.441])
})

test('知更鸟从左梢掠过到收翼，不在落脚前横甩或跟着急抬',()=>{
  checkFollow('robin',0,1.16,.08,[.481,.812,1.412,2.336,2.584,2.711,2.914,3.14,3.491,3.576,3.795,4.041])
})

test('叩盖三路留住礼袋、靴尖和受力点，停镜到抬手，并平滑穿过两道雪印转角',()=>{
  const plan=planTree(),rig=makeCamera()
  growFir(plan)
  const cast=makeCast(new Group(),{},plan)
  const ticks=[.81,1.32,1.827,1.967,2.032,2.354,2.74,3.829,4.015,4.333,4.51,4.94,5.32]
  for(const [w,h] of [[390,844],[768,1024],[320,240],[568,320],[1366,768],[824,690]]){
    const aspect=w/h
    rig.resize(w,h)
    const entry=rig.front()
    for(const box of slots){
      const action={id:'santa',variant:2,box}
      for(const t of ticks){
        action.t=t
        const work=cast.update({story:null,action,time:t,eye:rig.camera.position,aspect,quality:1})
        const shot=actorView(action,work,entry,aspect,false,entry,h)
        rig.direct(shot)
        const gap=edgeGap(cast.actors.santa,rig.camera,w,h,0)
        assert.ok(gap>.048*Math.min(w,h),box+' 叩盖 '+w+'×'+h+' 第 '+t+' 秒距边 '+gap)
        if(t===2.74){
          const p=work.lid.clone().project(rig.camera)
          assert.ok(Math.abs(p.x)<.69&&Math.abs(p.y)<.56,box+' 叩盖点贴边 '+p.toArray())
          if(box==='green')assert.ok(edgeGap(cast.actors.rabbit,rig.camera,w,h,0)>Math.min(w,h)*.027)
        }
      }
      const rate=60,end=actors.santa,real=playSeconds('character',end)
      let still,last,slide
      for(let i=1;i<rate*real;i++){
        const t=action.t=end*i/(rate*real)
        const work=stage(plan,{action,story:null,aspect})
        const shot=actorView(action,work,entry,aspect,false,entry,h)
        verify(shot)
        rig.direct(shot)
        if(t>2.65&&t<3.694){
          still??=shot
          assert.deepEqual(shot,still)
        }
        if(last){
          near(shot.fov,last.fov)
          const p=last.aim.clone().project(rig.camera)
          const d=v(w*p.x,h*p.y,0).multiplyScalar(rate*.5/Math.min(w,h))
          assert.ok(d.length()<.835,box+' 第 '+t+' 秒穿过雪道过快 '+d.length())
          if(slide)assert.ok(d.distanceTo(slide)<.047,box+' 第 '+t+' 秒突然改变移动速度 '+d.distanceTo(slide))
          slide=d
        }
        last=shot
      }
    }
  }
})

test('横屏轻叩红盒，鹿角、帽檐各自成形，两步之间仍能看到四蹄',()=>{
  const plan=planTree(),rig=makeCamera()
  growFir(plan)
  const cast=makeCast(new Group(),{},plan)
  const {deer,santa}=cast.actors
  const outline=(actor,nodes)=>{
    const ids=new Set(nodes.map(node=>node.userData.bone))
    const skin=actor.mat.uniforms.bones.value,points=[]
    for(const {geometry} of actor.blocks){
      const {bone,position}=geometry.attributes
      for(let i=0;i<bone.count;i++)if(ids.has(bone.getX(i))){
        points.push([v().fromBufferAttribute(position,i),skin[bone.getX(i)],skin[bone.getY(i)],bone.getZ(i)])
      }
    }
    assert.ok(points.length)
    const p=v(),q=v()
    return sign=>{
      let edge=Infinity
      for(const [base,m,n,weight] of points){
        p.copy(base).applyMatrix4(m)
        if(weight)p.lerp(q.copy(base).applyMatrix4(n),weight)
        edge=Math.min(edge,p.project(rig.camera).x*sign)
      }
      return edge
    }
  }
  const cap=outline(santa,[santa.hat,santa.crown,santa.cord,santa.head])
  const horn=outline(deer,[deer.head,deer.nose,...deer.ears])
  for(const [w,h] of [[770,1000],[960,960],[320,240],[568,320],[1280,960],[1366,768],[2560,1080]]){
    const aspect=w/h
    rig.resize(w,h)
    const entry=rig.front()
    for(const t of [.52,.73,1.02,1.21,1.61,1.87,2.74,3.17,4.416,4.79,4.94,5.04,5.351,5.61]){
      const action={id:'santa',variant:2,box:'red',t}
      const work=cast.update({story:null,action,time:7.677+t*1.25,aspect,quality:1})
      rig.direct(actorView(action,work,entry,aspect,false,entry,h))
      for(const actor of [santa,deer]){
        const gap=edgeGap(actor,rig.camera,w,h,0)
        assert.ok(gap>.035*Math.min(w,h),actor.name+' 在 '+w+'×'+h+' 第 '+t+' 秒距边 '+gap)
      }
      const box=gifts[2]
      for(const side of [-1,1])for(const end of [-1,1])for(const height of [0,box.h]){
        const p=along(work.boxes[2],box.yaw,side*(box.w*.5+.052),height,end*(box.d*.5+.037))
        assert.ok(Math.abs(p.project(rig.camera).x)<.942,'红盒边角越界 '+w+'×'+h+' 第 '+t+' 秒')
      }
      assert.ok(horn(1)+cap(-1)>.012,'角帽相叠 '+w+'×'+h+' 第 '+t+' 秒')
    }
  }
})

test('减动叩红盒在固定全景中完整回应，临界宽度两边都留下鹿角、帽檐与双排底栏',()=>{
  const plan=planTree(),rig=makeCamera()
  growFir(plan)
  const cast=makeCast(new Group(),{},plan)
  const widths=[[770,1000,78],[769,1000,78],[320,240,69],[770,1000,78],[280,320,125],
    [390,844,125],[960,960,78],[320,568,125],[568,320,64],[1920,1080,78]]
  const shots=[]
  for(const [w,h,room] of widths){
    const aspect=w/h
    rig.resize(w,h,room)
    rig.frame(2.94)
    const entry=rig.freeView()
    let fixed
    for(const t of [0,.064,.189,.38,1.6,2.74,3.17,4.52,5.351,5.81,6.019,6.145,actors.santa]){
      const action={id:'santa',box:'red',variant:2,t}
      const work=cast.update({story:null,action,time:7.677+t*1.25,aspect,reduced:true,quality:1})
      const shot=actorView(action,work,entry,aspect,true,entry,h,room)
      if(!t||t===actors.santa){assert.equal(shot,entry);continue}
      verify(shot)
      fixed??=shot
      assert.ok(!shot.dissolve)
      assert.deepEqual(shot,fixed)
      rig.direct(shot)
      for(const actor of [cast.actors.deer,cast.actors.santa]){
        const gap=edgeGap(actor,rig.camera,w,h,room)
        assert.ok(gap>.035*Math.min(w,h),actor.name+' 在 '+w+'×'+h+' 第 '+t+' 秒距边或底栏 '+gap)
      }
      const from=shot
      rig.take()
      near(eyeOf(from).distanceTo(rig.camera.position),0)
      near(rig.camera.fov,from.fov)
    }
    shots.push(fixed)
  }
  assert.deepEqual(shots[0],shots[3])
  assert.ok(eyeOf(shots[0]).distanceTo(eyeOf(shots[1]))<.04)
})

test('五位伙伴从树背面唤起时不绕树急转，入场和退场每一帧都能无跳位接管',()=>{
  const plan=planTree(),rig=makeCamera()
  for(const [w,h] of sizes)for(const [id,length] of Object.entries(actors)){
    rig.resize(w,h)
    const boxes=id==='santa'?['green','ivory','red']:['green']
    for(const box of boxes){
      let last
      const rate=60
      for(let i=0;i<=Math.ceil(length*rate);i++){
        const t=i/rate
        rig.frame(3.071)
        const entry=rig.freeView()
        const action={id,box,t,variant:id==='santa'?2:0}
        const work=stage(plan,{action,story:null,aspect:w/h})
        const shot=actorView(action,work,entry,w/h)
        verify(shot)
        if(!i||t>=length){
          assert.deepEqual(shot,entry)
          const mark=actorView(action,work,entry,w/h,false,entry,h,78,!i?1:0)
          const a=i?mark:entry,b=i?entry:mark
          const duration=entryTime(a,b),steps=Math.ceil(duration*rate)
          let prev=a
          for(let k=0;k<=steps;k++){
            const progress=k/steps
            const view=actorView(action,work,entry,w/h,false,entry,h,78,progress)
            verify(view)
            assert.ok(!view.dissolve)
            assert.deepEqual(view,approachView(a,b,progress))
            const yaw=view.yaw-prev.yaw
            const turn=Math.hypot(Math.atan2(Math.sin(yaw),Math.cos(yaw)),view.pitch-prev.pitch)
            assert.ok(turn*rate*180/Math.PI<20,id+' 入场转身过快')
            assert.ok(Math.abs(view.fov-prev.fov)*rate<28,id+' 视场突变')
            assert.ok(Math.abs(Math.log(view.radius/prev.radius))*rate<1.94,id+' 推拉过急')
            rig.direct(view)
            rig.take()
            near(rig.camera.fov,view.fov)
            near(eyeOf(view).distanceTo(rig.camera.position),0)
            prev=view
          }
          assert.deepEqual(prev,b)
          continue
        }
        if(last){
          const angle=Math.acos(Math.min(1,Math.cos(shot.pitch)*Math.cos(last.pitch)*Math.cos(shot.yaw-last.yaw)
            +Math.sin(shot.pitch)*Math.sin(last.pitch)))
          assert.ok(angle*rate*.8*180/Math.PI<20,`${id} 在第 ${t} 秒转向过快`)
        }
        last=shot
        assert.ok(!shot.dissolve)
        const from=shot
        rig.direct(shot)
        rig.take()
        near(eyeOf(from).distanceTo(rig.camera.position),0)
        near(rig.camera.fov,from.fov)
        rig.update(.19,t+.19,false)
        assert.ok(!rig.view.dissolve)
        near(rig.camera.fov,from.fov)
        near(rig.view.aim.distanceTo(from.aim),0)
        rig.drag(.023,0)
        near(rig.view.yaw,from.yaw+.023)
        rig.zoom(.94)
        near(rig.view.aim.y,from.aim.y)
        const home=rig.front(),start=rig.view
        const swing=Math.hypot(start.yaw-home.yaw,start.pitch-home.pitch)
        const limit=Math.max(2,(swing>.54?swing/.207*1.106:0),Math.abs(start.fov-home.fov)/14.86,
          Math.abs(rig.state.radius-rig.distance)/10.36,start.aim.distanceTo(home.aim)/2.26)
        rig.reset(t)
        let eye=eyeOf(start)
        for(let j=1;rig.moving&&j<=Math.ceil(limit*30)+1;j++){
          rig.update(1/30,t+j/30,false)
          assert.ok(!rig.view.dissolve)
          assert.ok(eye.distanceTo(rig.camera.position)*30<24,id+' 复位跳变')
          eye.copy(rig.camera.position)
        }
        assert.ok(!rig.moving,id+' 复位超过按实际角差和镜程计算的上限 '+limit)
        near(rig.camera.fov,home.fov)
        near(eye.distanceTo(eyeOf(home)),0)
      }
    }
  }
})
