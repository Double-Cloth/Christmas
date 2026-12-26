import { test } from 'node:test'
import assert from 'node:assert/strict'
import { drawGifts, slots, giftIds, performances } from '../src/selection.js'
import { actors, characterDuration, makeStory, untying } from '../src/story.js'
import { playSeconds, sampleSeconds } from '../src/beats.js'
import { actorView } from '../src/cinematography.js'
import { v } from '../src/shared.js'

const giftSeconds=sample=>playSeconds('gift',sample)

test('第三次唤鹿蹭掌后，互动和镜头同步等到绕盒回程结束',()=>{
  for(const reduced of [false,true]){
    const film=makeStory()
    const {s}=film
    s.reduced=reduced
    for(const end of [4,4,5.18,4]){
      film.character('deer')
      const act=s.action
      assert.equal(characterDuration(act),end)
      const entry={},exit={},work={deer:v(4.81,.11,.68),santa:v(3.43,.041,1.23)}
      const view=t=>actorView({...act,t},work,entry,16/9,reduced,exit)
      assert.equal(view(end),exit)
      if(end>4&&!reduced)assert.notEqual(view(4.017),exit)
      film.tick(playSeconds('character',end-.001))
      assert.equal(s.mode,'character')
      film.tick(playSeconds('character',.001))
      assert.equal(s.mode,'free')
      assert.equal(s.tip.variant,act.variant)
    }
    for(const [id,duration] of Object.entries(actors)){
      if(id!=='deer')assert.equal(characterDuration({id,variant:1}),duration)
    }
  }
})

test('原片时间只换算一次，空闲、手势时间与独立尾声按实际秒计时',()=>{
  for(const reduced of [false,true]){
    const film=makeStory({fixed:{green:'camera'}})
    const {s}=film
    s.reduced=reduced
    film.start()
    film.tick(56)
    assert.equal(s.t,40)
    assert.equal(s.time,56)
    assert.equal(playSeconds('story',s.t),56)
    film.seek(sampleSeconds('story',111.99))
    film.tick(.01)
    assert.equal(s.mode,'free')
    film.enter('wish')
    film.tick(9)
    assert.equal(s.t,7)
    film.tick(9)
    assert.equal(s.mode,'free')
    for(const [id,beat] of Object.entries(actors)){
      film.character(id)
      film.tick(1)
      assert.equal(s.action.t,.8)
      film.tick(beat/.8-1)
      assert.equal(s.mode,'free')
    }
    film.open('green')
    film.tick(3)
    assert.equal(s.gift.age,untying)
    assert.equal(s.gift.show,0)
    assert.equal(film.ready(),false)
    film.tick(7)
    assert.equal(s.gift.show,5.6)
    assert.equal(film.ready(),false)
    assert.equal(film.operate('shutter'),false)
    film.tick(giftSeconds(performances.camera.show-5.6)-.001)
    assert.equal(film.ready(),false)
    film.tick(.001)
    assert.equal(s.gift.show,performances.camera.show)
    assert.equal(film.ready(),true)
    assert.ok(film.operate('shutter'))
    film.tick(.75)
    assert.ok(Math.abs(s.gift.elapsed-.6)<1e-8)
    film.close()
    assert.ok(Math.abs(film.closeTime()-3.84375)<1e-8)
    film.tick(film.closeTime())
    assert.equal(s.mode,'free')
    film.enter('ending')
    film.tick(5)
    assert.equal(s.t,5)
  }
})

test('六选三等价盒位、不同候选池及 0 种子，固定配置不被改写',()=>{
  const counts=giftIds.map(()=>[0,0,0])
  for(let seed=0;seed<2048;seed++){
    for(let n=1;n<=6;n++){
      const pool=giftIds.slice(0,n)
      const input={pool:[...pool,pool[0]],fixed:{},seed}
      const result=drawGifts(input)
      assert.deepEqual(drawGifts({pool,seed}),result)
      assert.deepEqual(input,{pool:[...pool,pool[0]],fixed:{},seed})
      const hand=slots.map(k=>result.map[k])
      assert.equal(new Set(hand).size,3)
      assert.equal(hand.filter(id=>pool.includes(id)).length,Math.min(n,3))
      assert.ok(hand.every(id=>giftIds.includes(id)))
      if(n===6) {
        assert.deepEqual(result,drawGifts({seed}))
        hand.forEach((id,i)=>counts[giftIds.indexOf(id)][i]++)
      }
    }
  }
  for(const row of counts)for(const count of row)assert.ok(count>261&&count<435)
})

test('固定优先，重复按绿白红顺序保留首个盒位，从池外补足并报告冲突',()=>{
  const fixed={green:'whale',red:'train'}
  for(const seed of [0,12,25,-193]){
    assert.deepEqual(drawGifts({pool:['camera','whale'],fixed,seed}).map,{...fixed,ivory:'camera'})
    const all={...fixed,ivory:'train'}
    const issues=[]
    assert.deepEqual(drawGifts({pool:['camera'],fixed:all,seed},k=>issues.push(k)).map,
      {green:'whale',ivory:'train',red:'camera'})
    assert.deepEqual(issues,['fixed.red'])
    const same={red:'camera',ivory:'camera',green:'camera'}
    const {map}=drawGifts({pool:['camera'],fixed:same,seed})
    assert.equal(map.green,'camera')
    assert.equal(new Set(Object.values(map)).size,3)
    assert.deepEqual(map,drawGifts({fixed:{green:'camera'},pool:['camera'],seed}).map)
    for(const pool of [null,[],['typo'],false,{}])assert.deepEqual(drawGifts({pool,seed}),drawGifts({seed}))
  }
  const warnings=[]
  const bad=drawGifts({pool:['whale',null],fixed:{wrong:'train',green:'bad'},seed:1.5},i=>warnings.push(i))
  assert.deepEqual(warnings,['seed','pool[1]','fixed.wrong','fixed.green'])
  assert.ok(Number.isSafeInteger(bad.seed))
  assert.ok(Object.values(bad.map).includes('whale'))
  assert.equal(new Set(Object.values(bad.map)).size,3)
  const extras=new Set()
  for(let seed=0;seed<100;seed++){
    const {map}=drawGifts({pool:['camera','camera','whale'],fixed:{red:'camera'},seed})
    assert.equal(map.red,'camera')
    assert.ok(Object.values(map).includes('whale'))
    extras.add(Object.values(map).find(id=>!['camera','whale'].includes(id)))
  }
  assert.deepEqual(extras,new Set(giftIds.filter(id=>!['camera','whale'].includes(id))))
})

test('暂停、拖进度、跳过和本轮重放保留内容和进度，新一轮独立',()=>{
  const film=makeStory({seed:0},1225)
  const {s}=film,original=s.round
  s.round.finish('ivory')
  film.start()
  film.tick(playSeconds('story',44))
  s.paused=true
  film.tick(120)
  assert.equal(s.t,44)
  film.seek(65)
  assert.equal(s.paused,true)
  film.seek(2.3)
  film.start()
  assert.equal(s.t,0)
  film.tick(112)
  assert.equal(s.mode,'free')
  assert.equal(s.round,original)
  assert.ok(s.round.boxes.ivory.done)
  film.start()
  assert.notEqual(s.round,original)
  assert.deepEqual(s.round.map,original.map)
  assert.equal(s.round.order.length,0)
  const now=s.round
  film.seek(10)
  film.endStory(true)
  assert.equal(s.mode,'free')
  assert.equal(s.round,now)
})

test('六款×三盒可重开，任意顺序互不串进度，提前退出不计，尾声唯一',()=>{
  for(const id of giftIds)for(const reduced of [true,false]){
    for(const a of slots)for(const b of slots){
      if(a===b)continue
      const order=[a,b,slots.find(k=>k!==a&&k!==b)]
      const film=makeStory({fixed:{[a]:id}})
      const {s}=film
      s.reduced=reduced
      for(const [i,slot] of order.entries()){
        film.open(slot)
        const spec=performances[s.gift.id]
        assert.ok(!film.operate(spec.core[0]))
        film.tick(giftSeconds(untying+spec.show))
        assert.ok(film.operate(spec.core[0]))
        assert.ok(!film.operate(spec.core[0]))
        film.tick(giftSeconds(spec.finish)-.1)
        assert.equal(s.round.order.length,i)
        film.close()
        film.tick(film.closeTime())
        assert.equal(s.round.order.length,i)
        film.open(slot)
        film.tick(giftSeconds(untying+spec.show))
        assert.ok(film.operate(spec.core[0]))
        film.tick(giftSeconds(spec.finish)+.001)
        s.gift.state.chosen=slot
        assert.equal(s.round.order.length,i+1)
        assert.equal(s.mode,'gift')
        film.close()
        film.tick(film.closeTime())
        assert.equal(s.mode,i===2?'ending':'free')
      }
      assert.deepEqual(s.round.order,order)
      film.tick(14.5)
      for(const slot of slots) {
        film.open(slot)
        assert.equal(s.gift.state.chosen,slot)
        film.close()
        film.tick(film.closeTime())
        assert.equal(s.mode,'free')
      }
    }
  }
})

test('在解除操作锁的第一帧收盒，六款均亮起，三份必有尾声',()=>{
  for(const id of giftIds)for(const rate of [30,60,120,144]){
    const film=makeStory({fixed:{green:id},seed:0})
    const {s}=film
    for(const slot of slots){
      film.open(slot)
      const spec=performances[s.gift.id]
      film.tick(giftSeconds(untying+spec.show))
      assert.ok(film.operate(spec.core[0]))
      // 第一帧可重试时立刻返回，不能额外索取一帧才记录完成。
      const frames=Math.ceil(giftSeconds(spec.duration)*rate-1e-7)
      for(let i=0;i<frames-1;i++)film.tick(1/rate)
      assert.equal(film.ready(),false)
      film.tick(1/rate)
      assert.ok(film.ready())
      assert.ok(s.round.boxes[slot].done,id+' 在 '+rate+' 帧时没有完成')
      assert.ok(s.gift.elapsed>=spec.finish)
      film.close()
      film.tick(film.closeTime())
    }
    assert.deepEqual(s.round.order,slots)
    assert.equal(s.mode,'ending')
    film.tick(14.5)
    assert.equal(s.mode,'free')
  }
})

test('故事、星愿和尾声在标定帧归位，动作尚差一毫秒就收盒不计完成',()=>{
  for(const rate of [24,30,60,90,120,144]){
    for(const [mode,length] of [['story',112],['wish',18],['ending',14.5]]){
      const film=makeStory({seed:0})
      film.enter(mode)
      for(let i=0;i<length*rate-1;i++)film.tick(1/rate)
      assert.equal(film.s.mode,mode)
      film.tick(1/rate)
      assert.equal(film.s.mode,'free')
    }
  }
  for(const id of giftIds){
    const film=makeStory({fixed:{green:id}}),spec=performances[id]
    film.open('green')
    film.tick(giftSeconds(untying+spec.show))
    assert.ok(film.operate(spec.core[0]))
    film.tick(giftSeconds(spec.finish)-.001)
    film.close()
    film.tick(film.closeTime())
    assert.deepEqual(film.s.round.order,[])
  }
})

