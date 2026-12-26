import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { Matrix4, Scene } from 'three'
import { centerGift, makeCamera, takeGiftOrbit, updateGiftOrbit } from '../src/camera.js'
import { makeCast } from '../src/cast/index.js'
import { terrain } from '../src/clearing.js'
import { planTree } from '../src/layout.js'
import { eyeOf, giftView } from '../src/cinematography.js'
import { makeContents } from '../src/contents.js'
import { makeGifts } from '../src/gifts.js'
import { materials } from '../src/materials.js'
import { projector } from '../src/picking.js'
import { performances, slots } from '../src/selection.js'
import { makeStory, untying } from '../src/story.js'
import { playSeconds } from '../src/beats.js'
import { ballMotion } from '../src/treasures/cleats.js'
import { turfY } from '../src/treasures/atelierPitch.js'
import { whalePose } from '../src/treasures/atelierCetacean.js'
import { trainDistance, trainHead, railLength } from '../src/treasures/train.js'
import { shown, v } from '../src/shared.js'

globalThis.matchMedia=()=>({matches:false})
after(()=>{delete globalThis.matchMedia})

const sizes=[[1366,768],[390,844],[320,960],[768,1024],[568,320]]
const span=shot=>shot.radius*Math.tan(shot.fov*Math.PI/360)

function studio(renderer){
  const scene=new Scene(),mats=materials(),clearing={contact(){},value:1}
  const gifts=makeGifts(scene,mats,clearing)
  const contents=makeContents(gifts,{scene,mats,clearing,renderer})
  return {scene,mats,gifts,contents,rig:makeCamera()}
}

// 按观众实际秒计算连续镜头速度，保留动作切换的第一帧。没有剪接时每一帧都须检查。
function compare(a,b,hz,id,t) {
  const cos=Math.cos(a.pitch)*Math.cos(b.pitch)*Math.cos(a.yaw-b.yaw)+Math.sin(a.pitch)*Math.sin(b.pitch)
  const degrees=Math.acos(Math.min(1,cos))*180/Math.PI*hz
  const lens=Math.abs(a.fov-b.fov)*hz
  const speed=Math.abs(Math.log(span(b)/span(a)))*hz
  if(!(degrees<23&&lens<12&&speed<1.1&&b.focus>0&&eyeOf(b).y>.39))
    assert.fail(`${id} 第 ${t} 秒 转向 ${degrees} 视场 ${lens} 相对推拉 ${speed}`)
}

test('减动从完整盒沿到唯一的操作机位逐帧限速，此后不再随机关漂移',()=>{
  const {gifts,contents,rig}=studio()
  for(const [id,spec]of Object.entries(performances)){
    for(const slot of slots){
      const story=makeStory({fixed:{[slot]:id},seed:777},7177),{s}=story
      contents.prepare(s.round)
      story.free()
      story.open(slot)
      const gift=s.gift,pack=gifts.boxes[slot],item=contents.models[slot]
      gift.age=untying
      gift.show=0
      const frame={story:null,time:0,round:s.round,gift,reduced:true}
      gifts.update(frame)
      contents.update(frame)
      for(const [w,h]of sizes){
        rig.resize(w,h)
        const base=rig.freeView(),hz=120
        let last,still
        for(let i=0;i<=Math.ceil(playSeconds('gift',spec.show)*hz);i++){
          gift.show=i/150
          gift.age=untying+gift.show
          const shot=giftView(gift,pack,item,base,w/h,true,base,h)
          assert.ok(!shot.dissolve)
          if(last)compare(last,shot,hz,id+slot+'减动',gift.show)
          if(still)assert.deepEqual(shot,still)
          if(gift.show>=1.35)still=shot
          last=shot
        }
      }
    }
  }
})

test('火车、球鞋与鲸跃的展示、动作、复玩及左右脚回看保持取景连续',()=>{
  const {gifts,contents,rig}=studio()
  for(const id of ['cleats','train','whale']){
    for(const slot of slots){
      const story=makeStory({fixed:{[slot]:id},seed:777},7177),{s}=story,spec=performances[id]
      contents.prepare(s.round)
      story.free()
      story.open(slot)
      const gift=s.gift,pack=gifts.boxes[slot],item=contents.models[slot]
      gift.age=untying
      gift.show=0
      const frame={story:null,time:0,round:s.round,gift,reduced:false}
      gifts.update(frame)
      contents.update(frame)
      const actions=id==='cleats'?['right','left','replay']:[spec.core[0],spec.core[0]]
      for(const [w,h]of sizes){
        rig.resize(w,h)
        rig.frame(-2.988)
        const base=rig.freeView(),hz=120
        gift.state={}
        item.onOpen?.(gift.state)
        let last,still
        for(const action of [null,...actions]){
          gift.action=action
          if(action)item.onAction?.(action,gift.state)
          const duration=action?(action==='replay'?7.2:spec.duration):spec.show
          const count=Math.round(playSeconds('gift',duration)*hz)
          for(let i=0;i<=count;i++){
            const t=duration*i/count
            gift.elapsed=action?t:0
            gift.show=action?spec.show+t:t
            gift.age=untying+gift.show
            gift.time=playSeconds('gift',gift.age)
            if(id==='whale'&&action)gift.state.fullMoon=t>=spec.finish
            const view=giftView(gift,pack,item,base,w/h)
            if(last)compare(last,view,hz,id,t)
            last=view
            if(i%12===0||i===count){
              const stable=giftView(gift,pack,item,base,w/h,true)
              if((action||gift.show>=1.43)&&still)assert.deepEqual(stable,still)
              still=stable
            }
            if(!action||i%3)continue
            rig.direct(view)
            let marker
            if(id==='train')marker=trainHead(gift)
            else if(id==='whale'){
              const {x,y,z}=whalePose(gift)
              marker=v(x,y,z)
            }else{
              marker=ballMotion(action==='right'?1:-1,action==='replay'?t*.5:t).point
              marker.y+=turfY
            }
            const p=pack.root.localToWorld(marker).project(rig.camera)
            if(!(Math.max(Math.abs(p.x),Math.abs(p.y))<.95&&Math.abs(p.z)<1))
              assert.fail(`${id} ${slot} ${action} ${w}×${h} 第 ${t} 秒关键动作出画 ${p.toArray()}`)
          }
        }
      }
    }
  }
})

test('减少动态时列车不压缩到最后一小段急驶，停拍与加速仍然有效',()=>{
  for(const fast of [false,true])for(const pause of [false,true]){
    const distance=(elapsed,reduced)=>trainDistance({show:7,action:'engine',elapsed,reduced,state:{fast,pause}})
    let previous=distance(0,true)
    for(let i=1;i<=912;i++){
      const next=distance(i/120,true)
      assert.equal(next,distance(i/120,false))
      assert.ok(next>=previous-1e-9&&(next-previous)*120/railLength<.42)
      previous=next
    }
    assert.ok(Math.abs((previous-distance(0,true))/railLength-2)<1e-8)
  }
})

// 按角色着色器的两根关节权重逐点还原轮廓，耳尖、尾梢与脚底均须留在画内。
function characterPoints(actor,visit){
  const bones=actor.mat.uniforms.bones.value
  const p=v(),a=v(),b=v()
  for(const part of actor.blocks){
    const {bone,position}=part.geometry.attributes
    for(let i=0;i<position.count;i++){
      p.fromBufferAttribute(position,i)
      a.copy(p).applyMatrix4(bones[bone.getX(i)])
      if(bone.getZ(i)>0)a.lerp(b.copy(p).applyMatrix4(bones[bone.getY(i)]),bone.getZ(i))
      visit(a)
    }
  }
}

function extent(actor,camera){
  let limit=0
  characterPoints(actor,p=>{
    p.project(camera)
    limit=Math.max(limit,Math.abs(p.x),Math.abs(p.y))
  })
  return limit
}

test('射门前及进球、跳起、落地、回球的中景留住场边两位伙伴的完整轮廓',()=>{
  const {scene,mats,gifts,contents,rig}=studio()
  const cast=makeCast(scene,mats,planTree())
  for(const slot of slots){
    const story=makeStory({fixed:{[slot]:'cleats'},seed:777},7177),{s}=story
    contents.prepare(s.round)
    story.free()
    story.open(slot)
    const gift=s.gift,pack=gifts.boxes[slot],item=contents.models[slot]
    for(const reduced of [false,true])for(const action of [null,'left','right']){
      gift.action=action
      gift.operation++
      for(const t of action?[1.95,2.113,2.27,2.484,2.618,2.735,3.072,3.6]:[0]){
        gift.elapsed=t
        gift.show=performances.cleats.show+t
        gift.age=untying+gift.show
        const frame={story:null,time:playSeconds('gift',gift.age),gift,round:s.round,reduced,quality:1}
        gifts.update(frame)
        contents.update(frame)
        cast.update(frame)
        for(const [w,h]of [[1366,768],[320,960]]){
          rig.resize(w,h)
          rig.direct(giftView(gift,pack,item,rig.freeView(),w/h,reduced))
          for(const name of ['rabbit','squirrel']){
            const bound=extent(cast.actors[name],rig.camera)
            assert.ok(bound<.97,`${slot} ${action} ${w}×${h} 第 ${t} 秒 ${name} 越过安全区 ${bound}`)
          }
        }
      }
    }
  }
})

test('三座车站从雪地起跳、踩实观车板到发车和到站，雪兔的耳尖与两脚均留在画内',()=>{
  const {scene,mats,gifts,contents,rig}=studio()
  const cast=makeCast(scene,mats,planTree())
  const hop=[1.851,1.941,2.081,2.197,2.314,2.397,2.449,2.518,2.641,2.762,2.84,3.65,4.3,5.6,performances.train.show]
  for(const slot of slots)for(const reduced of [false,true]){
    const story=makeStory({fixed:{[slot]:'train'},seed:777},7177),{s}=story
    contents.prepare(s.round)
    story.free()
    story.open(slot)
    const gift=s.gift,pack=gifts.boxes[slot],item=contents.models[slot]
    for(const action of [null,'engine']){
      if(action)assert.ok(story.operate(action))
      for(const t of action?[.33,1.012,1.27,1.576,2.943,5.87,7.13,7.6]:hop){
        gift.elapsed=action?t:0
        gift.show=action?performances.train.show+t:t
        gift.age=untying+gift.show
        const frame={story:null,time:playSeconds('gift',gift.age),gift,round:s.round,reduced,quality:1}
        gifts.update(frame)
        contents.update(frame)
        cast.update(frame)
        for(const [w,h]of sizes){
          rig.resize(w,h)
          rig.direct(giftView(gift,pack,item,rig.freeView(),w/h,reduced))
          const bound=extent(cast.actors.rabbit,rig.camera)
          assert.ok(bound<.97,`${slot} ${action} ${w}×${h} 减动 ${reduced} 第 ${t} 秒 轮廓 ${bound}`)
          const head=pack.root.localToWorld(trainHead(gift)).project(rig.camera)
          assert.ok(Math.max(Math.abs(head.x),Math.abs(head.y))<.92&&Math.abs(head.z)<1)
        }
      }
    }
  }
})

test('三盒相机从初展到重拍、翻片与复开逐帧检查唯一机位，侧观中随时平稳收纳',()=>{
  let reads=0
  const {gifts,contents,rig}=studio({
    getRenderTarget:()=>null,setRenderTarget(){},render(){},readRenderTargetPixels(){reads++},
  })
  const hz=120
  for(const slot of slots){
    const story=makeStory({fixed:{[slot]:'camera'},seed:777},7177),{s}=story
    contents.prepare(s.round)
    const pack=gifts.boxes[slot],item=contents.models[slot]
    const screens=sizes.map(([w,h])=>{
      rig.resize(w,h)
      rig.frame(-2.988)
      return {aspect:w/h,height:h,base:rig.freeView(),last:null}
    })
    for(const reopen of [false,true]){
      story.free()
      story.open(slot)
      const g=s.gift
      for(const screen of screens)screen.last=null
      for(const action of reopen?[null]:[null,'shutter','flip','shutter','previous','flip']){
        if(action)assert.ok(story.operate(action))
        const duration=action?g.locked:performances.camera.show
        const count=Math.round(playSeconds('gift',duration)*hz)
        for(let i=0;i<=count;i++){
          const t=i===count?duration:duration*i/count
          g.elapsed=action?t:0
          g.show=action?performances.camera.show+t:t
          g.age=untying+g.show
          const frame={story:null,time:playSeconds('gift',g.age),round:s.round,gift:g,reduced:false}
          gifts.update(frame)
          contents.update(frame)
          contents.expose(g)
          const insert=item.view(g).insert
          for(const screen of screens){
            const {aspect,base,height,last}=screen
            const shot=giftView(g,pack,item,base,aspect,false,base,height)
            assert.ok(!shot.dissolve)
            if(insert&&i%7===0)for(const close of [.00001,.117,.548,.926]){
              const out=giftView({...g,before:g.age,close},pack,item,base,aspect,false,base,height)
              assert.ok(!out.dissolve)
              if(close===.00001)assert.ok(eyeOf(out).distanceTo(eyeOf(shot))<1e-6)
            }
            if(last)compare(last,shot,hz,'相机'+slot+(action??'展示'),t)
            screen.last=shot
            if(i%10&&i!==count&&Math.abs(t-5.6)>.00001)continue
            const stable=giftView(g,pack,item,base,aspect,true)
            if((action||t>=1.43)&&screen.still)assert.deepEqual(stable,screen.still)
            screen.still=stable
            rig.camera.aspect=aspect
            rig.camera.updateProjectionMatrix()
            const points=[]
            if(!action&&t>=2.688&&t<=5.037){
              points.push(g.photoEye,...Object.values(g.portrait.heads))
            }else if(g.show>=performances.camera.show||!action&&Math.abs(t-5.6)<.001){
              for(const {node,surface} of item.targets){
                if(!shown(node))continue
                points.push(node.getWorldPosition(v()))
                if(!surface)continue
                const attr=surface.geometry.attributes.position
                for(const k of [0,2,attr.count-3,attr.count-1])
                  points.push(surface.localToWorld(v().fromBufferAttribute(attr,k)))
              }
            }
            for(const view of g.show>=performances.camera.show?[shot,stable]:[shot]){
              rig.direct(view)
              for(const point of points){
                const p=point.clone().project(rig.camera)
                if(!(Math.max(Math.abs(p.x),Math.abs(p.y))<.97&&Math.abs(p.z)<1))
                  assert.fail(`${slot} ${action} ${aspect} 第 ${t} 秒光心、人物或相纸出画 ${p.toArray()}`)
              }
            }
          }
        }
      }
    }
  }
  assert.equal(reads,6)
})

test('纸雕从封蜡到开门、热茶和阅读全程连贯，减少动态时敲门不改变机位',()=>{
  const {gifts,contents,rig}=studio()
  for(const slot of slots){
    const story=makeStory({fixed:{[slot]:'letter'},seed:777},7177),{s}=story
    contents.prepare(s.round)
    story.free()
    story.open(slot)
    const gift=s.gift,pack=gifts.boxes[slot],item=contents.models[slot]
    const hz=120,views=sizes.map(([w,h])=>{
      rig.resize(w,h)
      return {base:rig.freeView(),aspect:w/h}
    })
    for(const action of [null,'door','cups']){
      if(action)assert.ok(story.operate(action))
      const duration=action?gift.locked:performances.letter.show
      const count=Math.round(playSeconds('gift',duration)*hz)
      for(let i=0;i<=count;i++){
        const t=i===count?duration:duration*i/count
        gift.show=action?performances.letter.show+t:t
        gift.age=untying+gift.show
        gift.elapsed=action?t:0
        const frame={gift,story:null,time:playSeconds('gift',gift.age),round:s.round,reduced:false}
        gifts.update(frame)
        contents.update(frame)
        for(const screen of views){
          const {aspect,base}=screen
          const shot=giftView(gift,pack,item,base,aspect)
          if(screen.last)compare(screen.last,shot,hz,'回信'+slot,t)
          screen.last=shot
          const stable=giftView(gift,pack,item,base,aspect,true)
          if((action||t>=1.43)&&screen.still)assert.deepEqual(stable,screen.still)
          screen.still=stable
          if(!action||action==='door'&&t<2.127||i%7&&i<count)continue
          const [w,h]=item.paperSize
          for(const view of [shot,stable]){
            rig.camera.aspect=aspect
            rig.camera.updateProjectionMatrix()
            rig.direct(view)
            for(const x of [-w/2,w/2])for(const y of [-h/2,h/2]){
              const p=item.paper.localToWorld(v(x,y,.002)).project(rig.camera)
              assert.ok(Math.max(Math.abs(p.x),Math.abs(p.y))<.946&&Math.abs(p.z)<1,
                `${slot} ${aspect} 第 ${t} 秒纸页角 ${p.toArray()}`)
            }
          }
        }
      }
    }
  }
})

test('从盒侧开始六件动作都可在回正的前后半段接管，缩放与转向不会被下一帧覆盖',()=>{
  const {gifts,contents,rig}=studio()
  const close=(a,b)=>{
    assert.ok(eyeOf(a).distanceTo(eyeOf(b))<1e-6)
    assert.ok(a.aim.distanceTo(b.aim)<1e-6&&Math.abs(a.fov-b.fov)<1e-6)
  }
  for(const [id,spec] of Object.entries(performances)){
    for(const reduced of [false,true])for(const at of [0,.21,.79,1]){
      const slot=reduced?'ivory':'red'
      const story=makeStory({fixed:{[slot]:id},seed:777},7177),{s}=story
      contents.prepare(s.round)
      const pack=gifts.boxes[slot],item=contents.models[slot]
      story.free()
      story.open(slot)
      const g=s.gift
      const frame={gift:g,story:null,time:12,round:s.round,reduced}
      g.age=untying+spec.show
      g.show=spec.show
      g.orbit={x:id==='train'?-1.69:1.69,y:.24,zoom:.694}
      gifts.update(frame)
      contents.update(frame)
      const aspect=reduced?390/844:1366/768
      rig.resize(844*aspect,844)
      const entry=rig.freeView()
      const shot=()=>giftView(g,pack,item,entry,aspect,reduced)
      const before=shot()
      assert.ok(story.operate(spec.core[0]))
      centerGift(g,reduced)
      contents.update(frame)
      close(before,shot())
      const span=g.startOrbit.span
      story.tick(playSeconds('gift',at*span))
      contents.update(frame)
      updateGiftOrbit(g)
      const active=shot()
      if(at===1){
        assert.equal(g.startOrbit,null)
        assert.deepEqual(g.orbit,{x:0,y:0,zoom:1})
        assert.ok(!active.dissolve)
        continue
      }
      assert.ok(!active.dissolve)
      const main=active
      for(const close of [.001,.099,.387,.762]){
        const back=giftView({...g,close,before:g.age},pack,item,entry,aspect,reduced)
        assert.ok(!back.dissolve)
        if(close===.001)assert.ok(eyeOf(back).distanceTo(eyeOf(active))<.0001)
      }
      takeGiftOrbit(g)
      close(main,shot())
      assert.ok(!shot().dissolve&&g.startOrbit===null)
      g.orbit.x-=.027*Math.sign(g.orbit.x||1)
      g.orbit.zoom*=1.12
      const keep={...g.orbit}
      assert.ok(Math.abs(shot().radius/main.radius-1.12)<1e-6)
      for(let i=0;i<60;i++){
        story.tick(1/60)
        updateGiftOrbit(g)
        takeGiftOrbit(g)
        assert.deepEqual(g.orbit,keep)
      }
      assert.ok(!shot().dissolve)
    }
  }
})

test('最靠近盒侧的两端回正全程只有一个机位，车头、足球、快门和双环留在画内',()=>{
  const {gifts,contents,rig}=studio()
  for(const [id,spec]of Object.entries(performances)){
    for(const slot of slots)for(const reduced of [false,true])for(const x of [-1.69,1.69])for(const y of [-.398,.762]){
      const story=makeStory({fixed:{[slot]:id},seed:777},7177),{s}=story
      contents.prepare(s.round)
      story.free()
      story.open(slot)
      const gift=s.gift,pack=gifts.boxes[slot],item=contents.models[slot]
      gift.age=untying+spec.show
      gift.show=spec.show
      gift.orbit={x,y,zoom:.654}
      const frame={story:null,time:0,round:s.round,gift,reduced}
      gifts.update(frame)
      contents.update(frame)
      assert.ok(story.operate(spec.core[0]))
      centerGift(gift,reduced)
      const screens=[[1366,768],[390,844],[320,960]].map(([w,h])=>({w,h}))
      const hz=120,count=Math.ceil(playSeconds('gift',gift.startOrbit.span)*hz)
      for(let i=0;i<=count;i++){
        const t=gift.elapsed=i/150
        gift.show=spec.show+t
        gift.age=untying+gift.show
        updateGiftOrbit(gift)
        let marker
        if(i%12===0){
          frame.time=playSeconds('gift',gift.age)
          contents.update(frame)
          if(id==='cleats'){
            marker=ballMotion(1,t).point
            marker.y+=turfY
          }else if(id==='train')marker=trainHead(gift)
          else if(id==='whale'){
            const point=whalePose(gift)
            marker=v(point.x,point.y,point.z)
          }
          if(marker)pack.root.localToWorld(marker)
          else if(id==='musicBox'||id==='camera')marker=item.targets.find(k=>k.action===spec.core[0]).node.getWorldPosition(v())
        }
        for(const screen of screens){
          const {w,h,last}=screen
          const shot=giftView(gift,pack,item,null,w/h,reduced,null,h)
          assert.ok(!shot.dissolve)
          if(last){
            const cos=Math.cos(last.pitch)*Math.cos(shot.pitch)*Math.cos(last.yaw-shot.yaw)+Math.sin(last.pitch)*Math.sin(shot.pitch)
            // 全部手势行程近一百度，叠加礼物原本的跟拍。再快也不可在一帧内急转。
            const turn=Math.acos(Math.min(1,cos))*180/Math.PI*hz
            assert.ok(turn<30&&Math.abs(Math.log(span(shot)/span(last)))*hz<1.1,`${id} ${slot} ${t} ${turn}`)
          }
          screen.last=shot
          if(!marker)continue
          rig.resize(w,h)
          rig.direct(shot)
          const p=marker.clone().project(rig.camera)
          assert.ok(Math.max(Math.abs(p.x),Math.abs(p.y))<.97&&Math.abs(p.z)<1,`${id} ${slot} ${t} 出画 ${p.toArray()}`)
        }
      }
      assert.deepEqual(gift.orbit,{x:0,y:0,zoom:1})
    }
  }
})

test('小角度回正保持缓动，手势中断后不再拉回',()=>{
  const g={action:'moon',locked:5.8,elapsed:0,orbit:{x:.051,y:.009,zoom:.981}}
  centerGift(g)
  assert.ok(g.startOrbit.near)
  g.elapsed=g.startOrbit.span*.5
  updateGiftOrbit(g)
  assert.ok(Math.abs(g.orbit.x-.0255)<1e-6)
  takeGiftOrbit(g)
  g.elapsed=2
  updateGiftOrbit(g)
  assert.ok(Math.abs(g.orbit.x-.0255)<1e-6)
  assert.equal(g.startOrbit,null)
})

test('扳杆等短动作不强行回正，解锁和再次操作均不打断当前视角',()=>{
  const g={action:'lever',locked:.32,elapsed:0,orbit:{x:-1.14,y:.26,zoom:1.41}}
  centerGift(g)
  g.elapsed=.216
  updateGiftOrbit(g)
  takeGiftOrbit(g)
  assert.equal(g.startOrbit,null)
  assert.deepEqual(g.orbit,{x:-1.14,y:.26,zoom:1.41})
  g.elapsed=g.locked
  updateGiftOrbit(g)
  assert.equal(g.startOrbit,null)
  g.elapsed=0
  centerGift(g)
  assert.equal(g.startOrbit,null)
})

test('弧窗两侧的提灯按真实灯面响应，固定机位和演奏后按像素取整都能点中',t=>{
  const {scene,gifts,contents,rig}=studio()
  t.after(()=>{delete globalThis.innerWidth;delete globalThis.innerHeight})
  for(const slot of slots)for(const reduced of [false,true]){
    const story=makeStory({fixed:{[slot]:'musicBox'},seed:777},7177),{s}=story
    contents.prepare(s.round)
    const picker=projector(rig.camera,null,{snow:[]},{},{actors:{}},gifts,contents,null,story)
    story.free()
    story.open(slot)
    const gift=s.gift,pack=gifts.boxes[slot],item=contents.models[slot]
    const lamp=item.targets.find(a=>a.action==='lamp').surface
    for(const played of [false,true]){
      if(played)assert.ok(story.operate('wind'))
      story.tick(13)
      const frame={story:null,time:s.time,gift,round:s.round,reduced,quality:1}
      gifts.update(frame)
      contents.update(frame)
      scene.updateMatrixWorld(true)
      for(const [w,h]of sizes){
        globalThis.innerWidth=w
        globalThis.innerHeight=h
        rig.resize(w,h)
        rig.direct(giftView(gift,pack,item,rig.freeView(),w/h,reduced))
        const position=picker.target('lamp')
        const pane=picker.project(lamp.localToWorld(v(-.013,.033,.019)))
        for(const {x,y} of [position,pane]){
          assert.equal(picker.pick(x,y),'lamp',`${slot} ${w}×${h} 减动 ${reduced}`)
          assert.equal(picker.pick(Math.round(x),Math.round(y),true),'lamp')
        }
      }
    }
  }
})

test('雪兔从坡上走到琴台左侧，脚趾贴雪，身上最外层绒毛也让开盒壁与缎带',()=>{
  const {scene,mats,gifts,contents}=studio()
  const cast=makeCast(scene,mats,planTree()),actor=cast.actors.rabbit
  const story=makeStory({fixed:{green:'musicBox'},seed:777},7177),{s}=story
  contents.prepare(s.round)
  const pack=gifts.boxes.green,local=new Matrix4()
  const {w,d,h}=pack.spec
  for(const aspect of [16/9,390/844])for(const reduced of [false,true]){
    story.free()
    story.open('green')
    const g=s.gift
    let last
    for(let i=0;i<=372;i++){
      g.show=i/120
      g.age=untying+g.show
      const frame={gift:g,story:null,time:playSeconds('gift',g.age),round:s.round,reduced,quality:1,aspect}
      gifts.update(frame)
      contents.update(frame)
      const b=cast.update(frame)
      const feet=actor.legs.map(leg=>leg.end.localToWorld(leg.pad.clone()))
      for(const [j,p] of feet.entries()){
        const gap=p.y-terrain(p.x,p.z)
        const mark=b.rabbitFeet[j]
        assert.ok(p.distanceTo(mark.point)<1e-6)
        assert.ok(mark.kind==='snow'?Math.abs(gap)<1e-6:gap>=-1e-6)
        if(last)assert.ok(last[j].distanceTo(p)<.024,'脚尖突然换位 '+g.show)
      }
      last=feet
      if(i%6)continue
      pack.body.updateWorldMatrix(true,false)
      local.copy(pack.body.matrixWorld).invert()
      let clearance=Infinity
      characterPoints(actor,p=>{
        p.applyMatrix4(local)
        clearance=Math.min(clearance,Math.max(Math.abs(p.x)-w/2,Math.abs(p.z)-d/2,p.y-h,-p.y))
      })
      assert.ok(clearance>.14,'脚步侵入盒壁或左侧缎带 '+g.show)
    }
  }
})

test('听琴时先看清落脚与触窗，再看上弦全行程，三盒的双环均不出画',()=>{
  const {scene,mats,gifts,contents,rig}=studio()
  const cast=makeCast(scene,mats,planTree())
  const spec=performances.musicBox,hz=120
  for(const slot of slots){
    const story=makeStory({fixed:{[slot]:'musicBox'},seed:777},7177),{s}=story
    contents.prepare(s.round)
    story.free()
    story.open(slot)
    const g=s.gift,item=contents.models[slot],pack=gifts.boxes[slot]
    const grip=item.targets.find(target=>target.action==='wind').node
    const screens=[...sizes,[675,632],[1080,1000]].map(([w,h])=>{
      rig.resize(w,h)
      return {aspect:w/h,height:h,base:rig.freeView(),last:null}
    })
    for(const action of [null,'wind','wind']){
      if(action)assert.ok(story.operate(action))
      const duration=action?spec.duration:spec.show
      const count=Math.round(playSeconds('gift',duration)*hz)
      for(let i=0;i<=count;i++){
        const t=i===count?duration:duration*i/count
        g.elapsed=action?t:0
        g.show=action?spec.show+t:t
        g.age=untying+g.show
        const landing=!action&&t>=4.224&&(t<4.248||i%18===0||i===count)
        const check=landing||action&&i%(t<.65?2:17)===0
        if(i===0||check){
          const frame={gift:g,story:null,time:playSeconds('gift',g.age),round:s.round,reduced:false,quality:1}
          gifts.update(frame)
          contents.update(frame)
          if(landing)cast.update(frame)
          grip.updateWorldMatrix(true,true)
        }
        const detail=item.view(g).insert
        if(action&&t>=.227&&t<2.38)assert.ok(detail.weight>0)
        if(action&&t>=1.618&&t<2.38)assert.equal(detail.weight,1)
        for(const screen of screens){
          const {aspect,base,height,last}=screen
          const shot=giftView(g,pack,item,base,aspect,false,base,height)
          assert.ok(!shot.dissolve)
          if(last)compare(last,shot,hz,'听琴'+slot,t)
          screen.last=shot
          if(action&&t===0)screen.overview=span(shot)
          if(action&&t>=.227&&t<2.38){
            assert.ok(span(shot)<screen.overview*.976,'首段上弦未推近')
            if(t>=1.618)assert.ok(span(shot)<screen.overview*.61,'双环特写不足')
          }
          if(!check)continue
          const stable=giftView(g,pack,item,base,aspect,true)
          if((action||t>=1.43)&&screen.still)assert.deepEqual(stable,screen.still)
          screen.still=stable
          rig.camera.aspect=aspect
          rig.camera.updateProjectionMatrix()
          for(const view of [shot,stable]){
            rig.direct(view)
            if(landing){
              const bound=extent(cast.actors.squirrel,rig.camera)
              assert.ok(bound<.97,`${slot} ${aspect} 第 ${t} 秒落脚轮廓 ${bound}`)
              if(slot==='green'){
                const rabbit=extent(cast.actors.rabbit,rig.camera)
                assert.ok(rabbit<.97,`${aspect} 第 ${t} 秒兔耳或脚尖出画 ${rabbit}`)
              }
            }
            if(g.show<5.13)continue
            const p=v()
            let edge=0,left=1,right=-1
            grip.traverseVisible(node=>{
              if(!node.isMesh)return
              const attr=node.geometry.attributes.position
              for(let j=0;j<attr.count;j++){
                p.fromBufferAttribute(attr,j).applyMatrix4(node.matrixWorld).project(rig.camera)
                edge=Math.max(edge,Math.abs(p.x),Math.abs(p.y))
                left=Math.min(left,p.x)
                right=Math.max(right,p.x)
              }
            })
            assert.ok(edge>0&&edge<.97,`${slot} ${aspect} 第 ${t} 秒双环轮廓 ${edge}`)
            if(!action&&i===count&&view===stable&&aspect<.7){
              assert.ok((right-left)/2>.045,'双环在小屏上过窄')
              assert.ok(Math.abs((right+left)/2)<.34,'小屏发条过于靠边')
            }
          }
        }
      }
    }
  }
})
