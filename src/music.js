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
  const tolerance=.074,lookAhead=.527
  let ctx, studio, enabled=!!settings.music.enabled, paused=false
  let joined=false, failed=false, attackAt=0, change=null
  let mode='',version=-1,section=-1,bed,show,origin=0,level=1
  let hit=null, scene=null, rebuilding=false, startup=null
  function ready() {
    return enabled&&!paused&&joined&&ctx?.state==='running'
  }
  function queue(cursor,bus,t,rate=1,hush=0,ahead=lookAhead) {
    const edge=t+ahead*rate, {rows}=cursor
    while(cursor.index<rows.length&&rows[cursor.index][0]<=edge){
      const note=rows[cursor.index++]
      const dt=(note[0]-t)/rate
      if(dt>=-tolerance&&(!hush||dt>=hush))studio.play(bus,Math.max(attackAt,ctx.currentTime+Math.max(0,dt)),note)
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
      const rows=soundCues(s)
      // 刚点开时首帧有时已经越过压雪点。只为本次新开盒保留这一拍，重获授权和定位都从当下开始。
      const first=gift&&!g.action&&mode!=='gift'&&rows[0]?.[1]==='snow'&&t<=rows[0][0]+tolerance*speed
      const at=changed&&!rebuilding&&(first||t<.071*speed)?0:t
      show=cursor(rows,at)
      // 画面在本帧声音之后才把拨杆和上弦状态交给车轮。首帧只排各条路线共有的汽笛和蒸汽。
      if(gift&&g.action==='engine'&&(t<.3||changed&&!rebuilding)){
        show.rows=rows.filter(([when])=>when<.3)
        show.index=Math.min(show.index,show.rows.length)
        show.departing=true
      }
      mode=s.mode
      version=s.version
      rebuilding=false
    }
    // 授权恢复可在首帧之前先调用一次零时刻的更新，不能把这次接入算作机构已经锁存。
    if(show.departing&&show.last>0&&t>show.last){
      show.rows=soundCues(s)
      show.departing=false
    }
    // 初次点角色或开盒时，首块音频输出前画面可能已跑过数帧。先只排一帧内的拟音，
    // 等时钟起动再延长预排。主片定位仍和旋律共用原有排程范围。
    const now=ctx.currentTime
    const ahead=inStory||now>=.12?lookAhead:now>0?.12:1/30
    if(!gift||g.action||t>0)queue(show,studio.effects,t,speed,0,ahead)
    if(feedback&&hit!==feedback&&s.time-feedback.at<.2){
      studio.silence(studio.bell)
      for(const cue of feedbackEvent(feedback))studio.play(studio.bell,Math.max(attackAt,ctx.currentTime)+cue[0],cue)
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
      // 恢复授权比画面落后超过一个排程容差，就不能再续播被冻结的旧拍。
      if(joined&&change?.run&&scene?.time-change.at>tolerance)silence()
      hit=feedback
      return
    }
    if(startup?.late){
      // 声卡比预排还慢时，画面先行。第一块音频到达后按当前进度接入。
      if(!ctx.currentTime){hit=feedback;return}
      startup=null
      attackAt=studio.output(true)
    }
    arrangeScene(scene??{mode:'free',time:0,t:0,version:0},feedback)
  }
  function join(){
    if(joined)return
    joined=true
    failed=false
    seek()
    attackAt=studio.output(true)
    update(scene,hit)
  }
  function silence(){
    startup=null
    joined=false
    if(!studio)return
    studio.output(false)
    studio.silence()
    studio.echo(false)
  }
  // 暂停与恢复在同一上下文串行执行。浏览器可能把未获授权的 resume 一直挂起，
  // 下一次真实手势必须能在当前调用栈重新申请，不能先等待旧 Promise。
  function reconcile(gesture=false) {
    const run=enabled&&!paused
    if(change){
      if(!change.run||ctx.state==='running'||run&&!gesture)return change.done
      if(!run){
        // 让同一轮已经成功的恢复先写回状态。授权仍被挂起时也能立即完成静音。
        queueMicrotask(change.settled)
        return change.done
      }
      change.resolve()
      change=null
    }
    if(run&&ctx.state==='running')return join()
    if(!run&&ctx.state==='suspended')return
    const step={run,context:ctx,at:scene?.time??0}
    step.done=new Promise(resolve=>{step.resolve=resolve})
    change=step
    function settled(){
      if(change!==step){
        if(!change&&ctx===step.context&&ctx.state==='running'&&(!enabled||paused))reconcile()
        return
      }
      change=null
      if(run!==(enabled&&!paused))return step.resolve(reconcile())
      if(run){
        if(ctx.state==='running')join()
        else {
          silence()
          failed=true
        }
      }else if(ctx.state==='running')silence()
      step.resolve()
    }
    step.settled=settled
    try {
      const request=run?ctx.resume():ctx.suspend()
      Promise.resolve(request).then(settled,settled)
    }catch{settled()}
    return step.done
  }
  function watch(context){
    context.addEventListener?.('statechange',()=>{
      if(ctx!==context||!studio)return
      if(change){
        if(ctx.state===(change.run?'running':'suspended'))change.settled()
        return
      }
      if(ctx.state==='running'){
        // 晚到的授权不能推翻静音，系统中断后按当前时刻重新接入。
        if(enabled&&!paused)join()
        else reconcile()
      }else if(!paused&&enabled&&joined){
        silence()
        failed=true
      }
    })
  }
  function set(value,gesture=true) {
    enabled=value
    if(!enabled){
      failed=false
      silence()
      if(ctx&&ctx.state!=='closed')return reconcile()
      return
    }
    if(!gesture||paused||ready())return
    const fresh=!ctx||ctx.state==='closed'
    const begin=fresh?performance.now():0
    try {
      if(fresh){
        const Context=globalThis.AudioContext??globalThis.webkitAudioContext
        ctx=new Context()
        change?.resolve()
        change=null
        joined=false
        studio=null
        watch(ctx)
      }
      studio??=makeStudio(ctx,settings.music.volume)
    }catch{
      failed=true
      return
    }
    const pending=reconcile(true)
    if(fresh&&scene&&(scene.mode==='free'||scene.t===0)){
      // 打开系统输出设备可能同步占去一段时间。只扣除这一次实测开销，不裁掉后续慢帧。
      startup={blocked:(performance.now()-begin)*.001,wait:0,version:scene.mode==='free'?null:scene.version}
    }
    return pending
  }
  function sceneStep(dt){
    const start=startup
    if(!start||start.late)return dt
    if(!ready()||scene.paused||scene.scrubbing||start.version!=null&&start.version!==scene.version){
      startup=null
      return dt
    }
    // 浏览器可能先交付一帧构造之前的时间戳。本次开销可跨帧抵完，不能重复扣除。
    const blocked=Math.min(start.blocked,dt)
    start.blocked-=blocked
    dt-=blocked
    if(start.blocked>0)return dt
    start.wait+=dt
    const entering=scene.t===0&&['story','gift','character','wish'].includes(scene.mode)
    const clock=ctx.currentTime
    // running 有时先于第一块音频。此期间已经绘制首姿并接受操作，演出从首块起步。
    // 自由观赏、复位和早退不等声卡。等待最多一个预排窗口，设备失效也不阻塞动画。
    if(!clock&&start.wait>=lookAhead){
      start.late=true
      seek()
      return dt
    }
    if(clock>0||!entering&&scene.mode!=='free'){
      startup=null
      return entering&&clock>0?Math.min(dt,clock):dt
    }
    if(!entering)return dt
    start.version=scene.version
    return 0
  }
  function pause(hidden) {
    if(paused===hidden)return
    paused=hidden
    if(hidden&&!startup?.late)startup=null
    if(!studio||!enabled||ctx.state==='closed'||!joined&&!hidden)return
    // 暂停冻结当前余振。只有主动定位和模式切换才重建声音。
    return reconcile()
  }
  function stopChime() {
    if(studio)studio.silence(studio.bell)
  }
  function chime() {
    if(!ready())return
    stopChime()
    studio.play(studio.bell,Math.max(attackAt,ctx.currentTime),[0,'chime',.72,0,90])
  }
  return {
    set,update,sceneStep,pause,chime,stopChime,seek,
    get enabled(){return enabled},
    get status(){
      if(!enabled)return 'muted'
      if(paused)return 'paused'
      if(ready())return 'playing'
      return failed||change?.run?'blocked':'waiting'
    },
    get state(){return ctx?.state??'off'},
    get voices(){return studio?.voices??0},
    get context(){if(import.meta.env?.DEV)return ctx},
    get output(){if(import.meta.env?.DEV)return studio?.master},
  }
}
