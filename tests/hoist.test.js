import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, Line3, Matrix4 } from 'three'
import { v } from '../src/shared.js'
import { makeOrnaments } from '../src/ornaments.js'
import { materials } from '../src/materials.js'
import { planTree, stringLights } from '../src/layout.js'
import { growFir } from '../src/branches.js'
import { makeCast } from '../src/cast/index.js'
import { rigging } from '../src/cast/hoist.js'

const plan=planTree()
const tree=growFir(plan)
const cast=makeCast(new Group(),{},plan)
const {bar,eyes,yoke}=cast.bench.pulley
const {squirrel}=cast.actors
const {width,depth,thick,anchor}=rigging
const {radius}=plan.ornaments[0]
const at=node=>node.getWorldPosition(v())
const run=story=>cast.update({story,aspect:16/9,quality:1,time:story})

function surface(batch,nodes) {
  const out=[]
  const bones=batch.mat.uniforms.bones.value
  const ids=new Set(nodes.map(n=>n.userData.bone))
  for(const block of batch.blocks){
    const {position,bone}=block.geometry.attributes
    for(let i=0;i<position.count;i++){
      const k=bone.getX(i)
      if(ids.has(k))out.push({local:v().fromBufferAttribute(position,i),
        a:bones[k],b:bones[bone.getY(i)],w:bone.getZ(i)})
    }
  }
  return out
}

function branches(matches) {
  const {beds,sprigs}=cast.bench.roost
  const list=[]
  for(const {id,twig,tip}of sprigs){
    if(!matches(id))continue
    list.push(...surface(beds.find(b=>b.nodes.includes(twig)),[twig,tip]))
  }
  assert.ok(list.length>1000)
  return list
}

const p=v(),q=v(),r=v()
function sample({local,a,b,w}) {
  p.copy(local).applyMatrix4(a)
  if(w)p.lerp(q.copy(local).applyMatrix4(b),w)
  return p
}

test('下行四跳先伸腿后压膝，收颏避开绞盘、枝尖与迎面的玻璃',()=>{
  const {base,head,nose}=squirrel
  const points=surface(squirrel,[head,nose,...squirrel.eyes])
  const forks=branches(id=>id?.startsWith('down'))
  const pulley=surface(cast.bench.pulley.rig,cast.bench.pulley.rig.nodes)
  assert.ok(points.length>500&&pulley.length>500)
  for(const land of [40.013,40.439,40.86,41.284]){
    run(land)
    const first=base.position.y
    run(land+.044)
    assert.ok(first-base.position.y>.05&&squirrel.legs.every(a=>a.upper.userData.stretch===1))
    run(land+.165)
    assert.ok(Math.abs(base.position.y)<1e-6)
  }
  for(const direction of [1,-1]){
    for(let i=0;i<=116;i++){
      const t=39.642+(direction===1?i:116-i)/60
      const {globe}=run(t)
      const center=at(head),snout=at(nose)
      if(t>=41.06)for(const pt of points){
        if(sample(pt).distanceToSquared(globe)<radius**2)assert.fail(t+' 秒收颏过晚')
      }
      for(const list of [forks,pulley])for(const pt of list){
        if(Math.abs(sample(pt).y-center.y)>.23)continue
        if(p.distanceToSquared(center)<.111**2||p.distanceToSquared(snout)<.023**2)
          assert.fail(t+' 秒下行擦脸')
      }
    }
  }
})

function outsideBoard(p,margin=0) {
  return Math.abs(p.x)>width*.5+margin||Math.abs(p.z)>depth*.5+margin||
    p.y>margin||p.y<-thick-margin
}

test('脚蹬绕开低枝和铜线，脚蹬、玻璃和双绳往返均不碰接站枝与树灯',()=>{
  const {lights,cord}=stringLights(plan,tree.twigs)
  const list=branches(id=>id==='landing')
  const fixed=[]
  // 实测路线附近的木芯按半径插值。两端都取到，窄梢也不能从相邻采样之间漏过。
  for(const {a,b,r,tip}of plan.wood){
    const count=Math.ceil(a.distanceTo(b)/.008)
    for(let j=0;j<=count;j++){
      const point=a.clone().lerp(b,j/count)
      if(point.x<-2.69||point.x>-.61||point.z<1.74||point.y>4.1)continue
      fixed.push([point,r+(tip-r)*j/count])
    }
  }
  for(const {base,center}of lights)if(center.x<-.62&&center.x>-2.7&&center.y<4.1&&center.z>1.73){
    fixed.push([base,.033],[center,.044])
  }
  for(let i=76*7;i<=83*7;i++)fixed.push([cord.getPoint(i/(299*7)),.00335])
  assert.ok(fixed.length>500)
  const local=new Matrix4(),position=v()
  for(let i=0;i<=285;i++){
    const t=43.814+i/60
    const {globe}=run(t)
    const lines=boardCords()
    local.copy(bar.matrixWorld).invert()
    const clear=(x,size)=>{
      if(x.distanceToSquared(globe)<(radius+size+.003)**2)assert.fail(t+' 秒球壳碰枝')
      if(x.y<bar.position.y-thick-size-.012)return
      if(x.y<bar.position.y+size+.012&&!outsideBoard(position.copy(x).applyMatrix4(local),size+.003))
        assert.fail(t+' 秒横板碰枝')
      for(const L of lines){
        if(L.closestPointToPoint(x,true,r).distanceToSquared(x)<(.008+size)**2)
          assert.fail(t+' 秒牵绳擦过灯或木芯')
      }
    }
    for(const [point,size]of fixed)clear(point,size)
    for(const pt of list)clear(sample(pt),0)
  }
})

test('第一脚越过叉枝再松第二脚，踏枝时收颏，双向密采两脚与两只前掌',()=>{
  const {step,land,release}=rigging
  const face=surface(squirrel,[squirrel.head,squirrel.nose,...squirrel.eyes])
  const palms=squirrel.arms.map(arm=>surface(squirrel,[arm.end]))
  const end=(step+land)*.5
  assert.ok(face.length>500&&palms.every(a=>a.length>50))
  for(const direction of [1,-1]){
    const frames=[step,end,land,release]
    for(let i=0;i<=115;i++)frames.push(46.21+i/60)
    for(let i=0;i<=86;i++)frames.push(end-.043+i*.001)
    frames.sort((a,b)=>(a-b)*direction)
    for(const t of frames){
      const {globe,squirrelFeet}=run(t)
      for(const pt of face)if(sample(pt).distanceToSquared(globe)<(radius+.002)**2)
        assert.fail(t+' 秒脸颊碰到纪念球')
      if(t<=release)for(const palm of palms){
        let d=Infinity
        for(const pt of palm)d=Math.min(d,sample(pt).distanceToSquared(globe))
        assert.ok(Math.abs(Math.sqrt(d)-radius)<.003,t+' 秒前掌离开球壳')
      }
      if(t<step||t>land)continue
      for(const [j,f]of squirrelFeet.entries()){
        const before=t<=(j?end:step),after=t>=(j?land:end)
        assert.equal(f.kind,before?'stirrup':after?'branch':'step')
        assert.equal(f.weight,Number(before||after))
        const leg=squirrel.legs[j]
        assert.ok(leg.end.localToWorld(leg.pad.clone()).distanceTo(f.point)<.0001,t+' 秒换脚失去支点')
      }
    }
  }
})

// 以可见球身为准。普通模式卸重后球身会摆，减动模式的球心则留在吊点下方。
test('收回的横板、绳眼和双索都从已挂好的纪念球外绕过',()=>{
  const decor=makeOrnaments(new Group(),plan,materials())
  const local=new Matrix4()
  const pads=surface(squirrel,squirrel.arms.map(arm=>arm.end))
  for(const reduced of [false,true])for(let i=0;i<=158;i++){
    const t=47.32+i/120
    const stage=cast.update({story:t,time:t,aspect:16/9,quality:1,reduced})
    decor.update(t,-1,reduced,t,stage)
    const center=at(decor.entries[0].body)
    if(t>rigging.release&&t<47.9)for(const pt of pads){
      if(sample(pt).distanceToSquared(center)<radius**2)assert.fail(t+' 秒松手后球面扫过掌心')
    }
    const plate=p.copy(center).applyMatrix4(local.copy(bar.matrixWorld).invert())
    const gap=Math.hypot(Math.max(0,Math.abs(plate.x)-width*.5),Math.max(0,plate.y,-plate.y-thick),
      Math.max(0,Math.abs(plate.z)-depth*.5))
    assert.ok(gap>radius+.012,t+' 秒横板擦过已入座的纪念球')
    for(const line of boardCords()){
      assert.ok(line.closestPointToPoint(center,true,q).distanceTo(center)>radius+.014,t+' 秒双索擦球')
      assert.ok(line.end.distanceTo(center)>radius+.026,t+' 秒绳眼擦球')
    }
  }
})

function boardCords() {
  return eyes.map((eye,i)=>{
    const from=yoke.localToWorld(v((2*i-1)*(width*.5-.018),-.03,0))
    return new Line3(from,at(eye))
  })
}

test('空蹬下放、牵绳和满载回收时下行枝杈均让开横板、绳索和纪念球',()=>{
  const list=branches(id=>id?.startsWith('down'))
  const local=new Matrix4()
  for(let i=0;i<=274;i++){
    const t=43.916+i/60
    const {globe,rig}=run(t)
    const lines=boardCords()
    lines.push(new Line3(globe,rig.loop))
    if(t>45.372&&t<rigging.hook)lines.push(new Line3(rig.loop,anchor))
    local.copy(bar.matrixWorld).invert()
    for(const pt of list){
      if(sample(pt).distanceToSquared(globe)<(radius+.002)**2)assert.fail(t+' 秒球壳碰枝')
      for(const line of lines){
        if(line.closestPointToPoint(p,true,r).distanceToSquared(p)<.008**2)
          assert.fail(t+' 秒绳索碰枝')
      }
      p.applyMatrix4(local)
      if(Math.abs(p.x)<width*.5&&Math.abs(p.z)<depth*.5&&p.y<=0&&p.y>=-thick)
        assert.fail(t+' 秒脚蹬碰枝')
    }
  }
})
