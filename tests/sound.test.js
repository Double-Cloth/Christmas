import {test} from 'node:test'
import assert from 'node:assert/strict'
import {settled, wishBeat} from '../src/beats.js'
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

test('保留十六小节原八音盒，八十秒编曲从高音萌芽逐层进入，最后独奏',()=>{
  assert.equal(settings.music.enabled,false)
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
  constructor(){Clock.instance=this}
  currentTime=0
  sampleRate=8000
  state='suspended'
  destination={}
  live=new Set()
  starts=[]
  createGain(){return new Node(this)}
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
  const a=musicBox(), story=makeStory({seed:7})
  const {s}=story
  a.update(s)
  await a.set(false)
  assert.equal(a.state,'off')
  assert.equal(a.voices,0)
  await a.set(true)
  const clock=Clock.instance
  const sample=dt=>{clock.advance(dt);story.tick(dt);a.update(s)}
  story.start()
  let peak=0
  for(let i=0;i<100*30;i++){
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
  story.seek(74.212)
  a.seek()
  assert.equal(a.voices,0)
  await a.pause(false)
  sample(.05)
  // 原片 74.252 秒后预排 0.527 实际秒，只含第一下拍手、落雪、钢琴及环境风。
  assert.equal(a.voices,2+2+5+1)
  for(const source of clock.live)assert.ok(source.when>=clock.currentTime)
  const started=(beat,count,delay=0)=>assert.equal([...clock.live].filter(n=>
    Math.abs(n.when-clock.currentTime-(beat-s.t)/.8-delay)<1e-6).length,count)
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
