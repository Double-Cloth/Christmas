import * as T from 'three'
import { controls } from './controls.js'
import { makeAtmosphere } from './atmosphere.js'
import { makeCamera } from './camera.js'
import { makeFir } from './fir.js'
import { materials } from './materials.js'
import { makeLights } from './illumination.js'
import { distantHouse } from './cabin.js'
import { makeGifts } from './gifts.js'
import { makeStory, untying } from './story.js'
import { makeCast } from './cast/index.js'
import { actorView, endingView, giftView, storyView, wishView } from './cinematography.js'
import { makeHomeward } from './homeward.js'
import { reviewer } from './review.js'
import { makeContents } from './contents.js'
import { makeLocalShadow } from './treasures/localShadow.js'
import { makeSnow, gust } from './snow.js'
import { makeKeepsake } from './keepsake.js'
import { makeMemory } from './memory.js'
import { makeOrnaments } from './ornaments.js'
import { planTree } from './layout.js'
import { makeClearing } from './clearing.js'
import { makeForest } from './forest.js'
import { createFilm, graphicsContext } from './film.js'
import { openAlbum } from './album.js'
import { uniforms, smooth, wishLanding } from './shared.js'
import { settings } from './settings.js'
import { frameBudget, initialQuality, levels } from './quality.js'

const canvas = document.querySelector('#night')
const hint = document.querySelector('#hint')
document.documentElement.style.setProperty('--ivory', settings.palette.ivory)
const review = import.meta.env.DEV && new URLSearchParams(location.search).has('review')

async function prepareFonts() {
  // 小字集与场景同时准备。正式文案无需读取三套扩展字库。
  await Promise.allSettled(['SnowInk','SnowWen','SnowRound'].map(name=>document.fonts.load('20px '+name)))
  // 相纸只绘一次，不能等首次翻面才换字。按实际文案测量，触发浏览器所需的补字。
  const probe=document.createElement('canvas').getContext('2d')
  const style=getComputedStyle(document.documentElement)
  const {letter,photo,desktop,touch,explore,...other}=settings.captions
  function measure(name,lines) {
    probe.font='20px '+style.getPropertyValue(name)
    probe.measureText(lines.flat().join(''))
  }
  measure('--hand',[photo,letter])
  measure('--voice',Object.values(other))
  measure('--ui',[desktop,touch,explore,...Object.values(settings.hints)])
  await document.fonts.ready
}

const message=document.querySelector('#error')
function switchToAlbum(){
  // 彻底释放旧场景与输入监听。显卡重置后若能自然恢复，用户仍可选择留在原来的轮次。
  location.hash='album'
  location.reload()
}
document.querySelector('#album').addEventListener('click',switchToAlbum)

async function start() {
  const context=location.hash==='#album'?null:graphicsContext(canvas)
  if(!context)return openAlbum(canvas)
  const fonts=prepareFonts()
  const rig = makeCamera()
  const { camera } = rig
  const film = createFilm(canvas, camera, context)
  // 部分旧驱动能创建设备却无法链接场景着色器，这类故障也需要可操作的退路。
  film.renderer.debug.onShaderError=()=>{
    if(!context.isContextLost())message.hidden=false
  }
  const scene = new T.Scene()
  const clearing=makeClearing(scene)
  const forest = makeForest(scene)
  const plan = planTree()
  const fir = makeFir(scene,plan)
  const mats = materials()
  const lights = makeLights(scene,plan)
  const ornaments = makeOrnaments(scene,plan,mats)
  const keepsake = makeKeepsake(ornaments.hero,mats)
  const house = distantHouse(scene)
  const memory=makeMemory(scene,keepsake,house,fir,plan)
  const gifts = makeGifts(scene,mats,clearing)
  const homeward=makeHomeward(scene,gifts)
  const story=makeStory()
  const {s}=story
  const cast=makeCast(scene,mats,plan)
  const snow = makeSnow(scene,plan)
  const ctx={
    scene,mats,plan,clearing,cast,renderer:film.renderer,warm:film.warm,
    beforeCapture(eye){
      forest.update(eye,quality)
      fir.update(eye.position,quality)
      cast.details(eye.position,quality,camera.position)
    },
    afterCapture(){
      forest.update(camera,quality)
      fir.update(camera.position,quality)
      cast.details(camera.position,quality)
    },
  }
  const contents=makeContents(gifts,ctx)
  const localShadow=makeLocalShadow(film.renderer)
  const ui=controls(canvas,rig,fir,plan,ornaments,cast,gifts,contents,house,story)
  const air=makeAtmosphere(scene,house,plan,ornaments.entries,ui.picker.banks)
  const low=settings.quality==='low'||new URLSearchParams(location.search).get('quality')==='low'
  const budget=frameBudget()
  let quality=review?1:initialQuality(navigator,low?'low':'auto'),seed=null,options={},warmed=null
  let stillVersion=-1,stillHover,stillMotion,resizePending=false
  let viewWidth=0,viewHeight=0
  function fitProjection() {
    viewWidth=innerWidth
    viewHeight=innerHeight
    rig.resize(viewWidth,viewHeight,ui.measure())
  }
  function aimGift(g,entry,reduced) {
    rig.direct(giftView(g,gifts.boxes[g.slot],contents.models[g.slot],entry,camera.aspect,reduced,entry,innerHeight))
  }
  function resize() {
    if(innerWidth<1||innerHeight<1)return
    resizePending=false
    stillVersion=-1
    fitProjection()
    clearing.detail(quality)
    film.resize(innerWidth,innerHeight,quality)
  }
  const invalidate=film.shadows.invalidate
  const shadowView=new T.Vector3(0,4,18.15)
  function bake(phase,render) {
    // 静态影使用固定的正面细节和无风姿态，不能取决于从哪个机位拖到这一秒。
    const moving=[cast.root,gifts.packs,snow.root,lights.g,memory.root,ornaments.root,homeward.root,air.root]
    const saved=moving.map(x=>x.visible)
    const {uGrowth,uStory,uWind,uForest,uTime}=uniforms
    const growth=uGrowth.value,t=uStory.value,wind=uWind.value,drift=uForest.value,time=uTime.value
    uGrowth.value=phase
    uStory.value=-1
    uTime.value=phase
    uWind.value=uForest.value=0
    moving.forEach(x=>x.visible=false)
    try {
      fir.update(shadowView,quality)
      render(scene)
    }finally {
      uGrowth.value=growth
      uStory.value=t
      uWind.value=wind
      uForest.value=drift
      uTime.value=time
      moving.forEach((x,i)=>x.visible=saved[i])
      fir.update(camera.position,quality)
    }
  }
  function paint(dt,opts=options) {
    options=opts
    const user=review?{entry:rig.freeView(),progress:opts.approach??1,manual:!!opts.manual,homeLight:opts.home?1:0}:ui.update(dt)
    const reduced=s.reduced
    const t=s.mode==='story'?s.t:null
    // 暂停时保留合成器上一帧。定位、角色回应或视口变化都会再画一次。
    if(!review&&t!=null&&s.paused&&!user.blink&&!resizing){
      if(stillVersion===s.version&&stillHover===user.hover&&stillMotion===reduced){
        ui.syncUI(false)
        return false
      }
      stillVersion=s.version
      stillHover=user.hover
      stillMotion=reduced
    }else stillVersion=-1
    const wish=s.mode==='wish'?s.t:-1,ending=s.mode==='ending'?s.t:null
    const effects=opts.effects??true
    const time=t??s.time
    const aspect=camera.aspect
    const previous=t!=null&&t>=5
    const treeSeed=t!=null&&t<5&&user.previousSeed!=null?user.previousSeed:s.round.treeSeed
    if(seed!==treeSeed){
      seed=treeSeed
      fir.vary(seed)
      ornaments.vary(seed)
      invalidate()
    }
    contents.prepare(s.round)
    uniforms.uGlint.value.set(0,-50,0,0)
    uniforms.uParcel.value.set(0,-50,0,0)
    uniforms.uStory.value=t??-1
    uniforms.uWish.value=wish
    uniforms.uGrowth.value=previous?Math.min(t,24):24
    uniforms.uStar.value=settings.light.star*(previous?smooth(51.51,51.85,t):1)
    uniforms.uStill.value=reduced?1:0
    uniforms.uTime.value=reduced?0:time
    uniforms.uForest.value=effects&&!reduced?gust(time+.368):0
    uniforms.uWind.value=effects&&!reduced?gust(time-.27)*.046:0
    const f={story:t,time,aspect,reduced,seed,quality,eye:camera.position,effects,ending,wish,
      round:s.round,action:s.action,gift:s.gift,hover:user.hover,feedback:user.feedback,blink:user.blink}
    const {entry,manual}=user
    if(wish>=0)uniforms.uLanding.value.copy(wishLanding(entry.yaw))
    else uniforms.uLanding.value.set(0,0,2.08)
    if(t!=null&&!manual)rig.direct(storyView(t,entry,rig.front(),aspect,reduced,innerHeight,ui.room,user.progress))
    else if(wish>=0&&!manual)rig.direct(wishView(wish,entry,rig.front(),aspect,reduced))
    if(s.gift) {
      gifts.update(f)
      contents.update(f)
      if(!manual)aimGift(s.gift,entry,reduced)
    }else contents.update(f)
    // 尾声里演员看着星星，星星落在门灯上。先更新吊点和屋门，再取本帧的世界位置。
    if(ending!=null){
      ornaments.update(time,-1,reduced)
      keepsake.update(t,ending,effects)
      f.lamp=keepsake.lamp.getWorldPosition(new T.Vector3())
    }
    f.spark=homeward.update(f)
    if(ending!=null&&!manual){
      const globe=keepsake.globe.getWorldPosition(new T.Vector3())
      rig.direct(endingView(ending,entry,rig.front(),aspect,globe,reduced))
    }
    if(user.travel)rig.direct(user.travel)
    const work=cast.update(f)
    f.work=work
    if(s.action&&!manual){
      const exit=reduced?rig.front():rig.freeView()
      rig.direct(actorView(s.action,work,entry,aspect,reduced,exit,viewHeight,ui.actorRoom,user.progress))
    }
    if(import.meta.env.DEV&&review&&opts.view){
      const {view}=opts
      const current=rig.view
      const aim=Array.isArray(view.aim)?new T.Vector3(...view.aim):current.aim
      rig.direct({...current,...view,aim,focus:view.focus??view.radius??current.focus})
    }
    if(s.action&&!manual||import.meta.env.DEV&&review&&opts.view)cast.details(camera.position,quality)
    if(!s.gift)gifts.update(f)
    if(t!=null) {
      uniforms.uHome.value=t<5?smooth(2.871,4.377,t):t>74?smooth(75.7,77.63,t)*(1-smooth(77.73,78.8,t)):smooth(44.084,45.433,t)*(1-smooth(48.3,48.7,t))
      uniforms.uHearth.value=smooth(40.87,42.324,t)*(1-smooth(45.273,46.842,t))+
        smooth(75.136,76.622,t)*(1-smooth(77.214,78.612,t))
    }else if(ending==null){
      const welcome=s.tip==='welcome'?1-smooth(3.4,7.2,s.tipAge):0
      uniforms.uHome.value=Math.max(welcome,user.homeLight)
      uniforms.uHearth.value=Math.max(welcome,user.homeLight*.53)
    }
    if(s.action?.id==='squirrel')ornaments.entries[20].since=time-s.action.t+1.46
    if(ending==null){
      ornaments.update(time,user.hover??-1,reduced,t,work)
      keepsake.update(t,ending,effects)
    }else ornaments.star.position.copy(work.star)
    cast.reflect?.(ornaments.entries[20].body)
    memory.update(f)
    air.update(f)
    forest.update(camera,quality)
    fir.update(camera.position,quality)
    const view=rig.view
    snow.root.visible=effects
    snow.update(reduced?0:time,quality,view.macro)
    lights.update(wish,effects,reduced,work,quality)
    film.shadows.update(uniforms.uGrowth.value,quality,bake)
    contents.expose(s.gift)
    localShadow.update(s.gift,s.gift&&gifts.boxes[s.gift.slot],quality)
    const shutter=!reduced&&s.gift?.action==='shutter'?Math.exp(-(((s.gift.elapsed-.611)*22)**2)):0
    film.render(scene,view.focus??view.radius,view.macro,effects,shutter)
    ui.syncUI(review&&!opts.hud)
    return true
  }
  let last=0, due=0, pending=0, suspended=false
  function frame(now) {
    if(suspended)return
    pending=requestAnimationFrame(frame)
    // 首个回调可能沿用建模前的时间戳。以画面就绪的时刻起算提示与静止时间。
    if(!last) {
      last=performance.now()
      due=last+1000/60
      return
    }
    // 依照显示器的时间戳调度，高刷新率下也保持每秒约 60 次完整绘制。
    if(now<due-.65)return
    due=(due&&now-due<12?due:now)+1000/60
    const dt=(now-last)*.001
    last=now
    // 改写画布像素尺寸会清空上一帧，必须与新画面的绘制放在同一个回调里。
    if(resizePending)resize()
    if(!paint(Math.max(0,dt)))return
    if(warmed!==s.round&&(warmed===null||s.mode==='free')) {
      contents.warm(warmed===null)
      warmed=s.round
    }
    if(low||s.time<.42||resizing||s.paused||s.scrubbing)return
    const next=budget.sample(dt,quality,s.mode==='free'&&!rig.moving)
    if(next!==quality){
      quality=next
      resizePending=true
      invalidate()
    }
  }
  let minimized=false, lost=false, resizing=0, warning=0, started=false
  function pause() {
    const hidden=document.hidden||minimized||lost
    if(suspended===hidden||review)return
    suspended=hidden
    ui.suspend(hidden)
    cancelAnimationFrame(pending)
    last=due=0
    budget.reset()
    if(!hidden&&started){
      stillVersion=-1
      pending=requestAnimationFrame(frame)
    }
  }
  document.addEventListener('visibilitychange',pause)
  window.desktop?.onMinimize(value=>{minimized=value;pause()})
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault()
    lost=true
    pause()
    film.releaseBuffers()
    localShadow.reset()
    contents.releaseBuffers()
    warning=setTimeout(()=>{message.hidden=false},5500)
  })
  canvas.addEventListener('webglcontextrestored',()=>{
    clearTimeout(warning)
    message.hidden=true
    lost=false
    quality=Math.min(quality,.7)
    if(started) {
      resize()
      invalidate()
      warmed=null
      paint(0)
    }
    pause()
  })
  window.addEventListener('pagehide',event=>{
    if(!event.persisted)localShadow.dispose()
  })
  hint.textContent=settings.captions[matchMedia('(pointer: coarse)').matches?'touch':'desktop']
  await fonts
  started=true
  if(!lost) {
    resize()
    paint(0)
  }
  document.body.classList.add('ready')
  hint.classList.toggle('show',!review)
  window.desktop?.ready()
  function fitScene() {
    fitProjection()
    // resize 先重算自由机位。礼物已开盖时立刻还原当前特写，否则下一帧前会沿树下远景拾取。
    if(!review&&!ui.manual&&s.mode==='gift'&&s.gift.age>=untying)aimGift(s.gift,rig.freeView(),s.reduced)
    ui.syncUI(review&&!options.hud)
  }
  function beforePick() {
    // 旋转屏幕或切换全屏后，首个按下或松开可能比 resize 更早到达。
    if(!lost&&innerWidth>0&&innerHeight>0&&(viewWidth!==innerWidth||viewHeight!==innerHeight))fitScene()
  }
  canvas.addEventListener('pointerdown',beforePick,true)
  canvas.addEventListener('pointerup',beforePick,true)
  window.addEventListener('resize',()=>{
    if(innerWidth<1||innerHeight<1||lost)return
    // 拖动窗口时立即修正投影，停手后才重新分配整套离屏缓冲。
    fitScene()
    clearTimeout(resizing)
    resizing=setTimeout(()=>{
      resizing=0
      if(lost)return
      if(review){
        resize()
        paint(0)
      }else resizePending=true
    },review?0:105)
  })
  const app={rig,scene,film,uniforms,fir,forest,plan,ornaments,lights,keepsake,house,homeward,gifts,contents,
    mats,cast,story,ui,clearing,get quality(){return quality}}
  if(review) {
    // 定帧可以指定画质。下次省略时恢复原尺寸，不改机位和轮次。
    window.review=reviewer(app,(dt,opts)=>{
      if(lost){options=opts;return}
      paint(dt,opts)
    },invalidate,opts=>{
      if(lost)return
      const next=levels.includes(opts.quality)?opts.quality:1
      if(quality!==next||resizing||viewWidth!==innerWidth||viewHeight!==innerHeight) {
        clearTimeout(resizing)
        resizing=0
        quality=next
        resize()
        invalidate()
      }
    })
  }else{
    if(import.meta.env.DEV)window.inspection=app
    pending=requestAnimationFrame(frame)
    pause()
  }
}
start().catch(error=>{
  console.error(error)
  if(location.hash!=='#album')return switchToAlbum()
  message.querySelector('p').textContent='图册未能加载，请确认程序或网页资源完整后重试。'
  message.hidden=false
  window.desktop?.ready()
})
