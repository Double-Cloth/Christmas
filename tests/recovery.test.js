import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { makeCamera } from '../src/camera.js'
import { makeContents } from '../src/contents.js'
import { makeGifts } from '../src/gifts.js'
import { materials } from '../src/materials.js'
import { slots, performances } from '../src/selection.js'
import { makeStory, untying } from '../src/story.js'
import { playSeconds } from '../src/beats.js'

test('调整视口、复位机位、释放和恢复绘制缓冲均保留本轮内容与操作状态',()=>{
  globalThis.matchMedia=()=>({matches:false})
  const rig=makeCamera()
  const scene=new Scene(),mats=materials()
  const gifts=makeGifts(scene,mats,{contact(){}})
  const contents=makeContents(gifts,{scene,mats})
  for(const ids of [['camera','train','letter'],['whale','cleats','musicBox']]) {
    const fixed=Object.fromEntries(slots.map((k,i)=>[k,ids[i]]))
    const story=makeStory({seed:0,fixed},7177)
    const {s}=story
    const {round}=s
    const paint=()=>{
      contents.prepare(s.round)
      const frame={time:s.time,story:null,gift:s.gift,round:s.round,reduced:false}
      gifts.update(frame)
      contents.update(frame)
    }
    paint()
    const loaded={...contents.models}
    const check=()=>{
      assert.equal(s.round,round)
      assert.deepEqual(s.round.map,fixed)
      for(const k of slots)assert.equal(contents.models[k],loaded[k])
    }
    story.start()
    story.seek(55.182)
    s.paused=true
    contents.releaseBuffers()
    rig.resize(1280,720)
    paint()
    story.tick(2)
    assert.equal(s.t,55.182)
    check()
    story.endStory(true)
    for(const [i,k] of slots.entries()) {
      const spec=performances[fixed[k]]
      story.open(k)
      story.tick(playSeconds('gift',spec.show+untying))
      paint()
      assert.ok(story.operate(spec.core[0]))
      story.tick(playSeconds('gift',spec.duration)+.01)
      paint()
      const {gift}=s
      gift.orbit.x=.26
      const state=gift.state
      contents.releaseBuffers()
      for(const size of [[390,844],[320,960],[640,360],[1920,1080]]) {
        rig.resize(...size)
        paint()
        check()
        assert.equal(s.gift,gift)
        assert.equal(s.gift.orbit.x,.26)
        assert.equal(s.gift.serial,1)
        assert.equal(s.gift.state,state)
        assert.equal(s.round.boxes[k].done,true)
        assert.deepEqual(s.round.order,slots.slice(0,i+1))
      }
      story.close()
      story.tick(story.closeTime())
      rig.frame(0)
      paint()
      check()
    }
    assert.equal(s.mode,'ending')
    assert.equal(round.takeEnding(),false)
  }
})

test('开盒与行驶中拒绝换盒，仍可主动提前退出且不计完成',()=>{
  const story=makeStory({seed:0,fixed:{green:'train'}})
  const {s}=story
  for(const t of [.01,.612,1.62,2.4,6.87,10.93,11,15.7]){
    story.open('green')
    story.tick(t)
    if(story.ready()){
      assert.ok(story.operate('engine'))
      story.tick(.48)
      assert.equal(story.operate('engine'),false)
    }
    story.open('red')
    story.close('ivory')
    assert.equal(s.mode,'gift')
    assert.equal(s.gift.slot,'green')
    assert.equal(s.queued,null)
    story.close()
    story.tick(.14)
    story.open('ivory')
    assert.equal(s.mode,'closing')
    story.tick(story.closeTime())
    assert.equal(s.mode,'free')
    assert.equal(s.round.boxes.red.seen,false)
    assert.equal(s.round.boxes.ivory.seen,false)
    assert.deepEqual(s.round.order,[])
  }
})

test('明确切换只消费一次，收盒中误点无效，返回、取消和切轮清除目标',()=>{
  for(const cancel of ['保持','返回','切轮']){
    const story=makeStory({pool:['camera'],seed:777})
    const {s}=story
    s.watched=true
    story.open('green')
    story.tick(30)
    story.open('green')
    story.open('constructor')
    story.close('flip')
    assert.equal(s.mode,'gift')
    assert.equal(s.gift.operation,0)
    story.open('red')
    story.open('red')
    story.tick(.14)
    story.open('ivory')
    story.close('ivory')
    assert.equal(s.mode,'closing')
    assert.equal(s.queued,'red')
    assert.equal(s.round.boxes.red.seen,false)
    if(cancel==='返回')story.close()
    if(cancel==='切轮')story.start()
    story.tick(30)
    assert.equal(s.queued,null)
    assert.equal(s.round.boxes.ivory.seen,false)
    assert.equal(s.round.boxes.red.seen,cancel==='保持')
    if(cancel==='保持'){
      assert.equal(s.gift.slot,'red')
      story.tick(30)
      assert.equal(s.gift.operation,0)
      assert.equal(s.gift.slot,'red')
      story.close()
      story.tick(story.closeTime())
      story.tick(30)
      assert.equal(s.mode,'free')
    }else assert.equal(s.mode,cancel==='切轮'?'story':'free')
  }
})

test('展示与附加操作均不计完成，三件礼物各自停留，尾声优先且只放一次',()=>{
  const extras={camera:'flip',train:'station',musicBox:'lamp',letter:'cups',whale:'mist',cleats:'replay'}
  for(const first of Object.keys(performances)){
    const story=makeStory({fixed:{ivory:first},seed:777})
    const {s}=story
    const order=['ivory','red','green']
    let finishes=0
    const save=s.round.finish
    s.round.finish=slot=>{finishes++;return save(slot)}
    for(const [i,slot] of order.entries()){
      story.open(slot)
      story.tick(30)
      const {gift}=s
      const id=gift.id,spec=performances[id]
      assert.equal(gift.action,null)
      assert.equal(gift.serial,0)
      assert.equal(gift.slot,slot)
      assert.deepEqual(gift.state,{})
      gift.state.owner=slot
      assert.ok(story.operate(extras[id]))
      story.tick(30)
      assert.equal(s.round.boxes[slot].done,false)
      assert.equal(gift.serial,0)
      assert.ok(story.operate(spec.core[0]))
      assert.ok(!story.operate(spec.core[0]))
      story.tick(playSeconds('gift',spec.finish))
      story.tick(30)
      assert.equal(s.gift,gift)
      assert.equal(gift.serial,1)
      assert.equal(gift.operation,2)
      assert.deepEqual(s.round.order,order.slice(0,i+1))
      assert.equal(finishes,i+1)
      assert.ok(story.operate(spec.core[0]))
      story.tick(30)
      assert.equal(gift.serial,2)
      assert.equal(finishes,i+1)
      if(i===2)story.open(order[0])
      else story.close()
      assert.equal(s.queued,null)
      story.tick(story.closeTime())
      if(i===2){
        assert.equal(s.mode,'ending')
        story.open('ivory')
        assert.equal(s.mode,'ending')
      }
      story.tick(30)
      assert.equal(s.mode,'free')
      assert.equal(s.gift,null)
    }
    assert.equal(s.round.ended,true)
    for(const slot of slots){
      story.open(slot)
      story.tick(30)
      assert.equal(s.gift.action,null)
      assert.equal(s.gift.state.owner,slot)
      assert.equal(s.gift.serial,2)
      story.close()
      story.tick(story.closeTime())
      assert.equal(s.mode,'free')
    }
  }
})
