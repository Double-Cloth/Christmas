import { settings } from './settings.js'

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
const hz=key=>440*2**((key-69)/12)

export function musicBox() {
  let ctx, master, tune, bell, reflection, echoGain
  let next=0, index=0, enabled=false, paused=false, revision=0
  const sounding=new Map()

  function init() {
    ctx=new AudioContext()
    master=ctx.createGain()
    master.gain.value=settings.music.volume
    master.connect(ctx.destination)
    tune=ctx.createGain()
    tune.connect(master)
    bell=ctx.createGain()
    bell.connect(master)
    echoGain=ctx.createGain()
    echoGain.gain.value=.119
    echoGain.connect(master)
  }
  // 关闭时断开延迟线，重新开启后不再播放上一次留下的余音。
  function echo(on) {
    if(reflection){
      tune.disconnect(reflection)
      reflection.disconnect()
      reflection=null
    }
    if(on) {
      reflection=ctx.createDelay(.4)
      reflection.delayTime.value=.218
      tune.connect(reflection).connect(echoGain)
    }
  }
  function oscillator(bus,frequency,time,level,attack,hold,release,detune=0) {
    const voice=ctx.createOscillator()
    voice.frequency.value=frequency
    voice.detune.value=detune
    const env=ctx.createGain()
    const end=time+attack+hold+release
    env.gain.setValueAtTime(0,time)
    env.gain.linearRampToValueAtTime(level,time+attack)
    env.gain.setValueAtTime(level,time+attack+hold)
    env.gain.exponentialRampToValueAtTime(.00002,end)
    voice.connect(env).connect(bus)
    voice.start(time)
    voice.stop(end+.024)
    sounding.set(voice,{bus,env})
    voice.onended=()=>{
      voice.disconnect()
      env.disconnect()
      sounding.delete(voice)
    }
  }
  function struck(bus,hz,time,amp,tail) {
    oscillator(bus,hz,time,amp,.008,0,tail)
    oscillator(bus,hz*2.003,time,amp*.174,.004,0,tail*.52)
    oscillator(bus,hz*3.987,time,amp*.092,.004,0,tail*.26)
    oscillator(bus,hz*5.412,time,amp*.041,.003,0,.14)
    oscillator(bus,hz*.5,time,amp*.26,.024,0,tail*1.13)
  }
  function measure(time) {
    const [chord,...melody]=score[index]
    for(const key of chord) {
      oscillator(tune,hz(key),time,.019,.88,1.43,2.26,-5.1)
      oscillator(tune,hz(key),time,.016,.96,1.32,2.42,4.6)
      oscillator(tune,hz(key)*2,time,.0038,1.07,1.16,2.08)
    }
    for(const [offset,key] of melody) {
      const when=time+offset*beat
      struck(tune,hz(key),when,offset===0?.179:.128,offset===0?2.8:2.25)
    }
    index=(index+1)%score.length
  }
  function update() {
    if(!enabled||paused||ctx.state!=='running')return
    if(next<ctx.currentTime) next=ctx.currentTime+.045
    if(next<ctx.currentTime+.52) {
      measure(next)
      next+=beat*6
    }
  }
  function silence(bus) {
    for(const [voice,item] of sounding) {
      if(!bus||bus===item.bus){
        voice.onended=null
        voice.stop()
        voice.disconnect()
        item.env.disconnect()
        sounding.delete(voice)
      }
    }
  }
  async function set(value) {
    if(!ctx) init()
    if(enabled===value)return
    const attempt=++revision
    enabled=value
    echo(value)
    if(value) {
      next=ctx.currentTime+.051
      master.gain.value=settings.music.volume
      if(!paused)await ctx.resume()
      if(attempt===revision)update()
    } else {
      master.gain.value=0
      silence()
      await ctx.suspend()
    }
  }
  function chime() {
    if(!enabled||paused||ctx.state!=='running')return
    silence(bell)
    const t=ctx.currentTime
    struck(bell,hz(90),t,.096,2.65)
    struck(bell,hz(97),t+.085,.042,2.12)
  }
  function pause(hidden) {
    paused=hidden
    if(!ctx||!enabled)return
    if(hidden)ctx.suspend()
    else ctx.resume()
  }
  return {
    set,update,pause,chime,stopChime:()=>silence(bell),
    get enabled(){return enabled},
    get state(){return ctx?.state??'off'},
    get voices(){return sounding.size},
  }
}
