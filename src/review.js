import { actors, untying } from './story.js'
import { playSeconds } from './beats.js'
import { giftIds, makeRound, performances, slots } from './selection.js'
import { clamp, uniforms, v } from './shared.js'
import { settings } from './settings.js'

// 仅开发构建引用。指定绝对秒数后交给与正常播放相同的机位、角色、机构与灯光采样。
export function reviewer(app,paint,invalidate,prepare) {
  const {story,rig,ornaments,gifts,clearing,lights,cast}=app
  const {s}=story
  const initial=s.round
  document.documentElement.classList.add('review')
  let key=null
  function configure(opts) {
    const fixed={...settings.giftSelection.fixed,...opts.fixed}
    const slot=slots.includes(opts.slot)?opts.slot:opts.gift?'green':null
    if(slot&&giftIds.includes(opts.gift)){
      for(const key of slots)if(fixed[key]===opts.gift)delete fixed[key]
      fixed[slot]=opts.gift
    }
    const seed=opts.giftSeed??initial.seed
    const spec={...settings.giftSelection,fixed,seed}
    const token=JSON.stringify(spec)
    if(key!==token) {
      key=token
      s.round=makeRound(spec,opts.treeSeed??initial.treeSeed)
    }
    s.round.treeSeed=opts.treeSeed??initial.treeSeed
    return slot
  }
  function shot(opts={}) {
    // 先校准新画幅，再让 rig.frame 选择距离。保留双次采样的曝光顺序。
    prepare(opts)
    const slot=configure(opts)
    const t=opts.story??null
    const time=opts.time??t??opts.wish??opts.ending??opts.show??opts.age??0
    s.reduced=!!opts.reduced
    s.time=time
    for(const entry of ornaments.entries)entry.since=-99
    story.free(opts.tip??null)
    s.tipAge=opts.tipAge??0
    s.round.order.length=0
    for(const k of slots)s.round.boxes[k].done=false
    // 可直接定位到某一盒已完成、另一盒正在展示的时刻，不触发声音或真实完成回调。
    if(Array.isArray(opts.completed))for(const k of new Set(opts.completed)){
      if(!slots.includes(k))continue
      s.round.boxes[k].done=true
      s.round.order.push(k)
    }
    const decor=opts.decor??true
    if(ornaments.root.visible!==decor)invalidate()
    uniforms.uLight.value=opts.light??settings.light.bulbs
    ornaments.root.visible=gifts.root.visible=decor
    lights.g.visible=opts.lamps??decor
    cast.root.visible=opts.cast??decor
    clearing.value=decor?1:0
    const aim=opts.target
    const point=Array.isArray(aim)?v(...aim):aim
    if(opts.home){
      story.enter('home')
      s.t=2
      rig.frame((opts.angle??-14.324)*Math.PI/180,opts.dist??rig.closeRadius,.078,ornaments.hero.point,1)
    }else rig.frame((opts.angle??0)*Math.PI/180,opts.dist,opts.pitch,point,opts.macro)
    if(t!=null){
      story.enter('story')
      story.seek(t)
      s.paused=!!opts.paused
    }else if(opts.ending!=null){
      story.enter('ending')
      s.t=opts.ending
      for(const k of opts.order??slots)s.round.finish(k)
    }else if(opts.wish!=null){
      story.enter('wish')
      s.t=opts.wish
    }else if(Object.hasOwn(actors,opts.character)){
      story.character(opts.character)
      s.t=s.action.t=opts.elapsed??time
      s.action.variant=opts.variant??0
      s.action.box=opts.box===undefined?'green':opts.box
    }else if(slot){
      story.open(slot)
      const g=s.gift
      g.age=opts.age??untying+(opts.show??performances[g.id].show)
      g.show=g.age-untying
      g.state={...opts.state}
      if(opts.action){
        g.action=opts.action===true?performances[g.id].core[0]:opts.action
        g.elapsed=opts.elapsed??(clamp(opts.progress??0)*performances[g.id].duration)
        if(opts.age==null&&opts.show==null){
          g.age+=g.elapsed
          g.show+=g.elapsed
        }
        g.serial=opts.serial??1
        g.operation=1
      }
      if(opts.orbit)Object.assign(g.orbit,opts.orbit)
      if(opts.close!=null)g.close=clamp(opts.close)
      if(opts.closing!=null){story.close();story.tick(playSeconds('closing',opts.closing))}
    }
    if(s.gift?.action==='shutter'&&s.gift.elapsed>.6&&!s.gift.close) {
      const to=s.gift.elapsed
      s.gift.elapsed=.6
      paint(0,opts)
      s.gift.elapsed=to
    }
    paint(0,opts)
  }
  return {...app,shot,get quality(){return app.quality},get giftSeed(){return s.round.seed},
    get treeSeed(){return s.round.treeSeed},get map(){return {...s.round.map}}}
}
