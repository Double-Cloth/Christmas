import * as T from 'three'
import { clamp, mix, polar, smooth, v } from './shared.js'

export function makeCamera() {
  const camera = new T.PerspectiveCamera(38, 1, .055, 178)
  const center = v(0,4.87,0)
  const aim = center.clone()
  const state = { yaw: 0, pitch: -.047, radius: 18.15, macro: 0, aim }
  let distance=state.radius, closeRadius=3.1
  let from=null, flight=null, velocity=0, coast=0, pitchSpeed=0
  let reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const save = () => ({...state, aim:aim.clone()})
  const home = () => ({yaw:0,pitch:-.047,radius:distance,macro:0,aim:center.clone()})
  function set(a,b,t) {
    const delta=Math.atan2(Math.sin(b.yaw-a.yaw),Math.cos(b.yaw-a.yaw))
    state.yaw=a.yaw+delta*t
    state.pitch=mix(a.pitch,b.pitch,t)
    state.macro=mix(a.macro,b.macro,t)
    state.radius=mix(a.radius,b.radius,t)
    state.aim.lerpVectors(a.aim,b.aim,t)
  }
  function position() {
    camera.position.copy(polar(state.radius*Math.cos(state.pitch),state.yaw,state.radius*Math.sin(state.pitch))).add(aim)
    camera.lookAt(aim)
    camera.updateMatrixWorld()
  }
  function resize(w,h) {
    camera.aspect=w/h
    camera.updateProjectionMatrix()
    const old=distance, close=closeRadius
    distance=Math.max(18.15,3.35/(.884*camera.aspect*Math.tan(19*Math.PI/180)))
    closeRadius=3.07/Math.min(1,camera.aspect)
    for(const s of [state,flight?.a,flight?.b,from]) {
      if (!s) continue
      s.radius*=mix(distance/old,closeRadius/close,s.macro)
    }
    position()
  }
  function update(dt,time,canOrbit) {
    if(flight){
      const f=clamp((time-flight.start)/flight.length)
      set(flight.a,flight.b,smooth(0,1,f))
      if(flight.arc) state.yaw+=Math.sin(f*Math.PI)*.091
      if(f>=1) flight=null
    } else if(canOrbit && !reduced && !state.macro) {
      if(velocity || pitchSpeed) {
        state.yaw+=velocity*dt
        state.pitch=clamp(state.pitch+pitchSpeed*dt,-.18,.52)
        velocity*=Math.exp(-dt*13)
        pitchSpeed*=Math.exp(-dt*13)
        if (Math.abs(velocity)+Math.abs(pitchSpeed)<.0003) velocity=pitchSpeed=0
      }
      state.yaw+=.00872*Math.cos(coast*.054)*dt
      coast+=dt
    }
    position()
  }
  function stop() {
    flight=null
    velocity=pitchSpeed=coast=0
  }
  function travel(to,time,seconds,arc=false) {
    stop()
    flight={a:save(),b:to,start:time,length:reduced?.12:seconds,arc}
  }
  function focus(point,time) {
    if(!from) from=save()
    travel({aim:point.clone(),radius:closeRadius,yaw:-.25,pitch:.078,macro:1},time,1.2,true)
  }
  function leave(time) {
    if(from) travel(from,time,1.2)
    from=null
  }
  function reset(time) {
    from=null
    travel(home(),time,1.13)
  }
  function frame(yaw, radius=distance, pitch=-.047, target=center, macro=0) {
    stop()
    from=null
    set(save(),{yaw,radius,pitch,aim:target,macro},1)
    position()
  }
  return {
    camera, state, resize, update, stop, focus, leave, reset, frame,
    get distance(){return distance},
    get closeRadius(){return closeRadius},
    get moving(){return !!flight},
    set reducedMotion(value){reduced=value},
  }
}
