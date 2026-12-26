import test from 'node:test'
import assert from 'node:assert/strict'
import { resolution } from '../src/quality.js'
import { qualityControl } from '../src/controls.js'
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

test('像素同时受画质预算和硬件边长约束',()=>{
  assert.equal(resolution(1920,1080,1,1,4096),1)
  assert.ok(resolution(1920,1080,1,.5,4096)<.51)
  for(const [w,h] of [[3840,2160],[800,600],[390,844],[8000,400]]){
    const ratio=resolution(w,h,3,.5,2048)
    assert.ok(w*h*ratio**2<=520001)
    assert.ok(Math.max(w,h)*ratio<=2048)
  }
})

test('新窗口始终为高画质，只有激活按钮才切换，图标状态与悬停说明同步',()=>{
  class Button extends EventTarget {
    setAttribute(name,value){this[name]=value}
  }
  const button=new Button()
  let actions=0
  const quality=qualityControl(button,()=>actions++)
  const state=()=>[quality(),button['aria-description'],button['aria-pressed']]
  const full=[1,'当前为高画质，点击切换到低画质','false']
  assert.equal(button.hidden,false)
  assert.deepEqual(state(),full)
  for(const event of ['focus','pointerenter','pointerdown'])button.dispatchEvent(new Event(event))
  assert.deepEqual(state(),full)
  button.dispatchEvent(new Event('click'))
  assert.deepEqual(state(),[.5,'当前为低画质，点击切换到高画质','true'])
  assert.equal(qualityControl(new Button(),()=>{})(),1)
  assert.equal(quality(),.5)
  button.dispatchEvent(new Event('click'))
  assert.deepEqual(state(),full)
  assert.equal(actions,2)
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
