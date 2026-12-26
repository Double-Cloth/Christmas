import { sequence } from './shared.js'
import { settings } from './settings.js'

export const slots = ['green', 'ivory', 'red']
export const slotNames = { green:'松绿长盒', ivory:'象牙白礼盒', red:'酒红礼盒' }

// 展示时间从盒盖停稳后算。记录完成的时刻可以早于机构复位。
export const performances = {
  camera:   { show:8.18, core:['shutter'], finish:4.8,  duration:4.8, hint:settings.hints.camera },
  cleats:   { show:7.6, core:['kick','left','right'], finish:2.65, duration:3.6, hint:settings.hints.cleats },
  train:    { show:6.4, core:['engine'],  finish:7.6,  duration:7.6, hint:settings.hints.train },
  musicBox: { show:6.8, core:['wind'],    finish:8,    duration:8,   hint:settings.hints.musicBox },
  letter:   { show:7.2, core:['door'],    finish:6.6,  duration:6.6, hint:settings.hints.letter },
  whale:    { show:7,   core:['moon'],    finish:5.8,  duration:5.8, hint:settings.hints.whale },
}
export const giftIds = Object.keys(performances)

export function freshSeed() {
  return Math.floor(Math.random()*4294967296)
}

function shuffle(list,rnd) {
  for(let i=list.length-1;i>0;i--) {
    const j=Math.floor(rnd(0,i+1))
    const temp=list[i]
    list[i]=list[j]
    list[j]=temp
  }
  return list
}

function warning(path) {
  if(import.meta.env?.DEV) console.warn('giftSelection.'+path+' 配置无效，已忽略并使用安全值。')
}

export function drawGifts(config=settings.giftSelection,warn=warning) {
  const seed=config?.seed
  const actual=Number.isSafeInteger(seed)?seed:freshSeed()
  if(seed!=null&&seed!==actual)warn('seed')
  const rnd=sequence(actual)
  const pool=[]
  if(Array.isArray(config?.pool)){
    for(const [i,id] of config.pool.entries()){
      if(!giftIds.includes(id))warn('pool['+i+']')
      else if(!pool.includes(id))pool.push(id)
    }
  }else if(config?.pool!=null)warn('pool')
  if(!pool.length)pool.push(...giftIds)
  const map={}
  const used=new Set()
  if(config?.fixed!=null){
    const fixed=config.fixed
    if(typeof fixed!=='object'||Array.isArray(fixed))warn('fixed')
    else {
      for(const key of Object.keys(fixed))if(!slots.includes(key))warn('fixed.'+key)
      // 冲突按盒位顺序处理，和配置字段的书写顺序无关。
      for(const slot of slots){
        if(!Object.hasOwn(fixed,slot))continue
        const id=fixed[slot]
        if(!giftIds.includes(id)||used.has(id))warn('fixed.'+slot)
        else {
          map[slot]=id
          used.add(id)
        }
      }
    }
  }
  const empty=slots.filter(slot=>!map[slot])
  const available=pool.filter(id=>!used.has(id))
  const hand=shuffle(available,rnd).slice(0,empty.length)
  if(hand.length<empty.length){
    const rest=giftIds.filter(id=>!used.has(id)&&!hand.includes(id))
    hand.push(...shuffle(rest,rnd).slice(0,empty.length-hand.length))
  }
  shuffle(hand,rnd)
  empty.forEach((slot,i)=>{map[slot]=hand[i]})
  return { map, seed:actual }
}

export function makeRound(config=settings.giftSelection,treeSeed=freshSeed()) {
  const {map,seed}=drawGifts(config)
  const boxes=Object.fromEntries(slots.map(slot=>[slot,{
    slot, id:map[slot], seen:false, done:false, serial:0, state:{},
  }]))
  const order=[]
  let played=false
  return {
    treeSeed,seed,map,boxes,order,
    finish(slot) {
      const box=boxes[slot]
      if(!box||box.done)return false
      box.done=true
      order.push(slot)
      return true
    },
    takeEnding() {
      if(played||order.length<slots.length)return false
      played=true
      return true
    },
    get ended(){ return played },
  }
}

