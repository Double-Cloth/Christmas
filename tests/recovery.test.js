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

test('中途合盖时快速指定下一只盒子，只响应最终目标且不会误记完成',()=>{
  const story=makeStory({seed:0,pool:['train']})
  const {s}=story
  for(const t of [.01,.612,1.62,2.4,6.87,10.93]){
    story.open('green')
    story.tick(t)
    if(story.ready()){
      assert.ok(story.operate('engine'))
      story.tick(.48)
      assert.equal(story.operate('engine'),false)
    }
    story.open('red')
    story.tick(.14)
    story.open('ivory')
    assert.equal(s.mode,'closing')
    story.tick(story.closeTime())
    assert.equal(s.mode,'gift')
    assert.equal(s.gift.slot,'ivory')
    assert.equal(s.round.boxes.red.seen,false)
    assert.deepEqual(s.round.order,[])
    story.close()
    story.tick(story.closeTime())
    assert.equal(s.mode,'free')
  }
})
