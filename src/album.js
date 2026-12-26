import { makeStory, storyDuration } from './story.js'
import { playSeconds, sampleSeconds } from './beats.js'
import { slots, slotNames } from './selection.js'
import { settings } from './settings.js'
import { musicBox } from './music.js'

// 图册使用本项目审片机位输出的静帧。只在此模式下加载，不要求 WebGL 或网络。
const stills=import.meta.glob('./stills/*.webp',{eager:true,query:'?url',import:'default'})
const chapters=[
  [0,'tree'],[2,'window','home'],[6,'seed'],[13,'fir'],[24,'rabbit','rabbit'],
  [30,'squirrel','squirrel'],[38,'star','robin'],[42,'window','home'],[49,'star','wish'],
  [55,'deer','deer'],[63,'santa'],[72,'tree','finale'],
]
const names={camera:'即时成像相机',cleats:'足球鞋',letter:'小屋回信',musicBox:'八音盒',whale:'蓝鲸潮汐台',train:'蒸汽小火车'}
const clock=t=>[Math.floor(t/60),Math.floor(t%60)].map(n=>String(n).padStart(2,'0')).join(':')

export function openAlbum(canvas){
  const get=id=>document.getElementById(id)
  const story=makeStory(),{s}=story,audio=musicBox()
  const {captions}=settings
  const play=get('play'),pause=get('pause'),seek=get('seek'),back=get('back')
  const length=playSeconds('story',storyDuration)
  const page=document.createElement('section')
  page.id='pages'
  page.setAttribute('aria-label','星落圣诞夜离线图册')
  page.innerHTML='<div class="pictures"></div><div class="snowfall"></div><button id="retry" type="button">图册模式 · 重试三维</button><div id="verse" role="status"></div><div id="boxes"></div>'
  canvas.replaceWith(page)
  get('choices').hidden=get('reset').hidden=true
  play.querySelector('small').textContent=clock(length)
  get('player').querySelector('small').textContent='/ '+clock(length)
  seek.max=String(length)
  const pictures=page.querySelector('.pictures')
  const verse=get('verse')
  let lastImage='',last=0,hidden=false,minimized=false
  function show(id,text=''){
    if(lastImage!==id){
      lastImage=id
      const picture=new Image()
      picture.alt=names[id]??'雪夜故事'
      picture.onload=()=>{
        if(id!==lastImage)return
        const old=pictures.lastElementChild
        pictures.append(picture)
        if(old)setTimeout(()=>old.remove(),1050)
      }
      picture.onerror=()=>{verse.textContent='无法读取图册画面，请检查离线资源是否完整。'}
      picture.src=stills['./stills/'+id+'.webp']
    }
    if(verse.textContent!==text){
      verse.textContent=text
      verse.scrollTop=0
    }
  }
  function sync(){
    const playing=s.mode==='story',free=s.mode==='free'
    play.hidden=get('boxes').hidden=!free
    get('player').hidden=!playing
    back.hidden=free||playing
    play.querySelector('span').textContent=s.watched?'再看一次':'播放图册'
    play.setAttribute('aria-label',play.querySelector('span').textContent)
    pause.setAttribute('aria-label',s.paused?'继续':'暂停')
    pause.title=pause.getAttribute('aria-label')
    pause.querySelectorAll('path').forEach((node,i)=>node.toggleAttribute('hidden',i!==Number(s.paused)))
    const music=get('music')
    music.setAttribute('aria-pressed',String(audio.enabled))
    music.title=audio.enabled?'关闭全部声音':'开启全部声音'
    music.setAttribute('aria-label',music.title)
    get('sound-off').toggleAttribute('hidden',audio.enabled)
    get('sound-wait').toggleAttribute('hidden',!audio.enabled||audio.status!=='waiting')
    get('sound-retry').toggleAttribute('hidden',audio.status!=='blocked')
    if(free){
      show(s.round.ended?'ending':'tree',s.round.ended?captions.welcome:'')
      for(const button of get('boxes').children){
        const box=s.round.boxes[button.value]
        button.textContent=box.done?names[box.id]:slotNames[box.slot]
      }
    }else if(playing){
      const elapsed=playSeconds('story',s.t)
      get('time').textContent=clock(elapsed)
      seek.value=String(elapsed)
      seek.style.setProperty('--progress',elapsed/length*100+'%')
      let index=chapters.length-1
      while(index>0&&chapters[index][0]>s.t)index--
      const [,id,key]=chapters[index]
      show(id,captions[key])
    }else if(s.gift){
      const {id}=s.gift
      show(id,id==='letter'?captions.letter.join('\n'):captions[id])
    }
  }
  function leave(){
    if(s.mode==='story')story.endStory(true)
    else{
      story.free()
      s.round.takeEnding()
    }
    audio.pause(false)
    sync()
  }
  function toggle(){
    s.paused=!s.paused
    audio.pause(s.paused)
    last=0
    sync()
  }
  for(const slot of slots){
    const button=document.createElement('button')
    button.value=slot
    button.onclick=()=>{
      story.open(slot)
      s.round.finish(slot)
      audio.chime()
      sync()
      back.focus({preventScroll:true})
    }
    get('boxes').append(button)
  }
  get('retry').onclick=()=>{location.hash='';location.reload()}
  play.onclick=get('restart').onclick=()=>{story.start();last=0;audio.pause(false);sync()}
  get('skip').onclick=back.onclick=leave
  pause.onclick=toggle
  seek.oninput=()=>{story.seek(sampleSeconds('story',seek.valueAsNumber));audio.seek();sync()}
  get('music').onclick=()=>{audio.set(!audio.enabled)?.then(sync);sync()}
  window.addEventListener('click',event=>{
    if(event.isTrusted&&event.target!==get('music')&&audio.enabled&&!s.paused&&audio.status!=='playing')
      audio.set(true)?.then(sync)
  })
  const full=get('fullscreen')
  full.onclick=()=>{
    if(window.desktop)window.desktop.toggle()
    else if(document.fullscreenElement)document.exitFullscreen()
    else document.documentElement.requestFullscreen?.()
  }
  function fullscreen(active){
    full.title=active?'退出全屏':'进入全屏'
    full.setAttribute('aria-label',full.title)
    full.querySelectorAll('path').forEach((p,i)=>p.toggleAttribute('hidden',i!==Number(active)))
  }
  document.addEventListener('fullscreenchange',()=>fullscreen(!!document.fullscreenElement))
  window.desktop?.onFullscreen(fullscreen)
  window.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&s.mode!=='free')leave()
    if(event.code==='Space'&&s.mode==='story'&&!event.target.closest('button')){
      event.preventDefault()
      if(!event.repeat)toggle()
    }
  })
  function suspend(){
    hidden=document.hidden||minimized
    last=0
    audio.pause(hidden||s.paused)
  }
  window.desktop?.onMinimize(value=>{minimized=value;suspend()})
  document.addEventListener('visibilitychange',suspend)
  function tick(){
    if(hidden||s.paused)return
    const now=performance.now()
    const playing=s.mode==='story'
    story.tick(last?(now-last)/1000:0)
    last=now
    // 图册只播放主片和环境声，礼物不播放三维机构的定时拟音。
    audio.update(s.gift?{...s,mode:'free',gift:null}:s)
    if(playing)sync()
  }
  sync()
  document.body.classList.add('ready','album')
  suspend()
  setInterval(tick,100)
  window.desktop?.ready()
}
