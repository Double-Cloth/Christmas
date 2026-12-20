import * as T from 'three'
import { makeCamera } from './camera.js'
import { makeFir } from './fir.js'
import { materials } from './materials.js'
import { makeLights } from './illumination.js'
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
  makeClearing(scene)
  const forest = makeForest(scene)
  const plan = planTree()
  const fir = makeFir(scene,plan)
  const mats = materials()
  const lights = makeLights(scene,plan)
  const ornaments = makeOrnaments(scene,plan,mats)
  let quality = 1
  let time = 0
  let effects = true
  function resize() {
    rig.resize(innerWidth, innerHeight)
    film.resize(innerWidth, innerHeight, quality)
  }
  resize()
  function paint(dt) {
    rig.update(dt,time,!review && time>5)
    forest.update(camera)
    uniforms.uTime.value = time
    ornaments.update(time)
    lights.update(uniforms.uWish.value,effects)
    film.render(scene, rig.state.radius,rig.state.macro,effects)
  }
  hint.textContent = settings.captions[matchMedia('(pointer: coarse)').matches?'touch':'desktop']
  await Promise.all([
    document.fonts.load('400 22px SnowSerif',settings.captions.home),
    document.fonts.load('400 14px SnowSans',hint.textContent),
  ])
  paint(0)
  document.body.classList.add('ready')
  hint.classList.toggle('show',!review)
  let last = 0
  function frame(now) {
    const dt=last?(now-last)*.001:0
    last=now
    time+=dt
    if(time>4) hint.classList.remove('show')
    paint(dt)
    requestAnimationFrame(frame)
  }
  window.addEventListener('resize',()=>{resize();paint(0)})
  document.addEventListener('visibilitychange',()=>{last=0})
  if(review) {
    window.review = {
      rig,scene,film,uniforms,fir,plan,ornaments,lights,
      shot(opts={}) {
        time=opts.time??0
        effects=opts.effects??true
        uniforms.uLight.value=opts.light??1
        ornaments.root.visible=opts.decor??true
        lights.g.visible=opts.lamps??opts.decor??true
        uniforms.uWish.value=opts.wish??-1
        rig.frame((opts.angle??0)*Math.PI/180,opts.dist,opts.pitch,opts.target,opts.macro)
        paint(0)
      },
    }
  } else requestAnimationFrame(frame)
}
start().catch(error=>{
  console.error(error)
  document.querySelector('#error').hidden=false
})
