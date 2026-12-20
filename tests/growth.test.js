import { test } from 'node:test'
import assert from 'node:assert/strict'
import { shadowRig } from '../src/shadows.js'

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
