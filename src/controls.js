import { clamp, smooth } from './shared.js'
import { settings } from './settings.js'
import { projector } from './picking.js'
import { musicBox } from './music.js'

const byId=id=>document.getElementById(id)

export function controls(canvas,rig,tree,plan,ornaments) {
  const picker=projector(rig.camera,plan,tree,ornaments)
  const audio=musicBox()
  const hint=byId('hint'), caption=byId('caption')
  const music=byId('music'),fullscreen=byId('fullscreen'),icons=byId('controls')
  let time=0, lastAction=0, nextOrbit=5, wishAt=-100, homeAt=-100
  let selected=null, hover=null, chimed=false, macroLight=0
  const tracks=new Map()
  let dragged=false, velocityX=0,velocityY=0,lastMove=0
  const captionCopy=settings.captions

  function interact() {
    lastAction=time
    nextOrbit=time+8
    hint.classList.remove('show')
  }
  function show(text) {
    if(text&&caption.textContent!==text)caption.textContent=text
    caption.classList.toggle('show',!!text)
  }
  function placeCaption(text,item) {
    show(text)
    if(!text)return
    const w=caption.offsetWidth,h=caption.offsetHeight
    const panel=icons.getBoundingClientRect()
    const pad=Math.min(28,innerWidth*.052)
    let x=(innerWidth-w)/2, y=innerHeight-h-Math.max(21,innerHeight*.032)
    if(item===0) {
      const anchor=picker.target(0)
      y=anchor.y+anchor.radius+Math.min(64,innerHeight*.084)
    }else if(item!==null){
      const q=picker.target(item)
      const gap=Math.max(14,innerWidth*.013)
      x=q.x+q.radius+gap
      y=q.y-h/2
      if(x+w>innerWidth-pad)x=q.x-q.radius-gap-w
      if(x<pad||innerWidth<700) {
        x=q.x-w/2
        y=q.y+q.radius+gap
        if(y+h>panel.top-4)y=q.y-q.radius-gap-h
      }
    }
    x=clamp(x,pad,innerWidth-w-pad)
    let floor=innerHeight-pad-h
    if(x+w>panel.left-12) floor=Math.min(floor,panel.top-h-9)
    caption.style.left=`${Math.round(x)}px`
    caption.style.top=`${Math.round(clamp(y,pad,floor))}px`
  }
  function endWish() {
    wishAt=-100
    chimed=false
    audio.stopChime()
    show(null)
  }
  function clear() {
    if(selected===0||rig.focused)rig.leave(time)
    selected=null
    homeAt=-100
    endWish()
    interact()
  }
  function reset() {
    selected=null
    homeAt=-100
    endWish()
    rig.reset(time)
    interact()
  }
  function select(item) {
    if(item===null){clear();return}
    interact()
    endWish()
    if(item==='star') {
      if(rig.focused)rig.leave(time)
      wishAt=time
      selected=null
      homeAt=-100
      return
    }
    const ornament=ornaments.special[item]
    ornament.since=time
    if(item===0){
      homeAt=time
      rig.focus(ornament.item.point,time)
    } else {
      if(rig.focused)rig.leave(time)
      homeAt=-100
    }
    selected=item
  }

  function label(button,text) {
    button.setAttribute('aria-label',text)
    button.title=text
  }
  async function toggleMusic() {
    interact()
    const value=!audio.enabled
    await audio.set(value)
    if(audio.enabled!==value)return
    label(music,value?'关闭音乐':'开启音乐')
    music.setAttribute('aria-pressed',String(value))
  }
  async function toggleFullscreen() {
    interact()
    if (window.desktop) {
      window.desktop.toggle()
    } else if(document.fullscreenElement) {
      await document.exitFullscreen()
    } else if(document.webkitFullscreenElement) {
      await document.webkitExitFullscreen()
    } else if (document.documentElement.requestFullscreen) {
      await document.documentElement.requestFullscreen()
    } else {
      document.documentElement.webkitRequestFullscreen?.()
    }
  }
  function fullscreenUI(active) {
    const [open,close]=fullscreen.querySelectorAll('path')
    open.toggleAttribute('hidden',active)
    close.toggleAttribute('hidden',!active)
    label(fullscreen,active?'退出全屏':'进入全屏')
  }
  document.addEventListener('fullscreenchange',()=>fullscreenUI(!!document.fullscreenElement))
  document.addEventListener('webkitfullscreenchange',()=>fullscreenUI(!!document.webkitFullscreenElement))
  window.desktop?.onFullscreen(fullscreenUI)
  music.addEventListener('click',toggleMusic)
  byId('reset').addEventListener('click',reset)
  fullscreen.addEventListener('click',toggleFullscreen)
  if(settings.music.enabled) {
    document.addEventListener('pointerdown',event=>{
      if(!audio.enabled&&!music.contains(event.target))toggleMusic()
    },{once:true})
  }

  const separation=()=>{
    const [a,b]=tracks.values()
    return Math.max(4,Math.hypot(a.x-b.x,a.y-b.y))
  }
  canvas.addEventListener('pointerdown',event=>{
    if(event.button!==0||tracks.size>=2)return
    interact()
    canvas.setPointerCapture(event.pointerId)
    const {clientX:x,clientY:y}=event
    tracks.set(event.pointerId,{x,y,x0:x,y0:y})
    dragged=tracks.size>1
    velocityX=velocityY=0
    lastMove=event.timeStamp
    hover=null
  })
  canvas.addEventListener('pointermove',event=>{
    const {clientX:x,clientY:y}=event
    const point=tracks.get(event.pointerId)
    if(!point){
      if(event.pointerType==='touch')return
      hover=picker.pick(x,y,false)
      canvas.style.cursor=hover===null?'grab':'pointer'
      return
    }
    interact()
    if(!dragged&&Math.hypot(x-point.x0,y-point.y0)<(event.pointerType==='touch'?9:5))return
    dragged=true
    canvas.style.cursor='grabbing'
    if(tracks.size===2) {
      const prev=separation()
      point.x=x
      point.y=y
      const [a,b]=tracks.values()
      rig.zoom(prev/separation(),(a.y+b.y)*.5/innerHeight)
    } else {
      const sensitivity=3.9/Math.min(innerWidth,innerHeight)
      const dx=(point.x-x)*sensitivity
      const dy=(y-point.y)*sensitivity*.58
      rig.drag(dx,dy)
      const seconds=clamp((event.timeStamp-lastMove)/1000,.008,.09)
      velocityX=.41*velocityX+.59*dx/seconds
      velocityY=.41*velocityY+.59*dy/seconds
      point.x=x
      point.y=y
    }
    lastMove=event.timeStamp
  })
  function pointerEnd(event) {
    const p=tracks.get(event.pointerId)
    if(!p)return
    tracks.delete(event.pointerId)
    const {clientX:x,clientY:y}=event
    if(!tracks.size&&event.type==='pointerup') {
      const touch=event.pointerType==='touch'
      if(!dragged&&Math.hypot(x-p.x0,y-p.y0)<(touch?9:5)){
        select(picker.pick(x,y,touch))
      }else if(event.timeStamp-lastMove<85){
        rig.release(velocityX,velocityY)
      }
    }
    canvas.style.cursor='grab'
    interact()
  }
  for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,pointerEnd)
  canvas.addEventListener('pointerleave',()=>{hover=null})
  canvas.addEventListener('wheel',event=>{
    event.preventDefault()
    interact()
    const unit=event.deltaMode===1?18:event.deltaMode===2?innerHeight:1
    rig.zoom(Math.exp(clamp(event.deltaY*unit*.00115,-.41,.41)),event.clientY/innerHeight)
  },{passive:false})
  window.addEventListener('keydown',e=>{
    if(e.key==='Escape'){
      if(selected!==null||rig.focused||time-wishAt<9.06) {
        e.preventDefault()
        clear()
      } else if(window.desktop?.isFullscreen())toggleFullscreen()
      return
    }
    if(e.key==='F11') {
      e.preventDefault()
      toggleFullscreen()
      return
    }
    if(e.target.closest('button')||e.ctrlKey||e.metaKey||e.altKey)return
    const bindings={
      ArrowLeft:()=>rig.drag(-.074,0), ArrowRight:()=>rig.drag(.074,0),
      ArrowUp:()=>rig.drag(0,.043), ArrowDown:()=>rig.drag(0,-.043),
      '+':()=>rig.zoom(.864), '=':()=>rig.zoom(.864), '-':()=>rig.zoom(1.158),
      Home:reset, Enter:()=>select('star'),
    }
    if(bindings[e.key]){
      e.preventDefault()
      interact()
      bindings[e.key]()
    }
  })

  function update(now,dt) {
    time=now
    const elapsed=time-wishAt
    const wish=elapsed>=0&&elapsed<6?elapsed:-1
    const reduced=rig.reducedMotion
    if(time>=4) hint.classList.remove('show')
    icons.classList.toggle('idle',time-lastAction>4)
    audio.update()
    if(!chimed&&elapsed>=4.5&&elapsed<6){
      audio.chime()
      chimed=true
    }
    rig.update(dt,time,tracks.size===0&&time>=nextOrbit&&selected===null&&elapsed>9.)
    ornaments.update(time,hover,reduced)
    const age=time-homeAt
    macroLight=selected===0?smooth(.32,1.96,age):Math.max(0,macroLight-dt*1.46)
    if(elapsed>=5.2&&elapsed<9.03)placeCaption(captionCopy.wish,null)
    else if(selected===0&&(age>.91||reduced))placeCaption(captionCopy.home,0)
    else if(selected>0)placeCaption(captionCopy.ornaments[selected-1],selected)
    else show(null)
    return {wish,macroLight,reduced}
  }
  return {update,picker,audio,select,reset,clear,
    get selection(){return selected},
    get wishAt(){return wishAt},
  }
}
