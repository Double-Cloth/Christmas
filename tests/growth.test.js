import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { shadowRig } from '../src/shadows.js'
import { growFir, trunkHeight, trunkPoint, trunkTime, youngShoots } from '../src/branches.js'
import { planTree, stringLights } from '../src/layout.js'

const plan=planTree()
const {wood,twigs,snow,branches}=growFir(plan)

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
