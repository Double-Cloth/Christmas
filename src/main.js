import * as T from 'three'
import { controls } from './controls.js'
import { makeCamera } from './camera.js'
import { makeFir } from './fir.js'
import { materials } from './materials.js'
import { makeLights } from './illumination.js'
import { distantHouse } from './cabin.js'
import { makeGifts } from './gifts.js'
import { makeSnow, gust } from './snow.js'
import { makeKeepsake } from './keepsake.js'
import { makeOrnaments } from './ornaments.js'
import { planTree } from './layout.js'
import { makeClearing } from './clearing.js'
import { makeForest } from './forest.js'
import { createFilm } from './film.js'
import { uniforms } from './shared.js'
import { settings } from './settings.js'

const canvas = document.querySelector('#night')
const hint = document.querySelector('#hint')
document.documentElement.style.setProperty('--ivory', settings.palette.ivory)
const review = import.meta.env.DEV && new URLSearchParams(location.search).has('review')
async function start() {
  const rig = makeCamera()
  const { camera } = rig
  const film = createFilm(canvas, camera)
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
  const gifts = makeGifts(scene,mats)
  const snow = makeSnow(scene,plan)
  const ui=controls(canvas,rig,fir,plan,ornaments)
  let quality=1, time=0, effects=true
  function resize() {
    if(innerWidth<1||innerHeight<1)return
    rig.resize(innerWidth,innerHeight)
    film.resize(innerWidth,innerHeight,quality)
  }
  function paint(dt) {
    let reduced=false
    if(review) {
      rig.update(dt,time,false)
      ornaments.update(time)
    }else {
      const show=ui.update(time,dt)
      reduced=show.reduced
      uniforms.uWish.value=show.wish
      uniforms.uHome.value=show.macroLight
    }
    forest.update(camera,quality)
    fir.update(camera.position,quality)
    uniforms.uStill.value=reduced?1:0
    uniforms.uTime.value=reduced?0:time
    uniforms.uWind.value=effects&&!reduced?gust(Math.max(0,time-.27))*.046:0
    snow.root.visible=effects
    snow.update(reduced?0:time,quality,rig.state.macro)
    lights.update(uniforms.uWish.value,effects,reduced)
    film.render(scene,rig.state.radius,rig.state.macro,effects)
  }
  let last=0, due=0, sampleTime=0, frames=0, pending=0, suspended=false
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
    time+=dt
    paint(dt)
    if(time<1.19||dt>.38||rig.moving||resizing||quality<.71)return
    sampleTime+=dt
    frames++
    if(sampleTime<2.21)return
    const fps=frames/sampleTime
    if(fps<47) {
      quality=fps>=32&&quality>.9?.86:.7
      resize()
      film.bake(scene,quality)
    }
    sampleTime=frames=0
  }
  let minimized=false, lost=false, resizing=0, warning=0, started=false
  const message=document.querySelector('#error')
  function pause() {
    const hidden=document.hidden||minimized||lost
    if(suspended===hidden||review)return
    suspended=hidden
    ui.audio.pause(hidden)
    cancelAnimationFrame(pending)
    last=due=0
    if(!hidden&&started)pending=requestAnimationFrame(frame)
  }
  document.addEventListener('visibilitychange',pause)
  window.desktop?.onMinimize(value=>{minimized=value;pause()})
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault()
    lost=true
    pause()
    film.releaseBuffers()
    warning=setTimeout(()=>{
      message.textContent='图形设备暂时不可用，请稍候或重新打开。'
      message.hidden=false
    },5500)
  })
  canvas.addEventListener('webglcontextrestored',()=>{
    clearTimeout(warning)
    message.hidden=true
    lost=false
    quality=.7
    if(started) {
      resize()
      film.bake(scene,quality)
      paint(0)
    }
    pause()
  })
  hint.textContent=settings.captions[matchMedia('(pointer: coarse)').matches?'touch':'desktop']
  await Promise.all([
    document.fonts.load('400 22px SnowSerif',settings.captions.home),
    document.fonts.load('400 14px SnowSans',hint.textContent),
  ])
  started=true
  if(!lost) {
    resize()
    film.bake(scene,quality)
    paint(0)
  }
  document.body.classList.add('ready')
  hint.classList.toggle('show',!review)
  window.desktop?.ready()
  window.addEventListener('resize',()=>{
    if(innerWidth<1||innerHeight<1||lost)return
    // 拖动窗口时立即修正投影，停手后才重新分配整套离屏缓冲。
    rig.resize(innerWidth,innerHeight)
    clearTimeout(resizing)
    resizing=setTimeout(()=>{
      resizing=0
      if(lost)return
      resize()
      if(review)paint(0)
    },review?0:105)
  })
  if(review) {
    window.review = {
      rig,scene,film,uniforms,fir,plan,ornaments,lights,keepsake,house,
      shot(opts={}) {
        time=opts.time??0
        effects=opts.effects??true
        uniforms.uLight.value=opts.light??1
        ornaments.root.visible=opts.decor??true
        lights.g.visible=opts.lamps??opts.decor??true
        const changed=gifts.visible!==(opts.decor??true)
        gifts.visible=opts.decor??true
        clearing.value=gifts.visible?1:0
        keepsake.snow.visible=effects
        if(changed)film.bake(scene,quality)
        uniforms.uWish.value=opts.wish??-1
        uniforms.uHome.value=opts.home?1:0
        if(opts.home)rig.frame((opts.angle??-14.324)*Math.PI/180,opts.dist??rig.closeRadius,.078,ornaments.hero.point,1)
        else rig.frame((opts.angle??0)*Math.PI/180,opts.dist,opts.pitch,opts.target,opts.macro)
        paint(0)
      },
    }
  } else {
    if(import.meta.env.DEV)window.inspection={rig,ui,film,ornaments,plan,fir,uniforms,get quality(){return quality}}
    pending=requestAnimationFrame(frame)
    pause()
  }
}
start().catch(error=>{
  console.error(error)
  document.querySelector('#error').hidden=false
  window.desktop?.ready()
})
