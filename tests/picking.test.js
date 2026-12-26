import { test } from 'node:test'
import assert from 'node:assert/strict'
import { BoxGeometry, MeshBasicMaterial, PerspectiveCamera, Scene } from 'three'
import { group, mesh, v } from '../src/shared.js'
import { projector } from '../src/picking.js'
import { makeStory } from '../src/story.js'

function stage() {
  globalThis.innerWidth=globalThis.innerHeight=800
  const camera=new PerspectiveCamera(42,1,.01,80)
  camera.position.set(0,.21,6)
  camera.updateMatrixWorld()
  const scene=new Scene()
  const matter=new MeshBasicMaterial()
  const block=(parent,w,h,d,x,y,z,m=matter)=>mesh(parent,new BoxGeometry(w,h,d),m,v(x,y,z))
  function pack(x,z) {
    const body=group(scene,v(x,0,z))
    const base=block(body,.62,.42,.44,0,.21,0)
    const root=group(body)
    return {body,base,root,scale:1,anchor:group(body,v(0,.21,0)),focus:group(body,v(0,.52,0)),
      spec:{w:.62,h:.42,d:.44}}
  }
  const green=pack(0,0),ivory=pack(0,-1.2),red=pack(1.42,-1)
  const boxes={green,ivory,red}
  const targets=[]
  const contents={models:{green:{targets}},enabled:(g,id)=>id!=='disabled'}
  const rabbit=group(scene,v(0,.21,1.25))
  const actors={rabbit:{root:rabbit,targets:[{node:rabbit,radius:.16}]}}
  const tree={snow:[],wood:[{a:v(.85,0,3.2),b:v(.85,.35,3.2),r:.05}],twigs:[]}
  const ornaments={star:group(scene,v(10,10,0)),entries:[]}
  const story=makeStory({fixed:{green:'train'}})
  const picker=projector(camera,null,tree,ornaments,{actors},{boxes},contents,group(scene,v(-9,0,0)),story)
  function pick(node=green.anchor,touch=true,dx=0){
    scene.updateMatrixWorld(true)
    const q=picker.project(node.getWorldPosition(v()))
    return picker.pick(q.x+dx,q.y,touch)
  }
  function open(){
    story.open('green')
    rabbit.visible=false
    story.tick(12)
    assert.ok(story.ready())
  }
  return {green,ivory,red,story,rabbit,tree,targets,block,pick,open}
}

test('遮挡检测不能覆盖已保存的盒面深度，雪兔优先于后方绿盒',()=>{
  const {pick,rabbit}=stage()
  assert.equal(pick(rabbit),'rabbit')
  assert.equal(pick(rabbit,false),'rabbit')
  rabbit.visible=false
  assert.equal(pick(),'green')
})

test('盖、纸角和透明穹顶均挡住后方礼物，只响应当前可见可用的部件',()=>{
  const {green,targets,block,pick,open}=stage()
  open()
  assert.equal(pick(),'inside')
  const key=group(green.root,v(0,.21,.33))
  targets.push({node:key,radius:.04,action:'engine'})
  targets.push({node:key,radius:.09,action:'disabled'})
  assert.equal(pick(),'engine')
  const lid=block(green.body,.45,.39,.04,0,.21,.62)
  assert.equal(pick(),'inside')
  lid.visible=false
  green.root.visible=false
  assert.equal(pick(),'inside')
  green.base.visible=false
  const glass=block(green.body,.44,.44,.024,0,.21,.6,new MeshBasicMaterial({transparent:true,opacity:.2}))
  assert.equal(pick(),'inside')
  green.root.visible=true
  assert.equal(pick(),'engine')
  assert.equal(pick(key,true,21),'engine')
  glass.visible=false
  green.root.visible=false
  assert.equal(pick(),'ivory')
})

test('按真实相纸轮廓翻换，重叠时点击露出的纸角，取景窗只在无遮挡时响应',()=>{
  const {green,targets,block,pick,open}=stage()
  open()
  targets.push({node:group(green.root,v(0,.21,.3)),radius:.07,action:'shutter'})
  const current=block(green.root,.55,.59,.007,0,.21,.66)
  const previous=block(green.root,.55,.59,.007,.12,.21,.54)
  targets.push({node:group(current),surface:current,radius:.1,action:'flip'})
  targets.push({node:group(previous),surface:previous,radius:.04,action:'previous'})
  assert.equal(pick(),'flip')
  assert.equal(pick(group(current,v(.24,.24,0))),'flip')
  assert.equal(pick(group(previous,v(.22,.24,0))),'previous')
  current.visible=false
  assert.equal(pick(),'previous')
  previous.visible=false
  assert.equal(pick(),'shutter')
})

test('突出的鞋尖与远处鞋帮同属一只鞋，触摸余量仍受不透明遮挡与动作锁限制',()=>{
  const {green,story,targets,block,pick,open}=stage()
  open()
  const shoe=group(green.root,v(0,.21,.31)),anchor=group(shoe)
  const toe=block(shoe,.19,.14,.13,.06,0,.24)
  targets.push({node:anchor,surface:shoe,padded:true,radius:.053,action:'left'})
  assert.equal(pick(anchor,false),'left')
  assert.equal(pick(group(toe,v(.086,0,0)),false),'left')
  assert.equal(pick(anchor,true,-21),'left')
  const lid=block(green.body,.44,.44,.025,0,.21,.76)
  assert.equal(pick(anchor,true,-21),'inside')
  assert.equal(pick(anchor,false),'inside')
  lid.visible=false
  assert.ok(story.operate('engine'))
  assert.equal(pick(toe),'inside')
})

test('特写中换盒必须命中实体，树枝、角色、开合与动作锁都能阻止穿透',()=>{
  const {red,story,tree,open,pick,rabbit}=stage()
  open()
  assert.equal(pick(red.anchor),'red')
  assert.equal(pick(red.anchor,true,69),null)
  rabbit.position.set(.71,.21,2.5)
  rabbit.visible=true
  assert.equal(pick(red.anchor),'inside')
  rabbit.visible=false
  tree.wood.push({a:v(.71,0,2.5),b:v(.71,.42,2.5),r:.06})
  assert.equal(pick(red.anchor),'inside')
  tree.wood.pop()
  assert.ok(story.operate('engine'))
  assert.equal(pick(red.anchor),'inside')
  story.tick(12)
  assert.equal(pick(red.anchor),'red')
  story.open(pick(red.anchor))
  assert.equal(story.s.queued,'red')
  assert.equal(pick(red.anchor),'inside')
})
