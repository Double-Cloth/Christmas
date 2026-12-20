import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

// 直接使用离线页的播放器代码。这里只验证事件和时码，实际解码另用原影片实测。
const html=readFileSync(new URL('../docs/审片册.html',import.meta.url),'utf8')
const player=html.slice(html.indexOf('const by=id=>'),html.indexOf('const indexByThumb='))
function screening(withFrames) {
  const frames=new Map(),timers=new Map()
  let id=0
  function element(){
    return Object.assign(new EventTarget(),{
      children:[],append(...items){this.children.push(...items)},
      replaceChildren(...items){this.children=items},
      setAttribute(k,v){this[k]=v},removeAttribute(k){delete this[k]},getAttribute(k){return this[k]},
      getBoundingClientRect(){return {top:5}},
    })
  }
  const video=Object.assign(element(),{
    paused:true,currentTime:0,duration:72,readyState:4,playbackRate:1,
    emit(type){this.dispatchEvent(new Event(type))},
    play(){this.paused=false;this.emit('play');this.emit('playing');return Promise.resolve()},
    pause(){this.paused=true;this.emit('pause')},
  })
  if(withFrames){
    video.requestVideoFrameCallback=fn=>{frames.set(++id,fn);return id}
    video.cancelVideoFrameCallback=i=>frames.delete(i)
  }
  const dom={player:video,list:element(),chapters:element()}
  runInNewContext(player,{
    document:{getElementById:key=>dom[key],createElement:element},
    clips:['01','02','03','04'].map(n=>[n+' 影片.mp4']),
    setTimeout(fn){timers.set(++id,fn);return id},clearTimeout:i=>timers.delete(i),
  })
  return {video,frames,timers,film:i=>dom.list.children[i].onclick(),jump:i=>dom.chapters.children[i].onclick()}
}

test('两支合辑的每个子章节只播至本礼物片尾，原速、倍速和无逐帧接口均能重播本段',()=>{
  for(const withFrames of [true,false])for(const rate of [.5,1,2]){
    const {video,film,jump,timers,frames}=screening(withFrames)
    for(const [index,from,ends] of [
      [1,[0,8.94,20,30.94,40.2,50.54,61.2],[20,40.2,61.2,72]],
      [2,[0,9.74,23,33.14,47.2,57.74,71.2],[23,47.2,71.2,82]],
    ]){
      video.duration=ends.at(-1)
      video.currentTime=0
      film(index)
      for(const [i,start] of from.entries()){
        const end=ends[Math.floor(i/2)]
        jump(i)
        assert.equal(video.currentTime,start)
        video.playbackRate=rate
        video.emit('ratechange')
        assert.equal(timers.size,1)
        assert.equal(frames.size,Number(withFrames))
        video.currentTime=end-1/60
        if(withFrames)frames.values().next().value(0,{mediaTime:video.currentTime})
        else timers.values().next().value()
        assert.equal(video.paused,true)
        assert.ok(video.currentTime<end)
        assert.equal(timers.size+frames.size,0)
        video.play()
        assert.equal(video.currentTime,start)
      }
    }
  }
})

test('取消旧回调，限制本礼物的越界拖动，故事片与星愿片仍可独立连播',()=>{
  const {video,film,jump,timers,frames}=screening(true)
  film(1)
  jump(3)
  const old=frames.values().next().value
  jump(1)
  old(0,{mediaTime:40.19})
  assert.equal(video.paused,false)
  assert.equal(frames.size,1)
  video.currentTime=35
  video.emit('seeking')
  assert.equal(video.paused,true)
  assert.ok(video.currentTime<20&&video.currentTime>19.95)
  video.play()
  assert.equal(video.currentTime,8.94)
  jump(5)
  video.currentTime=30
  video.emit('seeking')
  assert.equal(video.currentTime,40.2)
  assert.equal(timers.size+frames.size,0)
  video.emit('seeked')
  assert.equal(frames.size,1)
  for(const i of [0,3]){
    film(i)
    jump(1)
    assert.equal(timers.size+frames.size,0)
    assert.ok(!video.src.includes('#t='))
    video.currentTime=i===0?76:15
    video.emit('timeupdate')
    assert.equal(video.paused,false)
  }
})
