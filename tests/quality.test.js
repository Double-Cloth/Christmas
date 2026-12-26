import test from 'node:test'
import assert from 'node:assert/strict'
import { frameBudget, initialQuality, resolution } from '../src/quality.js'
import { Group, PerspectiveCamera } from 'three'
import { makeForest } from '../src/forest.js'
import { makeClearing } from '../src/clearing.js'
import { graphicsContext } from '../src/film.js'

test('默认设备初始化失败时尝试其他显卡，无 WebGL 2 时返回图册信号',()=>{
  const tried=[]
  const valid={isContextLost:()=>false}
  const canvas={
    getContext(type,options){
      tried.push([type,options.powerPreference])
      if(tried.length===1)throw new Error('模拟首选设备初始化失败')
      return tried.length===2?{isContextLost:()=>true}:valid
    },
  }
  assert.equal(graphicsContext(canvas),valid)
  assert.deepEqual(tried,['default','low-power','high-performance'].map(pref=>['webgl2',pref]))
  assert.equal(graphicsContext({getContext:()=>null}),null)
})

test('硬件较弱时保守启动，像素同时受画质预算和硬件边长约束',()=>{
  assert.equal(initialQuality({}),1)
  assert.equal(initialQuality({hardwareConcurrency:4}),.7)
  assert.equal(initialQuality({deviceMemory:2}),.7)
  assert.equal(initialQuality({},'low'),.5)
  for(const [w,h] of [[3840,2160],[800,600],[390,844],[8000,400]]){
    const ratio=resolution(w,h,3,.5,2048)
    assert.ok(w*h*ratio**2<=520001)
    assert.ok(Math.max(w,h)*ratio<=2048)
  }
})

test('短暂停顿不降档，持续慢帧跨档降级，恢复需要连续空闲余量',()=>{
  const budget=frameBudget()
  let quality=1
  function run(n,dt,idle=true){
    for(let i=0;i<n;i++)quality=budget.sample(dt,quality,idle)
  }
  run(50,1/60)
  run(1,.58)
  assert.equal(quality,1)
  run(25,1/18,false)
  assert.equal(quality,.5)
  run(800,1/60,false)
  assert.equal(quality,.5)
  run(300,1/60)
  assert.equal(quality,.5)
  budget.reset()
  run(710,1/60)
  assert.equal(quality,.7)
})

test('流畅档减少雪坡和林线三角形，切回后恢复，定镜不重复上传实例',()=>{
  const scene=new Group(),camera=new PerspectiveCamera(38,16/9,.055,178)
  const ground=makeClearing(scene),forest=makeForest(scene)
  camera.position.set(0,4,18)
  camera.updateMatrixWorld()
  function count(q){
    ground.detail(q)
    forest.update(camera,q)
    return scene.children.reduce((n,o)=>n+(o.geometry.index?.count??0)*(o.count??1),0)
  }
  const full=count(1),low=count(.5)
  assert.ok(low<full*.25)
  const batches=scene.children.filter(o=>o.isInstancedMesh&&o.count>0)
  assert.ok(batches.length)
  const versions=batches.map(o=>o.instanceMatrix.version)
  assert.equal(count(.5),low)
  assert.deepEqual(batches.map(o=>o.instanceMatrix.version),versions)
  assert.equal(count(1),full)
})
