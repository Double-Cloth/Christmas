import { clamp, smooth } from './shared.js'
import { centerGift, takeGiftOrbit, updateGiftOrbit } from './camera.js'
import { projector } from './picking.js'
import { actorView, approachView, entryTime, storyEntry } from './cinematography.js'
import { stage } from './cast/staging.js'
import { musicBox } from './music.js'
import { actors, storyDuration } from './story.js'
import { playSeconds, sampleSeconds, untying } from './beats.js'
import { slots, slotNames, performances } from './selection.js'
import { titles } from './titles.js'

const byId=id=>document.getElementById(id)
const actorNames={rabbit:'雪兔',squirrel:'红松鼠',robin:'知更鸟',deer:'驯鹿',santa:'圣诞老人'}
const decoration={gold:'金球',polish:'亮金小球',red:'酒红球',ice:'冰晶',bow:'丝绒结'}
const clock=t=>[Math.floor(t/60),Math.floor(t%60)].map(q=>String(q).padStart(2,'0')).join(':')
const label=(button,text)=>{
  button.setAttribute('aria-label',text)
  button.title=text
}
function icon(button,second){
  const [one,two]=button.querySelectorAll('path')
  one.toggleAttribute('hidden',second)
  two.toggleAttribute('hidden',!second)
}

// 画质只跟随本次窗口里的按钮操作，切换场景和重播都沿用当前选择。
export function qualityControl(button,interact) {
  let low=false
  function sync(){
    button.setAttribute('aria-description',low?'当前为低画质，点击切换到高画质':'当前为高画质，点击切换到低画质')
    button.setAttribute('aria-pressed',String(low))
  }
  sync()
  button.hidden=false
  button.addEventListener('click',()=>{
    interact()
    low=!low
    sync()
  })
  return ()=>low?.5:1
}

export function controls(canvas,rig,tree,plan,ornaments,cast,gifts,contents,house,story,review) {
  const picker=projector(rig.camera,plan,tree,ornaments,cast,gifts,contents,house,story)
  const audio=musicBox(),words=titles(rig,picker,contents)
  const {s}=story
  const hint=byId('hint'),music=byId('music'),fullscreen=byId('fullscreen'),icons=byId('controls')
  const play=byId('play'),player=byId('player'),seek=byId('seek'),pause=byId('pause')
  const length=playSeconds('story',storyDuration),total=clock(length)
  const spoken=Math.floor(length/60)+'分'+Math.round(length%60)+'秒'
  play.querySelector('small').textContent=total
  player.querySelector('small').textContent='/ '+total
  seek.max=String(length)
  const back=byId('back'),objects=byId('objects'),choices=byId('choices')
  const choiceLabel=choices.querySelector('label'),choiceName=choiceLabel.textContent
  let idle=0,nextOrbit=5,selected=null,hover=null,blink=null,feedback=null
  let hidden=false,manual=false,enterView=null,previousSeed=null,resetAfter=false
  let retreat=null,frontSeat=false
  let approach=null,retarget=false
  let lastWidth=0,lastHeight=0
  let model='',tabOrder=[],lastSecond=-1,current='',lastPaused=null,watched=false
  let dragged=false,velocityX=0,velocityY=0,lastMove=0,multi=false,pressed=null
  let wall=0,homeLight=0,windup=false
  const tracks=new Map()
  const followPointer=matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)')
  function interact(quiet=false) {
    idle=0
    nextOrbit=s.time+8
    if(!quiet)hint.classList.remove('show')
  }
  function focusCanvas(){
    // 在同一输入事件内切换可聚焦的按钮，避免 Tab 落到下一帧即将隐藏的播放栏上。
    syncPanels()
    canvas.focus({preventScroll:true})
  }
  const resumed=new WeakSet()
  function mute(event) {
    const stop=hidden||s.paused||s.scrubbing
    const pending=audio.pause(stop)
    // 同一次继续播放或拖动松手只发起一次恢复，下一次可信操作仍可重试。
    if(!stop&&pending&&event?.isTrusted)resumed.add(event)
    refreshSound(pending)
  }
  function cancelGesture(){
    tracks.clear()
    pressed=hover=null
    windup=false
    canvas.style.cursor='grab'
    if(s.mode==='closing')story.close()
  }
  window.addEventListener('blur',cancelGesture)
  function suspend(value){
    hidden=value
    if(value){
      cancelGesture()
      if(s.scrubbing)s.scrubbing=false
    }
    mute()
  }
  function forget(){
    retarget=false
    selected=hover=feedback=blink=null
    approach=null
    retreat=null
    frontSeat=false
    s.tip=null
    manual=false
    words.read(false)
    audio.stopChime()
    rig.stop()
  }
  function leaveHome(){
    if(rig.focused)rig.leave(s.time)
    story.enter('return')
  }
  function restart(event){
    interact()
    forget()
    if(s.mode!=='story')previousSeed=s.round.treeSeed
    enterView=rig.depart()??rig.freeView()
    const target=storyEntry(enterView,rig.front())
    const length=entryTime(enterView,target,rig.reducedMotion)
    if(length)approach={age:0,length,from:enterView}
    story.start()
    mute(event)
    focusCanvas()
  }
  function skip(event){
    interact()
    const from=rig.view
    forget()
    if(s.mode==='story')story.endStory(true)
    else story.free()
    rig.frame(0)
    retreat=departFrom(from,rig.freeView())
    if(retreat)rig.direct(from)
    enterView=null
    mute(event)
    focusCanvas()
  }
  function reset(event) {
    interact()
    if(s.gift) {
      words.read(false)
      resetAfter=true
      story.close()
      return
    }
    if(s.mode==='story'||s.mode==='ending')return skip(event)
    // 连按复位不重启已在去正面的推镜。离开纪念球回到旧方位时，仍允许改为复位。
    if(s.mode==='return'&&rig.moving&&!rig.focused)return
    if(retreat||s.mode==='wish'||s.mode==='character')rig.take()
    forget()
    story.enter('return')
    rig.reset(s.time)
    mute()
  }
  function clear() {
    interact()
    if(words.expanded){words.read(false);return}
    if(s.gift){story.close();return}
    if(s.mode==='story'||s.mode==='ending')return skip()
    if(s.mode==='return'&&rig.moving)return
    if(retreat||s.mode==='wish'||s.mode==='character')rig.take()
    forget()
    if(rig.focused)leaveHome()
    else {
      story.free()
      if(rig.state.radius<5.8||rig.state.aim.y<1.5)rig.reset(s.time)
    }
    mute()
  }
  function observe(key) {
    if(key==='inside'||s.mode==='closing'||s.gift?.age<untying)return
    if(slots.includes(key)){
      if(s.gift){
        if(story.ready())story.open(key)
        return
      }
      words.read(false)
      forget()
      const from=rig.depart()??rig.freeView()
      const front=rig.front()
      // 侧面来时先转向礼盒。自由机位单独保留，最后收起才原路退回。
      frontSeat=storyEntry(from,front)!==from||Math.abs(from.yaw)>.205||!!from.macro
      if(frontSeat){
        const length=entryTime(from,front,rig.reducedMotion)
        if(length)approach={from,length,age:0}
      }
      enterView=null
      resetAfter=false
      story.open(key)
      return
    }
    if(key===null){clear();return}
    const g=s.gift
    if(!g||!contents.enabled(g,key))return
    if(story.operate(key)) {
      centerGift(g,s.reduced)
      hover=null
    }
  }
  function departFrom(from,to) {
    const length=entryTime(from,to,rig.reducedMotion)
    return length?{from,length,age:0}:null
  }
  function greet(from) {
    const aspect=rig.camera.aspect,reduced=rig.reducedMotion
    const work=stage(plan,{action:s.action,story:null,time:s.time,aspect,reduced})
    const target=actorView(s.action,work,from,aspect,reduced,reduced?rig.front():rig.freeView(),innerHeight,actorRoom,1)
    enterView=from
    approach=departFrom(from,target)
  }
  function select(key) {
    interact()
    if(s.mode==='story'){
      if(Object.hasOwn(actors,key))blink={id:key,at:wall}
      return
    }
    if(s.mode==='ending'||words.expanded)return
    if(s.gift||slots.includes(key))return observe(key)
    if(key===null)return clear()
    // 保留当前镜头和球内灯光的时钟。停稳或手动转动后重新点按仍可再看。
    if(key===0&&s.mode==='home'&&rig.moving)return
    if(key==='star'){
      forget()
      enterView=rig.depart()??rig.freeView()
      story.enter('wish')
      return
    }
    if(Object.hasOwn(actors,key)){
      if(s.mode==='character'&&s.action.id===key)return
      forget()
      enterView=rig.depart()??rig.freeView()
      story.character(key)
      greet(enterView)
      return
    }
    if(retreat||s.mode==='wish'||s.mode==='character')rig.take()
    forget()
    story.free()
    if(typeof key==='number'&&ornaments.special[key]){
      const item=ornaments.special[key]
      item.since=s.time
      feedback={key,n:key,at:s.time,type:item.item.type}
      if(key===0){
        story.enter('home')
        rig.focus(item.item.point,s.time)
      }else if(rig.focused)rig.leave(s.time)
      selected=key
    }else {
      if(rig.focused)leaveHome()
      const n=Number(String(key).split(':')[1])
      if(String(key).startsWith('decor:'))ornaments.entries[n].since=s.time
      feedback={key,n,at:s.time,type:String(key).startsWith('decor:')?ornaments.entries[n]?.item.type:null}
    }
  }
  function togglePause(event){
    if(s.mode!=='story'||s.scrubbing)return
    interact()
    s.paused=!s.paused
    mute(event)
  }
  play.addEventListener('click',restart)
  byId('restart').addEventListener('click',restart)
  byId('skip').addEventListener('click',skip)
  pause.addEventListener('click',togglePause)
  seek.addEventListener('pointerdown',e=>{
    interact()
    s.scrubbing=true
    seek.setPointerCapture(e.pointerId)
    mute()
  })
  seek.addEventListener('input',()=>{
    interact()
    approach=null
    story.seek(sampleSeconds('story',seek.valueAsNumber))
    audio.seek?.()
    // 键盘的 End 没有指针松开事件，暂停中定位到片尾也要回到可探索状态。
    if(!s.scrubbing&&s.t>=storyDuration)skip()
  })
  function releaseSeek(event){
    if(!s.scrubbing)return
    s.scrubbing=false
    if(s.t>=storyDuration)skip(event)
    else mute(event)
  }
  for(const type of ['pointerup','pointercancel','lostpointercapture','blur'])seek.addEventListener(type,releaseSeek)
  back.addEventListener('click',()=>{
    // 「返回树下」直接离开小屋。「回到小屋」与 Esc 仍可只折起信纸。
    if(words.expanded)words.read(false)
    clear()
    focusCanvas()
  })
  byId('read').addEventListener('click',()=>{interact();words.read(!words.expanded)})
  const soundLabels={
    muted:'开启全部声音',
    waiting:'关闭全部声音（等待首次操作授权）',
    blocked:'关闭全部声音（暂时无法播放，下次操作重试）',
    paused:'关闭全部声音（已暂停）',
    playing:'关闭全部声音',
  }
  function soundUI(){
    const status=audio.status
    if(music.dataset.sound===status)return
    music.dataset.sound=status
    label(music,soundLabels[status])
    music.setAttribute('aria-pressed',String(audio.enabled))
    byId('sound-wait').toggleAttribute('hidden',status!=='waiting')
    byId('sound-retry').toggleAttribute('hidden',status!=='blocked')
    byId('sound-pause').toggleAttribute('hidden',status!=='paused')
    byId('sound-off').toggleAttribute('hidden',status!=='muted')
  }
  function refreshSound(pending){
    // 隐藏窗口或重建画面时可能暂时没有下一帧。授权结算后按最新意愿再读一次。
    soundUI()
    pending?.then(soundUI)
  }
  function toggleMusic(event) {
    interact()
    mute()
    refreshSound(audio.set(!audio.enabled,event.isTrusted))
  }
  function activateSound(event){
    if(!event.isTrusted||!audio.enabled||hidden||music.contains(event.target)||resumed.has(event))return
    if(audio.status==='playing'||audio.status==='paused')return
    // 按钮用原生 click。让播放、暂停等先处理本次选择，避免先响出自由观赏的首拍。
    const button=!!event.target.closest?.('button')
    if((event.type==='click')!==button)return
    if(event.type==='keydown'){
      if(event.repeat||event.ctrlKey||event.metaKey||event.altKey||event.isComposing)return
      if(event.key.length!==1&&!['Enter','Home','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key))return
    }
    if(event.type.startsWith('pointer')){
      if(event.button!==0||!event.isPrimary)return
      if((event.type==='pointerdown')!==(event.pointerType==='mouse'))return
    }
    refreshSound(audio.set(true))
  }
  async function toggleFullscreen() {
    interact()
    if(window.desktop)window.desktop.toggle()
    else if(document.fullscreenElement)await document.exitFullscreen()
    else if(document.webkitFullscreenElement)await document.webkitExitFullscreen()
    else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen()
    else document.documentElement.webkitRequestFullscreen?.()
  }
  function fullscreenUI(active) {
    icon(fullscreen,active)
    label(fullscreen,active?'退出全屏':'进入全屏')
  }
  document.addEventListener('fullscreenchange',()=>fullscreenUI(!!document.fullscreenElement))
  document.addEventListener('webkitfullscreenchange',()=>fullscreenUI(!!document.webkitFullscreenElement))
  window.desktop?.onFullscreen(fullscreenUI)
  music.addEventListener('click',toggleMusic)
  soundUI()
  const quality=review?()=>1:qualityControl(byId('quality'),interact)
  byId('reset').addEventListener('click',reset)
  fullscreen.addEventListener('click',toggleFullscreen)

  function take(){
    if(s.mode==='story'||s.mode==='ending'||s.mode==='closing'||words.expanded)return false
    if(retreat){
      rig.take()
      retarget=false
      retreat=null
    }
    if((s.mode==='wish'||s.mode==='character')&&!manual){
      rig.take()
      retarget=false
      manual=true
      approach=null
    }
    if(s.gift)takeGiftOrbit(s.gift)
    return true
  }
  function drag(dx,dy){
    if(!take())return
    if(s.gift) {
      if(s.gift.show<.078)return
      const u=s.gift.orbit
      u.x=clamp(u.x+dx,-1.69,1.69)
      u.y=clamp(u.y+dy,-.398,.762)
    }else rig.drag(dx,dy)
  }
  function zoom(factor,anchor=.5){
    if(!take())return
    if(s.gift){
      if(s.gift.show>.078){
        const u=s.gift.orbit
        u.zoom=clamp(u.zoom*factor,.654,1.636)
      }
    }else rig.zoom(factor,anchor)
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
    tracks.set(event.pointerId,{x,y,x0:x,y0:y,version:s.version})
    dragged=multi=tracks.size>1
    velocityX=velocityY=0
    lastMove=event.timeStamp
    hover=null
    pressed=multi?null:picker.pick(x,y,event.pointerType==='touch')
    windup=!multi&&s.gift&&(pressed==='wind'||pressed==='moon')&&story.ready()
  })
  document.addEventListener('pointermove',event=>{
    idle=0
    // 子图标不接收指针，偏移量以按钮自身为准，移动鼠标时不额外测量布局。
    if(event.pointerType==='touch'||event.target.tagName!=='BUTTON'||!followPointer.matches)return
    event.target.style.setProperty('--spot-x',event.offsetX+'px')
    event.target.style.setProperty('--spot-y',event.offsetY+'px')
  },{passive:true})
  canvas.addEventListener('pointermove',event=>{
    const {clientX:x,clientY:y}=event
    const point=tracks.get(event.pointerId)
    if(!point){
      if(event.pointerType==='touch')return
      hover=picker.pick(x,y,false)
      canvas.style.cursor=hover===null||hover==='inside'?'grab':'pointer'
      return
    }
    if(!dragged&&Math.hypot(x-point.x0,y-point.y0)<(event.pointerType==='touch'?9:5))return
    dragged=true
    canvas.style.cursor='grabbing'
    if(tracks.size===2) {
      const prev=separation()
      point.x=x
      point.y=y
      const [a,b]=tracks.values()
      zoom(prev/separation(),(a.y+b.y)*.5/innerHeight)
    }else if(windup){
      if(pressed&&point.version===s.version&&Math.hypot(x-point.x0,y-point.y0)>15) {
        select(pressed)
        pressed=null
      }
    }else {
      const sensitivity=3.9/Math.min(innerWidth,innerHeight)
      const dx=(point.x-x)*sensitivity
      const dy=(y-point.y)*sensitivity*.58
      drag(dx,dy)
      const seconds=clamp((event.timeStamp-lastMove)/1000,.008,.09)
      velocityX=.41*velocityX+.59*dx/seconds
      velocityY=.41*velocityY+.59*dy/seconds
      point.x=x
      point.y=y
    }
    lastMove=event.timeStamp
    interact()
  })
  // 快速上弦或转动场景后，浏览器可能把下一次点按当作停止惯性滚动。
  // 仅阻止画布已接管的拖动，不接管轻点、控制条或展开信纸的滚动。
  canvas.addEventListener('touchmove',event=>{
    if(dragged&&tracks.size&&event.cancelable)event.preventDefault()
  },{passive:false})
  function pointerEnd(event) {
    const p=tracks.get(event.pointerId)
    if(!p)return
    tracks.delete(event.pointerId)
    if(event.type!=='pointerup'){
      cancelGesture()
      return
    }
    const {clientX:x,clientY:y}=event
    if(!tracks.size&&!multi&&p.version===s.version) {
      const touch=event.pointerType==='touch'
      if(!dragged&&Math.hypot(x-p.x0,y-p.y0)<(touch?9:5)){
        // 不把按下时的空白或遮挡物，在抬手时替换为恰好移到下方的盒子。
        if(!s.gift||pressed===picker.pick(x,y,touch))select(pressed)
      }else if(!s.gift&&s.mode!=='story'&&s.mode!=='ending'&&event.timeStamp-lastMove<85){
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
    zoom(Math.exp(clamp(event.deltaY*unit*.00115,-.41,.41)),event.clientY/innerHeight)
  },{passive:false})

  function choose(){
    const key=tabOrder[objects.selectedIndex]
    if(key!==undefined)select(key)
    focusCanvas()
  }
  byId('activate').addEventListener('click',choose)
  objects.addEventListener('change',()=>{
    hover=tabOrder[objects.selectedIndex]
    if(choices.classList.contains('wrapped'))measure()
  })
  objects.addEventListener('blur',()=>{hover=null})
  choices.addEventListener('focusin',()=>{interact();measure()})
  choices.addEventListener('focusout',event=>{
    if(!choices.contains(event.relatedTarget))measure()
  })
  function choiceBottom(){
    if(choices.hidden||!choices.contains(document.activeElement))return 0
    // 原生选择框关闭时只能排一行。装不下完整选项才用关联标签换行，控件与键盘顺序不变。
    choices.classList.remove('wrapped')
    choiceLabel.textContent=choiceName
    if(choices.scrollWidth>choices.clientWidth+1){
      choices.classList.add('wrapped')
      choiceLabel.textContent=objects.selectedOptions[0]?.text||choiceName
    }
    return choices.offsetTop+choices.offsetHeight+(innerHeight<=260&&s.mode==='story'?2:6)
  }
  function buildList() {
    const g=s.gift
    // 伙伴回应、星愿与树下共用选项。按下 Esc 后，不能在选择和回车之间把焦点改回星愿。
    const list=g||s.mode==='story'||s.mode==='ending'?s.mode:'free'
    const key=[list,g?.slot,g?.id,!g||story.ready(),g?.operation,g?.serial].join('/')
    if(key===model)return
    model=key
    const selectedId=tabOrder[objects.selectedIndex]
    objects.replaceChildren()
    tabOrder=[]
    function add(id,description) {
      if(tabOrder.includes(id))return
      objects.add(new Option(description,String(id)))
      tabOrder.push(id)
    }
    if(g&&s.mode==='gift'){
      if(story.ready()){
        for(const {action,label} of contents.models[g.slot].targets){
          if(contents.enabled(g,action))add(action,label)
        }
        for(const slot of slots)if(slot!==g.slot)add(slot,'转到'+slotNames[slot])
      }
    }else if(s.mode==='story'){
      for(const [id,name] of Object.entries(actorNames))add(id,'轻唤'+name)
    }else if(s.mode!=='closing'&&s.mode!=='ending'){
      add('star','点亮星愿')
      for(const [id,name] of Object.entries(actorNames))add(id,name)
      for(const slot of slots)add(slot,'打开'+slotNames[slot])
      add(0,'纪念球里的家')
      for(let i=1;i<5;i++)add(i,'雪花刻纹祝福球 '+i)
      add('house','点亮远处小屋')
      for(const e of ornaments.entries) {
        if(e.item.special==null)add(picker.ornamentKey(e),decoration[e.item.type]+' '+(e.index+1))
      }
      for(const [i] of picker.banks.entries())add('snow:'+i,'轻摇覆雪树枝 '+(i+1))
    }
    const index=tabOrder.indexOf(selectedId)
    if(index!==-1)objects.selectedIndex=index
    choices.hidden=!tabOrder.length
  }
  window.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey)return
    if(e.key==='Escape'){
      if(e.repeat)return
      // 字幕自行淡出后，不再占用下一次退出全屏的按键。
      if(words.expanded||s.mode!=='free'||selected!==null||words.visible||rig.focused||feedback) {
        e.preventDefault()
        clear()
        focusCanvas()
      }else if(window.desktop?.isFullscreen())toggleFullscreen()
      return
    }
    if(e.key==='F11') {
      e.preventDefault()
      if(!e.repeat)toggleFullscreen()
      return
    }
    if(e.target===objects){
      if(e.key==='Enter'){e.preventDefault();if(!e.repeat)choose()}
      return
    }
    if(e.key==='Home'&&e.target!==seek) {
      e.preventDefault()
      if(!e.repeat)reset(e)
      return
    }
    if(e.target.closest('button')){
      if(e.repeat&&(e.key==='Enter'||e.code==='Space'))e.preventDefault()
      return
    }
    if(e.code==='Space'&&s.mode==='story'){
      e.preventDefault()
      if(!e.repeat)togglePause(e)
      return
    }
    if(e.target===seek||s.mode==='story')return
    const commands={
      ArrowLeft:()=>drag(-.074,0),ArrowRight:()=>drag(.074,0),
      ArrowUp:()=>drag(0,.043),ArrowDown:()=>drag(0,-.043),
      '+':()=>zoom(.864),'=':()=>zoom(.864),'-':()=>zoom(1.158),
      Enter:()=>{
        if(e.repeat)return
        if(!s.gift)return select('star')
        const item=contents.models[s.gift.slot]
        const first=contents.enabled(s.gift,item.primary)?item.primary:item.targets.find(t=>contents.enabled(s.gift,t.action))?.action
        if(first)select(first)
      },
    }
    if(commands[e.key]){
      e.preventDefault()
      interact()
      commands[e.key]()
    }
  })
  for(const type of ['pointerdown','pointerup','click','keydown'])window.addEventListener(type,activateSound)
  if(!window.PointerEvent)window.addEventListener('touchend',activateSound,{passive:true})
  let room=0,actorRoom=0
  function measure() {
    // 转屏后的目标可能从兔子左肩换到右肩。用旧画幅最后一帧作起点，不沿用上段进度。
    if((retreat||approach&&(s.gift||s.action))&&(innerWidth!==lastWidth||innerHeight!==lastHeight)){
      retarget=true
    }
    lastWidth=innerWidth
    lastHeight=innerHeight
    // 仅在视口或按钮组变化时读布局。以安全边距内的实际可用宽度决定是否换行。
    const tools=icons.getBoundingClientRect()
    const edge=getComputedStyle(byId('read'))
    const left=parseFloat(edge.left),top=parseFloat(edge.top)
    const frame=getComputedStyle(player.parentNode)
    const available=tools.left-left-parseFloat(frame.columnGap)
    const rule=getComputedStyle(player)
    const compact=!!rule.getPropertyValue('--separate')
    const wide=compact||!!rule.getPropertyValue('--wide')
    const secondRow=compact||available<258
    player.classList.remove('stacked')
    player.classList.toggle('raised',!wide&&secondRow)
    player.classList.toggle('tight',(secondRow?tools.right-left:available)<302)
    if(!player.hidden){
      // 浏览器可强制放大时码和「跳过」。先借用整行，仍然放不下才把时间排在滑杆上方。
      const last=byId('skip')
      const full=()=>last.offsetLeft+last.offsetWidth>player.clientWidth-3
      if(!secondRow&&full())player.classList.add('raised')
      if(full())player.classList.add('stacked')
    }
    const main=!player.hidden?player:!back.hidden?back:play
    if(main!==player)main.classList.toggle('raised',main.offsetWidth>available)
    const bounds=main.getBoundingClientRect()
    // 播放条或返回键换行时，画质提示要让出整行控件。
    icons.style.setProperty('--lift',Math.max(0,tools.top-bounds.top)+'px')
    const lift=secondRow||!player.hidden&&(wide||player.classList.contains('raised'))
    const step=tools.height+parseFloat(frame.rowGap)
    const rail=innerHeight-tools.bottom+(lift?step:0)+Math.max(tools.height,main.offsetHeight)
    room=Math.ceil(Math.max(innerHeight-tools.top,rail)+6)
    // 主片预留拖动条的第二排。角色回应只看此刻真正显示的播放键和右侧按钮。
    actorRoom=Math.ceil(innerHeight-Math.min(tools.top,bounds.top)+6)
    words.layout({tools,bounds,left,top:Math.max(top,choiceBottom()),fontSize:parseFloat(frame.fontSize)})
    return room
  }
  function syncPanels() {
    const playing=s.mode==='story'
    const changed=current!==s.mode||watched!==s.watched
    if(changed) {
      current=s.mode
      watched=s.watched
      play.hidden=!['free','return','character'].includes(s.mode)
      player.hidden=!playing
      back.hidden=play.hidden===false||playing
      const name=watched?'再看一次':'播放圣诞动画'
      // 短横屏放大字体时，仅允许在「播放 / 圣诞动画」「再看 / 一次」之间换行。
      play.querySelector('span').replaceChildren(name.slice(0,2),document.createElement('wbr'),name.slice(2))
      play.setAttribute('aria-label',name+'，时长'+spoken)
      const label=s.mode==='ending'?'跳过尾声':s.mode==='wish'?'结束许愿':'返回树下'
      back.querySelector('span').textContent=label
      back.setAttribute('aria-label',label)
      if(s.mode!=='free')hint.classList.remove('show')
    }
    // 主片自然结束时，焦点可能仍在角色列表。先换成探索选项再读当前文字和宽度。
    buildList()
    if(changed)measure()
  }
  function syncUI(review) {
    soundUI()
    syncPanels()
    if(s.mode==='story'){
      if(lastPaused!==s.paused){
        lastPaused=s.paused
        icon(pause,s.paused)
        label(pause,s.paused?'继续':'暂停')
      }
      const elapsed=playSeconds('story',s.t)
      if(Math.floor(elapsed)!==lastSecond){
        lastSecond=Math.floor(elapsed)
        byId('time').textContent=clock(elapsed)
        seek.setAttribute('aria-valuetext',clock(elapsed)+'，共'+spoken)
      }
      if(!s.scrubbing)seek.value=String(elapsed)
      seek.style.setProperty('--progress',elapsed/length*100+'%')
    }
    if(s.time>=4)hint.classList.remove('show')
    const fade=idle>3&&!(s.paused||s.scrubbing)
    player.classList.toggle('idle',fade)
    play.classList.toggle('idle',idle>4)
    icons.classList.toggle('idle',idle>4&&fade)
    words.update(s,{selected,homeAge:selected===0?rig.focusAge(s.time):s.t,review})
  }

  function update(dt){
    idle+=dt
    wall+=dt
    const change=s.reduced!==rig.reducedMotion
    s.reduced=rig.reducedMotion
    if(retarget||change&&(approach||retreat)){
      const from=rig.view
      retarget=false
      if(retreat)retreat=departFrom(from,rig.freeView())
      else if(approach&&s.action)greet(from)
      else if(approach&&s.gift)approach=departFrom(from,rig.front())
    }
    const oldMode=s.mode
    const step=audio.sceneStep(dt)
    if(retreat){
      retreat.age+=step
      if(retreat.age>=retreat.length)retreat=null
    }
    // 打开过程中取消，立刻从眼下这一帧返程，不能从正面重新起步。
    if(approach&&s.mode==='closing'){
      const from=rig.view,to=rig.freeView()
      const length=entryTime(from,to,s.reduced)
      approach=null
      if(length)retreat={from,age:0,length}
      frontSeat=false
    }
    if(approach){
      if(!s.paused&&!s.scrubbing){
        s.time+=step
        approach.age+=step
        if(approach.age>=approach.length)approach=null
      }
    }else story.tick(step)
    if(oldMode!==s.mode){
      nextOrbit=s.time+8
      if(oldMode==='story'){
        rig.frame(0)
        enterView=null
        mute()
      }else if(oldMode==='ending'||oldMode==='closing'&&(s.mode==='ending'||s.mode==='gift')){
        if(oldMode==='ending'){
          rig.frame(0)
          frontSeat=false
        }
        enterView=null
        resetAfter=false
        manual=false
      }else if(oldMode==='character'&&!manual){
        const from=rig.view,length=entryTime(from,rig.freeView(),s.reduced)
        if(length)retreat={from,age:0,length}
        enterView=null
      }else if(oldMode==='wish'&&!manual){
        rig.take()
      }else if(oldMode==='closing'){
        if(resetAfter){
          resetAfter=false
          if(frontSeat||retreat){
            rig.take()
            retreat=null
          }
          rig.reset(s.time)
        }else if(frontSeat){
          const from=rig.front(),length=entryTime(from,rig.freeView(),s.reduced)
          if(length)retreat={from,age:0,length}
        }
        frontSeat=false
      }
    }
    if(s.mode==='free'||s.mode==='home'||s.mode==='return'||manual) {
      rig.update(dt,s.time,s.mode==='free'&&!retreat&&!tracks.size&&s.time>=nextOrbit&&selected===null)
      if(s.mode==='return'&&!rig.moving)story.free()
    }
    homeLight=selected===0?smooth(.32,1.96,rig.focusAge(s.time)):Math.max(0,homeLight-dt*1.46)
    if(blink&&wall-blink.at>.29)blink=null
    if(feedback&&s.time-feedback.at>3.38)feedback=null
    if(s.gift?.startOrbit)updateGiftOrbit(s.gift)
    // 入场沿用自由观赏的背景音。到达起点再排第一拍，暂停和定位都不会补放。
    audio.update(approach?{...s,mode:'return'}:s,feedback)
    const progress=approach?approach.age/approach.length:1
    const seat=frontSeat?rig.front():enterView??rig.freeView()
    const travel=retreat?approachView(retreat.from,rig.freeView(),retreat.age/retreat.length):
      approach&&s.gift?approachView(approach.from,seat,progress):null
    return {entry:seat,manual,previousSeed,hover,homeLight,progress,travel,
      blink:blink?{id:blink.id,t:wall-blink.at}:null,feedback}
  }
  return {update,syncUI,measure,picker,audio,select,reset,clear,restart,skip,suspend,words,
    get quality(){return quality()},
    get room(){return room},
    get actorRoom(){return actorRoom},
    get selection(){return selected},
    get wishAt(){return s.mode==='wish'?s.time-playSeconds('wish',s.t):-100},
    get manual(){return manual},
  }
}
