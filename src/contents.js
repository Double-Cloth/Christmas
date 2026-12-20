import { slots } from './selection.js'
import { shown } from './shared.js'
import { makeCameraGift } from './treasures/camera.js'
import { makeCleats } from './treasures/cleats.js'
import { makeTrain } from './treasures/train.js'
import { makeMusicBox } from './treasures/musicBox.js'
import { makeLetter } from './treasures/letter.js'
import { makeWhale } from './treasures/whale.js'

const workshops={
  camera:makeCameraGift,cleats:makeCleats,train:makeTrain,musicBox:makeMusicBox,letter:makeLetter,whale:makeWhale,
}

// 包装和场景共用的材质留在原处。独立机构、实例缓冲和相纸在换轮时回收。
function dismantle({root,lid},model,shared,remove=true,pending=null) {
  const shapes=new Set(),materials=new Set(),textures=new Set()
  model.dispose?.()
  for(const space of [root,lid]){
    space.traverse(node=>{
      if(node.geometry)shapes.add(node.geometry)
      if(node.isInstancedMesh)node.dispose()
      const list=Array.isArray(node.material)?node.material:[node.material]
      for(const m of list)if(m&&!shared.has(m))materials.add(m)
    })
    if(remove)space.clear()
  }
  for(const m of materials) {
    if(m.map)textures.add(m.map)
    for(const u of Object.values(m.uniforms??{}))if(u.value?.isTexture)textures.add(u.value)
    if(pending)pending.then(()=>m.dispose())
    else m.dispose()
  }
  for(const item of shapes)item.dispose()
  for(const item of textures)if(!item.isRenderTargetTexture)item.dispose()
}

export function makeContents(gifts,ctx) {
  const shared=new Set(Object.values(ctx.mats))
  const models={}
  let last=null,lastGift=null,lastAction=-1,linking=null
  function prepare(round) {
    if(round===last)return
    for(const [i,slot] of slots.entries()) {
      const pack=gifts.boxes[slot]
      if(models[slot])dismantle(pack,models[slot],shared,true,linking)
      const id=round.map[slot]
      const model=workshops[id]({...ctx,...pack,gifts:gifts.packs,seed:(round.seed+i*1373)|0})
      models[slot]=model
      model.update({time:0,show:-2.4,action:null,elapsed:0,serial:0,close:0,reduced:false,state:{},hover:null})
      pack.root.visible=pack.lid.visible=false
    }
    last=round
    linking=null
    lastGift=null
    lastAction=-1
  }
  // 对选中的机构一次性预编译。未打开时没有绘制、粒子计算或读回。
  function warm(entireScene=false) {
    // 第一次顺带链接尚未登场的幼苗、盘线、星愿和尾声，后续换轮只处理盒内的新材质。
    const jobs=entireScene?[ctx.warm(ctx.scene,ctx.scene)]:[]
    if(!entireScene)for(const {root,lid} of Object.values(gifts.boxes)){
      for(const part of [root,lid]){
        if(!part.children.length)continue
        const visible=part.visible
        part.visible=true
        jobs.push(ctx.warm(part,ctx.scene))
        part.visible=visible
      }
    }
    // 极快换轮时等链接完成再释放旧材质，避免驱动仍在读取编译结果。
    const job=linking=Promise.allSettled(jobs)
    job.then(()=>{if(linking===job)linking=null})
  }
  function update(frame) {
    const g=frame.gift
    if(!g){lastGift=null;return}
    const pack=gifts.boxes[g.slot],item=models[g.slot]
    g.root=pack.root
    g.time=frame.time
    g.reduced=frame.reduced
    g.hover=frame.hover
    if(g!==lastGift){
      lastGift=g
      lastAction=-1
      item.onOpen?.(g.state)
    }
    if(g.action&&lastAction!==g.operation&&!g.close){
      lastAction=g.operation
      item.onAction?.(g.action,g.state,g.serial)
    }
    item.update(g)
  }
  function expose(g){
    if(g?.action!=='shutter'||g.elapsed<.6||g.exposed===g.serial||g.close>0)return
    const item=models[g.slot]
    g.exposed=g.serial
    item.capture(g)
    item.update(g)
  }
  function enabled(g,action) {
    if(!g||!action)return false
    const item=models[g.slot]
    return item.targets.some(t=>t.action===action&&shown(t.node))&&(item.enabled?.(action,g)??true)
  }
  // 在旧上下文仍有效时解除几何和纹理的释放监听。保留场景节点和照片的本地像素。
  function releaseBuffers() {
    linking=null
    for(const slot of slots)if(models[slot])dismantle(gifts.boxes[slot],models[slot],shared,false)
  }
  return {models,prepare,warm,update,expose,enabled,releaseBuffers}
}
