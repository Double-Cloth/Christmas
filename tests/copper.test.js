import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Group, Line3, Ray, Triangle } from 'three'
import { growFir } from '../src/branches.js'
import { makeCast } from '../src/cast/index.js'
import { makeLights } from '../src/illumination.js'
import { makePaths } from '../src/magic.js'
import { ascentProgress, wishBeat } from '../src/beats.js'
import { snowSampler } from '../src/clearing.js'
import { planTree, stringLights } from '../src/layout.js'
import { uniforms, v } from '../src/shared.js'
import { threadBeat } from '../src/cast/blocking.js'

const plan=planTree(),tree=growFir(plan)
Object.assign(plan,stringLights(plan,tree.twigs))
const lights=makeLights(new Group(),plan)
const {path,radius,tubularSegments:steps}=lights.wire.geometry.parameters

test('铜管沿同样的线长绕开树干，三百盏灯座与脚蹬校准区保持原位',()=>{
  const source=plan.cord.getPoints(steps)
  const line=new Line3(),q=v(),p=v(),axis=v(),ray=new Ray(),box=new Box3()
  const wood=tree.wood.map(({a,b,r,tip},id)=>({a,b,r,tip,id,
    bounds:new Box3().setFromPoints([a,b]).expandByScalar(Math.max(r,tip)+radius)}))
  let was=0,now=0
  assert.equal(steps,299*7)
  assert.equal(radius,.00335)
  for(let i=0;i<=steps;i++){
    const end=path.getPointAt(i/steps)
    if(i%7===0)assert.ok(end.distanceTo(plan.lights[i/7].base)<1e-10)
    if(i>=78*7&&i<=83*7)assert.ok(end.distanceTo(source[i])<1e-10)
    if(!i)continue
    const start=path.getPointAt((i-1)/steps)
    line.set(start,end)
    const len=line.distance()
    assert.ok(len>1e-6)
    now+=len
    was+=source[i].distanceTo(source[i-1])
    for(const bulb of plan.lights){
      line.closestPointToPoint(bulb.center,true,p)
      assert.ok(p.distanceTo(bulb.center)>bulb.radius+radius,'铜管进入玻璃罩 '+i)
    }
    box.setFromPoints([start,end])
    ray.origin.copy(start)
    ray.direction.subVectors(end,start).normalize()
    for(const {bounds,a,b,r,tip,id}of wood){
      if(!bounds.intersectsBox(box))continue
      ray.distanceSqToSegment(a,b,p,q)
      line.set(a,b)
      if(p.distanceTo(start)>len)line.closestPointToPoint(p.copy(end),true,q)
      const t=line.closestPointToPointParameter(q,true)
      if(q.distanceTo(p)>=r*(1-t)+tip*t+radius)continue
      // 座脚夹紧铜管和短梢。接触点必须在真实铜套的内径与轴向范围内。
      const lamp=plan.lights[Math.round((i-.5)/7)]
      const d=axis.subVectors(p,lamp.base).dot(lamp.axis)
      const radial=axis.addScaledVector(lamp.axis,-d).length()
      assert.ok(Math.abs(d)+radius<.013&&radial+radius<.013,'管段 '+i+' 穿木段 '+id)
      // 最近点在套内，整段仍可能从套口外切进短枝。用与灯罩着色器相同的七边截面复核。
      const x=v().crossVectors(lamp.axis,Math.abs(lamp.axis.z)>.93?v(1,0,0):v(0,0,1)).normalize()
      const z=v().crossVectors(x,lamp.axis),sector=Math.PI*2/7
      const low=.003-.0185*lamp.size,high=.003+.0185*lamp.size+lamp.extension
      const n=Math.ceil(len/.00025)
      for(let j=0;j<=n;j++){
        p.lerpVectors(start,end,j/n)
        const f=line.closestPointToPointParameter(p,true)
        if(line.at(f,q).distanceTo(p)>=r*(1-f)+tip*f+radius)continue
        const y=axis.subVectors(p,lamp.base).dot(lamp.axis)
        const angle=(Math.atan2(axis.dot(x),axis.dot(z))+sector*7)%sector-sector*.5
        const rim=(.013+.003*(y-low)/(high-low))*lamp.size*Math.cos(sector*.5)/Math.cos(angle)
        assert.ok(y>low&&y<high&&axis.addScaledVector(lamp.axis,-y).length()<rim,'铜套外碰到木段 '+id)
      }
    }
  }
  assert.ok(Math.abs(now-was)<1e-7)
})

test('弯折处的铜管保持正向三角面，短段不翻转',()=>{
  const {index,attributes:{position,normal}}=lights.wire.geometry
  const p=v(),q=v(),r=v(),n=v(),d=v()
  for(let k=0;k<index.count;k+=3){
    const i=index.getX(k),j=index.getX(k+1),l=index.getX(k+2)
    p.fromBufferAttribute(position,i)
    q.fromBufferAttribute(position,j).sub(p)
    r.fromBufferAttribute(position,l).sub(p)
    n.fromBufferAttribute(normal,i).add(d.fromBufferAttribute(normal,j)).add(d.fromBufferAttribute(normal,l))
    assert.ok(q.cross(r).normalize().dot(n.normalize())>.24,'铜管第 '+k/3+' 面翻转或塌缩')
  }
})

const cast=makeCast(new Group(),{},plan)
const run=(story,opts={})=>cast.update({story,time:story,quality:1,aspect:16/9,...opts})

test('镜面枝上的雪、短针与第一根脚杈，在承重前后都与灯线留有间隙',()=>{
  const {beds,sprigs}=cast.bench.roost
  const p=v(),q=v(),t=v(),u=v(),box=new Box3(),tri=new Triangle(),ray=new Ray()
  for(const [id,seat] of [['mirror',5],['step1',85]]){
    const {twig,tip}=sprigs.find(s=>s.id===id)
    const bed=beds.find(a=>a.nodes.includes(twig)),bones=bed.mat.uniforms.bones.value
    const segments=Array.from({length:7},(_,j)=>{
      const i=seat*7+j
      const a=path.getPointAt(i/steps),b=path.getPointAt((i+1)/steps)
      return {a,b,length:a.distanceTo(b),bounds:new Box3().setFromPoints([a,b]).expandByScalar(radius)}
    })
    let faces=0
    for(const story of [35.48,36.58,39.776,45.61,53.51,68.705,80]){
      run(story)
      for(const {geometry:g}of bed.blocks){
        const {position,bone}=g.attributes
        const vertex=(i,d)=>{
          const j=g.index.getX(i),w=bone.getZ(j)
          t.fromBufferAttribute(position,j)
          d.copy(t).applyMatrix4(bones[bone.getX(j)])
          if(w)d.lerp(u.copy(t).applyMatrix4(bones[bone.getY(j)]),w)
        }
        for(let j=0;j<g.index.count;j+=3){
          const owner=bed.nodes[bone.getX(g.index.getX(j))]
          if(owner!==twig&&owner!==tip)continue
          faces++
          vertex(j,tri.a)
          vertex(j+1,tri.b)
          vertex(j+2,tri.c)
          box.setFromPoints([tri.a,tri.b,tri.c])
          for(const {a,b,length,bounds}of segments){
            if(!box.intersectsBox(bounds))continue
            ray.origin.copy(a)
            ray.direction.subVectors(b,a).normalize()
            if(ray.intersectTriangle(tri.a,tri.b,tri.c,false,p))assert.ok(p.distanceTo(a)>length)
            // 每点到线段的最大距离误差为半个采样间距。
            const n=Math.ceil(length/.001)
            for(let k=0;k<=n;k++){
              p.lerpVectors(a,b,k/n)
              assert.ok(tri.closestPointToPoint(p,q).distanceTo(p)>radius+.0005,id+' 线管挤进脚杈 '+story)
            }
          }
        }
      }
    }
    assert.ok(faces>1000)
  }
})

test('第六十九跨的铜管从红球吊绳外侧经过，给球绳的残余摆动留出余量',()=>{
  const {point,anchor,drop,radius:r,type}=plan.ornaments[24]
  assert.equal(type,'red')
  const lower=point.clone()
  lower.y+=1.39*r-.0095
  const top=anchor.clone()
  top.y+=.0095
  assert.ok(drop>1.39*r)
  const p=v(),q=v(),ray=new Ray(),line=new Line3(lower,top)
  for(let j=69*7;j<70*7;j++){
    const a=path.getPointAt(j/steps),b=path.getPointAt((j+1)/steps)
    ray.origin.copy(a)
    ray.direction.subVectors(b,a).normalize()
    ray.distanceSqToSegment(lower,top,p,q)
    if(p.distanceTo(a)>b.distanceTo(a))line.closestPointToPoint(p.copy(b),true,q)
    assert.ok(p.distanceTo(q)>radius+.009*r+.002+.022,'绕线过于贴近红球吊绳')
  }
})

function threadAt(story){
  const b=run(story)
  uniforms.uStory.value=story
  lights.update(-1,true,false,b)
  return b
}

test('知更鸟落喙、沿四圈灯线放线、松喙离开，木轴与夹线点不滑脱',()=>{
  const {grasp,first,last,rest}=threadBeat
  const {feed,tail,strand}=lights.lead
  const {spool}=cast.bench
  const {robin}=cast.actors
  const near=(a,b,note)=>assert.ok(a.distanceTo(b)<1e-8,note)
  let prev
  for(let i=0;i<=(rest-33.4)*120;i++){
    const t=33.4+i/120,b=threadAt(t)
    const {wire,reel}=b
    if(t<threadBeat.uncover){
      assert.equal(strand.visible,false)
      continue
    }
    assert.equal(strand.visible,true)
    const edge=Math.floor(wire*steps)
    assert.equal(lights.wire.geometry.drawRange.count,edge*30)
    if(t<=40.016){
      const at=spool.root.worldToLocal(feed[0].clone())
      assert.ok(Math.abs(at.x-reel.slot)<1e-9,'放线点偏离绕线槽 '+t)
      assert.ok(Math.abs(Math.hypot(at.y,at.z)-.144*reel.scale)<1e-9,'线圈半径错误 '+t)
    }
    if(t<first){
      near(feed.at(-1),tail[0],'木轴与活动线分离 '+t)
      near(tail[0],tail[1],'未扣住第一盏时接头错开 '+t)
    }else{
      near(feed.at(-1),plan.lights[0].base,'地面引线脱离第一盏 '+t)
      near(tail[0],path.getPointAt(edge/steps),'活动管没有接在已挂好的管端 '+t)
      near(tail[1],path.getPointAt(wire),'活动线偏离安装进度 '+t)
    }
    if(t>=grasp&&t<=last){
      near(tail.at(-1),robin.bill.getWorldPosition(v()),'铜线端点离开喙尖 '+t)
      near(robin.beak.worldToLocal(tail.at(-1).clone()),v(0,-.0089,.0543),'夹线位置滑出上下喙 '+t)
    }
    if(t<grasp)near(tail.at(-1),reel.tip,'未衔线时线头漂移 '+t)
    const yaw=robin.root.rotation.y
    const body=robin.body.getWorldPosition(v())
    const velocity=prev&&body.clone().sub(prev.body).multiplyScalar(120)
    if(prev){
      const d=yaw-prev.yaw
      const rate=Math.abs(Math.atan2(Math.sin(d),Math.cos(d)))*120
      assert.ok(rate<11.2,'转身过急 '+t)
      assert.ok(velocity.length()<24,'衔线时身体跳位 '+t)
      if(prev.velocity)assert.ok(velocity.distanceTo(prev.velocity)*120<202,'切向速度不连续 '+t)
      assert.ok(wire>=prev.wire&&reel.scale<=prev.size&&reel.spin>=prev.spin)
    }
    prev={yaw,body,wire,size:reel.scale,spin:reel.spin,velocity}
  }
})

test('铜管松开后落回接线处，倒采跨越收放线边界时几何与批次一致',()=>{
  const {feed,tail,strand}=lights.lead
  const {geometry:g}=strand,vertex=g.attributes.position
  const active=t=>{
    threadAt(t)
    return [...vertex.array]
  }
  const mid=active(37.708)
  const count=g.drawRange.count
  threadAt(threadBeat.rest)
  const foot=plan.ascent.curves[0].getPoints(feed.length-1)
  assert.ok(g.drawRange.count<count)
  for(const [i,p] of feed.entries())assert.ok(p.distanceTo(foot[i])<1e-12)
  assert.equal(lights.bulbs.geometry.instanceCount,300)
  threadAt(18)
  assert.equal(strand.visible,false)
  threadAt(threadBeat.grasp)
  assert.equal(g.drawRange.count,count)
  assert.equal(lights.bulbs.geometry.instanceCount,0)
  assert.deepEqual(active(37.708),mid)
  assert.equal(g.attributes.position,vertex)
  threadAt(threadBeat.last)
  const release=tail.at(-1).clone()
  threadAt(40.108)
  assert.ok(tail.at(-1).distanceTo(tail[1])<.014)
  assert.ok(tail.at(-1).distanceTo(release)>.92)
})

test('撤橇时放线绕开端盘，接入雪钉后铜管和星火沿树干上行',()=>{
  const {feed,strand}=lights.lead
  const floor=snowSampler(),point=v(),line=new Line3()
  const {root}=cast.bench.spool
  const last=feed.map(()=>v())
  for(let i=0;i<=218;i++){
    const t=39.22+i/240,b=threadAt(t)
    for(const [j,p]of feed.entries()){
      assert.ok(p.y-floor(p.x,p.z)>radius,'铜线埋雪 '+t)
      if(i)assert.ok(p.distanceTo(last[j])*240<18,'转角甩线过快 '+t)
      last[j].copy(p)
      root.worldToLocal(point.copy(p))
      if(Math.hypot(point.y,point.z)<.187){
        assert.ok(Math.abs(point.x-b.reel.slot)<1e-6,'铜管在两端盘之间偏离绕线槽 '+t)
      }
    }
    if(t>40.032)assert.ok(feed[0].distanceTo(plan.ascent.getPoint(0))<1e-8)
  }
  const {position,uv}=strand.geometry.attributes
  const top=feed[0]
  assert.ok(top.z<.51&&top.z>.45&&Math.abs(top.x)<.05)
  let above=-1,below=1
  for(let j=0;j<position.count;j++){
    if(!uv.getX(j))continue
    point.fromBufferAttribute(position,j)
    if(point.distanceTo(top)>.04)continue
    above=Math.max(above,point.y)
    below=Math.min(below,point.y-floor(point.x,point.z))
  }
  assert.ok(below<-.009&&Math.abs(above-top.y)<1e-7)
  const spark=makePaths(plan)
  assert.ok(spark(0,wishBeat.land).distanceTo(v(0,.022,2.08))<1e-8)
  assert.ok(spark(0,wishBeat.join).distanceTo(top)<1e-8)
  const prev=spark(0,wishBeat.join)
  for(let i=1;i<=500;i++){
    const t=wishBeat.join+i/4000
    if(ascentProgress(t)>plan.lights[0].t)break
    const p=spark(0,t)
    let distance=Infinity
    for(let j=1;j<feed.length;j++){
      line.set(feed[j-1],feed[j]).closestPointToPoint(p,true,point)
      distance=Math.min(distance,point.distanceTo(p))
    }
    assert.ok(distance<radius*.55,'星火脱离引线 '+t)
    assert.ok(prev.distanceTo(p)*4000<39,'主光进入首灯前加速过猛 '+t)
    prev.copy(p)
  }
})

test('叩盒往返时，毛球、帽檐和帽尖不擦过玻璃罩、垂球或铜管',()=>{
  const {hat,nodes,blocks,mat}=cast.actors.santa
  const points=[],bones=mat.uniforms.bones.value
  for(const {geometry}of blocks){
    const {position,bone}=geometry.attributes
    for(let i=0;i<position.count;i++){
      let joint=nodes[bone.getX(i)]
      while(joint&&joint!==hat)joint=joint.parent
      if(joint)points.push({point:v().fromBufferAttribute(position,i),
        a:bones[bone.getX(i)],b:bones[bone.getY(i)],weight:bone.getZ(i)})
    }
  }
  assert.ok(points.length>1500)
  const low=p=>p.y<2.37&&p.z>.8&&Math.abs(p.x)<2
  const surfaces=plan.lights.filter(l=>low(l.center)).map(({center,radius})=>({center,r:radius+.003}))
  for(const o of plan.ornaments)if(low(o.point))surfaces.push({center:o.point,r:o.radius+.013})
  const sections=[]
  for(let j=0;j<steps;j++){
    const a=path.getPointAt(j/steps),b=path.getPointAt((j+1)/steps)
    if(low(a)||low(b))sections.push(new Line3(a,b))
  }
  const p=v(),q=v(),h=v()
  for(const box of ['green','ivory'])for(let i=0;i<=179;i++){
    const t=1.596+i/60
    run(null,{time:t,action:{id:'santa',variant:2,box,t}})
    hat.getWorldPosition(h)
    const nearby=surfaces.filter(s=>h.distanceToSquared(s.center)<.57)
    const bands=sections.filter(l=>h.distanceToSquared(l.closestPointToPoint(h,true,q))<.36)
    for(const {point,a,b,weight}of points){
      p.copy(point).applyMatrix4(a)
      if(weight)p.lerp(q.copy(point).applyMatrix4(b),weight)
      for(const s of nearby)assert.ok(p.distanceToSquared(s.center)>s.r*s.r)
      for(const band of bands)assert.ok(p.distanceToSquared(band.closestPointToPoint(p,true,q))>radius*radius)
    }
  }
})

test('97 号夹套收紧时，木梢与活动铜线的相交段完全落在七边筒内',()=>{
  const {tail}=lights.lead,lamp=plan.lights[97]
  const x=v().crossVectors(lamp.axis,v(0,0,1)).normalize(),z=v().crossVectors(x,lamp.axis)
  const sector=Math.PI*2/7
  const low=.003-.0185*lamp.size,high=.003+.0185*lamp.size+lamp.extension
  const p=v(),q=v(),axis=v(),line=new Line3()
  const wood=tree.wood.filter(o=>line.set(o.a,o.b).closestPointToPoint(lamp.base,true,q).distanceTo(lamp.base)<.18)
  let contact=0
  // 旧版从套外穿到背面只用不到一毫秒，取 0.05 毫秒步长。从已铺线末端一直查到活动线的第四节。
  for(let i=0;i<=140;i++){
    const t=36.754+i/20000
    threadAt(t)
    for(let j=1;j<=5;j++){
      const a=tail[j-1],b=tail[j]
      const n=Math.max(1,Math.ceil(a.distanceTo(b)/.00012))
      for(let k=0;k<=n;k++){
        p.lerpVectors(a,b,k/n)
        for(const o of wood){
          line.set(o.a,o.b)
          const f=line.closestPointToPointParameter(p,true)
          if(line.at(f,q).distanceTo(p)>=o.r*(1-f)+o.tip*f+radius)continue
          assert.ok(lights.socket.geometry.instanceCount>97,'压线时尚未装上夹套 '+t)
          contact++
          const h=axis.subVectors(p,lamp.base).dot(lamp.axis)
          const phi=(Math.atan2(axis.dot(x),axis.dot(z))+sector*7)%sector-sector*.5
          const rim=(.013+.003*(h-low)/(high-low))*lamp.size*Math.cos(sector*.5)/Math.cos(phi)
          assert.ok(h>low&&h<high&&axis.addScaledVector(lamp.axis,-h).length()<rim,'铜线从套口外割入短枝 '+t)
        }
      }
    }
  }
  assert.ok(contact>0,'接线时管段必须进入这只套筒')
})

// 进出这三只套口只需数毫秒。每 0.05 毫秒检查首节到喙尖的管壁，覆盖灯罩刚就位的时刻。
for(const [id,at] of [[80,36.503779866],[234,38.771407803],[288,39.530102681]]){
  test(id+' 号夹套的活动线绕开灯罩，压线时不切入套外的木梢',()=>{
    const lamp=plan.lights[id],{tail}=lights.lead
    const p=v(),q=v(),axis=v(),line=new Line3()
    const wood=tree.wood.filter(o=>line.set(o.a,o.b).closestPointToPoint(lamp.base,true,q).distanceTo(lamp.base)<.17)
    // 与灯座顶点着色器采用同一局部基。量到七个平面各自的有向距离，计入筒口的锥度。
    const x=v().crossVectors(lamp.axis,Math.abs(lamp.axis.z)>.93?v(1,0,0):v(0,0,1)).normalize()
    const z=v().crossVectors(x,lamp.axis)
    const walls=Array.from({length:7},(_,i)=>{
      const a=(i+.5)*Math.PI*2/7
      return v().copy(x).multiplyScalar(Math.sin(a)).addScaledVector(z,Math.cos(a))
    })
    const low=.003-.0185*lamp.size,high=.003+.0185*lamp.size+lamp.extension
    let contacts=0
    for(let i=-60;i<=72;i++){
      const t=at+i/20000,{wire}=threadAt(t)
      assert.ok(tail[1].distanceTo(path.getPointAt(wire))<1e-8)
      assert.ok(tail.at(-1).distanceTo(cast.actors.robin.bill.getWorldPosition(q))<1e-8)
      if(i===0)assert.equal(lights.bulbs.geometry.instanceCount,id+1)
      for(let j=1;j<tail.length;j++){
        const a=tail[j-1],b=tail[j]
        if(lights.bulbs.geometry.instanceCount>id){
          line.set(a,b).closestPointToPoint(lamp.center,true,p)
          assert.ok(p.distanceTo(lamp.center)>lamp.radius+radius,'活动线擦入玻璃罩 '+t)
        }
        if(j>7)continue
        const n=Math.max(1,Math.ceil(a.distanceTo(b)/.00012))
        for(let k=0;k<=n;k++){
          p.lerpVectors(a,b,k/n)
          for(const o of wood){
            line.set(o.a,o.b)
            const f=line.closestPointToPointParameter(p,true)
            if(line.at(f,q).distanceTo(p)>=o.r*(1-f)+o.tip*f+radius)continue
            contacts++
            assert.ok(lights.socket.geometry.instanceCount>id)
            const h=axis.subVectors(p,lamp.base).dot(lamp.axis)
            const rim=(.013+.003*(h-low)/(high-low))*lamp.size*Math.cos(Math.PI/7)
            assert.ok(h>low&&h<high)
            for(const normal of walls)assert.ok(axis.dot(normal)+.0001<rim,'活动线擦入套外短枝 '+t)
          }
        }
      }
    }
    assert.ok(contacts>0)
  })
}

test('先扣木梢再装灯泡，倒序取帧和全部铺好时都没有多余的夹套',()=>{
  const {tail}=lights.lead
  const verify=(t,extra)=>{
    const {wire}=threadAt(t)
    const count=wire?1+Math.floor(wire*299):0
    assert.equal(lights.bulbs.geometry.instanceCount,count)
    assert.equal(lights.socket.geometry.instanceCount,count+extra)
    if(t<threadBeat.first||t>=threadBeat.rest)return
    const end=Math.floor(wire*steps)
    assert.equal(lights.wire.geometry.drawRange.count,end*30)
    assert.ok(path.getPointAt(end/steps).distanceTo(tail[0])<1e-8)
    assert.ok(path.getPointAt(wire).distanceTo(tail[1])<1e-8)
    if(extra)assert.ok(tail[1].distanceTo(plan.lights[count].base)<.04)
  }
  for(const t of [36.757,37.40125,38.6366667,39.5679167,36.757]){
    verify(t,1)
    verify(40.125,0)
    verify(34.65,0)
  }
  verify(39.8,0)
  assert.equal(lights.socket.geometry.instanceCount,300)
})

test('红球下的活动铜线从同一侧滑过三支承重枝，转弯时不翻到针叶背面',()=>{
  const {tail}=lights.lead
  const {beds,sprigs}=cast.bench.roost
  const box=new Box3(),area=new Box3(),ray=new Ray(),face=new Triangle(),q=v(),p=v(),h=v()
  const forks=['climb2','red3','red'].map(id=>{
    const {twig,tip}=sprigs.find(s=>s.id===id)
    const bed=beds.find(g=>g.nodes.includes(twig)),bones=bed.mat.uniforms.bones.value
    const points=[],triangles=[]
    for(const {geometry:g}of bed.blocks){
      const {bone,position}=g.attributes,cache=[]
      const vertex=j=>{
        if(!cache[j]){
          cache[j]=v()
          points.push({at:cache[j],src:v().fromBufferAttribute(position,j),
            a:bones[bone.getX(j)],b:bones[bone.getY(j)],w:bone.getZ(j)})
        }
        return cache[j]
      }
      for(let i=0;i<g.index.count;i+=3){
        const a=g.index.getX(i),root=bed.nodes[bone.getX(a)]
        if(root===twig||root===tip)triangles.push([vertex(a),vertex(g.index.getX(i+1)),vertex(g.index.getX(i+2))])
      }
    }
    assert.ok(triangles.length>1000)
    return {id,triangles,points}
  })
  // 首节跟随上一个固定挂点，第二节沿灯路前移。只检查待铺的整段，端点另验。
  const segments=tail.slice(2).map((b,j)=>({a:tail[j+1],b,box:new Box3()}))
  const previous=tail.map(()=>v())
  const rate=2000
  for(let i=0;i<=200;i++){
    const t=36.665+i/rate,{wire}=threadAt(t)
    assert.ok(tail[0].distanceTo(path.getPointAt(Math.floor(wire*steps)/steps))<1e-8)
    assert.ok(tail[1].distanceTo(path.getPointAt(wire))<1e-8)
    assert.ok(tail.at(-1).distanceTo(cast.actors.robin.bill.getWorldPosition(p))<1e-8)
    for(let j=1;j<tail.length;j++){
      if(i)assert.ok(tail[j].distanceTo(previous[j])*rate<96,'铜线换边 '+t+' 第 '+j+' 节')
      previous[j].copy(tail[j])
    }
    area.makeEmpty()
    for(const seg of segments){
      seg.box.setFromPoints([seg.a,seg.b]).expandByScalar(radius)
      area.union(seg.box)
    }
    for(const {id,points,triangles}of forks){
      for(const {at,src,a,b,w}of points){
        at.copy(src).applyMatrix4(a)
        if(w)at.lerp(p.copy(src).applyMatrix4(b),w)
      }
      for(const tri of triangles){
        if(!box.setFromPoints(tri).intersectsBox(area))continue
        face.set(...tri)
        for(const seg of segments){
          if(!seg.box.intersectsBox(box))continue
          const {a,b}=seg,length=a.distanceTo(b)
          ray.origin.copy(a)
          ray.direction.subVectors(b,a).normalize()
          if(ray.intersectTriangle(...tri,false,h))assert.ok(h.distanceTo(a)>length,id+' 穿过铜线 '+t)
          // 除中心线到面的相交外，端点和三条棱到中心线的距离都要覆盖管壁半径。
          for(const x of [a,b])assert.ok(face.closestPointToPoint(x,q).distanceTo(x)>radius,id+' 挤入管壁 '+t)
          for(let k=0;k<3;k++){
            ray.distanceSqToSegment(tri[k],tri[(k+1)%3],p,q)
            if(p.distanceTo(a)<=length)assert.ok(p.distanceTo(q)>radius,id+' 刮到管侧 '+t)
          }
        }
      }
    }
  }
})
