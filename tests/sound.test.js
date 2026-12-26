import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Group} from 'three'
import {playSeconds, settled, wishBeat} from '../src/beats.js'
import {makeGifts} from '../src/gifts.js'
import {materials} from '../src/materials.js'
import {settings} from '../src/settings.js'
import {arrange, musicBox, musicLevel} from '../src/music.js'
import {performances} from '../src/selection.js'
import {soundCues, feedbackEvent} from '../src/soundScore.js'
import {makeStory, actors} from '../src/story.js'
import {melody} from '../src/treasures/musicBox.js'
import {railLength, trainDistance} from '../src/treasures/train.js'

const scoring=(id,action,state={},reduced=false)=>soundCues({mode:'gift',gift:{id,action,state},reduced})
const is=tone=>([,voice])=>voice===tone
const times=(rows,tone)=>rows.filter(is(tone)).map(([t])=>t)
const score=soundCues({mode:'story'})

test('三盒普通路径和相机让位路径的第一声压雪都对准盒底最低点',()=>{
  const {boxes}=makeGifts(new Group(),materials(),{contact(){}})
  for(const slot of Object.keys(boxes))for(const id of Object.keys(performances)){
    const story=makeStory({seed:7,fixed:{[slot]:id}})
    story.open(slot)
    const box=boxes[slot]
    const [contact,name]=soundCues(story.s)[0]
    assert.equal(name,'snow')
    let min=Infinity,at
    for(let i=0;i<=320;i++){
      story.s.gift.age=i/1000
      box.update(story.s)
      if(box.body.position.y<min){
        min=box.body.position.y
        at=story.s.gift.age
      }
    }
    assert.equal(contact,at,id+' '+slot)
  }
})

test('保留十六小节原八音盒，八十秒编曲从高音萌芽逐层进入，最后独奏',()=>{
  assert.equal(settings.music.enabled,true)
  assert.equal(settings.music.volume,.33)
  const idle=arrange()
  assert.deepEqual(idle.filter(is('tine')).slice(0,4).map(([t,,,,k])=>[t,k]),
    [[0,78],[1.5*.452,81],[3*.452,85],[5*.452,81]])
  assert.equal(idle.filter(is('bowed')).length,16*3)
  const film=arrange(true)
  assert.ok(film.slice(0,5).every(([,name])=>name==='tine'))
  assert.ok(times(film,'bowed').every(t=>t>=10.5&&t<74))
  assert.ok(times(film,'pluck').every(t=>t>=24&&t<44))
  assert.ok(film.some(([t,v])=>t>=74&&v==='piano'))
  assert.ok(film.filter(([t])=>t>=74).every(([,v])=>v==='piano'))
  assert.ok(film.at(-1)[0]<80)
  assert.deepEqual(times(score,'parcel'),settled)
  const sleigh=score.filter(([t,v])=>v==='jingle'&&t>53&&t<60.2)
  assert.ok(sleigh.length>10)
  assert.ok(sleigh[0][3]>sleigh.at(-1)[3]&&sleigh[0][2]<sleigh.at(-1)[2])
})

test('八音盒每一齿在对应曲谱时间拨响，星尖只汇合一次，升空音阶单调上行',()=>{
  const wind=scoring('musicBox','wind')
  assert.deepEqual(wind.filter(is('tine')).map(([t,,,,key])=>[t,key]),melody)
  assert.ok(musicLevel({mode:'gift',gift:{action:'wind',elapsed:4}})<.05)
  const wish=soundCues({mode:'wish'})
  assert.deepEqual(times(wish,'star'),[wishBeat.chord])
  const keys=wish.filter(is('chime')).map(([,,,,midi])=>midi)
  assert.ok(keys.length>=5&&keys.length<=9)
  assert.ok(keys.slice(1).every((key,i)=>key>keys[i]))
  const level=t=>musicLevel({mode:'wish',t})
  assert.ok(level(0)>level(1.2)&&level(wishBeat.chord)<level(1.2))
  assert.equal(level(wishBeat.end),1)
})

test('四种转速与扳杆状态下，按实测弧长而非等时间隔安排轮轨声',()=>{
  for(const pause of [false,true])for(const fast of [false,true]) {
    const state={pause,fast}
    const rails=times(scoring('train','engine',state),'rail')
    assert.equal(rails.length,36)
    if(pause)assert.ok(!rails.some(t=>t>.875&&t<1.099))
    const at=t=>trainDistance({show:7,elapsed:t,action:'engine',state})
    for(let i=1;i<rails.length;i++){
      assert.ok(Math.abs(at(rails[i])-at(rails[i-1])-railLength/18)<.000055)
    }
  }
})

test('人物、纸页、打印、草场与浪花都跟随对应动作接触点，减少动态时避免密集叠音',()=>{
  assert.deepEqual(times(scoring('letter','door'),'knock'),[.281,.587])
  assert.deepEqual(times(scoring('camera','shutter'),'shutter'),[.6])
  assert.deepEqual(times(scoring('cleats','right'),'kick'),[1.04])
  assert.deepEqual(times(scoring('cleats','replay',{foot:-1}),'kick'),[2.08])
  assert.deepEqual(times(scoring('whale','moon'),'splash'),[.853,1.663,2.156,3.258,3.812])
  for(const id of Object.keys(actors)){
    for(const variant of [0,1,2])assert.ok(soundCues({mode:'character',action:{id,variant,box:'ivory'}}).length>0)
  }
  for(const [id,spec] of Object.entries(performances)){
    assert.ok(scoring(id).length>13)
    assert.ok(scoring(id,null,{},true).length<scoring(id).length)
    for(const action of spec.core){
      const rows=scoring(id,action)
      assert.ok(rows.length>0)
      assert.ok(scoring(id,action,{},true).length<rows.length)
      assert.ok(rows.every(([t],i)=>t>=0&&t<spec.duration&&(i===0||t>=rows[i-1][0])))
    }
  }
  assert.equal(feedbackEvent({key:'decor:1',n:1,type:'ice'})[0][1],'crystal')
  assert.equal(feedbackEvent({key:'decor:3',n:3,type:'bow'})[0][1],'ribbon')
})

// 这里只模拟时钟、排程和连接关系，不依赖扬声器。真实声波另在 Chrome 的音频图中采样。
class Param {
  value=0
  cancelScheduledValues(t){assert.ok(t>=0)}
  setValueAtTime(x,t){
    assert.ok(Number.isFinite(x)&&t>=0)
    this.value=x
  }
  linearRampToValueAtTime(x,t){this.setValueAtTime(x,t)}
  exponentialRampToValueAtTime(x,t){assert.ok(x>0);this.setValueAtTime(x,t)}
  setTargetAtTime(x,t,c){assert.ok(c>0);this.setValueAtTime(x,t)}
}
class Node {
  gain=new Param()
  pan=new Param()
  frequency=new Param()
  Q=new Param()
  delayTime=new Param()
  destinations=[]
  constructor(ctx){this.ctx=ctx}
  connect(node){this.destinations.push(node);return node}
  disconnect(dest){this.destinations=this.destinations.filter(q=>dest&&q!==dest)}
  start(when){
    this.when=when
    this.ctx.live.add(this)
    this.ctx.starts.push([when,this.frequency.value])
  }
  stop(when){
    this.end=when
    if(when==null)this.ctx.live.delete(this)
  }
}
class Clock {
  constructor(){Clock.instance=this;Clock.total++}
  static total=0
  currentTime=0
  sampleRate=8000
  state='suspended'
  destination={}
  live=new Set()
  starts=[]
  gains=[]
  createGain(){const gain=new Node(this);this.gains.push(gain);return gain}
  createBiquadFilter(){return new Node(this)}
  createStereoPanner(){return new Node(this)}
  createDelay(){return new Node(this)}
  createOscillator(){return new Node(this)}
  createBufferSource(){return new Node(this)}
  createBuffer(n,length){return {getChannelData:()=>new Float32Array(length)}}
  async resume(){await Promise.resolve();this.state='running'}
  async suspend(){await Promise.resolve();this.state='suspended'}
  advance(dt) {
    if(this.state!=='running')return
    this.currentTime+=dt
    for(const node of this.live)if(node.end<this.currentTime){
      node.onended?.()
      this.live.delete(node)
      assert.equal(node.destinations.length,0)
    }
  }
}

test('默认无音频上下文，暂停冻结，跳转不补声，连续交叉开关后无活动音源',async t=>{
  const previous=globalThis.AudioContext
  globalThis.AudioContext=Clock
  t.after(()=>{if(previous)globalThis.AudioContext=previous;else delete globalThis.AudioContext})
  const before=Clock.total, a=musicBox(), story=makeStory({seed:7})
  const {s}=story
  a.update(s)
  assert.equal(a.enabled,true)
  assert.equal(a.status,'waiting')
  assert.equal(a.state,'off')
  assert.equal(Clock.total,before)
  await a.set(false)
  assert.equal(a.state,'off')
  assert.equal(a.voices,0)
  await a.set(true)
  const clock=Clock.instance
  const sample=dt=>{clock.advance(dt);story.tick(dt);a.update(s)}
  story.start()
  let peak=0
  for(let i=0;i<playSeconds('story',80)*30;i++){
    sample(1/30)
    peak=Math.max(peak,a.voices)
    assert.equal(a.voices,clock.live.size)
  }
  assert.ok(peak<95)
  story.start()
  sample(.1)
  await a.pause(true)
  const frozen=clock.currentTime
  clock.advance(8)
  assert.equal(frozen,clock.currentTime)
  story.seek(74.265)
  a.seek()
  assert.equal(a.voices,0)
  await a.pause(false)
  sample(.05)
  // 预排 0.527 实际秒，只含第一下拍手、落雪、钢琴及环境风。
  assert.equal(a.voices,2+2+5+1)
  for(const source of clock.live)assert.ok(source.when>=clock.currentTime)
  const started=(beat,count,delay=0)=>assert.equal([...clock.live].filter(n=>
    Math.abs(n.when-clock.currentTime-playSeconds('story',beat-s.t)-delay)<1e-6).length,count)
  started(74.382,1)
  started(74.382,1,.009)
  started(74.485,1)
  started(74.485,1,.036)
  started(74+2/3,5)
  started(74.777,0)
  sample(.15)
  started(74.777,1)
  started(74.777,1,.009)
  for(let i=0;i<22;i++){
    story.enter('wish')
    sample(.038)
  }
  assert.ok(a.voices<66)
  await a.set(false)
  assert.equal(a.voices,0)
  await Promise.all(Array.from({length:26},(_,i)=>a.set(i%2===0)))
  assert.equal(a.enabled,false)
  assert.equal(a.state,'suspended')
  assert.equal(a.voices,0)
  assert.equal(clock.live.size,0)
})

function withClock(t,ClockClass){
  const saved=globalThis.AudioContext
  globalThis.AudioContext=ClockClass
  t.after(()=>{if(saved)globalThis.AudioContext=saved;else delete globalThis.AudioContext})
}

test('首次打开系统设备与首块音频之间仍保留开头姿态，开场、压雪和星愿不丢首音',async t=>{
  let wall=0
  t.mock.method(performance,'now',()=>wall)
  class ColdClock extends Clock {
    constructor(){super();wall+=259}
  }
  withClock(t,ColdClock)
  for(const hz of [30,60,120])for(const mode of ['story','gift','wish','character']){
    const audio=musicBox(),story=makeStory({seed:7,fixed:{green:'train'}})
    const {s}=story
    audio.update(s)
    if(mode==='gift')story.open('green')
    if(mode==='story')story.start()
    if(mode==='wish')story.enter('wish')
    if(mode==='character')story.character('rabbit')
    await audio.set(true)
    const clock=Clock.instance
    const tick=dt=>{story.tick(audio.sceneStep(dt));audio.update(s)}
    const edges=()=>clock.starts.filter(([,f])=>f===174*.84)
    // 第一张绘制可能拿到构造前的时间戳。其后是设备阻塞过的长帧和约两百毫秒的空时钟。
    tick(1/hz)
    tick(.259)
    for(let n=0;n<.2*hz;n++)tick(1/hz)
    assert.equal(s.t,0)
    if(mode==='gift')assert.equal(s.gift.age,0)
    if(mode==='story')assert.equal(clock.starts.filter(([at])=>at===.009).length,6)
    const firstBlock=128/48000
    clock.advance(firstBlock)
    tick(1/hz)
    for(let n=0;n<hz;n++){clock.advance(1/hz);tick(1/hz)}
    assert.ok(Math.abs(playSeconds(mode,s.t)-clock.currentTime)<1e-7)
    if(mode==='gift'){
      assert.equal(edges().length,1)
      assert.ok(Math.abs(edges()[0][0]-playSeconds(mode,.072))<1e-7)
    }
    assert.equal(audio.sceneStep(.71),.71)
    await audio.set(false)
    assert.equal(clock.live.size,0)
  }
})

test('设备起动只校准一次，复位、换景、暂停、失败重试和迟到的设备都不挪走之后的时间',async t=>{
  let wall=0,deny=false
  t.mock.method(performance,'now',()=>wall)
  class ColdClock extends Clock{
    constructor(){super();wall+=215}
    resume(){return deny?Promise.reject(new Error('本轮拒绝')):super.resume()}
  }
  withClock(t,ColdClock)
  for(const kind of ['复位','先按画布','跳过','手动静音','暂停','拒绝','超时','途中开启']){
    const story=makeStory({seed:7,fixed:{green:'train'}}),audio=musicBox(),{s}=story
    audio.update(s)
    if(kind==='复位')story.enter('return')
    else if(kind!=='先按画布')story.open('green')
    if(kind==='途中开启')story.tick(1)
    deny=kind==='拒绝'
    await audio.set(true)
    const clock=Clock.instance
    if(kind==='复位'){
      assert.equal(audio.sceneStep(.015),0)
      assert.ok(Math.abs(audio.sceneStep(.22)-.02)<1e-7)
    }
    if(kind==='先按画布'){
      assert.ok(Math.abs(audio.sceneStep(.225)-.01)<1e-7)
      story.open('green')
      assert.equal(audio.sceneStep(.04),0)
      clock.advance(.006)
      assert.equal(audio.sceneStep(.016),.006)
    }
    if(kind==='手动静音')await audio.set(false)
    if(kind==='跳过')story.close()
    if(kind==='暂停'){await audio.pause(true);await audio.pause(false)}
    if(kind==='拒绝'){
      assert.equal(audio.status,'blocked')
      story.tick(audio.sceneStep(.41))
      deny=false
      await audio.set(true)
      assert.equal(clock.starts.filter(([,f])=>f===174*.84).length,0)
    }
    if(kind==='超时'){
      for(let i=0;i<90;i++){story.tick(audio.sceneStep(1/60));audio.update(s)}
      assert.ok(s.gift.age>.46)
      assert.equal(clock.live.size,0)
      clock.advance(.018)
      audio.update(s)
      assert.equal(clock.starts.filter(([,f])=>f===174*.84).length,0)
      assert.ok(clock.live.size>0)
    }
    assert.equal(audio.sceneStep(.213),.213,kind)
    await audio.set(false)
  }
})

test('发车首条轨缝读取刚锁定的上弦与扳杆，不沿用上一趟的车速',async t=>{
  withClock(t,Clock)
  const starts=[1/30,1/60,1/120,.215,.412].flatMap(t=>[[t,false],[t,true]])
  const routes=[[false,false],[false,true],[true,false],[true,true]]
  for(const [start,restore] of starts)for(const reduced of [false,true])for(const [fast,pause] of routes){
    const story=makeStory({seed:7,fixed:{green:'train'}}),audio=musicBox()
    const {s}=story
    s.reduced=reduced
    audio.update(s)
    await audio.set(true)
    const clock=Clock.instance
    story.open('green')
    story.tick(12)
    const g=s.gift
    Object.assign(g.state,{fast:!fast,pause:!pause,turns:Number(fast),wait:pause})
    assert.ok(story.operate('engine'))
    const tick=dt=>{clock.advance(dt);story.tick(dt);audio.update(s)}
    // 本次手势恢复授权时，音频上下文可能在首次绘制前先按零时刻接入。
    if(restore){
      audio.seek()
      audio.update(s)
    }
    tick(start)
    // 模拟本帧先更新声音、再由火车机构锁定转速和停车指令的顺序。
    const rail=()=>clock.starts.filter(([,hz])=>hz===1841)
    assert.equal(rail().length,0)
    Object.assign(g.state,{fast,pause,turns:0,wait:false})
    const dt=start>.1?1/60:start
    const frames=Math.max(1,Math.ceil((.245-start)/dt))
    for(let i=0;i<frames;i++)tick(dt)
    const [first]=times(scoring('train','engine',{fast,pause},reduced),'rail')
    assert.equal(rail().length,1)
    assert.ok(Math.abs(rail()[0][0]-playSeconds('gift',first))<1e-7)
    await audio.set(false)
  }
})

test('首帧越过盒底低点只响一次，快速退出、过期、定位和授权失败不补响',async t=>{
  let deny
  class GestureClock extends Clock{
    resume(){
      if(!deny)return super.resume()
      deny=false
      return Promise.reject(new Error('拒绝首次授权'))
    }
  }
  withClock(t,GestureClock)
  for(const kind of ['首帧','首个手势','临界内','过期','中止','定位','拒绝后重试']){
    const story=makeStory({seed:7,fixed:{green:'train'}}),audio=musicBox()
    const {s}=story
    audio.update(s)
    if(kind==='首个手势')story.open('green')
    deny=kind==='拒绝后重试'
    await audio.set(true)
    const clock=Clock.instance
    // 雪地闷响的最终滑音，按每次创建的声源计数，立即释放也不会漏记。
    const impacts=()=>clock.starts.filter(([,hz])=>hz===174*.84).map(([at])=>at)
    assert.deepEqual(impacts(),[])
    story.open('green')
    story.open('green')
    if(kind==='中止')story.close()
    if(kind==='定位')audio.seek()
    const delay=kind==='过期'?.075:kind==='临界内'?.073:.012
    const dt=playSeconds('gift',.072)+delay
    clock.advance(dt)
    story.tick(dt)
    audio.update(s)
    if(kind==='拒绝后重试'){
      assert.equal(audio.status,'blocked')
      await audio.set(true)
    }
    for(let n=0;n<5;n++)audio.update(s)
    assert.deepEqual(impacts(),['首帧','首个手势','临界内'].includes(kind)?[dt]:[],kind)
    await audio.set(false)
    assert.equal(clock.live.size,0)
  }
})

test('新上下文的音频时钟刚起动时，只先排压雪，木纹摩擦跟随下一批画面',async t=>{
  withClock(t,Clock)
  const story=makeStory({seed:7,fixed:{red:'letter'}}),audio=musicBox()
  const {s}=story
  audio.update(s)
  story.open('red')
  await audio.set(true)
  const clock=Clock.instance
  const grain=()=>clock.starts.filter(([,hz])=>hz===294)
  // 重放一次实测冷启动，首帧到第二帧间音频仅推进 20 毫秒。
  story.tick(.057)
  audio.update(s)
  assert.equal(clock.starts.filter(([,hz])=>hz===174*.84).length,1)
  assert.equal(grain().length,0)
  clock.advance(.02)
  story.tick(.11)
  audio.update(s)
  assert.equal(grain().length,0)
  clock.advance(.08)
  story.tick(.08)
  audio.update(s)
  assert.equal(grain().length,1)
  const at=clock.currentTime+playSeconds('gift',.291-s.gift.age)+.023
  assert.ok(Math.abs(grain()[0][0]-at)<1e-7)
  await audio.set(false)
})

test('首块音频迟到时，雪兔扬雪声仍跟随起跳帧',async t=>{
  withClock(t,Clock)
  const story=makeStory({seed:7}),audio=musicBox()
  const {s}=story
  audio.update(s)
  await audio.set(true)
  story.character('rabbit')
  const clock=Clock.instance
  const [at,voice]=soundCues(s)[0]
  assert.equal(voice,'powder')
  const base=clock.starts.length
  // 浏览器实测曾从 0.127 跳到 0.427 原片秒，第九帧的音频时钟仍是 0。
  for(const pos of [.12664,.42664,.44,.45336,.46688,at-.031]){
    story.tick(playSeconds('character',pos-s.t))
    audio.update(s)
    assert.equal(clock.starts.length,base)
  }
  story.tick(playSeconds('character',at-s.t))
  audio.update(s)
  assert.equal(clock.starts.length,base+2)
  assert.equal(clock.starts[base][0],.009)
  clock.advance(.021)
  story.tick(.021)
  audio.update(s)
  assert.equal(clock.starts.length,base+2)
  await audio.set(false)
})

test('开启意愿不申请授权，首次静音后重播与后台切换始终不创建音频上下文',async t=>{
  withClock(t,Clock)
  const before=Clock.total, audio=musicBox(),story=makeStory({seed:7})
  const {s}=story
  await audio.set(true,false)
  assert.equal(audio.state,'off')
  await audio.set(false)
  for(let i=0;i<3;i++){
    story.start()
    story.tick(3.5)
    audio.update(s)
    await audio.pause(true)
    await audio.pause(false)
    story.endStory()
    story.open('green')
    story.tick(.57)
    audio.update(s)
    story.free()
  }
  assert.equal(audio.status,'muted')
  assert.equal(audio.voices,0)
  assert.equal(Clock.total,before)
  await audio.set(true)
  const clock=Clock.instance
  assert.equal(Clock.total,before+1)
  assert.equal(clock.gains[0].gain.value,.33)
  const parts=clock.live.size
  for(let i=0;i<23;i++)await audio.set(true)
  assert.equal(audio.voices,parts)
  assert.equal([...clock.live].filter(s=>s.loop).length,1)
  assert.equal(Clock.total,before+1)
  await audio.set(false)
  assert.equal(clock.gains[0].gain.value,0)
})

test('首次按播放只排主片的首个音，推起增益后保留拨片瞬态',async t=>{
  withClock(t,Clock)
  const audio=musicBox(),story=makeStory({seed:7})
  audio.update(story.s)
  story.start()
  await audio.set(true)
  const clock=Clock.instance
  const onset=[...clock.live].filter(source=>!source.loop)
  assert.equal(onset.length,6)
  assert.ok(onset.every(source=>source.when===.009))
  assert.equal(audio.status,'playing')
  await audio.pause(true)
  assert.equal(audio.status,'paused')
  await audio.pause(false)
  assert.deepEqual([...clock.live].filter(source=>!source.loop),onset)
  await audio.set(false)
})

test('允许下次手势重试创建失败、拒绝、仍暂停或不结算的恢复，只排当前时间后的音',async t=>{
  const before=Clock.total
  let creations=0,calls=0
  class BlockedClock extends Clock{
    constructor(){
      if(!creations++)throw new Error('首次不允许创建')
      super()
    }
    resume(){
      calls++
      if(calls===1)return Promise.reject(new Error('模拟用户代理拒绝'))
      if(calls===2)return Promise.resolve()
      if(calls===3)return new Promise(()=>{})
      return super.resume()
    }
  }
  withClock(t,BlockedClock)
  const audio=musicBox(),story=makeStory({seed:7})
  story.start()
  for(let i=0;i<3;i++){
    story.tick(.51)
    audio.update(story.s)
    await audio.set(true)
    assert.equal(audio.enabled,true)
    assert.equal(audio.status,'blocked')
    assert.equal(audio.voices,0)
  }
  const stalled=audio.set(true)
  assert.equal(calls,3)
  story.seek(74.252)
  audio.update(story.s)
  const retry=audio.set(true)
  assert.equal(calls,4)
  await Promise.all([stalled,retry])
  assert.equal(Clock.total,before+1)
  assert.equal(audio.status,'playing')
  const clock=Clock.instance
  // 112 秒版本里下一组钢琴音尚未进入预排窗口，仅有两次拟音和风声。
  assert.equal(audio.voices,5)
  assert.ok(playSeconds('story',74+2/3-story.s.t)>.527)
  assert.ok([...clock.live].filter(n=>!n.loop).every(n=>n.when>.16))
  await audio.set(false)
})

test('晚到的播放许可不能让已静音的上下文继续运行',async t=>{
  let allow
  class SlowClock extends Clock{
    resume(){return new Promise(resolve=>{allow=()=>{this.state='running';resolve()}})}
  }
  withClock(t,SlowClock)
  const audio=musicBox()
  const pending=audio.set(true)
  await audio.set(false)
  await pending
  allow()
  await new Promise(resolve=>setImmediate(resolve))
  assert.equal(audio.status,'muted')
  assert.equal(audio.state,'suspended')
  assert.equal(Clock.instance.starts.length,0)
  assert.equal(audio.voices,0)
})

test('暂停后恢复被拒绝或挂起，画面继续时放掉旧拍，重试从当前时间接入',async t=>{
  withClock(t,Clock)
  for(const blocked of ['reject','pending']){
    const audio=musicBox(),story=makeStory({seed:7})
    story.start()
    audio.update(story.s)
    await audio.set(true)
    const clock=Clock.instance, first=[...clock.live]
    assert.equal(first.length,7)
    await audio.pause(true)
    clock.resume=()=>blocked==='reject'?Promise.reject(new Error('恢复未获许可')):new Promise(()=>{})
    const waiting=audio.pause(false)
    if(blocked==='reject')await waiting
    story.tick(1.37)
    audio.update(story.s)
    assert.equal(audio.status,'blocked')
    assert.equal(audio.voices,0)
    assert.equal(clock.live.size,0)
    assert.equal(clock.gains[0].gain.value,0)
    delete clock.resume
    await Promise.all([waiting,audio.set(true)])
    assert.equal(audio.status,'playing')
    assert.ok([...clock.live].every(node=>!first.includes(node)))
    assert.equal([...clock.live].filter(node=>node.loop).length,1)
    await audio.set(false)
  }
})
