import { settings } from './settings.js'
import { smooth } from './shared.js'
import { homeBeat, playbackRate, storyDuration, wishBeat } from './beats.js'
import { gust } from './snow.js'
import { feedbackEvent, soundCues } from './soundScore.js'
import { makeStudio } from './soundStudio.js'

// 原创八音盒小曲。每小节六个八分音符，空拍给金属簧片留下自然的余音。
const score = [
  [[50,57,66], [0,78],[1.5,81],[3,85],[5,81]],
  [[47,54,62], [0,83],[3,78],[4,76]],
  [[43,50,59], [0,74],[2,78],[3,81],[4.5,83]],
  [[45,52,61], [0,76],[3,73]],
  [[50,57,66], [0,78],[2,76],[3,74],[4.5,81]],
  [[42,49,57], [0,85],[1,83],[3,81]],
  [[43,50,59], [0,79],[1.5,78],[3,74],[4,71]],
  [[45,52,61], [0,76],[3,73],[4.5,69]],
  [[47,54,62], [0,74],[2,81],[3,83],[5,86]],
  [[42,49,57], [0,85],[2,81],[3,78]],
  [[43,50,59], [0,79],[1,83],[3,86],[4.5,88]],
  [[50,57,66], [0,81],[3,78]],
  [[40,47,55], [0,76],[1,79],[3,83],[4,81]],
  [[45,52,61], [0,76],[1.5,73],[3,69],[5,76]],
  [[43,50,59], [0,79],[2,78],[3,76],[4.5,73]],
  [[50,57,66], [0,74],[1.5,69],[3,62]],
]
const beat=.452
const loopLength=score.length*beat*6

// 自由观赏保留原谱的 16 个小节。故事第二遍缩短两个小节，末四小节准确落在回望与道别。
export function arrange(story=false) {
  const bars=story?[...score,...score.slice(0,10),...score.slice(12)]:score
  const step=story?storyDuration/(bars.length*6):beat
  const notes=[]
  for(const [i,[chord,...melody]] of bars.entries()){
    const at=i*step*6
    const sparse=story&&at<10.5
    const farewell=story&&at>=72
    const animals=story&&at>=24&&at<41
    const warm=story&&at>=40&&at<73
    const nearHouse=story&&at>=40&&at<48
    const dynamic=nearHouse?.69:warm?.81:1
    if(!sparse&&!farewell){
      for(const [j,midi] of chord.entries()){
        notes.push([at,'bowed',dynamic*(story?.83:1),.237*(j-1),midi])
      }
      if(animals) {
        for(const [j,b] of [0,2,3,5].entries()){
          const key=chord[[0,1,2,1][j]]+(j%2===0?0:12)
          notes.push([at+b*step,'pluck',j%2?.62:.86,.27*(j%2?1:-1),key])
        }
      }
      if(warm||(!story&&i%2===1)){
        notes.push([at,'piano',.51*dynamic,-.21,chord[0]])
        notes.push([at+3*step,'piano',.39*dynamic,.18,chord[1]])
      }
    }
    for(const [offset,key] of melody){
      if(sparse&&offset!==0&&offset!==3)continue
      const time=at+offset*step
      const ring=(sparse?.81:1)*dynamic*(offset===0?1.09:.91)
      const piano=farewell||warm&&i%2===0
      notes.push([time,piano?'piano':'tine',ring,.118*Math.sin(i*1.7+offset*.561),
        piano?key-12:sparse&&key<73?key+12:key,offset===0?2.8:2.25])
    }
  }
  return notes.sort((a,b)=>a[0]-b[0])
}
const film=arrange(true), night=arrange()

export function musicLevel(s) {
  switch(s.mode){
    case 'story': return .832
    case 'ending':return .34-.19*smooth(homeBeat.arrive,homeBeat.open,s.t)+.85*smooth(homeBeat.return,homeBeat.end,s.t)
    case 'wish': {
      const {release,inward,quiet,end}=wishBeat
      const hush=smooth(0,release,s.t)
      const join=smooth(inward-.516,inward,s.t)
      return 1-(.738*hush+.211*join)*(1-smooth(quiet,end,s.t))
    }
    case 'gift': {
      const {action,elapsed}=s.gift
      if(action==='wind')return .016+.519*smooth(7.863,9.11,elapsed)
      if(action==='door'||action==='cups')return .36
      if(action==='moon')return .278+.243*smooth(4.513,6.133,elapsed)
      return .53
    }
    case 'character':case 'closing':return .72
    default:return 1
  }
}

// 两套时钟只在当前动作的虚拟秒上对齐。音频线程提前少量排程，主循环拖动与跳过都不会补声。
function cursor(rows,t) {
  let index=0
  while(index<rows.length&&rows[index][0]<t-.001)index++
  return {rows,index,last:t}
}
export function musicBox() {
  let ctx, studio, enabled=false, paused=false
  let mode='',version=-1,section=-1,bed,show,origin=0,level=1
  let hit=null, scene=null, rebuilding=false, revision=0, change=null
  function ready() {
    return enabled&&!paused&&ctx?.state==='running'
  }
  function queue(cursor,bus,t,rate=1,hush=0) {
    const edge=t+.527*rate, {rows}=cursor
    while(cursor.index<rows.length&&rows[cursor.index][0]<=edge){
      const note=rows[cursor.index++]
      const dt=(note[0]-t)/rate
      if(dt>=-.074&&(!hush||dt>=hush))studio.play(bus,ctx.currentTime+Math.max(0,dt),note)
    }
    cursor.last=t
  }
  function resetMusic() {
    studio.silence(studio.tune)
    studio.echo(enabled)
    bed=null
    section=-1
    origin=ctx.currentTime+.029
  }
  function seek() {
    if(!studio)return
    studio.silence()
    resetMusic()
    show=null
    rebuilding=true
    version=-1
  }
  function arrangeScene(s,feedback) {
    const {gift:g}=s
    const inStory=s.mode==='story'
    const gift=s.mode==='gift'
    const t=gift?(g.action?g.elapsed:g.age):s.mode==='character'?s.action.t:s.t
    const speed=playbackRate(s.mode)
    const changed=version!==s.version||s.mode!==mode
    if(changed||!show||t<show.last-.001||t>show.last+.69*speed) {
      studio.silence(studio.effects)
      studio.silence(studio.bell)
      if(!rebuilding&&(inStory||mode==='story')) {
        if(mode==='story'&&s.tip==='finale'){
          // 正常收尾允许末音衰减，跳过、重播则立刻释放。
          bed=null
          origin=ctx.currentTime+.763
        }else resetMusic()
      }
      const at=changed&&!rebuilding&&t<.071*speed?0:t
      show=cursor(soundCues(s),at)
      mode=s.mode
      version=s.version
      rebuilding=false
    }
    // 发车的第一帧先由礼物机构锁存本次转速和扳道杆，随后按实际位移取下一批轮轨接缝。
    if(gift&&g.action==='engine'&&show.last<.183&&t>=.183&&!s.reduced){
      show.rows=soundCues(s)
    }
    queue(show,studio.effects,t,speed)
    if(feedback&&hit!==feedback&&s.time-feedback.at<.2){
      studio.silence(studio.bell)
      for(const cue of feedbackEvent(feedback))studio.play(studio.bell,ctx.currentTime+cue[0],cue)
    }
    hit=feedback
    const gain=musicLevel(s)
    if(Math.abs(gain-level)>.002){
      studio.main.gain.setTargetAtTime(gain,ctx.currentTime,gain<level?.068:.241)
      level=gain
    }
    const position=inStory?s.t:ctx.currentTime-origin
    const part=inStory?-1:Math.max(0,Math.floor(position/loopLength))
    const stamp=inStory?position:position-part*loopLength
    if(!bed||section!==part||bed.last>stamp) {
      section=part
      bed=cursor(inStory?film:night,stamp<.074?0:stamp)
    }
    // 八音盒开始后不再生成新的伴奏音，已有声部退至背景。下一小节仍沿原时钟继续。
    const hush=gift&&g.action==='wind'?Math.max(0,(7.82-g.elapsed)/speed):0
    queue(bed,studio.tune,stamp,inStory?speed:1,hush)
    const fire=mode==='ending'?smooth(homeBeat.latch,homeBeat.open,t)*(1-smooth(homeBeat.return,homeBeat.shut,t)):
      gift&&g.id==='letter'?(g.action==='door'?smooth(.82,1.69,g.elapsed):g.action==='cups'?1:0):0
    const wind=s.reduced?0:gust(inStory?s.t:s.time)
    const weight=inStory?(1-smooth(70,74,s.t))*.487:gift?.23:mode==='wish'?.46:mode==='ending'?1-fire*.79:1
    studio.weather(wind,fire,weight)
  }
  function update(s,feedback=null) {
    if(s)scene=s
    if(!ready()||scene?.paused||scene?.scrubbing) {
      hit=feedback
      return
    }
    arrangeScene(scene??{mode:'free',time:0,t:0,version:0},feedback)
  }
  // Chrome 在同一音频线程周期内交叉调用 resume 和 suspend，可能留下不结算的 Promise。
  // 仅等待在途的状态切换，完成后以最后一次用户选择为准，同时保持首次启用时的手势授权。
  function reconcile() {
    if(change)return change
    const running=enabled&&!paused
    if(ctx.state===(running?'running':'suspended'))return
    const action=running?ctx.resume():ctx.suspend()
    change=action.then(()=>{
      change=null
      if(running!==(enabled&&!paused))return reconcile()
    },error=>{change=null;throw error})
    return change
  }
  async function set(value) {
    if(enabled===value)return
    enabled=value
    const attempt=++revision
    if(value) {
      if(!ctx){
        ctx=new AudioContext()
        studio=makeStudio(ctx,settings.music.volume)
      }
      studio.master.gain.value=settings.music.volume
      seek()
      await reconcile()
      if(attempt===revision&&ready())update(scene,hit)
    } else {
      studio.master.gain.value=0
      studio.silence()
      studio.echo(false)
      await reconcile()
    }
  }
  function pause(hidden) {
    if(paused===hidden)return
    paused=hidden
    if(!ctx||!enabled)return
    // 暂停冻结当前余振。只有主动定位和模式切换才重建声音。
    return reconcile()
  }
  function stopChime() {
    if(studio)studio.silence(studio.bell)
  }
  function chime() {
    if(!ready())return
    stopChime()
    studio.play(studio.bell,ctx.currentTime,[0,'chime',.72,0,90])
  }
  return {
    set,update,pause,chime,stopChime,seek,
    get enabled(){return enabled},
    get state(){return ctx?.state??'off'},
    get voices(){return studio?.voices??0},
    get context(){if(import.meta.env?.DEV)return ctx},
    get output(){if(import.meta.env?.DEV)return studio?.master},
  }
}
