import * as T from 'three'
import { span } from './layout.js'
import { clamp, mix, polar, smooth, v } from './shared.js'

export function minimumPitch(range,target) {
  const reach=range+Math.hypot(target.x,target.z)
  const floor=Math.max(.488,.131*reach+.14)
  return Math.asin(clamp((floor-target.y)/range,-1,.5))
}

const shortTurn=delta=>Math.atan2(Math.sin(delta),Math.cos(delta))
const closest=pose=>pose.inspection||mix(5.82,1.36,pose.macro)

// 留出起步和刹车距离，中段匀速通过，避免短程推镜在正中间冲得过猛。
export function giftGlide(t,start,end,r=.16) {
  const f=clamp((t-start)/(end-start))
  if(f<r)return f*f/(2*r*(1-r))
  if(f>1-r)return 1-(1-f)**2/(2*r*(1-r))
  return (f-r*.5)/(1-r)
}

// 从手指离开时的实际机位回正。很短的辅助动作无须占用下一段手势时间。
export function centerGift(g,reduced=false) {
  const {x,y,zoom}=g.orbit
  const offset=Math.hypot(x,y,Math.log(zoom))
  g.startOrbit=null
  if(offset<1e-6)return
  const near=offset<.066
  // 从远处操作时，机构本身也会推近。按缩放的对数预留时间，两段速度相加仍受控。
  const span=near?.492:Math.min(reduced?5.772:5.485,Math.max(.691+2.92*offset,7.75*Math.log(zoom)))
  if(g.locked<Math.min(span,1.16))return
  g.startOrbit={from:{x,y,zoom},span:Math.min(g.locked*.988,span),near}
}

export function updateGiftOrbit(g) {
  const move=g.startOrbit
  if(!move)return
  const {span,from}=move
  const w=1-giftGlide(g.elapsed,0,span,.112)
  g.orbit.x=w?from.x*w:0
  g.orbit.y=w?from.y*w:0
  // 在最大放大倍率下先让出空间，避免转向过程中近处的车头和双环掠出窄边。
  const pull=from.zoom<1?1-smooth(0,Math.min(span,.847),g.elapsed):w
  g.orbit.zoom=from.zoom**pull
  if(!w)g.startOrbit=null
}

// 输入直接沿这一帧继续，既不取整到初始角度，也不再有定时回拉。
export function takeGiftOrbit(g) {
  g.startOrbit=null
}

export function makeCamera() {
  const camera = new T.PerspectiveCamera(38, 1, .055, 178)
  const center = v(0,4.87,0)
  const aim = center.clone()
  const state = { yaw: 0, pitch: -.047, radius: 18.15, macro: 0, aim }
  let distance=state.radius, closeRadius=3.07, tangent=Math.tan(19*Math.PI/180)
  let outer=25,resizePitch=null
  let focusAt=0,from=null,flight=null, velocity=0, coast=0, pitchSpeed=0
  let directed=null, lensBias=0, inspection=0
  const motion=matchMedia('(prefers-reduced-motion: reduce)')
  const save = () => ({...state, aim:aim.clone(),lensBias,inspection})
  const home = () => ({yaw:0,pitch:Math.max(-.047,minimumPitch(eyeDistance(distance,center,0),center)),
    radius:distance,macro:0,aim:center.clone()})

  function set(a,b,t) {
    const delta=shortTurn(b.yaw-a.yaw)
    state.yaw=a.yaw+delta*t
    state.pitch=mix(a.pitch,b.pitch,t)
    state.macro=mix(a.macro,b.macro,t)
    state.radius=mix(a.radius,b.radius,t)
    lensBias=mix(a.lensBias??0,b.lensBias??0,t)
    state.aim.lerpVectors(a.aim,b.aim,t)
    for(const key of ['depth','offset','shift','roll'])state[key]=mix(a[key]??0,b[key]??0,t)
  }

  // 竖屏拉至最远时继续放宽视场，镜头本身停在木屋和林线之前。
  function edgeOf(target,yaw) {
    // 注视点偏离树心时，按视线所在的弦计算外沿。背向树枝看出去时仍可保留完整的眼距。
    const along=target.x*Math.sin(yaw)+target.z*Math.cos(yaw)
    const across=target.x*Math.cos(yaw)-target.z*Math.sin(yaw)
    return Math.min(outer,Math.sqrt(26*26-across*across)-along-1)
  }
  function eyeDistance(radius,target=aim,yaw=state.yaw) {
    const edge=edgeOf(target,yaw)
    return radius<=edge?radius:edge+Math.tanh(radius-edge)
  }

  function limitElevation(pose=state) {
    const {macro:k,aim,radius}=pose
    const bottom=minimumPitch(eyeDistance(radius,aim,pose.yaw),aim)
    pose.pitch=clamp(pose.pitch,Math.max(bottom,mix(-.18,-.47,Math.max(k,pose.depth??0))),mix(.737,.51,k))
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
  function position(view=null) {
    directed=view
    protect(state)
    orient(directed??ordinary())
  }

  function resize(w,h,room) {
    camera.aspect=w/h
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
    for(const s of new Set([state,flight?.a,flight?.b,from])) {
      if (!s) continue
      // 用当前景别的新旧距离之比。若直接插值两个倍率，半途拖停后反复转屏会越退越远。
      if(!s.macro&&s.pitch===previous.pitch&&Math.abs(s.radius-old)<1e-6&&
        s.aim.distanceToSquared(previous.aim)<1e-12)s.pitch=next.pitch
      s.radius*=mix(distance,closeRadius,s.macro)/mix(old,close,s.macro)
      if(!(s.inspection??(s===state?inspection:0)))s.aim.addScaledVector(delta,1-s.macro)
    }
    const pitch=state.pitch
    if(flight){
      flight.tilt=flight.b.pitch-flight.a.pitch
      sampleTravel(flight.progress)
    }else constrain()
    // 更新自由视角的同时保留分镜，下一帧前的拾取也要使用屏幕上的眼位。
    position(directed)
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

  // 先按三次曲线升到匀速，末段对称收住。返回的是速度积分，起停处速度和加速度都为零。
  function ease(t,ramp){
    const x=Math.min(t,1-t)
    const q=x/ramp
    const d=(x<ramp?ramp*q*q*q*(1-.5*q):x-.5*ramp)/(1-ramp)
    return t<.5?d:1-d
  }

  // 远距离环绕时留在树冠外侧。入镜最后再推近，离开时先拉出，焦距在同一台相机上变化。
  function sampleTravel(f) {
    const {a,b,turn,tilt,length,ramp,nearEnd,nearStart,dolly,clearance}=flight
    flight.progress=f
    const steer=ease(f,ramp)
    const u=nearEnd?ease(clamp(1-(1-f)*length/dolly),.24):
      nearStart?ease(clamp(f*length/dolly),.24):ease(f,.24)
    inspection=a.inspection||b.inspection?mix(closest(a),closest(b),u):0
    set(a,b,u)
    state.yaw=a.yaw+turn*steer
    state.pitch=a.pitch+tilt*steer
    if(clearance)state.radius+=clearance*Math.sin(Math.PI*steer)**2
    // 极窄屏需要的虚拟距离可能超出林线。让视场随推镜过渡，避免碰到远端时突然变焦。
    lensBias=mix(field(a),field(b),u)-angleOf(state.radius)
  }

  function update(dt,time,canOrbit) {
    const reduced=motion.matches
    if(reduced)velocity=pitchSpeed=0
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
    // 提前拖停也允许继续读祝福，不必等到原来的绕行结束。
    if(flight&&from)focusAt=Math.min(focusAt,flight.start+flight.length*flight.progress)
    resizePitch=null
    flight=null
    velocity=pitchSpeed=coast=0
  }
  function travel(to,time) {
    const dest=flight?.b
    if(dest&&dest.radius===to.radius&&dest.yaw===to.yaw&&dest.pitch===to.pitch&&
      dest.macro===to.macro&&dest.aim.equals(to.aim))return
    stop()
    const a=save(),turn=shortTurn(to.yaw-a.yaw),tilt=to.pitch-a.pitch
    const shift=to.aim.distanceTo(aim),lens=Math.abs(field(to)-field(a))
    const reach=Math.abs(to.radius-a.radius)+shift
    const swing=Math.hypot(turn,tilt)
    if(reach+swing+lens+Math.abs(a.shift-(to.shift??0))+Math.abs(a.roll-(to.roll??0))<1e-6){
      set(a,to,1)
      inspection=to.inspection??0
      if(to===from||to.macro===0)from=null
      position()
      return
    }
    const reduced=motion.matches
    const pan=shift/Math.max(2.9,Math.min(a.radius,to.radius))
    const measure=Math.max(reach/17,pan,lens/20,swing/1.114,Math.abs(tilt)/.59)
    // 正面景别继续按原节拍推进。背面多出的角差需要实走，不能摊在两秒的推镜里。
    const normal=.46+1.39*smooth(0,1,measure)
    const limit=mix(.485,.207,smooth(.545,.59,swing))*(reduced?.88:1)
    const drive=swing/limit
    const run=Math.min(.105*drive,reduced?.82:.64)
    const minimum=Math.max(normal,Math.abs(to.radius-a.radius)/(a.macro||to.macro?11.26:10.36),(lens/19.6)/.76,shift/(2.975*.76))
    const length=Math.max(minimum,drive+run)
    const ramp=Math.min(.24,1-drive/length,reduced?.82/length:.64/length)
    const dolly=Math.min(length,Math.max(minimum,Math.abs(eyeDistance(a.radius,a.aim,a.yaw)-eyeDistance(to.radius,to.aim,to.yaw))/11))
    const nearEnd=to.radius<a.radius*.68,nearStart=a.radius<to.radius*.68
    const clearance=Math.max(0,8.91-Math.max(a.radius,to.radius))*smooth(.42,1.29,swing)
    flight={a,b:to,start:time,length,progress:0,turn,tilt,ramp,dolly,nearEnd,nearStart,clearance}
  }
  function focus(point,time) {
    if(!from) from=save()
    travel({aim:point.clone(),radius:closeRadius,yaw:-.25,pitch:.078,macro:1},time)
    focusAt=flight?flight.start+Math.max(0,flight.length-1.85):time
  }
  function focusAge(time) {
    return from?Math.max(0,time-focusAt):0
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
    lensBias=inspection=0
    from=null
    set(save(),{yaw,radius,pitch,aim:target,macro},1)
    position()
  }
  // 分镜与用户共用这一台相机。焦平面、滚转和垂直移轴在接管帧原样保留。
  const angleOf=(radius,target,yaw)=>Math.atan(tangent*radius/eyeDistance(radius,target,yaw))*360/Math.PI
  const field=s=>angleOf(s.radius,s.aim,s.yaw)+(s.lensBias??0)
  function ordinary(s=state) {
    const radius=eyeDistance(s.radius,s.aim,s.yaw)
    return {yaw:s.yaw,pitch:s.pitch,aim:s.aim.clone(),radius,
      macro:s.macro+(s.depth??0),focus:radius+(s.offset??0),roll:s.roll??0,shift:s.shift??0,
      fov:angleOf(s.radius,s.aim,s.yaw)+(s===state?lensBias:s.lensBias??0)}
  }
  function orient(view) {
    const {yaw,pitch,radius,aim,fov,roll}=view
    camera.position.copy(polar(radius*Math.cos(pitch),yaw,radius*Math.sin(pitch))).add(aim)
    const lens=camera.fov!==fov
    camera.fov=fov
    if(view.shift){
      camera.setViewOffset(camera.aspect,1,0,view.shift,camera.aspect,1)
    }else if(camera.view?.enabled)camera.clearViewOffset()
    else if(lens)camera.updateProjectionMatrix()
    camera.lookAt(aim)
    if(roll)camera.rotateZ(roll)
    camera.updateMatrixWorld()
  }
  function direct(view) {
    directed=view
    orient(view)
  }
  function depart() {
    const view=directed??(from?ordinary():null)
    if(from){
      set(save(),from,1)
      inspection=from.inspection??0
      from=null
    }
    stop()
    return view
  }
  function take(view=directed) {
    if(!view)return
    stop()
    from=null
    directed=null
    aim.copy(view.aim)
    // 极窄屏两端用眼距和视场还原虚拟距离，避免接管时相机穿过林线。
    const virtual=view.radius*Math.tan(view.fov*Math.PI/360)/tangent
    const edge=edgeOf(aim,view.yaw)
    state.radius=view.radius<=edge?view.radius:virtual<=distance*1.37&&Math.abs(eyeDistance(virtual,aim,view.yaw)-view.radius)<1e-7
      ?virtual:edge+Math.atanh(Math.min(.99999999,view.radius-edge))
    inspection=view.radius<5.82||view.macro>.2&&view.radius<12?Math.min(view.radius,1.89):0
    state.yaw=view.yaw
    state.pitch=view.pitch
    state.macro=0
    state.depth=view.macro??0
    state.offset=(view.focus??view.radius)-view.radius
    state.shift=view.shift??0
    state.roll=view.roll??0
    lensBias=view.fov-angleOf(state.radius)
    orient(ordinary())
  }
  return {
    camera,state,resize,update,stop,focus,focusAge,leave,reset,frame,drag,release,zoom,
    direct,take,depart,freeView:()=>ordinary(),front:()=>ordinary(home()),
    get view(){return directed??ordinary()},
    get distance(){return distance},
    get closeRadius(){return closeRadius},
    get moving(){return !!flight},
    get focused(){return !!from},
    get reducedMotion(){return motion.matches},
  }
}
