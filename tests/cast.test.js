import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, Quaternion, Raycaster, Scene, Triangle } from 'three'
import { basketPressure, terrain } from '../src/clearing.js'
import { makeGifts } from '../src/gifts.js'
import { makeContents } from '../src/contents.js'
import { makeRound, performances } from '../src/selection.js'
import { untying } from '../src/story.js'
import { flightHome } from '../src/homeward.js'
import { homeBeat } from '../src/beats.js'
import { eyeOf, storyView } from '../src/cinematography.js'
import { growFir } from '../src/branches.js'
import { planTree, gifts } from '../src/layout.js'
import { materials } from '../src/materials.js'
import { makeOrnaments } from '../src/ornaments.js'
import { v } from '../src/shared.js'
import { makeCast } from '../src/cast/index.js'
import { clapTime } from '../src/cast/animals.js'
import { EYE, LIGHT } from '../src/cast/sculpt.js'
import { capLift, pressureUniforms } from '../src/cast/pressure.js'
import { along, blocking, goldBeat, hold, liftFrame, parcelBeat } from '../src/cast/blocking.js'
import { hoofContact, hoofOffset, trot } from '../src/cast/riders.js'
import { handles, handoff, uncover } from '../src/cast/carry.js'
import { cup, drawbar } from '../src/cast/tow.js'
import { landTime } from '../src/wrapping.js'
import { forks, gripAt, handhold, loaded, perchRadius, perchWidth } from '../src/cast/climb.js'
import { rigging } from '../src/cast/hoist.js'
import { starBeat } from '../src/cast/star.js'
import { boughs, hornRest, talon } from '../src/cast/perch.js'

const plan=planTree()
growFir(plan)
const cast=makeCast(new Group(),{},plan)
const {rabbit,squirrel,robin,deer,santa}=cast.actors
const world=n=>n.getWorldPosition(v())
const run=(story,aspect=16/9,other={})=>cast.update({story,aspect,time:story??0,seed:52,quality:1,...other})
const values=()=>Object.values(cast.actors).flatMap(a=>a.root.visible?
  a.nodes.flatMap(n=>n.matrixWorld.elements):[0])
const finite=()=>assert.ok(values().every(Number.isFinite))
const near=(a,b,e=.00001)=>assert.ok(a.distanceTo(b)<e,`${a.toArray()} 与 ${b.toArray()} 间距超过 ${e}`)
function sight(actor,target) {
  const [left,right]=actor.eyes
  const line=left.getWorldDirection(v()).add(right.getWorldDirection(v()))
  const mid=world(left).lerp(world(right),.5)
  return line.angleTo(target.clone().sub(mid))
}

test('五位角色都具备独立关节、近景细节和动态拾取锚点',()=>{
  run(80)
  for(const a of Object.values(cast.actors)){
    assert.ok(a.nodes.includes(a.head))
    assert.ok(a.nodes.length>=12&&a.nodes.length<=48)
    assert.equal(a.blocks.length,2)
    assert.ok(a.targets.length>0)
    assert.ok(a.targets.every(q=>q.radius>0&&q.node.parent))
  }
  assert.equal(santa.arms.length,2)
  assert.equal(deer.legs.length,4)
  assert.equal(deer.bells.length,3)
  assert.ok(squirrel.tail.length>=4)
  assert.ok(rabbit.ears[0]!==rabbit.ears[1])
  assert.equal(robin.wings.length,2)
})

test('回应和合影按实际摄影机补足面部细节，回到远景不重演姿势',()=>{
  run(80,16/9,{eye:v(0,90,0)})
  const pose=values()
  for(const a of Object.values(cast.actors)){
    const face=a.head.getWorldPosition(v()),far=v(0,90,0)
    for(const quality of [.7,.86,1]){
      cast.details(far,quality)
      assert.ok(a.blocks[0].visible&&!a.blocks[1].visible)
      for(const [eye,other]of [[face,far],[far,face],[face,null]]){
        cast.details(eye,quality,other)
        assert.ok(a.blocks[0].visible&&a.blocks[1].visible)
        assert.deepEqual(values(),pose)
      }
      cast.details(far,quality)
      assert.ok(a.blocks[0].visible&&!a.blocks[1].visible)
    }
  }
})

test('雪兔和松鼠仰起下巴时颏底与头顶闭合，截面朝向和外轮廓保持不变',()=>{
  for(const actor of [rabbit,squirrel]){
    const {geometry}=actor.blocks[0],head=actor.head.userData.bone
    const {position,bone}=geometry.attributes
    const faces=geometry.index.array,tri=new Triangle()
    const ends=actor===rabbit?[[-.116,.039,.031,.035],[.14,-.024,.001,.001]]:
      [[-.095,.046,.014,.011],[.123,-.018,.001,.001]]
    for(const [y,z,rx,rz]of ends){
      let area=0,count=0
      const points=[tri.a,tri.b,tri.c]
      for(let k=0;k<faces.length;k+=3){
        if(bone.getX(faces[k])!==head)continue
        for(let i=0;i<3;i++)points[i].fromBufferAttribute(position,faces[k+i])
        if(points.some(p=>Math.abs(p.y-y)>1e-6))continue
        assert.ok(tri.getNormal(v()).y*Math.sign(y)>.999)
        assert.ok(points.some(p=>Math.abs(p.x)<1e-6&&Math.abs(p.z-z)<1e-6))
        area+=tri.getArea()
        count++
      }
      assert.equal(count,64)
      const ellipse=Math.PI*rx*rz
      assert.ok(area>.998*ellipse&&area<1.002*ellipse)
    }
  }
})

test('五双眼睛沿各自眼眶闭合，高光和眼珠同层，老人留一眼回应',()=>{
  for(const [id,actor] of Object.entries(cast.actors)){
    const {eyeBounds,blink}=actor.mat.uniforms
    assert.equal(eyeBounds.value.x,actor.eyes[0].userData.bone)
    assert.equal(eyeBounds.value.y,actor.eyes[1].userData.bone)
    assert.ok(eyeBounds.value.z>0&&eyeBounds.value.w>0)
    for(const [time,closed] of [[.125,1],[.25,0],[.125,1]]){
      run(null,16/9,{time:1.8,seed:7177,blink:{id,t:time}})
      assert.deepEqual(blink.value.toArray(),[closed,closed])
      for(const eye of actor.eyes)near(eye.scale,v(1,1,1))
    }
    for(const eye of actor.eyes){
      const {bone,finish}=actor.blocks[0].geometry.attributes
      const kinds=new Set()
      for(let i=0;i<bone.count;i++)if(bone.getX(i)===eye.userData.bone)kinds.add(finish.getX(i))
      assert.ok(kinds.has(EYE)&&kinds.has(LIGHT))
    }
  }
  run(null,16/9,{action:{id:'santa',variant:2,box:'red',t:4.939}})
  assert.deepEqual(santa.blink.toArray(),[1,0])
})

test('80 秒任意定位均得到有限矩阵，逆序重访独立于上次表演',()=>{
  const times=[0,6.9,9.12,11.6,25.7,28.03,31.68,35.46,36.931,39.28,42.55,47.582,
    48.41,51.396,54.127,55.983,60.737,61.592,63.414,66.124,67.749,69.89,72.918,76.871,80]
  for(const aspect of [16/9,390/844]){
    const before=times.map(t=>{
      run(t,aspect)
      finite()
      return values()
    })
    for(let i=times.length-1;i>=0;i--){
      run(null,aspect,{time:12.1,action:{id:'santa',variant:0,t:2.37}})
      run(times[i],aspect)
      assert.deepEqual(values(),before[i])
    }
    const first=blocking(plan,0,aspect),last=blocking(plan,80,aspect)
    for(const id of Object.keys(cast.actors))near(first[id],last[id])
    for(const [i,spec] of gifts.entries())near(last.boxes[i],v(spec.x,-.137,spec.z))
  }
})

test('挂点与真实演员同步。鸟喙衔线、两侧托球、松鼠扶套筒',()=>{
  for(const time of [5.2,16.7,23.25,24,24.26,25.3]) {
    const {basket,gold}=run(time)
    near(gold,basket.clone().add(v(.038,.295,.053)))
  }
  for(const [time,key,index] of [[28.03,'gold',22],[33.409,'bow',3],[36.95,'red',14],
    [39.35,'ice',4],[47.62,'globe',0]]){
    near(run(time)[key],plan.ornaments[index].point)
  }
  for(let i=0;i<=50;i++){
    const t=35.25+4.55*i/50
    const b=run(t)
    near(world(robin.bill),b.bird)
    assert.ok(b.wire>=0&&b.wire<=1)
  }
  for(const [start,end,actor,key,radius] of [
    [25.71,28.026,rabbit,'gold',.153],[35.71,36.948,squirrel,'red',.092],
    [37.79,39.33,squirrel,'ice',.117],[41.55,45.64,rabbit,'globe',.347],
    [41.55,47.58,squirrel,'globe',.347],
  ]){
    for(let i=0;i<=20;i++){
      const b=run(start+(end-start)*i/20)
      for(const arm of actor.arms)assert.ok(Math.abs(world(arm.end).distanceTo(b[key])-radius)<.039)
      assert.ok(world(actor.nose).distanceTo(b[key])>radius-.003)
    }
  }
  for(const t of [48.85,49.7,50.31,51.32,51.467]){
    const sleeve=run(t).star.clone().add(v(0,-.371,0))
    for(const arm of squirrel.arms)near(world(arm.end),sleeve,.077)
  }
})

function vertices(actor,node,accept=()=>true) {
  const list=[]
  for(const piece of actor.blocks){
    const {bone,position}=piece.geometry.attributes
    for(let i=0;i<bone.count;i++){
      if(bone.getX(i)!==node.userData.bone||bone.getZ(i)>0)continue
      const p=v().fromBufferAttribute(position,i)
      if(accept(p))list.push(p)
    }
  }
  assert.ok(list.length>0)
  return list
}

function branchContact() {
  const {sprigs,beds}=cast.bench.roost
  const props=new Map()
  for(const {id,tip,origin,binding} of sprigs)if(id){
    const wood=vertices(beds.find(batch=>batch.nodes.includes(tip)),tip)
    assert.ok(binding.parent)
    const {yaw}=forks[id]
    const {back,below,radius,width=perchWidth}=gripAt(id)
    const at=loaded(id,0)
    const support=(p,limit)=>{
      const nearest=wood.reduce((a,b)=>a.distanceToSquared(p)<b.distanceToSquared(p)?a:b)
      near(nearest,p,limit)
      return nearest.clone().sub(origin)
    }
    const feet=[],paws=[]
    for(const [i,leg] of squirrel.legs.entries()){
      const side=2*i-1
      const axis=along(at,yaw,side*perchWidth,0,0)
      feet.push(support(along(axis,yaw+side*.103,0,0,leg.pad.z),.003))
      paws.push(support(along(at,yaw,side*width,below+radius,back),.006))
    }
    props.set(id,{feet,paws,tip,origin})
  }
  return props
}

test('承重叉枝的木芯、侧梢和覆雪在静景与换脚时不碰挂球',()=>{
  const p=v(),a=v(),b=v()
  const shells=plan.ornaments.filter(item=>item.type!=='bow')
  for(const t of [29.35,40.43,80]){
    run(t)
    for(const rig of cast.bench.roost.beds){
      const matrices=rig.mat.uniforms.bones.value
      for(const batch of rig.blocks){
        const {bone,position}=batch.geometry.attributes
        for(let i=0;i<bone.count;i++){
          p.fromBufferAttribute(position,i)
          a.copy(p).applyMatrix4(matrices[bone.getX(i)])
          if(bone.getZ(i)>0)a.lerp(b.copy(p).applyMatrix4(matrices[bone.getY(i)]),bone.getZ(i))
          for(const item of shells)if(a.distanceToSquared(item.point)<(item.radius+.012)**2)
            assert.fail('承重支杈侵入挂球 '+plan.ornaments.indexOf(item)+'，原片 '+t)
        }
      }
    }
  }
})

test('知更鸟正反 60 Hz 在低枝、高枝和归巢时脚趾先伸后扣，起跳前先松趾',()=>{
  const props={}
  const {sprigs,beds}=cast.bench.roost
  for(const {bird,tip,origin,binding} of sprigs)if(bird){
    assert.ok(binding.parent)
    const {at,yaw}=boughs[bird]
    const wood=vertices(beds.find(a=>a.nodes.includes(tip)),tip)
    const pads=[-1,1].map(side=>{
      const p=along(at,yaw,side*talon.width,talon.sag,talon.offset)
      const surface=wood.reduce((a,b)=>a.distanceToSquared(p)<b.distanceToSquared(p)?a:b)
      near(surface,p,.001)
      return surface.clone().sub(origin)
    })
    props[bird]={tip,pads}
  }
  for(const dir of [1,-1]){
    const counts={watch:0,spire:0,nest:0}
    let hops=0
    for(const [lo,hi,free] of [[41.45,45.94],[52.7,55.4],[57.97,58.94],[0,4.6,true]]){
      const total=Math.round((hi-lo)*60)
      const last=[null,null]
      for(let i=0;i<=total;i++){
        const t=lo+(dir===1?i:total-i)/60
        const b=free?run(null,16/9,{time:t,action:{id:'robin',t}}):run(t)
        if(!b.robinRest){
          assert.ok(b.robinFeet.every(q=>q.kind==='air'&&!q.weight))
          hops++
          continue
        }
        const {id,grasp}=b.robinRest
        const {tip,pads}=props[id]
        for(const [j,leg] of robin.legs.entries()){
          const pad=leg.end.localToWorld(v(0,-talon.pad,0))
          near(pad,tip.localToWorld(pads[j].clone()),.001)
          const local=tip.worldToLocal(pad.clone())
          if(last[j])near(last[j],local,.001)
          last[j]=local
          assert.equal(leg.upper.userData.stretch,1)
          if(grasp===1){
            counts[id]++
            for(const node of [leg.fingers,leg.hallux]){
              const end=node.localToWorld(v(0,-.035,node===leg.fingers?-.0028:.0028))
              assert.ok(end.y<pad.y-.034)
              const p=leg.end.worldToLocal(end)
              assert.ok(Math.abs(Math.hypot(p.y+talon.pad+talon.radius,p.z)-talon.radius)<.001)
            }
          }
        }
      }
    }
    assert.ok(hops>270&&counts.watch>390&&counts.spire>165&&counts.nest>112)
  }
})

test('扶星正反 60 Hz 牵绳、分叉落脚、扶正套筒与内肩承托',()=>{
  const wood=branchContact()
  const decor=makeOrnaments(new Group(),plan,materials())
  const ray=new Raycaster()
  const pads=squirrel.legs.map(l=>vertices(squirrel,l.end,p=>p.y<-.011))
  const paws=squirrel.arms.map(l=>vertices(squirrel,l.end))
  const point=v()
  for(const dir of [1,-1]){
    const last=[null,null],rests=new Set()
    let installed=0,air=0
    for(let i=0;i<=626;i++){
      const t=47.763+(dir===1?i:626-i)/60
      const b=run(t)
      if(t>=starBeat.enter&&t<=starBeat.release){
        near(world(robin.bill),b.starRig.beak)
        assert.ok(Math.abs(world(robin.bill).distanceTo(b.starRig.eye)-.346)<.00001)
      }
      if(b.perchStep.air){
        assert.ok(b.squirrelFeet.every(m=>m.kind==='air'&&!m.weight))
        assert.equal(b.starGrip,0)
        air++
      }
      if(t>=starBeat.axis&&t<=starBeat.seat){
        near(b.squirrel,forks.crown.at)
        assert.equal(b.starGrip,1)
        assert.ok(Math.hypot(b.star.x-.003,b.star.z)<.00001)
        assert.equal(b.starRig.rotation.z,0)
        installed++
      }
      for(const [i,leg] of squirrel.legs.entries()){
        const mark=b.squirrelFeet[i]
        assert.equal(leg.upper.userData.stretch,1)
        assert.equal(squirrel.arms[i].upper.userData.stretch,1)
        if(!mark.weight){last[i]=null;continue}
        const {tip,feet}=wood.get(mark.id)
        const aim=tip.localToWorld(feet[i].clone())
        const pad=leg.end.localToWorld(leg.pad.clone())
        near(pad,aim,.003)
        const local=tip.worldToLocal(pad.clone())
        if(last[i]?.id===mark.id)near(last[i].local,local,.002)
        last[i]={id:mark.id,local}
        let gap=Infinity
        for(const p of pads[i])gap=Math.min(gap,point.copy(p).applyMatrix4(leg.end.matrixWorld).distanceTo(aim))
        assert.ok(gap<.006,'脚掌与真木分叉间隙 '+gap+'，原片 '+t)
        if(b.starGrip!==1)continue
        rests.add(mark.id)
        const hand=squirrel.arms[i].end
        near(world(hand),b.starRig.sleeve,.077)
        let palm=Infinity
        for(const p of paws[i]){
          point.copy(p).applyMatrix4(hand.matrixWorld).sub(b.star)
          if(point.y<-.407||point.y>-.314)continue
          const radius=.038+.014*(-point.y-.222)/.221
          palm=Math.min(palm,Math.hypot(point.x,point.z)-radius)
        }
        assert.ok(Math.abs(palm)<.008,'套筒和掌心间隙 '+palm+'，原片 '+t)
      }
    }
    assert.ok(installed>=20&&air>=247)
    assert.deepEqual(rests,new Set(['star1','star2','star3','star5','crown']))
  }
  // 从下口向上发射穿腔射线，实际金属网格须到木芽顶端才挡住光线。
  const t=starBeat.seat,b=run(t)
  decor.update(t,-1,false,t,b)
  decor.star.updateMatrixWorld(true)
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8
    ray.set(v(.003+.027*Math.cos(a),8.938,.027*Math.sin(a)),v(0,1,0))
    const first=ray.intersectObject(decor.star)[0]
    assert.ok(Math.abs(first.point.y-9.165)<.00001)
  }
})

test('纪念球正反 60 Hz 托举、上蹬、两侧绳长、横杆承重与先踏枝后脱钩',()=>{
  const {bar,yoke,eyes}=cast.bench.pulley
  const {enter,board,taut,rise,stop,step,land,hook,release,width,depth}=rigging
  const props=branchContact()
  const site=plan.ornaments[0]
  const first=run(rise).rig.length,last=run(stop).rig.length
  const members=[rabbit,squirrel].map(actor=>({
    actor,feet:actor.legs.map(leg=>vertices(actor,leg.end,p=>p.y<-.01)),
    paws:actor.arms.map(arm=>vertices(actor,arm.end)),
    face:vertices(actor,actor.nose),
  }))
  const p=v()
  for(const dir of [1,-1]){
    const prev=new Map()
    let aboard=0,installed=0,hop=0
    for(let i=0;i<=466;i++){
      const t=39.96+(dir===1?i:466-i)/60
      const b=run(t)
      const {rig,globe}=b
      const plate=bar.matrixWorld.clone().invert()
      if(t>=41.33&&t<rise)assert.ok(Math.abs(globe.y-.591)<1e-6,'绳子绷紧前球不能提前起升')
      if(t>taut&&t<release)assert.equal(rig.tension,1)
      if(t>enter&&t<board){
        assert.ok(b.squirrelFeet.every(q=>q.kind==='air'&&!q.weight))
        hop++
      }
      if(t>board&&t<step){
        assert.ok(b.squirrelFeet.every(q=>q.kind==='stirrup'&&q.weight))
        aboard++
      }
      if(t>=rise&&t<=stop){
        assert.ok(Math.abs(first+(last-first)*rig.turn-rig.length)<1e-6)
        for(const [j,eye] of eyes.entries()){
          const exit=yoke.localToWorld(v((2*j-1)*(width*.5-.018),-.03,0))
          assert.ok(Math.abs(world(eye).distanceTo(exit)-rig.length)<1e-6)
        }
      }
      if(t>=land&&t<=release){
        assert.ok(b.squirrelFeet.every(q=>q.weight&&q.id==='landing'))
        installed++
      }
      if(t>=hook&&t<=release){
        const load=pressureUniforms.uGlobeHook.value.w
        near(rig.loop,site.anchor.clone().add(v(0,-load,0)))
      }
      for(const {actor,feet,paws,face} of members){
        if(actor===squirrel&&t<41.284)continue
        const grip=actor===rabbit?t>=40.03&&t<=45.643:t>=41.51&&t<=release
        if(grip)for(const vertex of face){
          assert.ok(p.copy(vertex).applyMatrix4(actor.nose.matrixWorld).distanceTo(globe)>site.radius)
        }
        const marks=b[actor.name+'Feet']
        if(actor===rabbit||t>=board||t<=enter)assert.ok(marks.some(q=>q.weight))
        for(const [j,leg] of actor.legs.entries()){
          const arm=actor.arms[j],mark=marks[j]
          assert.equal(leg.upper.userData.stretch,1)
          assert.equal(arm.upper.userData.stretch,1)
          if(grip){
            let touch=Infinity
            for(const vertex of paws[j]){
              touch=Math.min(touch,p.copy(vertex).applyMatrix4(arm.end.matrixWorld).distanceTo(globe)-site.radius)
            }
            assert.ok(Math.abs(touch)<.01,actor.name+' 爪与纪念球间隙 '+touch+'，原片 '+t)
          }
          if(!mark.weight){prev.delete(leg);continue}
          const spot=leg.end.localToWorld(leg.pad.clone())
          near(spot,mark.point,.001)
          if(mark.kind==='branch'){
            const {tip,feet}=props.get(mark.id)
            near(spot,tip.localToWorld(feet[j].clone()),.003)
            tip.worldToLocal(spot)
          }else{
            const on=mark.kind==='stirrup'
            if(on)spot.applyMatrix4(plate)
            else assert.equal(mark.kind,'snow')
            let gap=Infinity
            for(const vertex of feet[j]){
              p.copy(vertex).applyMatrix4(leg.end.matrixWorld)
              if(on){
                p.applyMatrix4(plate)
                if(p.y<.004)assert.ok(Math.abs(p.x)<width/2-.035&&Math.abs(p.z)<depth/2-.005)
                gap=Math.min(gap,p.y)
              }else gap=Math.min(gap,p.y-terrain(p.x,p.z))
            }
            assert.ok(Math.abs(gap)<.01,actor.name+' 足底与 '+mark.kind+' 间隙 '+gap+'，原片 '+t)
          }
          if(prev.get(leg)?.kind===mark.kind)near(spot,prev.get(leg).spot,.002)
          prev.set(leg,{kind:mark.kind,spot})
        }
      }
    }
    assert.ok(aboard>110&&installed>=8&&hop>17)
  }
})

test('尾腹绕开攀枝时的脸与眼，脚蹬迎面落下时整条尾链让出横杆和双绳',()=>{
  const {bar,yoke,eyes}=cast.bench.pulley
  const {width,depth,thick}=rigging
  const tail=squirrel.tail.map(n=>n.userData.bone)
  const bones=squirrel.mat.uniforms.bones.value
  const vertices=[]
  for(const mesh of squirrel.blocks){
    const {bone,position}=mesh.geometry.attributes
    for(let i=0;i<position.count;i++){
      if(!tail.includes(bone.getX(i)))continue
      vertices.push([v().fromBufferAttribute(position,i),bones[bone.getX(i)],bones[bone.getY(i)],bone.getZ(i)])
    }
  }
  assert.ok(vertices.length>2000)
  const q=v(),p=v(),r=v(),hit=v()
  const sample=(t,board)=>{
    run(t)
    const head=world(squirrel.head)
    const rays=t>=47.47&&t<=51.12?[[1366,768,78],[390,844,149],[568,320,77],[320,960,125]].flatMap(([w,h,room])=>{
      return [false,true].map(low=>eyeOf(storyView(t,null,null,w/h,low,h,room)).sub(head).normalize())
    }):[]
    const ropes=board?eyes.map((e,i)=>{
      const a=yoke.localToWorld(v((2*i-1)*(width*.5-.018),-.03,0)),axis=world(e).sub(a)
      return {a,axis,len:axis.lengthSq()}
    }):[]
    const inv=board?bar.matrixWorld.clone().invert():null
    let headGap=1,panelGap=1,ropeGap=1,visibleGap=1
    for(const [point,first,last,w] of vertices){
      p.copy(point).applyMatrix4(first)
      if(w)p.lerp(q.copy(point).applyMatrix4(last),w)
      headGap=Math.min(headGap,p.distanceToSquared(head))
      // 即使在三维空间离头很远，前景的绒尾也可能遮住脸，按主片实际眼点再验一次。
      if(rays.length){
        r.copy(p).sub(head)
        for(const axis of rays){
          const forward=r.dot(axis)
          if(forward>0)visibleGap=Math.min(visibleGap,r.lengthSq()-forward*forward)
        }
      }
      if(!board)continue
      for(const {a,axis,len} of ropes){
        const u=Math.max(0,Math.min(1,r.copy(p).sub(a).dot(axis)/len))
        ropeGap=Math.min(ropeGap,hit.copy(a).addScaledVector(axis,u).distanceToSquared(p))
      }
      p.applyMatrix4(inv)
      panelGap=Math.min(panelGap,Math.max(Math.abs(p.x)-width*.5,Math.abs(p.z)-depth*.5,Math.abs(p.y+thick*.5)-thick*.5))
    }
    assert.ok(headGap>.132**2,`尾巴擦脸 ${t}`)
    assert.ok(visibleGap>.132**2,`尾巴挡脸 ${t}`)
    assert.ok(ropeGap>.009**2&&panelGap>.002,`尾尖碰脚蹬 ${t}`)
  }
  for(const direction of [1,-1]){
    for(const [a,b,board] of [[29.014,33.71],[44.296,47.931,true],[47.931,51.409],[57.575,58.59],[70.321,71.919]]){
      for(let i=0;i<(b-a)*60;i++)sample(direction===1?a+i/60:b-i/60,board)
    }
  }
})

test('松鼠分杈攀爬 120 Hz 逐帧检查肘膝转角、两掌承重和换脚落点',()=>{
  const nodes=[...squirrel.arms,...squirrel.legs].flatMap(limb=>[limb.upper,limb.lower,limb.end])
  const prior=nodes.map(()=>new Quaternion()),q=new Quaternion()
  const checked=new Set()
  for(const [start,end] of [[29.013,31.125],[33.792,35.48]]){
    for(let j=0;j<=(end-start)*120;j++){
      const t=start+j/120,b=run(t)
      for(const [i,node] of nodes.entries()){
        node.getWorldQuaternion(q)
        if(j)assert.ok(q.angleTo(prior[i])<Math.PI/4,'关节翻转 '+i+'，原片 '+t)
        prior[i].copy(q)
      }
      const {grip,limb,from,to}=b.perchStep
      if(!grip)continue
      for(const [i,leg] of squirrel.legs.entries()){
        near(leg.end.localToWorld(leg.pad.clone()),b.squirrelFeet[i].point,.0001)
      }
      if(b.squirrelFeet.some(foot=>foot.weight))continue
      const {back,below,width,radius,palm}=gripAt(limb)
      assert.ok(width>perchWidth+2*perchRadius)
      for(const [i,arm] of squirrel.arms.entries()){
        const p=along(grip,forks[limb].yaw,(2*i-1)*width,below+radius,back)
        near(arm.end.localToWorld(v(0,0,palm)),p,.003)
      }
      checked.add(from+'>'+to)
    }
  }
  assert.equal(checked.size,7)
})

test('松鼠正反 60 Hz 先扣住真木横杈再换脚，系结和入挂点时双脚随承重细枝下沉',()=>{
  const wood=branchContact()
  const pads=squirrel.legs.map(l=>vertices(squirrel,l.end,p=>p.y<-.011))
  const hands=squirrel.arms.map(a=>vertices(squirrel,a.end))
  const point=v()
  for(const dir of [1,-1]){
    const last=[null,null]
    let climb=0,jumps=0,land=0
    for(let frame=0;frame<=735;frame++){
      const t=29.013+(dir===1?frame:735-frame)/60
      const b=run(t)
      const {air,grip,limb}=b.perchStep
      const standing=b.squirrelFeet.some(q=>q.weight)
      if(air){
        // 侧跳至红球、逐枝送冰晶和回地途中有短暂的抛物线腾空。
        assert.ok(t>35.02&&b.squirrelFeet.every(q=>q.kind==='air'&&!q.weight))
        jumps++
      }else if(!standing){
        assert.ok(grip)
        climb++
        const {tip,paws}=wood.get(limb)
        for(const [i,arm] of squirrel.arms.entries()){
          const surface=tip.localToWorld(paws[i].clone())
          near(arm.end.localToWorld(v(0,0,handhold.palm)),surface,.006)
          let gap=Infinity
          for(const p of hands[i])gap=Math.min(gap,point.copy(p).applyMatrix4(arm.end.matrixWorld).distanceTo(surface))
          assert.ok(gap<.01,'横杈与爪心间隙 '+gap+'，原片 '+t)
        }
      }
      if(t>=31.16&&t<33.41||t>=35.6&&t<36.95||t>=39.162&&t<39.35){
        assert.ok(b.squirrelFeet.every(q=>q.kind==='branch'&&q.weight))
        land++
      }
      for(const [i,leg] of squirrel.legs.entries()){
        const mark=b.squirrelFeet[i]
        assert.equal(leg.upper.userData.stretch,1)
        assert.equal(squirrel.arms[i].upper.userData.stretch,1)
        if(!mark.weight){last[i]=null;continue}
        const {tip,feet,origin}=wood.get(mark.id)
        const pad=leg.end.localToWorld(leg.pad.clone())
        near(pad,tip.localToWorld(feet[i].clone()),.003)
        const local=tip.worldToLocal(pad.clone())
        if(last[i]?.id===mark.id)near(last[i].local,local,.002)
        last[i]={id:mark.id,local}
        const bank=tip.localToWorld(loaded(mark.id,0).sub(origin))
        const axle=along(bank,forks[mark.id].yaw,(2*i-1)*perchWidth,-perchRadius,0)
        const axis=along(v(),mark.heading,0,0,1)
        let min=Infinity
        for(const p of pads[i]){
          point.copy(p).applyMatrix4(leg.end.matrixWorld).sub(axle)
          const z=axis.dot(point)
          if(z<0||z>.131)continue
          min=Math.min(min,point.addScaledVector(axis,-z).length()-perchRadius)
        }
        assert.ok(Math.abs(min)<.005,'木芯和足底间隙 '+min+'，原片 '+t)
      }
    }
    assert.ok(climb>50&&jumps>190&&land>220)
  }
})

test('照金球正反 60 Hz 只在两次短跳时离枝，探头和收爪都不穿过倒影表面',()=>{
  const wood=branchContact()
  const {point,radius}=plan.ornaments[20]
  const hands=squirrel.arms.map(a=>vertices(squirrel,a.end))
  const nose=vertices(squirrel,squirrel.nose)
  const p=v()
  function clearance(list,node) {
    let gap=Infinity
    for(const u of list)gap=Math.min(gap,p.copy(u).applyMatrix4(node.matrixWorld).distanceTo(point)-radius)
    return gap
  }
  for(const dir of [1,-1]){
    for(let frame=0;frame<=240;frame++){
      const t=(dir===1?frame:240-frame)/60
      const b=run(null,390/844,{time:t,action:{id:'squirrel',t},reduced:dir<0})
      const air=t>.617&&t<1.175||t>3.052&&t<3.585
      assert.ok(clearance(nose,squirrel.nose)>.004)
      for(const [i,leg] of squirrel.legs.entries()){
        const arm=squirrel.arms[i]
        const gap=clearance(hands[i],arm.end)
        assert.ok(gap>=-.002)
        if(t>=1.542&&t<=2.644)assert.ok(gap<.004)
        assert.equal(leg.upper.userData.stretch,1)
        assert.equal(arm.upper.userData.stretch,1)
        const mark=b.squirrelFeet[i]
        if(air)assert.equal(mark.kind,'air')
        else{
          const id=t>=1.175&&t<=3.052?'mirror':'home'
          assert.ok(mark.weight&&mark.id===id)
          const {feet,tip}=wood.get(id)
          near(leg.end.localToWorld(leg.pad.clone()),tip.localToWorld(feet[i].clone()),.003)
        }
      }
    }
  }
})

test('拖篮时椭圆压雪区域跟随真实篮底，踏板承重后加深，离开段落后清空',()=>{
  const bin=cast.bench.bin
  for(const dir of [1,-1]){
    for(let frame=0;frame<=360;frame++){
      const t=23.7+(dir===1?frame:360-frame)/60
      run(t)
      near(v().copy(basketPressure),world(bin))
      assert.ok(basketPressure.w>=1)
      if(t>26.71&&t<28.5)assert.ok(basketPressure.w>1.18)
    }
    for(const t of [33,80,null,4]) {
      run(t)
      assert.equal(basketPressure.w,0)
    }
    run(16)
    near(v().copy(basketPressure),world(bin))
    assert.equal(basketPressure.w,1)
  }
})

test('两只小兽的腕肘与后膝采用连续蒙皮，脚底保留整圈受力面和前掌锚点',()=>{
  for(const actor of [rabbit,squirrel]){
    const {position,bone}=actor.blocks[0].geometry.attributes
    for(const limb of [...actor.arms,...actor.legs]){
      const id=limb.lower.userData.bone
      let start=1,end=0,bend
      for(let i=0;i<bone.count;i++)if(bone.getX(i)===id){
        bend=bone.getY(i)
        start=Math.min(start,bone.getZ(i))
        end=Math.max(end,bone.getZ(i))
      }
      assert.ok(start<.05&&end>.96)
      assert.equal(actor.nodes[bend].parent,limb.upper)
      assert.ok(bone.array.some((x,i)=>i%3===0&&x===bend&&bone.array[i+2]>.85))
    }
    for(const leg of actor.legs){
      const pad=leg.pad
      let pressed=0,nearest=1
      for(let i=0;i<bone.count;i++)if(bone.getX(i)===leg.end.userData.bone){
        const p=v().fromBufferAttribute(position,i)
        assert.ok(p.y>=pad.y-.00001)
        if(p.y<pad.y+.00001&&Math.abs(p.x)>.022)pressed++
        nearest=Math.min(nearest,p.distanceTo(pad))
      }
      assert.ok(pressed>=12&&nearest<.00001)
    }
  }
})

test('雪兔扶住松绿长盒的两侧，跟着退四小跳，盒子放稳才轻拍上盖',()=>{
  const heels=rabbit.legs.map(leg=>vertices(rabbit,leg.end))
  const palms=rabbit.arms.map(arm=>vertices(rabbit,arm.end))
  const {yaw,w,band}=gifts[0],pt=v(),up=v(0,1,0)
  const hops=[[63.731,64.138],[64.351,64.782],[65.125,65.288],[65.309,65.471],
    [65.493,65.681],[65.706,65.927],[66.949,67.332],[67.451,67.851]]
  const times=Array.from({length:318},(_,i)=>63.6+i/60)
  times.push(...hops.flat(),65.117,66.096,66.57)
  times.sort((a,b)=>a-b)
  for(const t of [63.46,...hops.flat(),69]){
    run(t-.0001)
    const before=rabbit.nodes.map(world)
    run(t+.0001)
    rabbit.nodes.forEach((n,i)=>near(world(n),before[i],.001))
  }
  for(const dir of [1,-1]){
    const last=[null,null]
    for(const t of dir===1?times:[...times].reverse()){
      const b=run(t),air=hops.some(([a,z])=>t>a&&t<z)
      for(const [i,leg] of rabbit.legs.entries()){
        const side=2*i-1,mark=b.rabbitFeet[i],arm=rabbit.arms[i]
        assert.equal(leg.upper.userData.stretch,1)
        assert.equal(arm.upper.userData.stretch,1)
        assert.equal(mark.kind,air?'air':'snow')
        assert.equal(mark.weight,air?0:1)
        let low=Infinity
        for(const p of heels[i]){
          pt.copy(p).applyMatrix4(leg.end.matrixWorld)
          low=Math.min(low,pt.y-terrain(pt.x,pt.z))
        }
        if(air){
          assert.ok(low>-.01)
          last[i]=null
        }else{
          const at=leg.end.localToWorld(leg.pad.clone())
          assert.ok(Math.abs(low)<.01)
          near(at,mark.point,.001)
          if(last[i])near(at,last[i],.001)
          last[i]=at
        }
        const pat=t===66.57&&i===0
        if(!pat&&(t<65.117||t>66.096))continue
        let gap=Infinity
        for(const p of palms[i]){
          pt.copy(p).applyMatrix4(arm.end.matrixWorld).sub(b.boxes[0]).applyAxisAngle(up,-yaw)
          assert.ok(-pt.z*side>band*.5,'指尖避开缎带，原片 '+t)
          if(pat&&pt.y<.616||pt.y>.679)continue
          gap=Math.min(gap,-w*.5-(pat?.011:0)-pt.x)
        }
        assert.ok(gap>=0&&gap<.001,'爪尖距实盒 '+gap+'，原片 '+t)
      }
    }
  }
})

test('雪兔落脚后才拍盖或刨雪。逐趾贴坡，举起松果时双掌同握、眼神先行',()=>{
  const feet=rabbit.legs.map(l=>vertices(rabbit,l.end))
  const palms=rabbit.arms.map(l=>vertices(rabbit,l.end))
  const {yaw,w,d}=gifts[0],pt=v(),up=v(0,1,0)
  const times=[.565,1.154,1.323,2.063,2.096,2.363,2.73,2.802,2.967,3.444]
  times.push(...Array.from({length:106},(_,i)=>i/30))
  times.sort((a,b)=>a-b)
  for(const aspect of [16/9,390/844])for(const variant of [0,1])for(const reduced of [false,true]){
    const last=[null,null]
    for(const t of reduced?times.slice().reverse():times){
      const b=run(null,aspect,{action:{id:'rabbit',t,variant},time:t,reduced})
      const air=t>.565&&t<1.154||t>1.323&&t<2.063||!variant&&t>2.967&&t<3.444
      if(aspect<.77)assert.ok(b.rabbit.distanceTo(b.deer)>.57)
      if(t>=2.424&&t<=2.794)assert.ok(sight(rabbit,b.forage)<.072)
      for(const [i,leg] of rabbit.legs.entries()){
        const arm=rabbit.arms[i],mark=b.rabbitFeet[i]
        assert.equal(leg.upper.userData.stretch,1)
        assert.equal(arm.upper.userData.stretch,1)
        assert.equal(mark.kind,air?'air':'snow')
        let low=1
        for(const p of feet[i]){
          pt.copy(p).applyMatrix4(leg.end.matrixWorld)
          low=Math.min(low,pt.y-terrain(pt.x,pt.z))
        }
        assert.ok(low>-.01,'后趾入雪 '+low+'，回应 '+t)
        if(air)last[i]=null
        else{
          assert.ok(low<.003)
          const at=leg.end.localToWorld(leg.pad.clone())
          near(at,mark.point,.001)
          if(last[i])near(last[i],at,.001)
          last[i]=at
        }
        let gap=1,sink=1
        for(const p of palms[i]){
          pt.copy(p).applyMatrix4(arm.end.matrixWorld)
          sink=Math.min(sink,pt.y-terrain(pt.x,pt.z))
          if(t!==2.73||variant||i)continue
          pt.sub(b.boxes[0]).applyAxisAngle(up,-yaw)
          if(aspect<.77)assert.ok(pt.x>gifts[0].band*.5&&pt.x<.216)
          if(pt.y>.581&&pt.y<.673)gap=Math.min(gap,aspect>=.77?-w*.5-.011-pt.x:pt.z-d*.5-.01)
        }
        assert.ok(sink>-.01,'前掌入雪 '+sink+'，回应 '+t)
        if(t===1.154||t===2.063){
          const wrist=world(arm.end)
          assert.ok(Math.abs(wrist.y-terrain(wrist.x,wrist.z)-.041)<.001)
          assert.ok(sink<.004)
        }
        if(t===2.096&&variant)assert.ok(sink<.005)
        if(t===2.73&&!variant&&!i)assert.ok(gap>=0&&gap<.001,'距松绿盖沿 '+gap)
        if(variant&&t>=2.363&&t<=3.056){
          const wrist=rabbit.cone.worldToLocal(world(arm.end))
          near(wrist,v((2*i-1)*.0964,.018,0),.001)
        }
      }
    }
  }
})

test('跳离后扬粉留在落点，松果抖落积雪。逆向重定位仍保留同一批雪花',()=>{
  let field
  cast.root.traverse(n=>{
    if(n.renderOrder===11&&n.geometry?.attributes.pointSize&&n.geometry.attributes.alphaKind)field=n.geometry
  })
  const sample=(t,reduced=false)=>{
    const b=run(null,390/844,{action:{id:'rabbit',t,variant:1},time:t,reduced})
    const {pointSize,alphaKind}=field.attributes
    const n=field.instanceCount
    if(reduced)assert.equal(n,0)
    else{
      const kind=t>2.802?5:1
      const anchor=kind===5?b.powder:b.pawPrints[0][2]
      let count=0
      for(let i=0;i<n;i++)if(alphaKind.getY(i)===kind){
        const p=v().fromBufferAttribute(pointSize,i)
        assert.ok(p.distanceTo(anchor)<(kind===5?.139:.411))
        count++
      }
      assert.ok(count>2)
    }
    return [pointSize.array.slice(0,4*n),alphaKind.array.slice(0,4*n)]
  }
  const landing=sample(1.372),flakes=sample(2.886)
  run(68.091)
  sample(2.886,true)
  assert.deepEqual(sample(2.886),flakes)
  assert.deepEqual(sample(1.372),landing)
})

test('雪兔拍爪两声落在掌垫上，腕肘各居一侧',()=>{
  const p=v(),q=v()
  const palms=rabbit.arms.map(a=>vertices(rabbit,a.end))
  const forearms=rabbit.arms.map(a=>vertices(rabbit,a.lower))
  const {bone,position}=rabbit.blocks[0].geometry.attributes
  const skin=rabbit.arms.map(a=>{
    const rows=[]
    for(let i=0;i<bone.count;i++)if(bone.getX(i)===a.lower.userData.bone&&bone.getZ(i)>0){
      rows.push([v().fromBufferAttribute(position,i),bone.getX(i),bone.getY(i),bone.getZ(i)])
    }
    assert.ok(rows.length>0)
    return rows
  })
  const joints=rabbit.mat.uniforms.bones.value
  const sweep=t=>{
    run(t)
    const local=rabbit.body.matrixWorld.clone().invert()
    let gap=0
    for(const [i,arm] of rabbit.arms.entries()){
      const side=i*2-1
      assert.equal(arm.upper.userData.stretch,1)
      const wrist=local.clone().multiply(arm.end.matrixWorld)
      const elbow=local.clone().multiply(arm.lower.matrixWorld)
      let nearest=Infinity
      for(const v of palms[i])nearest=Math.min(nearest,side*p.copy(v).applyMatrix4(wrist).x)
      assert.ok(nearest>0)
      for(const v of forearms[i])assert.ok(side*p.copy(v).applyMatrix4(elbow).x>.009)
      for(const [v,j,k,u] of skin[i]){
        p.copy(v).applyMatrix4(joints[j]).lerp(q.copy(v).applyMatrix4(joints[k]),u)
        assert.ok(side*p.applyMatrix4(local).x>.009)
      }
      gap+=nearest
    }
    return gap
  }
  for(const dir of [1,-1]){
    for(let i=0;i<=189;i++)sweep(28.81+(dir===1?i:189-i)/240)
    for(const t of clapTime){
      assert.ok(sweep(t)<.0005)
      assert.ok(sweep(t-.072)>.105&&sweep(t+.076)>.105)
    }
  }
})

// 托圈近旁有备用球、黄铜小帽、剪叉和抬球轴，直接用最终合批的三角面检查净空。
function basketSkin(bin) {
  const mesh=bin.parent.parent.children.filter(n=>n.isMesh)
  const joints=new Map()
  bin.traverse(n=>joints.set(n.userData.bone,{node:n,faces:[]}))
  for(const {geometry} of mesh){
    const {position,bone}=geometry.attributes
    const indices=geometry.index.array
    for(let i=0;i<indices.length;i+=3){
      const part=joints.get(bone.getX(indices[i]))
      if(part)part.faces.push(new Triangle(...[0,1,2].map(j=>v().fromBufferAttribute(position,indices[i+j]))))
    }
  }
  const q=v(),p=v()
  return (at,r,seat)=>{
    let touch=Infinity,space=Infinity
    for(const {node,faces} of joints.values()){
      node.worldToLocal(p.copy(at))
      let min=Infinity
      for(const face of faces)min=Math.min(min,p.distanceToSquared(face.closestPointToPoint(p,q)))
      if(node===seat)touch=Math.sqrt(min)-r
      else space=Math.min(space,Math.sqrt(min)-r)
    }
    return {touch,space}
  }
}

test('雪兔五跳推篮时双腕压住提耳，松爪后托圈升球并水平收回',()=>{
  const {bin,levers,rockerSeat}=cast.bench
  const inspect=basketSkin(bin)
  const face=[rabbit.head,rabbit.nose].map(node=>({node,skin:vertices(rabbit,node)}))
  const heels=rabbit.legs.map(leg=>vertices(rabbit,leg.end,p=>p.y<-.006))
  const palms=rabbit.arms.map(arm=>vertices(rabbit,arm.end))
  const radius=plan.ornaments[22].radius,pt=v()
  const steps=[[24.117,24.472],[24.513,24.695],[24.731,24.912],[24.954,25.244],[25.298,25.538]]
  const times=Array.from({length:155},(_,i)=>23.6+i/60)
  times.push(...steps.flat(),23.937,25.302,25.55,25.765,26.118)
  times.sort((a,b)=>a-b)
  for(const dir of [1,-1]){
    const last=[null,null]
    for(const t of dir===1?times:[...times].reverse()){
      const b=run(t)
      const jumping=steps.some(([a,z])=>t>a&&t<z)
      const {seat}=rockerSeat
      const axis=seat.localToWorld(v(0,1,0)).sub(world(seat))
      near(axis,v(0,1,0))
      for(const link of rockerSeat.levers){
        const end=seat.worldToLocal(link.localToWorld(v(cup.length,0,0)))
        near(end,link.position.clone().sub(cup.base))
      }
      const gap=seat.worldToLocal(b.gold.clone())
      const contact=Math.hypot(gap.y,cup.radius-Math.hypot(gap.x,gap.z))-radius-cup.wire
      const {touch,space}=inspect(b.gold,radius,seat)
      assert.ok(touch>=0&&space>.003&&Number.isFinite(space))
      if(t<=25.55)assert.ok(touch<.0002)
      if(t>=25.3)for(const {node,skin} of face){
        const center=node.worldToLocal(b.gold.clone())
        for(const p of skin)assert.ok(p.distanceTo(center)>radius+.004,'接球时给鼻尖和两颊留出间距 '+t)
      }
      if(t<=25.55)assert.ok(Math.abs(contact)<.00001)
      else assert.ok(contact>0)
      if(t<=25.302||t>=26.118)near(world(seat).sub(world(bin)),v(.038,.295-cup.height,.053))
      if(t===25.55)assert.ok(world(seat).y>world(bin).y+.27)
      if(t>25.55)continue
      for(const [i,leg] of rabbit.legs.entries()){
        const mark=b.rabbitFeet[i],spot=leg.end.localToWorld(leg.pad.clone())
        assert.equal(mark.kind,jumping?'air':'snow')
        assert.equal(mark.weight,jumping?0:1)
        assert.equal(leg.upper.userData.stretch,1)
        let height=Infinity
        for(const p of heels[i]){
          pt.copy(p).applyMatrix4(leg.end.matrixWorld)
          height=Math.min(height,pt.y-terrain(pt.x,pt.z))
        }
        if(jumping){
          last[i]=null
          assert.ok(height>-.01)
        }else{
          near(spot,mark.point,.001)
          if(last[i])near(spot,last[i],.001)
          last[i]=spot
          assert.ok(Math.abs(height)<.01)
        }
        const arm=rabbit.arms[i]
        assert.equal(arm.upper.userData.stretch,1)
        if(t<23.937||t>25.244)continue
        const pivot=levers[i],bar=pivot.localToWorld(v(-drawbar.length,0,0))
        near(bar,b.tow.arms[i])
        let min=Infinity
        for(const p of palms[i]){
          pt.copy(p).applyMatrix4(arm.end.matrixWorld).sub(bar)
          min=Math.min(min,Math.hypot(pt.x,pt.y,Math.max(0,Math.abs(pt.z)-.046))-drawbar.radius)
        }
        assert.ok(Math.abs(min)<.001,'掌垫与提耳相距 '+min+'，原片 '+t)
      }
    }
  }
})

test('连跳落脚前后的蓄力和离开踏板后的平地换步都连续',()=>{
  for(const t of [23.588,24.117,24.472,24.513,24.695,24.731,24.912,24.954,25.244,
    25.298,25.538,25.55,26.2,26.63,28.525,28.945,29.421,29.712]){
    run(t-.0001)
    const a=rabbit.nodes.map(world)
    run(t+.0001)
    for(const [i,p] of a.entries())near(p,world(rabbit.nodes[i]),.001)
  }
})

test('雪兔正反 60 Hz 退步、起跳、剪叉翻板承重、踮脚入环和退回雪面',()=>{
  const {jump,land,depart,hook,snow}=goldBeat
  const {length,depth,thick,beam}=liftFrame
  const {deck,bars}=cast.bench.lift
  const heel=rabbit.legs.map(l=>vertices(rabbit,l.end,p=>p.y<-.006))
  const hands=rabbit.arms.map(a=>vertices(rabbit,a.end))
  const belly=vertices(rabbit,rabbit.body,p=>p.y<0)
  const p=v(),min=v(-length,-thick/2,-depth/2),max=v(0,thick/2,depth/2)
  const site=plan.ornaments[22]
  for(const dir of [1,-1]){
    const last=[null,null]
    let board=0,air=0,press=0
    for(let frame=0;frame<=231;frame++){
      const t=25.55+(dir===1?frame:231-frame)/60
      const b=run(t)
      const local=deck.matrixWorld.clone().invert()
      const gap=p.copy(b.gold).applyMatrix4(local)
      assert.ok(gap.distanceTo(gap.clone().clamp(min,max))>site.radius+.022)
      if(t>jump&&t<land||t>depart&&t<snow){
        assert.ok(b.rabbitFeet.every(q=>q.kind==='air'&&!q.weight))
        air++
      }else assert.ok(b.rabbitFeet.some(q=>q.weight>0),'没有承重脚 '+t)
      if(t>=land&&t<=depart){
        board++
        for(const v0 of belly)assert.ok(p.copy(v0).applyMatrix4(rabbit.body.matrixWorld).applyMatrix4(local).y>=thick/2)
        for(const {bar} of bars)assert.ok(Math.abs(bar.localToWorld(v(beam/2,0,0)).distanceTo(bar.localToWorld(v(-beam/2,0,0)))-beam)<1e-6)
      }
      for(const [i,l] of rabbit.legs.entries()){
        const mark=b.rabbitFeet[i]
        assert.equal(l.upper.userData.stretch,1)
        if(!mark.weight){last[i]=null;continue}
        const on=mark.kind==='deck'
        assert.equal(on,t>=land&&t<=depart)
        const spot=l.end.localToWorld(l.pad.clone())
        near(spot,mark.point,.001)
        if(on)spot.applyMatrix4(local)
        if(last[i])near(spot,last[i],.002)
        last[i]=spot
        let low=Infinity
        for(const v0 of heel[i]){
          p.copy(v0).applyMatrix4(l.end.matrixWorld)
          if(on){
            p.applyMatrix4(local)
            if(p.y<=thick/2+.012)assert.ok(p.x<0&&p.x>-length&&Math.abs(p.z)<depth/2)
            low=Math.min(low,p.y-thick/2)
          }else low=Math.min(low,p.y-terrain(p.x,p.z))
        }
        assert.ok(Math.abs(low)<.01,'足底与 '+mark.kind+' 间距为 '+low+'，原片 '+t)
        if(t>27.77&&t<hook){
          const back=l.end.localToWorld(v(0,l.pad.y,-.012)).applyMatrix4(local)
          assert.ok(back.y>thick/2+.036)
          press++
        }
      }
      if(t<=hook){
        const tip=b.gold.clone().add(v(0,1.334*site.radius,0))
        assert.ok(Math.abs(b.lift.ring.distanceTo(tip)-(site.drop-1.334*site.radius))<1e-6)
        for(const [i,arm] of rabbit.arms.entries()){
          assert.equal(arm.upper.userData.stretch,1)
          let contact=Infinity
          for(const v0 of hands[i])contact=Math.min(contact,p.copy(v0).applyMatrix4(arm.end.matrixWorld).distanceTo(b.gold)-site.radius)
          assert.ok(Math.abs(contact)<.01,'前爪与球面间隙 '+contact+'，原片 '+t)
        }
      }
    }
    assert.ok(board>=112&&air>=49&&press>=28)
  }
  near(run(hook).lift.ring,site.anchor)
  assert.equal(pressureUniforms.uGoldHook.value.w,0)
  run(hook+.067)
  assert.ok(pressureUniforms.uGoldHook.value.w>.019)
  run(25.72)
  assert.equal(pressureUniforms.uGoldHook.value.w,0)
})

test('横竖构图雪坡着地蹄不滑移，支撑相足底紧贴地形',()=>{
  for(const aspect of [16/9,320/960]){
    for(const leg of deer.legs){
      const origin=hoofOffset(leg.side,leg.fore)
      for(let i=3;i<61;i+=3){
        const start=origin+i*trot
        const expected=hoofContact(leg.side,leg.fore,start,aspect)
        const point=along(expected.at,expected.yaw,0,0,.047)
        point.y=terrain(point.x,point.z)-.006
        for(const u of [.01,.174,.343]){
          run(start+trot*u,aspect)
          near(leg.hoof.localToWorld(v(0,-.067,.021)),point,.012)
        }
      }
    }
  }
})

test('低枝按帽檐和松鼠耳尖受力，逆序定位、减少动态与回归静景无残留',()=>{
  const hat=pressureUniforms.uHatContact.value
  const ear=pressureUniforms.uEarContact.value
  for(const [i,hook] of [20,21,25].entries()){
    near(pressureUniforms.uFixedHook.value[i],plan.ornaments[hook].anchor)
  }
  for(const reduced of [true,false]){
    run(69.22,16/9,{reduced})
    assert.ok(hat.w>.19&&hat.w<=.22&&ear.w>.21&&ear.w<=.22)
    near(v().copy(ear),squirrel.head.localToWorld(v(0,.058,.013)))
    const before=ear.toArray()
    run(65.714,16/9,{reduced})
    assert.ok(hat.w>.19&&ear.w===0)
    run(69.22,16/9,{reduced})
    assert.deepEqual(ear.toArray(),before)
    for(const t of [0,61,73,80,null]){
      run(t,16/9,{reduced})
      assert.equal(hat.w,0)
      assert.equal(ear.w,0)
    }
  }
})

test('三次递送的风箱托盘、提耳、撑杆和双靴按正反 60 Hz 复采',()=>{
  const packs=makeGifts(new Group(),materials(),{contact(){}})
  const round=makeRound({pool:['camera'],seed:777},7177)
  const parcels=['green','ivory','red'].map(id=>packs.boxes[id].body)
  const shafts=parcels.map(box=>box.getObjectByName('提耳'))
  const bare=santa.legs.map(leg=>vertices(santa,leg.end,p=>p.y<-.103))
  const gloves=santa.arms.map(arm=>[arm.end,arm.finger].map(node=>[node,vertices(santa,node)]))
  const up=v(0,1,0),p=v(),last=[]
  for(const dir of [1,-1]){
    last.length=0
    for(let key=0;key<=692;key++){
      const t=62.662+(dir===1?key:692-key)/60
      const b=run(t)
      packs.update({time:t,story:t,work:b,round})
      assert.ok(b.santaFeet.some(m=>m.weight))
      for(const [i,leg] of santa.legs.entries()){
        const mark=b.santaFeet[i]
        assert.equal(leg.upper.userData.stretch,1)
        if(!mark.weight){last[i]=null;continue}
        const foot=leg.end.localToWorld(leg.pad.clone())
        near(foot,mark.point,.00001)
        if(last[i])near(last[i],foot,.00001)
        else last[i]=foot
        let floor=Infinity
        for(const v0 of bare[i]){
          p.copy(v0).applyMatrix4(leg.end.matrixWorld)
          floor=Math.min(floor,p.y-terrain(p.x,p.z))
        }
        assert.ok(Math.abs(floor)<.01,t+' 秒提盒靴底离雪 '+floor)
      }
      const {lead,reel,eyelet}=santa.harness
      near(world(lead),world(reel))
      near(lead.localToWorld(v(0,.25,0)),world(eyelet))
      for(const [i,spec] of gifts.entries()){
        if(t<uncover[i]||t>landTime[i])continue
        const box=b.boxes[i]
        near(world(parcels[i]),box)
        if(t<=uncover[i]+handoff[i]){
          near(world(santa.tray),box,.00001)
          near(santa.bellows.localToWorld(v(0,1,0)),santa.tray.localToWorld(v(0,-.036,0)))
          continue
        }
        const {bar,side,length}=handles(spec,i,t)
        for(const [j,arm] of santa.arms.entries()){
          if(i===2&&j===0&&t>72.059)continue
          assert.equal(arm.upper.userData.stretch,1)
          const s=(j*2-1)*side
          near(shafts[i].localToWorld(v(0,-length,s*bar.z)),along(box,spec.yaw,bar.x,bar.y,s*bar.z))
          const a=world(arm.grip).sub(box).applyAxisAngle(up,-spec.yaw)
          assert.ok(Math.abs(a.x-side*(spec.w*.5+.0806))<.001)
          assert.ok(Math.abs(a.z-s*(bar.z-.026))<.001)
          let contact=Infinity
          for(const [node,pts] of gloves[j])for(const q of pts){
            p.copy(q).applyMatrix4(node.matrixWorld).sub(box).applyAxisAngle(up,-spec.yaw)
            const z=Math.max(0,Math.abs(p.z-s*bar.z)-.106)
            contact=Math.min(contact,Math.hypot(p.x-bar.x,p.y-bar.y,z)-.016)
          }
          assert.ok(Math.abs(contact)<.0026,t+' 秒掌面偏离提耳 '+contact)
        }
      }
    }
  }
})

test('搬运保持掌指接触，三盒可轮流敲击，无礼时改为仰望',()=>{
  for(const [i,spec] of gifts.entries()){
    for(const t of [[63.62,64.651,65.419,66.012],[67.68,68.713,69.323,69.61],[71.15,71.633,71.984]][i]){
      const pos=run(t).boxes[i]
      for(const arm of santa.arms){
        const q=world(arm.grip).sub(pos).applyAxisAngle(v(0,1,0),-spec.yaw)
        const margin=Math.max(Math.abs(q.x)-spec.w*.5,Math.abs(q.z)-spec.d*.5,-q.y,q.y-spec.h-.071)
        assert.ok(margin>-.044&&margin<.082,`第 ${t} 秒手与盒壁偏差 ${margin}`)
      }
    }
    for(const t of [2.74,3.17]){
      const b=run(null,16/9,{action:{id:'santa',variant:2,t,box:['green','ivory','red'][i]}})
      near(world(santa.arms[b.knockHand].grip),b.lid,.09)
    }
  }
  const b=run(null,16/9,{action:{id:'santa',variant:2,t:2.72,box:null}})
  assert.equal(b.lid,undefined)
  assert.ok(santa.head.rotation.x<-.28)
  for(const t of [72.33,72.42,72.54]) {
    const seal=along(run(t).boxes[2],gifts[2].yaw,.29,.424,.449)
    near(santa.arms[0].finger.localToWorld(v(.02,-.119,.001)),seal,.052)
  }
  for(const t of [72.756,72.91,73.207]){
    const box=run(t).boxes[2]
    const p=world(deer.nose).sub(box).applyAxisAngle(v(0,1,0),-gifts[2].yaw)
    assert.ok(Math.abs(p.y-gifts[2].h-.071-.052)<.019)
    assert.ok(Math.abs(p.x)<gifts[2].w*.5&&Math.abs(p.z)<gifts[2].d*.5)
  }
  let last
  for(let i=0;i<=86;i++){
    run(71.9+i/120)
    const p=world(santa.arms[0].grip)
    if(last)assert.ok(last.distanceTo(p)<.066)
    last=p
  }
})

test('老人敲三盒正反 60 Hz 依次迈步，帽下木杈随枝抬起，两个音头手套都触到实盖',()=>{
  const packs=makeGifts(new Group(),materials(),{contact(){}})
  const round={boxes:Object.fromEntries(Object.keys(packs.boxes).map(slot=>[slot,{id:'camera'}]))}
  const twig=cast.bench.roost.sprigs.find(s=>s.id==='down3')
  const soles=santa.legs.map(l=>vertices(santa,l.end,p=>p.y<-.103))
  const point=v()
  for(const [slot,pack] of Object.entries(packs.boxes)){
    const {spec,lid}=pack
    const arm=santa.arms[slot==='ivory'?1:0]
    const fingers=[arm.end,arm.finger].map(node=>[node,vertices(santa,node)])
    function measure(t,aspect) {
      const action={id:'santa',variant:2,box:slot,t}
      const b=run(null,aspect,{time:t,action})
      packs.update({time:t,action,round,work:b})
      const slab=lid.parent
      const top=slab.localToWorld(v(0,.136,0))
      assert.ok(Math.abs(top.y-b.lid.y)<.00001)
      let gap=Infinity
      for(const [node,points] of fingers)for(const p of points){
        slab.worldToLocal(point.copy(p).applyMatrix4(node.matrixWorld))
        if(Math.abs(point.x)<spec.w*.5-.008&&Math.abs(point.z)<spec.d*.5-.008)gap=Math.min(gap,point.y-.136)
      }
      assert.ok(gap>-.003,slot+' 指节穿过了纸面 '+t)
      return {b,gap}
    }
    for(const dir of [1,-1]){
      const aspect=dir===1?16/9:390/844,last=[null,null]
      for(let i=0;i<=372;i++){
        const t=(dir===1?i:372-i)/60
        const {b}=measure(t,aspect)
        assert.ok(b.santaFeet.some(q=>q.weight))
        for(const [j,leg] of santa.legs.entries()){
          const mark=b.santaFeet[j]
          assert.equal(leg.upper.userData.stretch,1)
          assert.equal(santa.arms[j].upper.userData.stretch,1)
          const at=leg.end.localToWorld(leg.pad.clone())
          near(at,mark.point,.002)
          if(!mark.weight){last[j]=null;continue}
          if(last[j])near(last[j],at,.002)
          last[j]=at
          let floor=Infinity
          for(const p of soles[j]){
            point.copy(p).applyMatrix4(leg.end.matrixWorld)
            floor=Math.min(floor,point.y-terrain(point.x,point.z))
          }
          assert.ok(Math.abs(floor)<.01,slot+' 靴底离雪 '+floor+' 秒 '+t)
        }
        near(world(twig.twig),twig.origin.clone().add(v(0,capLift(twig.origin),0)))
        near(world(twig.tip),twig.origin)
      }
      for(const t of [2.74,3.17]){
        const {b,gap}=measure(t,aspect)
        assert.ok(Math.abs(gap)<.003)
        assert.ok(b.santaFeet.every(q=>q.weight))
        if(slot==='green')assert.ok(capLift(twig.origin)>.18)
      }
    }
  }
})

function stageGift(id,slot='ivory') {
  const scene=new Scene(),mats=materials(),clearing={contact(){},value:1}
  const packs=makeGifts(scene,mats,clearing)
  const round=makeRound({fixed:{[slot]:id},seed:777},7177)
  const contents=makeContents(packs,{scene,mats,cast,clearing,renderer:{}})
  contents.prepare(round)
  return {packs,round,contents}
}

test('松鼠换爪、系结、托球和扶星时头颈连续，回跳时控制头部转速',()=>{
  const {head}=squirrel,rest=v(0,.317,.049)
  const rad=Math.PI/180
  for(const [start,end] of [[29.013,40.32],[47.57,48.43],[50.752,52.476],[57,58.2]]){
    let previous,last
    for(let i=0;i<=Math.ceil((end-start)*120);i++){
      const t=start+i/120
      run(t)
      const neck=head.quaternion,worldHead=head.getWorldQuaternion(new Quaternion())
      assert.ok(head.position.distanceTo(rest)<.08,'缩颈过深 '+t)
      assert.ok(Math.abs(head.rotation.y)<45*rad,'转头越过肩膀 '+t)
      if(previous){
        assert.ok(previous.angleTo(neck)*120<325*rad,'换爪时甩头 '+t)
        assert.ok(last.angleTo(worldHead)*120<620*rad,'跟随身体转向过急 '+t)
      }
      previous=neck.clone()
      last=worldHead
    }
  }
  // 松爪和转头的收尾时间不同。倒放跨过松爪那一刻，也不能突然截断转头。
  run(52.3241)
  const released=head.quaternion.clone()
  run(52.3239)
  assert.ok(head.quaternion.angleTo(released)<.001)
})

test('帮老人送白盒时眼睛先跟住绒结，落稳后才抬头看老人，肩颈不脱节',()=>{
  const {head}=squirrel,rest=v(0,.317,.049)
  for(const reverse of [false,true]){
    let prev
    for(let i=0;i<=420;i++){
      const t=67.5+(reverse?420-i:i)/120
      const b=run(t,reverse?390/844:16/9,{reduced:reverse})
      assert.ok(head.position.distanceTo(rest)<.052,'下巴退到肩后 '+t)
      assert.ok(Math.abs(head.rotation.y)<.4,'朝错了方向 '+t)
      if(prev)assert.ok(prev.angleTo(head.quaternion)*120<1.83,'盒盖下落时甩头 '+t)
      if(t>=68.12&&t<69.32)assert.ok(sight(squirrel,b.parcel.on(0,.108,0))<.29,'视线离开绒结 '+t)
      if(t>=69.979&&t<=70.25)assert.ok(sight(squirrel,world(santa.head))<.15,'没抬眼看老人 '+t)
      prev=head.quaternion.clone()
    }
  }
})

test('正反 60 Hz 松鼠先抓白盒盖再踩稳，指腹跟住结翼回弹，落雪后再回树杈',()=>{
  const {packs,round}=stageGift('train')
  const box=packs.boxes.ivory,lid=box.lid.parent,fold=box.body.getObjectByName('结翼3')
  const target=branchContact().get('home')
  const toes=squirrel.legs.map(l=>vertices(squirrel,l.end,p=>p.y<-.009))
  const nails=squirrel.arms.map(l=>vertices(squirrel,l.end))
  const ray=new Raycaster(v(),v(0,-1,0)),up=v(0,1,0),point=v()
  for(const dir of [1,-1]){
    const traces=[null,null]
    let hanging=0,standing=0,help=0,step=0
    for(let frame=0;frame<=355;frame++){
      const t=66.263+(dir===1?frame:355-frame)/60
      const b=run(t)
      packs.update({story:t,work:b,round})
      box.body.updateWorldMatrix(true,true)
      const toLid=lid.matrixWorld.clone().invert()
      const grab=b.parcel?.grip===1
      if(grab){
        for(const [i,arm] of squirrel.arms.entries()){
          const p=world(arm.end)
          ray.ray.origin.copy(p)
          const first=ray.intersectObject(box.body,true)[0]
          assert.ok(first&&Math.abs(first.distance-.049)<.001)
          const plane=toLid.clone().multiply(arm.end.matrixWorld)
          const depth=Math.min(...nails[i].map(q=>point.copy(q).applyMatrix4(plane).y-.136))
          assert.ok(Math.abs(depth)<.001)
          assert.equal(arm.upper.userData.stretch,1)
        }
      }
      if(t>=68.16&&t<=70.099){
        const pin=fold.localToWorld(v().fromBufferAttribute(fold.geometry.attributes.position,5*63+35))
        const arm=squirrel.arms[0]
        const d=Math.min(...nails[0].map(q=>point.copy(q).applyMatrix4(arm.end.matrixWorld).distanceTo(pin)))
        assert.ok(d<.002)
        assert.equal(arm.upper.userData.stretch,1)
        help++
      }
      for(const [j,leg] of squirrel.legs.entries()){
        const mark=b.squirrelFeet[j]
        const foot=leg.end.localToWorld(leg.pad.clone())
        near(mark.point,foot,.001)
        assert.equal(leg.upper.userData.stretch,1)
        if(!mark.weight){
          assert.equal(mark.kind,'air')
          if(t>=parcelBeat.catch&&t<parcelBeat.stand){
            assert.ok(grab)
            hanging++
          }
          traces[j]=null
          continue
        }
        if(mark.kind==='branch'){
          near(foot,target.tip.localToWorld(target.feet[j].clone()),.003)
        }else if(mark.kind==='snow'){
          near(foot,v(foot.x,terrain(foot.x,foot.z),foot.z),.001)
          step++
        }else{
          assert.equal(mark.kind,'lid')
          ray.ray.origin.copy(foot).addScaledVector(up,.032)
          const first=ray.intersectObject(box.body,true)[0]
          assert.ok(first&&Math.abs(first.distance-.032)<.001)
          const plane=toLid.clone().multiply(leg.end.matrixWorld)
          let gap=Infinity
          for(const q of toes[j]){
            point.copy(q).applyMatrix4(plane)
            assert.ok(point.x>.32&&point.x<.575&&point.z>.128&&point.z<.49)
            gap=Math.min(gap,point.y-.136)
          }
          assert.ok(Math.abs(gap)<.001)
          foot.applyMatrix4(toLid)
          standing++
        }
        if(traces[j])near(foot,traces[j],.001)
        traces[j]=foot
      }
    }
    assert.ok(hanging>=32&&standing>=340&&help>=115&&step>=15)
  }
})

test('正反 60 Hz 雪兔分跳上观车板，趾垫不出边，收起时左轨下缘让开两条铜槽',()=>{
  const soles=rabbit.legs.map(l=>vertices(rabbit,l.end,p=>p.y<-.006))
  const ray=new Raycaster(v(),v(0,-1,0)),p=v()
  for(const slot of ['green','ivory','red']){
    const {packs,round,contents}=stageGift('train',slot)
    const pack=packs.boxes[slot]
    const seat=pack.root.getObjectByName('观车踏台'),panel=seat.children[0]
    const guide=pack.root.getObjectByName('观车滑槽').children[0]
    const track=pack.root.getObjectByName('左轨翻板').children[0]
    const at=(show,close=0,elapsed=0)=>{
      const gift={id:'train',slot,show,age:show+untying,action:elapsed?'engine':null,elapsed,serial:1,close,state:{}}
      const frame={story:null,time:show,round,gift,aspect:16/9,quality:1}
      packs.update(frame)
      contents.update(frame)
      pack.body.updateWorldMatrix(true,true)
      return cast.update(frame)
    }
    const extent=(mesh,side)=>{
      const matrix=seat.parent.matrixWorld.clone().invert().multiply(mesh.matrixWorld)
      const attr=mesh.geometry.attributes.position
      let x=-Infinity
      for(let i=0;i<attr.count;i++)x=Math.max(x,side*p.fromBufferAttribute(attr,i).applyMatrix4(matrix).x)
      return x*side
    }
    for(let i=0;i<=60;i++){
      at(i/36)
      assert.ok(extent(track,-1)-extent(guide,1)>.002)
      at(6.4,i/60)
      assert.ok(extent(track,-1)-extent(guide,1)>.002)
    }
    panel.geometry.computeBoundingBox()
    const {min,max}=panel.geometry.boundingBox
    for(const direction of [1,-1]){
      const last=[null,null]
      let printed=0,air=0
      for(let i=0;i<=192;i++){
        const t=(direction===1?i:192-i)/60
        const b=at(t),local=seat.matrixWorld.clone().invert()
        for(const [j,leg] of rabbit.legs.entries()){
          const mark=b.rabbitFeet[j],foot=leg.end.localToWorld(leg.pad.clone())
          assert.equal(leg.upper.userData.stretch,1)
          near(foot,mark.point,.001)
          if(!mark.weight){
            assert.equal(mark.kind,'air')
            last[j]=null
            air++
            continue
          }
          if(last[j])near(last[j],foot,.001)
          last[j]=foot
          if(mark.kind==='snow'){
            near(foot,v(foot.x,terrain(foot.x,foot.z),foot.z),.001)
            continue
          }
          assert.equal(mark.kind,'deck')
          assert.equal(seat.rotation.z,0)
          ray.ray.origin.copy(foot).y+=.036
          const first=ray.intersectObject(panel)[0]
          assert.ok(first&&Math.abs(first.distance-.036)<.001)
          const sole=local.clone().multiply(leg.end.matrixWorld)
          let depth=Infinity
          for(const u of soles[j]){
            p.copy(u).applyMatrix4(sole)
            depth=Math.min(depth,p.y)
            assert.ok(p.x>min.x+.012&&p.x<max.x-.012&&p.z>min.z+.012&&p.z<max.z-.012)
          }
          assert.ok(Math.abs(depth)<.001)
          printed++
        }
      }
      assert.ok(printed>=50&&air>180)
    }
    for(let i=1;i<=76;i++){
      const b=at(6.4,0,i/10)
      assert.ok(sight(rabbit,b.engine.aim)<.005)
      assert.ok(b.rabbitFeet.every(mark=>mark.kind==='deck'&&mark.weight))
    }
  }
})

test('听琴踏台先升轴再翻平，松鼠正反 60 Hz 跳上实板，以指腹触窗后收回手肘',()=>{
  const hand=squirrel.arms[0],palm=vertices(squirrel,hand.end)
  const ray=new Raycaster(v(),v(0,-1,0)),temp=v()
  for(const slot of ['green','ivory','red']){
    const {packs,round,contents}=stageGift('musicBox',slot)
    const pack=packs.boxes[slot]
    const board=pack.root.getObjectByName('听琴踏台'),panel=board.children[0]
    const floor=pack.root.getObjectByName('丝绒底台')
    const at=(show,close=0)=>{
      const gift={id:'musicBox',slot,show,age:show+untying,action:null,elapsed:0,serial:0,close,state:{}}
      const frame={story:null,time:show,round,gift,aspect:16/9,quality:1}
      packs.update(frame)
      contents.update(frame)
      pack.body.updateWorldMatrix(true,true)
      return cast.update(frame)
    }
    function boardTravel(){
      const p=panel.geometry.attributes.position
      for(let i=0;i<p.count;i++){
        temp.fromBufferAttribute(p,i).applyQuaternion(board.quaternion).add(board.position)
        assert.ok(Math.abs(temp.z)<pack.depth*.5&&temp.y>-pack.height)
        if(temp.x>pack.width*.5)assert.ok(temp.y>.0015/pack.scale)
        if(temp.y<=.014)assert.ok(temp.x>.46)
      }
    }
    for(let i=0;i<=92;i++){
      at(i/30)
      boardTravel()
      at(6.8,i/92)
      boardTravel()
    }
    for(const direction of [1,-1]){
      const last=[null,null]
      let prior,elbow,contacts=0
      for(let tick=0;tick<=228;tick++){
        const t=3+(direction===1?tick:228-tick)/60
        const b=at(t)
        const wrist=hand.end.getWorldQuaternion(hand.end.quaternion.clone())
        const joint=world(hand.lower)
        if(t>4.91&&t<6.29&&prior){
          assert.ok(wrist.angleTo(prior)<.136)
          assert.ok(joint.distanceTo(elbow)<.037)
        }
        prior=wrist
        elbow=joint
        for(const [i,leg] of squirrel.legs.entries()){
          const foot=leg.end.localToWorld(leg.pad.clone())
          const mark=b.squirrelFeet[i]
          near(foot,mark.point,.001)
          assert.equal(leg.upper.userData.stretch,1)
          if(!mark.weight){
            assert.equal(mark.kind,'air')
            last[i]=null
            continue
          }
          if(last[i])near(last[i],foot,.001)
          last[i]=foot
          if(mark.kind==='snow')near(foot,v(foot.x,terrain(foot.x,foot.z),foot.z),.001)
          if(mark.kind!=='deck')continue
          assert.equal(board.rotation.z,0)
          ray.ray.origin.copy(foot).y+=.03
          const first=ray.intersectObjects([panel,floor],true)[0]
          assert.ok(first&&Math.abs(first.distance-.03)<.002)
        }
        if(!b.listen.touch)continue
        assert.equal(hand.upper.userData.stretch,1)
        const center=b.listen.center
        let distance=Infinity
        for(const u of palm){
          temp.copy(u).applyMatrix4(hand.end.matrixWorld)
          if(temp.y<center.y)continue
          pack.root.worldToLocal(temp)
          const layer=Math.min(7,Math.max(0,Math.floor(Math.atan2(temp.y-.311,temp.x)*16/Math.PI)))
          const r=.263-.0007*(7-layer)
          distance=Math.min(distance,(Math.hypot(temp.x,temp.y-.311,temp.z)-r)*pack.scale)
        }
        assert.ok(distance>-.001)
        if(b.listen.touch===1){
          assert.ok(distance<.001)
          contacts++
        }
      }
      assert.ok(contacts>=21)
    }
  }
})

test('球鞋场边正反 60 Hz 绕过后盖、落脚不滑，左右射门都跟球起跳再落回雪面',()=>{
  const actors=[rabbit,squirrel]
  const soles=actors.map(a=>a.legs.map(l=>vertices(a,l.end,p=>p.y<-.021)))
  const point=v()
  for(const slot of ['green','ivory','red'])for(const aspect of [16/9,390/844]){
    const {packs,round,contents}=stageGift('cleats',slot)
    const pack=packs.boxes[slot]
    const {w,d,h}=pack.spec
    for(const direction of [1,-1]){
      const action=direction===1?'kick':'left'
      const last=[[null,null],[null,null]],air=[0,0]
      for(let i=0;i<=219;i++){
        const tick=direction===1?i:219-i
        const show=tick<149?4.91+tick/60:7.631
        const elapsed=tick<149?0:1.861+(tick-149)/60
        const gift={id:'cleats',show,age:show+untying,action:elapsed?action:null,
          elapsed,serial:1,slot,operation:1,close:0,state:{}}
        const frame={story:null,time:show+elapsed,round,gift,aspect,quality:1}
        packs.update(frame)
        contents.update(frame)
        const b=cast.update(frame)
        for(const [j,a] of actors.entries()){
          const p=pack.body.worldToLocal(world(a.root))
          assert.ok(Math.max(Math.abs(p.x)-w*.5,p.y-h-d-.072,Math.abs(p.z)-d*.5-.684)>.157)
          if(elapsed){
            assert.ok(sight(a,gift.match)<.002)
            assert.ok((j?1:-1)*p.x>w*.5+.386)
            if(b[a.name+'Hop'].air)air[j]++
          }
          for(const [k,leg] of a.legs.entries()){
            const at=leg.end.localToWorld(leg.pad.clone())
            const mark=b[a.name+'Feet'][k]
            near(at,mark.point,.001)
            assert.equal(leg.upper.userData.stretch,1)
            assert.equal(a.arms[k].upper.userData.stretch,1)
            if(!mark.weight){
              assert.equal(mark.kind,'air')
              assert.ok(b[a.name+'Hop'].air>0)
              last[j][k]=null
              continue
            }
            if(last[j][k])near(at,last[j][k],.001)
            last[j][k]=at
            if(mark.kind==='branch'){
              assert.equal(a,squirrel)
              near(world(a.root),forks.home.at)
              continue
            }
            assert.equal(mark.kind,'snow')
            let gap=Infinity
            for(const u of soles[j][k]){
              point.copy(u).applyMatrix4(leg.end.matrixWorld)
              gap=Math.min(gap,point.y-terrain(point.x,point.z))
            }
            assert.ok(Math.abs(gap)<.01,slot+' '+a.name+' 落脚误差 '+gap)
          }
        }
      }
      assert.ok(air.every(count=>count>=30&&count<=34))
    }
  }
})

test('三盒两张合影时五双眼睛都睁开并看向当帧的前镜片',()=>{
  // 同时检查合影队形站定后的旧采样点和推镜结束、允许按快门的第一帧。
  for(const slot of ['green','ivory','red'])for(const serial of [1,2])for(const show of [5.6,performances.camera.show]){
    const {packs,round,contents}=stageGift('camera',slot)
    const pack=packs.boxes[slot]
    const gift={id:'camera',show,age:show+untying,action:'shutter',
      elapsed:.6,serial,slot,operation:serial,close:0,state:{}}
    const frame={story:null,time:7,round,gift,aspect:16/9,quality:1}
    packs.update(frame)
    contents.update(frame)
    const b=cast.update(frame)
    const glass=pack.root.getObjectByName('前镜片').localToWorld(v(0,0,.071))
    near(b.photoEye,glass)
    for(const actor of Object.values(cast.actors)){
      assert.deepEqual(actor.blink.toArray(),[0,0])
      assert.ok(sight(actor,glass)<.002)
    }
  }
})

test('尾声先移目光再转头，追到门灯后依次放松，双靴在原地',()=>{
  const lamp=v(-1.51446,2.93818,2.553984)
  const order=[rabbit,robin,deer,squirrel,santa]
  for(const aspect of [16/9,390/844]){
    const follow=(t,seen=true)=>run(null,aspect,{time:t,ending:t,spark:seen?flightHome(t,lamp):null})
    follow(0)
    const boots=santa.legs.map(leg=>world(leg.end))
    for(const [i,start] of [2.669,2.882,3.123,3.344,3.579].entries()){
      const actor=order[i]
      const t=start-.035,star=flightHome(t,lamp)
      follow(t,false)
      const rest=actor.head.quaternion.clone(),before=sight(actor,star)
      follow(t)
      assert.ok(actor.head.quaternion.angleTo(rest)<.00001)
      assert.ok(sight(actor,star)<before-.001)
    }
    for(const direction of [1,-1]){
      for(let tick=0;tick<=6.9*60;tick++){
        const t=2.1+(direction===1?tick:414-tick)/60
        follow(t)
        for(const [i,leg] of santa.legs.entries())near(world(leg.end),boots[i])
        if(t>=homeBeat.lift&&t<=homeBeat.arrive){
          const star=flightHome(t,lamp)
          for(const actor of order)assert.ok(sight(actor,star)<.002)
        }
      }
    }
    follow(9)
    const after=values()
    follow(9,false)
    assert.deepEqual(values(),after)
  }
})

test('三种包装的演员合影避开翻盖，爪尖碰罩，六礼收起后恢复',()=>{
  const packs=makeGifts(new Group(),materials(),{contact(){}})
  const round={boxes:Object.fromEntries(Object.keys(packs.boxes).map(slot=>[slot,{id:'camera'}]))}
  const opts={time:7.082}
  run(null,16/9,{...opts,reduced:true})
  const rest=Object.values(cast.actors).map(a=>[world(a.root),world(a.head)])
  for(const [slot,pack] of Object.entries(packs.boxes)){
    const {root,lid,scale,spec}=pack
    const present=(id,show,action,elapsed,serial=1,close=0)=>{
      const gift={slot,id,show,age:show+2.4,action,elapsed,serial,close,root}
      packs.update({...opts,gift,round})
      const state=run(null,16/9,{...opts,gift})
      finite()
      return state
    }
    for(const serial of [1,2])for(const show of [5.6,performances.camera.show]){
      const photo=present('camera',show,'shutter',.6,serial)
      for(const actor of Object.values(cast.actors)){
        assert.ok(sight(actor,photo.photoEye)<.034)
        assert.deepEqual(actor.blink.toArray(),[0,0])
      }
      assert.equal(photo.robinRest.id,'horn')
      for(const [i,leg] of robin.legs.entries()){
        const p=hornRest.clone()
        p.x+=(i*2-1)*talon.width
        near(leg.end.localToWorld(v(0,-talon.pad,0)),deer.head.localToWorld(p),.001)
      }
      for(const node of [santa.head,santa.sack,rabbit.head,squirrel.head,deer.head,deer.nose,robin.head]){
        const p=lid.worldToLocal(world(node)).multiplyScalar(scale)
        assert.ok(Math.max(Math.abs(p.x)-spec.w*.5,Math.abs(p.y)-spec.d*.5,Math.abs(p.z)-.081)>.219)
      }
      const height=world(rabbit.root)
      const levitation=height.y-terrain(height.x,height.z)
      if(serial===2){
        near(world(squirrel.root),santa.body.localToWorld(v(.354,.626,.098)))
        assert.ok(levitation>.261)
      }else assert.ok(Math.abs(levitation)<.001)
    }
    present('musicBox',5.611,null,0)
    const globe=root.localToWorld(v(0,.29,0))
    near(world(squirrel.arms[0].end),root.localToWorld(v(.233,.389,.071)),.034)
    assert.ok(world(squirrel.head).distanceTo(globe)>.263*scale+.122)
    present('whale',7,'moon',5.33)
    const perch=lid.worldToLocal(world(robin.root)).multiplyScalar(scale)
    assert.ok(Math.abs(perch.x)<spec.w*.5&&Math.abs(perch.y-spec.d*.5)<.04)
    for(const leg of robin.legs){
      const foot=lid.parent.worldToLocal(leg.end.localToWorld(v(0,-talon.pad,0)))
      assert.ok(Math.abs(foot.z-spec.d*.5-.01)<.001&&Math.abs(foot.x)<spec.w*.5-.019)
      assert.ok(foot.y>.008&&foot.y<.102)
    }
    present('train',6.4,'engine',2.317)
    near(root.worldToLocal(world(rabbit.root)),v(
      slot==='red'?-.68:slot==='ivory'?-.609:-spec.w*.5/scale+.008,
      .008,slot==='red'?.09:slot==='ivory'?.16:.246))
    for(const [id,action,time] of [
      ['camera','shutter',.6],['train','engine',2.35],['musicBox',null,0],
      ['cleats','kick',2.42],['whale','moon',5.36],['letter','knock',2.213],
    ]){
      present(id,5.611,action,time,2,1)
      Object.values(cast.actors).forEach((a,i)=>{
        near(world(a.root),rest[i][0])
        near(world(a.head),rest[i][1])
      })
    }
  }
})

test('全部点击表演、隐藏姿势和尾声跟随可恢复，窄屏不遮住角色',()=>{
  for(const aspect of [16/9,390/844,320/960]){
    for(const id of Object.keys(cast.actors)){
      const seconds={rabbit:3.5,deer:4,santa:6.2,squirrel:4,robin:4.6}[id]
      for(let variant=0;variant<(id==='santa'?3:2);variant++){
        for(let i=0;i<=12;i++){
          run(null,aspect,{action:{id,t:i*seconds/12,variant,box:'red'}})
          finite()
        }
      }
    }
    const pose=run(80,aspect)
    if(aspect<.7)assert.ok(pose.deer.x<0&&pose.deer.z>1.51&&pose.rabbit.x>pose.deer.x+.52)
    const before=values()
    run(null,aspect,{ending:4.6,spark:v(-1.21,2.09,2.876)})
    finite()
    run(80,aspect)
    assert.deepEqual(values(),before)
    for(const t of [1.154,2.063]){
      run(null,aspect,{action:{id:'rabbit',t}})
      for(const arm of rabbit.arms){
        const p=world(arm.end)
        assert.ok(Math.abs(p.y-terrain(p.x,p.z)-.041)<.005)
      }
    }
    for(const t of [1.575,1.994,2.49,3.016,3.264]){
      run(null,aspect,{action:{id:'santa',variant:0,t}})
      const turn=hold(1.367,2.268,2.893,3.824,t)
      const brim=santa.hat.localToWorld(v(.191-.249*turn,-.024,.126+.073*turn))
      near(world(santa.arms[1].grip),brim,.018)
    }
    for(const t of [2.114,2.48,2.83]){
      run(null,aspect,{action:{id:'deer',variant:1,t}})
      const grip=world(santa.arms[aspect<.77?1:0].grip)
      if(t<2.2)near(grip,world(deer.nose),.082)
      else near(grip,world(deer.head),.201)
    }
  }
})

test('骑行与背袋归位时皮带扣在袋颈，卸下时松开，经过树下时绳结拨开低枝',()=>{
  const bag=pressureUniforms.uBagContact.value
  for(const time of [55.21,57.34,60.84,62.1,64.43,65.54,68.743,69.64,71.96,73.14,75.193,80]){
    run(time)
    for(const {strap,ring} of santa.straps)near(strap.localToWorld(v(0,.253,0)),world(ring))
    if(time===65.54||time===71.96){
      assert.ok(bag.w>.221)
      near(v().copy(bag),santa.sack.localToWorld(v(0,.436,.025)))
    }
    if(time>75)assert.equal(bag.w,0)
  }
  for(const time of [63.15,67.15,70.55]){
    run(time)
    for(const {strap,ring} of santa.straps){
      assert.ok(strap.localToWorld(v(0,.253,0)).distanceTo(world(ring))>.239)
    }
  }
})
