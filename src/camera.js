import * as T from 'three'
import { clamp, mix, polar, smooth, v } from './shared.js'

export function minimumPitch(range,target) {
  const reach=range+Math.hypot(target.x,target.z)
  const floor=Math.max(.488,.131*reach+.14)
  return Math.asin(clamp((floor-target.y)/range,-1,.5))
}

const handoff=.135

// 小偏角缓缓回正。大幅转动过的特写要保留两台机位，不能在上弦、触球时绕回正面。
export function centerGift(g,reduced=false) {
  const {x,y,zoom}=g.orbit
  const offset=Math.hypot(x,y,Math.log(zoom))
  g.startOrbit=null
  g.orbitEnd=0
  if(offset<1e-6)return
  const span=Math.min(g.locked*.92,reduced?.193:g.action==='wind'?.346:.492)
  const near=!reduced&&offset<.066&&span>.38
  g.orbitEnd=near?0:span+handoff
  g.startOrbit={from:g.orbit,at:0,span,initial:1,weight:1,near}
  g.orbit=near?{...g.orbit}:{x:0,y:0,zoom:1}
}

export function updateGiftOrbit(g) {
  const move=g.startOrbit
  if(!move)return
  const {at,span,initial,from}=move
  const w=initial*(1-smooth(at,Math.min(at+span,g.locked),g.elapsed))
  move.weight=w
  if(move.near){
    g.orbit.x=from.x*w
    g.orbit.y=from.y*w
    g.orbit.zoom=1+(from.zoom-1)*w
  }
  if(!w)g.startOrbit=null
}

// 拖动、滚轮或双指缩放立即接手占比高的那一幅，余下的一幅只淡出一次。
export function takeGiftOrbit(g) {
  const move=g.startOrbit
  if(!move||move.held)return
  if(move.near){g.startOrbit=null;return}
  const {from,weight}=move
  const other=weight>.5?g.orbit:from
  if(weight>.5)g.orbit=from
  const keep=Math.min(weight,1-weight)
  g.startOrbit=keep?{from:other,at:g.elapsed,span:handoff,initial:keep,weight:keep,held:true}:null
}

export function makeCamera() {
  const camera = new T.PerspectiveCamera(38, 1, .055, 178)
  const center = v(0,4.87,0)
  const aim = center.clone()
  const state = { yaw: 0, pitch: -.047, radius: 18.15, macro: 0, aim }
  let distance=state.radius, closeRadius=3.07, tangent=Math.tan(19*Math.PI/180)
  let from=null, flight=null, velocity=0, coast=0, pitchSpeed=0
  let directed=null, lensBias=0, inspection=0, residual=null
  const alternate=camera.clone()
  const motion=matchMedia('(prefers-reduced-motion: reduce)')
  const save = () => ({...state, aim:aim.clone(),lensBias})
  const home = () => ({yaw:0,pitch:Math.max(-.047,minimumPitch(eyeDistance(distance),center)),
    radius:distance,macro:0,aim:center.clone()})

  function set(a,b,t) {
    const delta=Math.atan2(Math.sin(b.yaw-a.yaw),Math.cos(b.yaw-a.yaw))
    state.yaw=a.yaw+delta*t
    state.pitch=mix(a.pitch,b.pitch,t)
    state.macro=mix(a.macro,b.macro,t)
    state.radius=mix(a.radius,b.radius,t)
    lensBias=mix(a.lensBias??0,b.lensBias??0,t)
    state.aim.lerpVectors(a.aim,b.aim,t)
  }

  // 竖屏拉至最远时继续放宽视场，镜头本身停在木屋和林线之前。
  function eyeDistance(radius=state.radius) {
    return radius<=25?radius:25+Math.tanh(radius-25)
  }

  function limitElevation() {
    const k=state.macro
    const bottom=minimumPitch(eyeDistance(),aim)
    state.pitch=clamp(state.pitch,Math.max(bottom,mix(-.18,-.47,k)),mix(.737,.51,k))
  }
  function position() {
    directed=null
    if(residual)orient(alternate,residual.view)
    if(camera.view?.enabled)camera.clearViewOffset()
    limitElevation()
    // 推镜中途接管时，观察中心尚未到球心。按当前方位求视线与树冠安全边界的交点。
    if(state.macro>0||inspection) {
      const along=aim.x*Math.sin(state.yaw)+aim.z*Math.cos(state.yaw)
      const lateral2=aim.x*aim.x+aim.z*aim.z-along*along
      const safety=inspection?Math.max(1.371,3.71-aim.y*.196):3.62
      const nearest=Math.sqrt(Math.max(0,safety**2-lateral2))-along
      if(lateral2<safety*safety)state.radius=Math.max(state.radius,nearest/Math.cos(state.pitch))
      limitElevation()
    }
    const range=eyeDistance()
    const fov=Math.atan(tangent*state.radius/range)*360/Math.PI+lensBias
    if(Math.abs(fov-camera.fov)>.00001){
      camera.fov=fov
      camera.updateProjectionMatrix()
    }
    camera.position.copy(polar(range*Math.cos(state.pitch),state.yaw,range*Math.sin(state.pitch))).add(aim)
    camera.lookAt(aim)
    camera.updateMatrixWorld()
  }

  function resize(w,h) {
    camera.aspect=alternate.aspect=w/h
    // 极窄的竖屏适当打开垂直视场，避免镜头为了容纳左右枝梢退到林后。
    const lens=Math.max(1,.46/camera.aspect)
    tangent=Math.tan(19*Math.PI/180)*lens
    camera.updateProjectionMatrix()
    const old=distance, close=closeRadius, oldCenter=center.y
    // 矮横屏只有一排按钮，窄竖屏的播放条在按钮上方。先用原景别的雪地，再为不足的部分退镜。
    const room=w>h&&h<=460?64:w<=740?122:w<1570?77:0
    const natural=Math.max(18.15,3.64/(.884*camera.aspect*tangent))
    const spare=.065+(natural-18.15)*.019
    const margin=clamp(room/h-spare,0,.215)
    const portrait=1-smooth(.59,.642,camera.aspect)
    distance=natural+(23.6+4.35*portrait)*margin
    center.y=4.87-(7.36-1.101*portrait)*margin
    closeRadius=3.07/(Math.min(1,camera.aspect)*lens)
    // 回程时 flight.b 与 from 指向同一姿态，只修正一次。
    for(const s of new Set([state,flight?.a,flight?.b,from])) {
      if (!s) continue
      s.radius*=mix(distance/old,closeRadius/close,s.macro)
      if(!inspection)s.aim.y+=(center.y-oldCenter)*(1-s.macro)
    }
    constrain()
    position()
  }
  function constrain() {
    const k=state.macro
    state.radius=clamp(state.radius,inspection?inspection:mix(5.82,1.36,k),mix(distance*1.37,closeRadius*2.74,k))
    limitElevation()
    if(k>.001) {
      state.yaw=Math.atan2(Math.sin(state.yaw),Math.cos(state.yaw))
      const half=mix(Math.PI+.45,1.06,k)
      state.yaw=clamp(state.yaw,-.461-half,-.461+half)
    }
  }

  function update(dt,time,canOrbit) {
    const reduced=motion.matches
    if(residual){
      residual.age+=dt
      if(residual.age>=.174||reduced)residual=null
    }
    if(reduced)velocity=pitchSpeed=0
    if(flight){
      const f=clamp((time-flight.start)/flight.length)
      set(flight.a,flight.b,reduced?1:smooth(0,1,f))
      if(flight.arc&&!reduced) state.yaw+=Math.sin(f*Math.PI)**2*.057
      if(f>=1||reduced) {
        if(flight.b.macro===0){
          from=null
          inspection=0
        }
        flight=null
      }
    } else {
      if(velocity || pitchSpeed) {
        // 对指数衰减积分，使松手余量在低帧率和高刷屏上相同。
        const decay=Math.exp(-dt*16)
        state.yaw+=velocity*(1-decay)/16
        state.pitch+=pitchSpeed*(1-decay)/16
        velocity*=decay
        pitchSpeed*=decay
        if (Math.abs(velocity)+Math.abs(pitchSpeed)<.0003) velocity=pitchSpeed=0
        constrain()
      }
      if(canOrbit && !reduced && !state.macro&&!inspection){
        state.yaw+=.0061*Math.cos(coast*.054)*dt
        coast+=dt
      }
    }
    position()
  }

  function stop() {
    flight=null
    velocity=pitchSpeed=coast=0
  }
  function travel(to,time,arc=false) {
    stop()
    const delta=to.yaw-state.yaw
    const turn=Math.abs(Math.atan2(Math.sin(delta),Math.cos(delta)))
    const reach=Math.abs(to.radius-state.radius)+to.aim.distanceTo(aim)
    const length=Math.max(reach/17,turn/1.63,Math.abs(to.pitch-state.pitch)/.59)
    const seconds=.46+1.39*smooth(0,1,length)
    flight={a:save(),b:to,start:time,length:seconds,arc}
  }
  function focus(point,time) {
    if(!from) from=save()
    travel({aim:point.clone(),radius:closeRadius,yaw:-.25,pitch:.078,macro:1},time,true)
  }
  function leave(time) {
    if(from) travel(from,time)
  }
  function reset(time) {
    from=null
    travel(home(),time)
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
    velocity=clamp(x,-1.44,1.44)
    pitchSpeed=clamp(y,-.78,.78)
  }
  function zoom(factor,focusY=.5) {
    stop()
    const previous=state.radius
    state.radius*=factor
    constrain()
    if(!state.macro) {
      if(state.radius<previous) {
        const dy=.66*(.5-focusY)*(previous-state.radius)
        aim.y=clamp(aim.y+dy,Math.min(1.52,aim.y),Math.max(8.39,aim.y))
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
    residual=null
    lensBias=inspection=0
    from=null
    set(save(),{yaw,radius,pitch,aim:target,macro},1)
    position()
  }
  // 分镜保留独立的焦距、视线、滚转和未取模的轨道角，不改写用户的自由机位。
  function ordinary(s=state) {
    const r=eyeDistance(s.radius)
    return {...s,aim:s.aim.clone(),radius:r,focus:r,roll:0,
      fov:Math.atan(tangent*s.radius/r)*360/Math.PI+(s===state?lensBias:0)}
  }
  function orient(eye,view) {
    const {yaw,pitch,radius,aim,fov,roll}=view
    eye.position.copy(polar(radius*Math.cos(pitch),yaw,radius*Math.sin(pitch))).add(aim)
    if(view.shift){
      eye.fov=fov
      eye.setViewOffset(eye.aspect,1,0,view.shift,eye.aspect,1)
    }else if(eye.view?.enabled) {
      eye.fov=fov
      eye.clearViewOffset()
    }else if(eye.fov!==fov||eye===alternate) {
      eye.fov=fov
      eye.updateProjectionMatrix()
    }
    eye.lookAt(aim)
    if(roll)eye.rotateZ(roll)
    eye.updateMatrixWorld()
  }
  function direct(view) {
    residual=null
    directed=view
    orient(camera,view)
    if(view.dissolve)orient(alternate,view.dissolve.view)
  }
  function depart() {
    const shot=directed?.dissolve?.weight>.5?directed.dissolve.view:directed
    const view=shot?{...shot,dissolve:null}:from?ordinary():null
    if(from) {
      set(save(),from,1)
      from=null
    }
    stop()
    return view
  }
  function take(view=directed) {
    if(!view)return
    // 叠化中由占画面较多的机位接管，另一幅在手势开始后短暂收淡。
    const transition=view.dissolve
    if(transition){
      const previous=transition.weight>.5
      residual={view:previous?view:transition.view,age:0,weight:previous?1-transition.weight:transition.weight}
      if(previous)view=transition.view
    }
    stop()
    from=null
    aim.copy(view.aim)
    // 竖屏宽镜头用虚拟距离还原自由态，避免结束演出时视场跳窄。
    const virtual=view.radius*Math.tan(view.fov*Math.PI/360)/tangent
    state.radius=view.radius>25&&virtual>=25?virtual:view.radius
    inspection=view.radius<5.82||view.macro>.2&&view.radius<12?Math.min(view.radius,1.89):0
    state.yaw=view.yaw
    state.pitch=view.pitch
    state.macro=0
    // 接管后保留焦段。复位或前往纪念球时随行程平滑拉回，松手不自动推近。
    lensBias=view.fov-Math.atan(tangent*state.radius/eyeDistance())*360/Math.PI
    position()
  }
  return {
    camera, alternate, state, resize, update, stop, focus, leave, reset, frame,drag,release,zoom,
    direct,take,depart,freeView:()=>ordinary(),front:()=>ordinary(home()),
    get view(){
      if(directed)return directed
      const shot=ordinary()
      if(residual)shot.dissolve={view:residual.view,weight:residual.weight*(1-smooth(0,.174,residual.age))}
      return shot
    },
    get distance(){return distance},
    get closeRadius(){return closeRadius},
    get moving(){return !!flight},
    get focused(){return !!from},
    get reducedMotion(){return motion.matches},
  }
}
