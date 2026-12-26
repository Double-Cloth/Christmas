import * as T from 'three'
import { span } from './layout.js'
import { clamp, mix, polar, smooth, v } from './shared.js'

export function minimumPitch(range,target) {
  const reach=range+Math.hypot(target.x,target.z)
  const floor=Math.max(.488,.131*reach+.14)
  return Math.asin(clamp((floor-target.y)/range,-1,.5))
}

const handoff=.135
const shortTurn=delta=>Math.atan2(Math.sin(delta),Math.cos(delta))
const fadeTime=.174
const closest=pose=>pose.inspection||mix(5.82,1.36,pose.macro)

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
  let outer=25,resizePitch=null
  let from=null, flight=null, velocity=0, coast=0, pitchSpeed=0
  let directed=null, lensBias=0, inspection=0, residual=null
  const alternate=camera.clone()
  const motion=matchMedia('(prefers-reduced-motion: reduce)')
  const save = () => ({...state, aim:aim.clone(),lensBias,inspection})
  const home = () => ({yaw:0,pitch:Math.max(-.047,minimumPitch(eyeDistance(distance),center)),
    radius:distance,macro:0,aim:center.clone()})

  function set(a,b,t) {
    const delta=shortTurn(b.yaw-a.yaw)
    state.yaw=a.yaw+delta*t
    state.pitch=mix(a.pitch,b.pitch,t)
    state.macro=mix(a.macro,b.macro,t)
    state.radius=mix(a.radius,b.radius,t)
    lensBias=mix(a.lensBias??0,b.lensBias??0,t)
    state.aim.lerpVectors(a.aim,b.aim,t)
  }

  // 竖屏拉至最远时继续放宽视场，镜头本身停在木屋和林线之前。
  function eyeDistance(radius=state.radius) {
    return radius<=outer?radius:outer+Math.tanh(radius-outer)
  }

  function limitElevation(pose=state) {
    const {macro:k,aim,radius}=pose
    const bottom=minimumPitch(eyeDistance(radius),aim)
    pose.pitch=clamp(pose.pitch,Math.max(bottom,mix(-.18,-.47,k)),mix(.737,.51,k))
  }
  function protect(pose) {
    const {aim,yaw,macro}=pose
    const inspecting=pose.inspection??inspection
    limitElevation(pose)
    // 推镜中途接管时，观察中心尚未到球心。按当前方位求视线与树冠安全边界的交点。
    if(macro>0||inspecting) {
      const along=aim.x*Math.sin(yaw)+aim.z*Math.cos(yaw)
      const lateral2=aim.x*aim.x+aim.z*aim.z-along*along
      // 仰拍时眼点低于视线目标，按可能碰到的最低一层树枝留出同样余量。
      const low=aim.y+Math.min(0,Math.tan(pose.pitch))*(3.62+Math.hypot(aim.x,aim.z))
      const safety=inspecting?Math.max(1.371,3.71-aim.y*.196,span(low)+.46):3.62
      if(lateral2>=safety*safety)return
      const reach=Math.sqrt(safety*safety-lateral2)-along
      // 退离枝梢后，雪坡可能要求再抬高一点。让水平净空和高度在本帧同时满足。
      for(let i=0;i<5;i++){
        const radius=reach/Math.cos(pose.pitch)
        if(radius<=pose.radius+1e-8)break
        pose.radius=radius
        limitElevation(pose)
      }
    }
  }
  function position() {
    directed=null
    const other=flight?.other??residual
    if(other)orient(alternate,other.view)
    if(camera.view?.enabled)camera.clearViewOffset()
    protect(state)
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

  function resize(w,h,room) {
    camera.aspect=alternate.aspect=w/h
    // 极窄的竖屏适当打开垂直视场，避免镜头为了容纳左右枝梢退到林后。
    const lens=Math.max(1,.46/camera.aspect)
    tangent=Math.tan(19*Math.PI/180)*lens
    camera.updateProjectionMatrix()
    const old=distance,close=closeRadius,previous=home()
    // 先用原景别中的雪地容纳工具栏。空白不足时按测得的控制栏上边界退镜。
    room??=w>h&&h<=460?64:w<=740?125:78
    // 平板临界画幅里，鹿会由树左换到老人右边。让出右侧雪地，兼顾切换前的左侧鹿角。
    const ratio=camera.aspect
    const pair=1-smooth(.77,.966,ratio)
    center.x=.687*smooth(.678,.77,ratio)*pair
    outer=25-center.x
    const half=3.675+.139*smooth(.458,.617,ratio)
    const natural=Math.max(18.15,half/(.884*ratio*tangent))+1.15*smooth(.647,.77,ratio)*pair
    const spare=.065+(natural-18.15)*.019
    const margin=clamp(room/h-spare,0,.215)
    const portrait=1-smooth(.59,.642,camera.aspect)
    distance=natural+(23.6+4.35*portrait)*margin
    center.y=4.87-(7.36-1.101*portrait)*margin
    closeRadius=3.07/(Math.min(1,camera.aspect)*lens)
    const next=home(),delta=center.clone().sub(previous.aim)
    if(!flight&&resizePitch!==null)state.pitch=resizePitch
    // 回程时 flight.b 与 from 指向同一姿态，只修正一次。
    for(const s of new Set([state,flight?.a,flight?.b,from,residual?.pose])) {
      if (!s) continue
      // 用当前景别的新旧距离之比。若直接插值两个倍率，半途拖停后反复转屏会越退越远。
      if(!s.macro&&s.pitch===previous.pitch&&Math.abs(s.radius-old)<1e-6&&
        s.aim.distanceToSquared(previous.aim)<1e-12)s.pitch=next.pitch
      s.radius*=mix(distance,closeRadius,s.macro)/mix(old,close,s.macro)
      if(!(s.inspection??(s===state?inspection:0)))s.aim.addScaledVector(delta,1-s.macro)
    }
    if(residual?.pose)residual.view=ordinary(residual.pose)
    const pitch=state.pitch
    if(flight){
      const tilt=flight.b.pitch-flight.a.pitch
      flight.tilt=flight.split?clamp(tilt,-.158,.158):tilt
      sampleTravel(flight.progress)
    }else constrain()
    position()
    // 小屏底栏迫使视线抬高时，仍保留用户原来的仰角。主动操控才换成新的仰角。
    resizePitch=!flight&&state.pitch!==pitch?pitch:null
  }
  function constrain() {
    const k=state.macro
    state.radius=clamp(state.radius,inspection?inspection:mix(5.82,1.36,k),mix(distance*1.37,closeRadius*2.74,k))
    limitElevation()
    if(k>.001) {
      const half=mix(Math.PI+.45,1.06,k)
      state.yaw=-.461+clamp(shortTurn(state.yaw+.461),-half,half)
    }
  }

  // 大角度时在远景交接。先换方位，再靠近纪念球。离开时先退远，再回到原方位。
  // 两台摄影机都沿各自的短弧运动。主机始终是占比高的那幅，点选和接管共用它。
  function sampleTravel(f) {
    const {a,b,turn,tilt,startFade,endFade,still,arc,split}=flight
    flight.progress=f
    flight.other=null
    // 收窄中段的角速度峰，保留起止的零速度。平移和推拉有自己的缓入缓出。
    const u=smooth(0,1,f),steer=u+2*(f*(1-f))**2*(1-2*f)
    const weight=still?u:smooth(startFade,endFade,f)
    const incoming=weight>=.5
    if(still){
      set(a,b,incoming?1:0)
      inspection=incoming?b.inspection??0:a.inspection
    }else{
      // 从特写进入和返回要走同一条安全边界，不能到最后一帧才允许靠近树上方。
      inspection=a.inspection||b.inspection?mix(closest(a),closest(b),u):0
      set(a,b,u)
      state.yaw=a.yaw+turn*steer
      state.pitch=a.pitch+tilt*steer
      if(incoming&&split){
        state.yaw=b.yaw-(1-steer)*turn
        state.pitch=b.pitch-(1-steer)*tilt
      }
      if(arc)state.yaw+=Math.sin(f*Math.PI)**2*arc
    }
    if(!split||weight<=0||weight>=1)return
    const pose=still?(incoming?a:b):save()
    if(!still){
      pose.yaw=incoming?a.yaw+turn*steer:b.yaw-(1-steer)*turn
      pose.pitch=incoming?a.pitch+tilt*steer:b.pitch-(1-steer)*tilt
      protect(pose)
    }
    flight.other={pose,view:ordinary(pose),weight:Math.min(weight,1-weight)}
  }

  function update(dt,time,canOrbit) {
    const reduced=motion.matches
    if(residual){
      residual.age+=dt
      if(residual.age>=fadeTime)residual=null
    }
    if(reduced)velocity=pitchSpeed=0
    if(reduced&&flight&&!flight.still){
      const next=flight.b
      stop()
      travel(next,time)
    }
    if(flight){
      const f=clamp((time-flight.start)/flight.length)
      sampleTravel(f)
      if(f>=1) {
        inspection=flight.b.inspection??0
        if(flight.b===from||flight.b.macro===0)from=null
        flight=null
      }
    } else {
      if(velocity || pitchSpeed) {
        if(pitchSpeed)resizePitch=null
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
    resizePitch=null
    if(flight?.other)residual={...flight.other,age:0}
    flight=null
    velocity=pitchSpeed=coast=0
  }
  function travel(to,time,arc=false) {
    const dest=flight?.b
    if(dest&&dest.radius===to.radius&&dest.yaw===to.yaw&&dest.pitch===to.pitch&&
      dest.macro===to.macro&&dest.aim.equals(to.aim))return
    stop()
    const delta=shortTurn(to.yaw-state.yaw),pitch=to.pitch-state.pitch
    const shift=to.aim.distanceTo(aim),lens=Math.abs((to.lensBias??0)-lensBias)
    const reach=Math.abs(to.radius-state.radius)+shift
    const swing=Math.hypot(delta,pitch)
    if(reach+swing+lens<1e-6){
      set(save(),to,1)
      inspection=to.inspection??0
      if(to===from||to.macro===0)from=null
      position()
      return
    }
    // 特写之间的物距有时很接近，焦段与视线目标却相差很远。
    const pan=shift/Math.max(2.9,Math.min(state.radius,to.radius))
    const length=Math.max(reach/17,pan,lens/20,swing/mix(1.114,.65,smooth(.342,.574,swing)),Math.abs(pitch)/.59)
    const still=motion.matches
    const seconds=still?.32:.46+1.39*smooth(0,1,length)
    const split=still||swing>.59||Math.abs(pitch)>.484
    const startFade=arc?.1:state.macro>.5?.607:.296
    const endFade=arc?.393:state.macro>.5?.9:.704
    // 手势刚接管时保留上一台的余影，等这次淡出结束再占用第二条画面通道。
    const delay=residual&&split?Math.max(0,fadeTime-residual.age-(still?0:startFade*seconds)):0
    flight={a:save(),b:to,start:time+delay,length:seconds,progress:0,
      turn:split?clamp(delta,-.217,.217):delta,tilt:split?clamp(pitch,-.158,.158):pitch,
      arc:arc&&!split?.047*clamp(length):0,split,still,startFade,endFade}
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
      fov:Math.atan(tangent*s.radius/r)*360/Math.PI+(s===state?lensBias:s.lensBias??0)}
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
      inspection=from.inspection??0
      from=null
    }
    stop()
    residual=null
    return view
  }
  function take(view=directed) {
    if(!view)return
    // 叠化中由占画面较多的机位接管，另一幅在手势开始后短暂收淡。
    const transition=view.dissolve
    if(transition){
      const previous=transition.weight>.5
      const weight=previous?1-transition.weight:transition.weight
      residual=weight?{view:previous?{...view,dissolve:null}:transition.view,age:0,weight}:null
      if(previous)view=transition.view
    }
    stop()
    from=null
    aim.copy(view.aim)
    // 竖屏宽镜头用虚拟距离还原自由态，避免结束演出时视场跳窄。
    const virtual=view.radius*Math.tan(view.fov*Math.PI/360)/tangent
    state.radius=view.radius>outer&&virtual>=outer?virtual:view.radius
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
      if(flight?.other)shot.dissolve={view:flight.other.view,weight:flight.other.weight}
      else if(residual)shot.dissolve={view:residual.view,weight:residual.weight*(1-smooth(0,fadeTime,residual.age))}
      return shot
    },
    get distance(){return distance},
    get closeRadius(){return closeRadius},
    get moving(){return !!flight},
    get focused(){return !!from},
    get reducedMotion(){return motion.matches},
  }
}
