import * as T from 'three'
import { clamp, mix, polar, smooth, v } from './shared.js'

export function makeCamera() {
  const camera = new T.PerspectiveCamera(38, 1, .055, 178)
  const center = v(0,4.87,0)
  const aim = center.clone()
  const state = { yaw: 0, pitch: -.047, radius: 18.15, macro: 0, aim }
  let distance=state.radius, closeRadius=3.07, tangent=Math.tan(19*Math.PI/180)
  let from=null, flight=null, velocity=0, coast=0, pitchSpeed=0
  const motion=matchMedia('(prefers-reduced-motion: reduce)')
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

  // 竖屏拉至最远时继续放宽视场，镜头本身停在木屋和林线之前。
  function eyeDistance() {
    return state.radius<=25?state.radius:25+Math.tanh(state.radius-25)
  }

  function limitElevation() {
    const k=state.macro
    const range=eyeDistance()
    const reach=range+Math.hypot(aim.x,aim.z)
    const floor=Math.max(.65,.139*reach+.156)
    const bottom=Math.asin(clamp((floor-aim.y)/range,-1,.48))
    state.pitch=clamp(state.pitch,Math.max(bottom,mix(-.18,-.47,k)),mix(.68,.51,k))
  }
  function position() {
    limitElevation()
    // 推镜中途接管时，观察中心尚未到球心。按当前方位求视线与树冠安全边界的交点。
    if(state.macro>0) {
      const along=aim.x*Math.sin(state.yaw)+aim.z*Math.cos(state.yaw)
      const lateral2=aim.x*aim.x+aim.z*aim.z-along*along
      const nearest=Math.sqrt(Math.max(0,3.62**2-lateral2))-along
      state.radius=Math.max(state.radius,nearest/Math.cos(state.pitch))
      limitElevation()
    }
    const range=eyeDistance()
    const fov=Math.atan(tangent*state.radius/range)*360/Math.PI
    if(Math.abs(fov-camera.fov)>.00001){
      camera.fov=fov
      camera.updateProjectionMatrix()
    }
    camera.position.copy(polar(range*Math.cos(state.pitch),state.yaw,range*Math.sin(state.pitch))).add(aim)
    camera.lookAt(aim)
    camera.updateMatrixWorld()
  }

  function resize(w,h) {
    camera.aspect=w/h
    // 极窄的竖屏适当打开垂直视场，避免镜头为了容纳左右枝梢退到林后。
    const lens=Math.max(1,.46/camera.aspect)
    tangent=Math.tan(19*Math.PI/180)*lens
    camera.updateProjectionMatrix()
    const old=distance, close=closeRadius
    distance=Math.max(18.15,3.46/(.884*camera.aspect*tangent))
    closeRadius=3.07/(Math.min(1,camera.aspect)*lens)
    for(const s of [state,flight?.a,flight?.b,from]) {
      if (!s) continue
      s.radius*=mix(distance/old,closeRadius/close,s.macro)
    }
    constrain()
    position()
  }
  function constrain() {
    const k=state.macro
    state.radius=clamp(state.radius,mix(5.82,1.36,k),mix(distance*1.37,closeRadius*2.74,k))
    limitElevation()
    if(k>.001) {
      state.yaw=Math.atan2(Math.sin(state.yaw),Math.cos(state.yaw))
      const half=mix(Math.PI+.45,1.06,k)
      state.yaw=clamp(state.yaw,-.461-half,-.461+half)
    }
  }

  function update(dt,time,canOrbit) {
    const reduced=motion.matches
    if(reduced)velocity=pitchSpeed=0
    if(flight){
      const f=clamp((time-flight.start)/flight.length)
      set(flight.a,flight.b,reduced?1:smooth(0,1,f))
      if(flight.arc&&!reduced) state.yaw+=Math.sin(f*Math.PI)*.091
      if(f>=1||reduced) {
        if(flight.b.macro===0) from=null
        flight=null
      }
    } else {
      if(velocity || pitchSpeed) {
        const t=Math.min(dt,.056)
        state.yaw+=velocity*t
        state.pitch+=pitchSpeed*t
        velocity*=Math.exp(-t*14)
        pitchSpeed*=Math.exp(-t*14)
        if (Math.abs(velocity)+Math.abs(pitchSpeed)<.0003) velocity=pitchSpeed=0
        constrain()
      }
      if(canOrbit && !reduced && !state.macro){
        state.yaw+=.00872*Math.cos(coast*.054)*dt
        coast+=dt
      }
    }
    position()
  }

  function stop() {
    flight=null
    velocity=pitchSpeed=coast=0
  }
  function travel(to,time,seconds,arc=false) {
    stop()
    flight={a:save(),b:to,start:time,length:seconds,arc}
  }
  function focus(point,time) {
    if(!from) from=save()
    travel({aim:point.clone(),radius:closeRadius,yaw:-.25,pitch:.078,macro:1},time,1.2,true)
  }
  function leave(time) {
    if(from) travel(from,time,1.2)
  }
  function reset(time) {
    travel(home(),time,1.13)
  }
  function drag(x,y) {
    stop()
    state.yaw+=x
    state.pitch+=y
    constrain()
    position()
  }
  function release(x,y) {
    if(motion.matches)return
    velocity=clamp(x,-2.82,2.82)
    pitchSpeed=clamp(y,-1.32,1.32)
  }
  function zoom(factor,focusY=.5) {
    stop()
    const previous=state.radius
    state.radius*=factor
    constrain()
    if(!state.macro) {
      if(state.radius<previous) {
        aim.y+=.66*(.5-focusY)*(previous-state.radius)
        aim.y=clamp(aim.y,1.52,8.39)
      } else {
        const amount=clamp((state.radius-previous)/Math.max(.001,distance-previous))
        aim.y=mix(aim.y,center.y,amount)
      }
    }
    constrain()
    position()
  }
  function frame(yaw, radius=distance, pitch=-.047, target=center, macro=0) {
    stop()
    from=null
    set(save(),{yaw,radius,pitch,aim:target,macro},1)
    position()
  }
  return {
    camera, state, resize, update, stop, focus, leave, reset, frame,drag,release,zoom,
    get distance(){return distance},
    get closeRadius(){return closeRadius},
    get moving(){return !!flight},
    get focused(){return !!from},
    get reducedMotion(){return motion.matches},
  }
}
