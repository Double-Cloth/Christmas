import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { Group, Matrix4 } from 'three'
import { shadowRig } from '../src/shadows.js'
import { branchFlex, flexPoint, growFir, layerDelay, trunkHeight, trunkPoint, trunkTime, youngShoots } from '../src/branches.js'
import { makeFir } from '../src/fir.js'
import { makeCone } from '../src/pinecone.js'
import { fallenNeedles, makeClearing, seedBed, seedRoot, snowAt, snowRise, terrain } from '../src/clearing.js'
import { eyeOf, storyView } from '../src/cinematography.js'
import { mix, smooth, uniforms, v } from '../src/shared.js'
import { planTree, stringLights } from '../src/layout.js'

const plan=planTree()
const {wood,twigs,snow,branches,supports}=growFir(plan)

test('礼盒到场前、压雪中与移开后，126 枚落针的根部、中段和末梢都与实际雪面接触',()=>{
  const scene=new Group(),ground=makeClearing(scene)
  const plane=scene.children.find(o=>o.geometry?.attributes.drifts).geometry
  const needles=fallenNeedles(scene,ground).geometry
  const n=plane.parameters.widthSegments+1
  const ticks=Array.from({length:n},(_,i)=>plane.attributes.position.getX(i))
  assert.equal(needles.attributes.position.count,126*63)
  function height(geo,i,[a,b,c]){
    const {position,drifts,driftsB,driftsC}=geo.attributes
    let y=position.getY(i)
    for(const drift of [drifts,driftsB,driftsC])if(drift){
      const x=drift.getX(i),m=drift.getY(i),z=drift.getZ(i)
      y+=Math.max(x*a,m*b,z*c)-Math.max(x,m,z)
    }
    return y
  }
  for(const pressure of [[0,0,0],[.47,1,0],[1,1,1]]){
    for(let j=0;j<126;j++)for(const section of [0,4,8]){
      const delta=[]
      for(let k=0;k<=6;k++){
        const i=j*63+section+9*k
        const x=needles.attributes.position.getX(i),z=needles.attributes.position.getZ(i)
        const a=ticks.findIndex(r=>r>x)-1,b=ticks.findIndex(r=>r>z)-1
        const u=(x-ticks[a])/(ticks[a+1]-ticks[a]),w=(z-ticks[b])/(ticks[b+1]-ticks[b])
        const h=(dx,dz)=>height(plane,(b+dz)*n+a+dx,pressure)
        const snow=u+w<=1?h(0,0)*(1-u-w)+h(1,0)*u+h(0,1)*w
          :h(1,1)*(u+w-1)+h(1,0)*(1-w)+h(0,1)*(1-u)
        delta.push(height(needles,i,pressure)-snow)
      }
      assert.ok(Math.min(...delta)<0&&Math.min(...delta)>-.001&&Math.max(...delta)>0,
        JSON.stringify({j,section,pressure,delta}))
    }
  }
})

test('种子贴坡滚入压窝，树根在同一处顶裂雪壳，碎雪滑到坡上停稳',()=>{
  assert.ok(trunkPoint(seedRoot.y).distanceTo(seedRoot)<1e-10)
  assert.ok(Math.abs(terrain(seedRoot.x,seedRoot.z)-seedRoot.y)<1e-10)
  const height=t=>snowAt(seedRoot.x,seedRoot.z,snowRise(t))
  assert.ok(height(10.3)<seedRoot.y-.02&&height(10.66)>seedRoot.y+.02)
  assert.ok(trunkHeight(10.74)<height(10.74)&&trunkHeight(10.81)>height(10.81))
  assert.equal(height(13.2),seedRoot.y)
  const cone=makeCone(new Group()),p=v(),matrix=new Matrix4()
  function contact(model,transform){
    const pos=model.geometry.attributes.position
    let bottom=Infinity,top=-Infinity
    for(let i=0;i<pos.count;i++){
      p.fromBufferAttribute(pos,i).applyMatrix4(transform)
      const d=p.y-snowAt(p.x,p.z,seedBed)
      bottom=Math.min(bottom,d)
      top=Math.max(top,d)
    }
    return {bottom,top}
  }
  for(let i=0;i<=38;i++){
    cone.update(9.819+i/125)
    cone.root.updateMatrixWorld()
    const {bottom}=contact(cone.kernel,cone.kernel.matrixWorld)
    assert.ok(bottom<0&&bottom>-.003)
  }
  cone.update(10.418)
  cone.root.updateMatrixWorld()
  assert.equal(cone.seed.position.x,seedRoot.x)
  assert.equal(cone.seed.position.z,seedRoot.z)
  assert.ok(contact(cone.kernel,cone.kernel.matrixWorld).top<0)
  const pieces=cone.root.children.find(o=>o.isInstancedMesh)
  assert.equal(pieces.count,9)
  cone.update(11.47)
  const rest=pieces.instanceMatrix.array.slice()
  for(let i=0;i<pieces.count;i++){
    pieces.getMatrixAt(i,matrix)
    const {top,bottom}=contact(pieces,matrix)
    assert.ok(top>0&&bottom<0)
    p.setFromMatrixPosition(matrix)
    assert.ok(Math.hypot(p.x-seedRoot.x,p.z-seedRoot.z)>.07)
  }
  cone.update(10.8)
  assert.notDeepEqual(pieces.instanceMatrix.array,rest)
  cone.update(11.47)
  assert.deepEqual(pieces.instanceMatrix.array,rest)
})

test('顶芽连续拔节并沿原轴收尖，39 个木段共用同一高度与速度',()=>{
  const stems=wood.filter(p=>p.layer===0)
  assert.equal(stems.length,39)
  assert.equal(trunkHeight(0),0)
  assert.equal(trunkHeight(24),9.165)
  assert.ok(trunkPoint(9.165).distanceTo(stems.at(-1).b)<1e-10)
  for(const {b,end} of stems)assert.ok(Math.abs(trunkHeight(end)-b.y)<1e-8)
  for(let i=1;i<1800;i++){
    const y=i*9.165/1800,t=trunkTime(y),dt=.00001
    assert.ok(Math.abs(trunkHeight(t)-y)<1e-8)
    assert.ok(trunkHeight(t-dt)<y&&trunkHeight(t+dt)>y)
    const left=(y-trunkHeight(t-dt))/dt,right=(trunkHeight(t+dt)-y)/dt
    assert.ok(Math.abs(left-right)<.0001)
  }
})

test('顶梢保留套筒的承托段，只在端部收成尖芽，轴线仍在内孔范围',()=>{
  const tip=wood[38]
  assert.ok(tip.taper>=.75&&tip.tip<.005)
  assert.equal(tip.b.x,.003)
  assert.equal(tip.b.z,0)
  const radius=y=>.193*(1-y/9.82)**1.12+.019
  let previous=Infinity
  for(let i=0;i<=16;i++){
    const u=i/16,p=tip.a.clone().lerp(tip.b,u)
    const original=mix(radius(tip.a.y),radius(tip.b.y),u)
    const r=mix(mix(tip.r,tip.shoulder,u),tip.tip,smooth(tip.taper,1,u))
    if(u<=tip.taper)assert.equal(r,original)
    assert.ok(r<=original&&r<previous)
    assert.ok(r+Math.hypot(p.x-.003,p.z)<.034)
    previous=r
  }
})

test('子枝从父段的实际连接点出发，最早错时也要等树干长到位',()=>{
  assert.equal(branches.length,122)
  assert.equal(new Set(branches.map(b=>b.layer)).size,13)
  for(const p of [...wood.slice(1),...twigs]){
    const {parent,at}=p
    assert.ok(parent&&at>=0&&at<=1)
    assert.ok(parent.a.clone().lerp(parent.b,at).distanceTo(p.a)<1e-9)
    const axis=parent.layer===0
    const arrival=axis?trunkTime(p.a.y):parent.begin+(parent.end-parent.begin)*at
    const earliest=p.layer!==parent.layer?p.begin-.033:p.begin
    assert.ok(arrival<=earliest+1e-8)
    if(!axis)assert.equal(parent.branch,p.branch)
    if(at===0)assert.ok(p.begin+.8*(p.end-p.begin)>=parent.end)
  }
})

test('子叶等同向的成年针簇遮住后分批收回，中段芽尖仍有嫩针',()=>{
  const young=youngShoots(twigs)
  for(const p of young){
    assert.ok(p.a.distanceTo(trunkPoint(p.a.y))<1e-9)
    assert.ok(p.begin>trunkTime(p.a.y)&&p.end<p.settle)
    assert.ok(p.settle>p.cover.end+.033)
    assert.ok(p.retire-p.settle>.6&&p.retire<23.2)
  }
  assert.ok(young.filter(p=>p.a.y<1.8&&p.settle>16).length>40)
  assert.ok(young.some(p=>p.a.y>3&&p.begin<16&&p.settle>17))
})

test('雪底嵌在已成形的木枝或细梢里，最晚的覆雪也在收尖前铺完',()=>{
  const counts=[0,0,0,0,0]
  for(const bank of snow){
    const {pin,at,parent,branch,begin,end}=bank
    const center=parent.a.clone().lerp(parent.b,at)
    const radius=parent.free?parent.scale*mix(.009,.003,at):mix(parent.r,parent.tip,at)
    assert.ok(parent.loaded&&at>0&&at<1&&pin.y>center.y&&center.distanceTo(pin)<radius*.63)
    assert.equal(branch,parent.branch)
    assert.ok(begin>=bank.mature+.05&&begin>parent.end)
    assert.ok(begin-.033>=18.2&&end+.033<22.8)
    assert.ok(end-begin>=.6&&end-begin<=1.2)
    counts[Math.floor(begin)-18]++
  }
  assert.ok(counts[0]+counts[1]<4000&&Math.max(...counts)<3300)
})

test('每根枝只随自身积雪的增长量下沉，沉稳后轻弹一次，树根固定',()=>{
  assert.equal(supports.filter(b=>b.mass).length,122)
  for(const b of supports){
    if(!b.mass){
      assert.equal(branchFlex(b,20),0)
      continue
    }
    const first=Math.min(...b.loads.map(part=>part.start))
    assert.equal(b.load,first)
    const initial=branchFlex(b,first)
    assert.equal(branchFlex(b,first-1),initial)
    assert.ok(initial>0&&branchFlex(b,first+.045)<initial)
    let last=initial
    for(let t=first;t<b.settled;t+=1/60){
      const now=branchFlex(b,t)
      assert.ok(now>=-1e-10&&now<=last+1e-10)
      last=now
    }
    const span=Math.min(.465,23.15-b.settled)
    assert.ok(branchFlex(b,b.settled+.25*span)<0)
    assert.ok(branchFlex(b,b.settled+.75*span)>0)
    assert.ok(Math.abs(branchFlex(b,b.settled+.25*span,true))<1e-10)
    assert.equal(branchFlex(b,23.15),0)
    assert.equal(flexPoint(v(.047,1,.021),b,first).y,1)
  }
})

test('换种和倒拖后枝、雪和演员支点共用同一组负重值，支点成熟后回到落脚坐标',()=>{
  const scene=new Group(),tree=planTree(),fir=makeFir(scene,tree)
  const binding=tree.roost(v(-.782,3.989,2.11))
  const {origin,parent,end}=binding,target=v()
  const bends=scene.children[0].material.uniforms.uBend.value
  const t=20.94
  let original
  for(const seed of [7177,31692,7177]){
    fir.vary(seed)
    uniforms.uGrowth.value=t
    fir.update(v(1,2,5),1)
    for(const b of fir.supports){
      const local=t-layerDelay(uniforms.uVariant.value,b.layer)
      assert.equal(bends[b.id+1],Math.fround(branchFlex(b,local)))
    }
    for(const {parent:p,pin,at} of fir.snow){
      const point=p.a.clone().lerp(p.b,at)
      assert.ok(Math.hypot(point.x-pin.x,point.z-pin.z)<1e-10)
    }
    const local=t-layerDelay(uniforms.uVariant.value,parent.layer)
    const grown=binding.update(t,target,seed)
    assert.ok(grown>0&&grown<1&&t<end)
    assert.ok(target.distanceTo(flexPoint(origin.clone(),parent.branch,local))<1e-10)
    if(!original)original=bends.slice()
    else if(seed===7177)assert.deepEqual(bends,original)
    else assert.notDeepEqual(bends,original)
    uniforms.uGrowth.value=24
    fir.update(v(1,2,5),1)
    assert.equal(binding.update(24,target,seed),1)
    assert.ok(target.equals(origin))
  }
})

test('成熟轮廓、挂点和三百盏灯与原版逐点一致',()=>{
  assert.deepEqual([wood.length,twigs.length,snow.length],[5647,18611,9800])
  const {lights,cord}=stringLights(plan,twigs)
  // f8aba61 默认骨架，按生成顺序保留到 10⁻⁷ 场景单位，覆盖所有针尖和 3601 个线缆采样。
  const round=point=>Array.from(point,n=>+n.toFixed(7))
  const hash=data=>createHash('sha256').update(JSON.stringify(data)).digest('hex')
  assert.equal(hash(twigs.map(p=>round(p.b))),'805ea7046188e69f3af155ebb6b9c0f0c1b6c4326c74589df0b6f440c8cfdf3e')
  assert.equal(hash(plan.ornaments.map(o=>[o.type,...round(o.point),...round(o.anchor)])),
    'ddffea96371dc07cc00424e0f7aa77c0b61825864723552ec91c45b4b1bdd0cd')
  assert.equal(hash(lights.map(l=>round([...l.pos,l.t]))),'5cbcbd5e553fe8019fda13242e21c25e9708ba4e66422f64a9e887a5bfad2b3d')
  assert.equal(hash(cord.getPoints(3600).map(round)),'7748fa878f2ffa9a777ccdd0f53cb8962cf6b535c3865b8cd27828b10e9084f1')
})

test('退镜抬头期间已经长出来的针叶和雪不换网格，靠近背面仍可使用最高细节',()=>{
  const tree=makeFir(new Group(),planTree())
  tree.vary(7177)
  const all=[...tree.leaves.patches,...tree.flakes.patches]
  const first=all.map(({parts})=>Math.min(...parts.map(p=>p.begin+layerDelay(uniforms.uVariant.value,p.layer))))
  for(const aspect of [16/9,390/844])for(const quality of [1,.7])for(const reduced of [false,true]){
    const seen=[]
    for(let i=14*30;i<=24*30;i++){
      const t=i/30
      uniforms.uStory.value=t
      uniforms.uGrowth.value=t
      tree.update(eyeOf(storyView(t,{}, {},aspect,reduced)),quality)
      for(const [index,{obj}] of all.entries())if(t>first[index]){
        if(seen[index])assert.equal(obj.geometry,seen[index])
        seen[index]=obj.geometry
      }
    }
  }
  const back=tree.leaves.patches.find(({bounds:{center:p}})=>p.z<-2)
  tree.update(back.bounds.center.clone().multiplyScalar(1.3),1)
  assert.equal(back.obj.geometry,back.variants[2])
  uniforms.uStory.value=-1
})

test('生长投影按绝对秒混合前后档，顺播重用上一档，倒拖不借用未来的树影',()=>{
  const initial={},bakes=[],cache=new Map()
  let target=initial
  const rig=shadowRig({
    getRenderTarget:()=>target,
    setRenderTarget:t=>{target=t},
    render(phase,camera){
      assert.ok(camera.isOrthographicCamera)
      cache.set(target.depthTexture,phase)
    },
  })
  function frame(t,quality=1) {
    rig.update(t,quality,(phase,render)=>{
      bakes.push(phase)
      render(phase)
    })
    assert.equal(target,initial)
    const {lastMoon,moonMap,lastSky,skyMap,shadowMix}=rig.uniforms
    const moon=cache.get(moonMap.value),sky=cache.get(skyMap.value),from=cache.get(lastMoon.value)
    assert.equal(moon,sky)
    assert.equal(from,cache.get(lastSky.value))
    assert.ok(from<=moon)
    return [from,moon,shadowMix.value]
  }
  assert.deepEqual(frame(8.1),[9,9,1])
  assert.deepEqual(frame(10.75),[9,10.75,0])
  const at=frame(10.93)
  assert.ok(at[2]>0&&at[2]<1)
  for(let i=0;i<=600;i++)frame(11+i/60)
  assert.equal(bakes.length,22)
  assert.equal(cache.size,4)
  assert.deepEqual(frame(23.99),[24,24,1])
  const size=bakes.length
  assert.deepEqual(frame(24),[24,24,1])
  assert.equal(bakes.length,size)
  assert.deepEqual(frame(10.93),at)
  assert.deepEqual(frame(10.93,.7),at)
  assert.equal(rig.uniforms.softness.value,2)
  assert.equal(bakes.length,size+4)
  rig.invalidate()
  assert.deepEqual(frame(10.93,.7),at)
  assert.equal(bakes.length,size+6)
  rig.dispose()
})
