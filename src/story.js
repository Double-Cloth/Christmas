import { clamp } from './shared.js'
import { settings } from './settings.js'
import { makeRound, performances, slots } from './selection.js'

import { closingBeat, homeBeat, playSeconds, sampleSeconds, storyDuration, untying, wishBeat } from './beats.js'

export { storyDuration, untying }
export const wishDuration=wishBeat.end, endingDuration=homeBeat.end
export const actors={ rabbit:3.5, squirrel:4, robin:4.6, deer:4, santa:6.2 }
// 蹭掌后老人和鹿各绕过一只礼盒，多留回程时间。普通刨雪仍是原来的四秒。
export const characterDuration=({id,variant})=>id==='deer'&&variant===1?5.18:actors[id]
const duration={replay:7.2,previous:.72,flip:.66,beacon:2.8,mist:1.9,dome:2.31,figures:3.21,cups:2.86,pine:1.18}

// 对齐逐帧累加的浮点尾差，让动作解锁、字幕与完成标记共用同一个落点。
const atBeat=(time,beat)=>Math.abs(time-beat)<1e-7?beat:time

// 只让真正走过的时间触发动作。拖动、跳过不补播被跨过的节拍。
export function makeStory(config=settings.giftSelection,treeSeed) {
  const s={
    round:makeRound(config,treeSeed), mode:'free', t:0, time:0,
    watched:false, paused:false, scrubbing:false, reduced:false,
    gift:null, action:null, queued:null, tip:null, tipAge:0, version:0,
  }
  let visits={}
  function enter(mode) {
    s.mode=mode
    s.paused=s.scrubbing=false
    s.t=0
    s.version++
    s.action=null
    s.queued=null
    s.tip=null
    s.tipAge=0
    if(mode!=='gift'&&mode!=='closing')s.gift=null
  }
  function free(tip=null) {
    enter('free')
    s.tip=tip
  }
  function start() {
    if(s.mode==='story'){
      seek(0)
      s.paused=false
      return
    }
    if(s.watched){
      s.round=makeRound(config)
      visits={}
    }
    enter('story')
  }
  function seek(value) {
    if(s.mode!=='story')return
    s.t=clamp(value,0,storyDuration)
    s.version++
  }
  function endStory(skipped=false) {
    s.watched=true
    free(skipped?'explore':'finale')
  }
  function character(id) {
    if(!Object.hasOwn(actors,id))return
    enter('character')
    const count=visits[id]??0
    visits[id]=count+1
    const variant=id==='santa'?count%3:count%3===2?1:0
    s.action={id,variant,box:slots.find(k=>!s.round.boxes[k].done)??null,t:0}
  }
  function open(slot) {
    if(!slots.includes(slot)||s.mode==='story'||s.mode==='ending'||s.mode==='closing')return
    if(s.gift)return close(slot)
    const box=s.round.boxes[slot]
    enter('gift')
    box.seen=true
    s.gift={
      slot,id:box.id,age:0,show:-untying,close:0,action:null,operation:0,
      elapsed:0,serial:box.serial,state:box.state,locked:0,orbit:{x:0,y:0,zoom:1},
    }
  }
  function close(next=null) {
    // 只接受从已停稳的当前特写发起的一次切换。收盒途中只能撤销，不能改选。
    if(s.mode==='closing'){
      if(next===null)s.queued=null
      return
    }
    if(s.mode!=='gift')return
    if(next!==null&&(!ready()||!slots.includes(next)||next===s.gift.slot))return
    enter('closing')
    s.gift.before=s.gift.age
    if(s.round.ended||s.round.order.length<slots.length)s.queued=next
  }
  function ready() {
    const g=s.gift
    return s.mode==='gift'&&g.show>=performances[g.id].show&&g.elapsed>=g.locked
  }
  function operate(action) {
    if(!ready()||!action)return false
    const g=s.gift
    const spec=performances[g.id]
    const first=spec.core.includes(action)
    if(first)g.serial=++s.round.boxes[g.slot].serial
    g.locked=first?spec.duration:duration[action]??.32
    g.action=action
    g.operation++
    g.elapsed=0
    s.version++
    return true
  }
  function tick(dt) {
    if(s.paused||s.scrubbing)return
    const step=sampleSeconds(s.mode,dt)
    s.time+=dt
    s.t+=step
    s.tipAge+=dt
    switch(s.mode) {
      case 'story':
        if(atBeat(s.t,storyDuration)>=storyDuration)endStory()
        break
      case 'gift': {
        const g=s.gift
        const spec=performances[g.id]
        g.age=atBeat(g.age+step,untying)
        g.show=atBeat(g.age-untying,spec.show)
        if(!g.action)break
        g.elapsed=atBeat(atBeat(g.elapsed+step,g.locked),spec.finish)
        if(!s.round.boxes[g.slot].done&&spec.core.includes(g.action)&&g.elapsed>=spec.finish)s.round.finish(g.slot)
        break
      }
      case 'closing': {
        // 随开盖进度缩短中途返回，先收机构，再落盖，最后系好缎带。
        const g=s.gift
        const duration=closingBeat(g.before)
        const f=clamp(atBeat(s.t,duration)/duration)
        g.close=clamp(f/.48)
        const opened=clamp(g.before/untying)
        if(opened===1&&f<=.45)g.age=g.before
        else g.age=untying*opened*(1-clamp((f-(opened===1?.45:0))/(opened===1?.55:1)))
        if(f<1)break
        const next=s.queued
        if(s.round.takeEnding())enter('ending')
        else {
          free()
          if(next&&slots.includes(next))open(next)
        }
        break
      }
      case 'character': {
        s.action.t=s.t
        const end=characterDuration(s.action)
        if(atBeat(s.action.t,end)>=end)free({...s.action})
        break
      }
      case 'ending':
        if(atBeat(s.t,endingDuration)>=endingDuration)free('welcome')
        break
      case 'wish':
        if(atBeat(s.t,wishDuration)>=wishDuration)free('wish')
        break
    }
  }
  function closeTime() {
    return playSeconds('closing',closingBeat(s.gift.before))
  }
  return {s,enter,free,start,seek,endStory,character,open,close,operate,ready,tick,closeTime}
}

