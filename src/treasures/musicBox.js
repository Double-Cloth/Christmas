import * as T from 'three'
import { clamp, group, mesh, mix, polar, random, shader, smooth, TAU, v } from '../shared.js'
import { reflection, worldVertex } from '../materials.js'
import { align, bench, cutout, half, halo, hollow, motes, outline, press, rad, star, xAxis, zAxis } from './heritage.js'
import { performances } from '../selection.js'
import { arc, listenTime } from '../cast/track.js'
import { figure, lantern, tinyFir } from './heritageFigures.js'

// 「留灯」的四个两秒小节。凸点、簧片和 Web Audio 共用绝对击弦时刻。
export const melody = [
  [.49,74],[.84,78],[1.18,81],[1.53,86],[1.86,83],
  [2.17,78],[2.49,81],[2.82,78],[3.15,76],[3.68,73],
  [4.02,74],[4.36,78],[4.71,83],[5.02,86],[5.35,88],[5.68,85],
  [6.01,81],[6.35,78],[6.7,76],[7.03,69],[7.37,74],
]

const tones=[...new Set(melody.map(([,key])=>key))].sort((a,b)=>a-b)
const face=[half,0,0], horizontal=[0,0,half]
const moduleSize=.00518
const teeth=[10,24,14]
const pitch=count=>count*moduleSize*.5
const trim=(p,r,a)=>[p+r*Math.cos(a),r*Math.sin(a)]
const angle=t=>TAU*(.14*smooth(0,1.14,t)+.86*smooth(.22,8,t))
const platterHeight=lift=>mix(.221,.29,lift)

// 前后各 0.4 秒线性起落速，匀速段 12 秒一圈，停在第五等分的第三枚嵌花。
export function dialAngle(age) {
  const t=clamp(age-.4,0,7.6)
  return (t<.4?t*t/.8:t<7.2?t-.2:7.2-(7.6-t)**2/.8)*Math.PI/6
}

// 齿轮共模数，按二十度压力角构造渐开线轮廓。中间轮反转，邻轮按齿数比减速。
export function gearAngle(index,drive) {
  return (index%2?Math.PI:0)/teeth[index]+(index%2?-1:1)*drive*teeth[0]/teeth[index]
}
function gearShape(n) {
  const r=pitch(n), outer=r+moduleSize, root=r-1.22*moduleSize
  const pressure=rad(20), base=r*Math.cos(pressure)
  const involute=a=>Math.tan(a)-a
  const halfWidth=x=>Math.PI/(2*n)+involute(pressure)-involute(Math.acos(Math.min(1,base/x)))-.06/n
  const points=[]
  for(let i=0;i<n;i++){
    const a=i*TAU/n
    points.push(trim(0,root,a-Math.PI/n))
    for(let k=0;k<=5;k++){
      const radius=mix(root,outer,k/5)
      points.push(trim(0,radius,a-halfWidth(radius)))
    }
    for(let k=5;k>=0;k--){
      const radius=mix(root,outer,k/5)
      points.push(trim(0,radius,a+halfWidth(radius)))
    }
  }
  const shape=outline(points)
  const bore=new T.Path()
  bore.absarc(0,0,r*.19,0,TAU,true)
  shape.holes.push(bore)
  const spokes=n===24?6:n===14?7:4
  for(let i=0;i<spokes;i++){
    const a=i*TAU/spokes
    const size=TAU/spokes
    const hole=new T.Path()
    hole.absarc(0,0,r*.67,a+.084,a+size-.084,false)
    hole.absarc(0,0,r*.32,a+size-.173,a+.173,true)
    hole.closePath()
    shape.holes.push(hole)
  }
  return cutout(shape,.009,.00034,18)
}

function gears(parent,b) {
  const panel=group(parent,v(.176,.072,.287))
  panel.rotation.x=-.69
  const casing=group(panel),wheels=[]
  let x=0
  for(const [i,n] of teeth.entries()){
    if(i)x+=pitch(teeth[i-1])+pitch(n)
    const r=pitch(n)
    const wheel=group(panel,v(x,0,0))
    b.disc(casing,'bronze',x,0,-.019,.012,.039,face,14,.017)
    b.disc(casing,'pewter',x,0,.006,r*.151,.017,face,14)
    b.block(casing,'gunmetal',x,0,.015,r*.21,.001,.0007)
    b.part(wheel,gearShape(n),i===2?'copper':'gold')
    b.band(wheel,'polish',0,0,.004,r*.705,.00093)
    b.band(wheel,'brass',0,0,.005,r*.265,.0012)
    if(i===1)for(let j=0;j<6;j++){
      const a=j*TAU/6
      b.disc(wheel,'pewter',r*.482*Math.cos(a),r*.482*Math.sin(a),.005,.0018,.002,face,8)
    }
    wheels.push(press(wheel))
  }
  b.block(casing,'fir',.094,-.015,-.031,.241,.108,.027,.012)
  b.block(casing,'brass',.094,-.066,-.014,.241,.006,.017,.003)
  b.block(casing,'gold',.094,.035,-.014,.241,.005,.008,.002)
  press(casing)
  const cam=group(panel,v(pitch(10)+pitch(24),0,.014))
  b.disc(cam,'brass',.019,.022,0,.008,.011,face,20)
  b.disc(cam,'polish',.019,.022,.006,.004,.005,face,12)
  press(cam)
  const link=b.rod(panel,'gold',v(),v(.01,.07,0),.0046)
  const lever=b.rod(panel,'brass',v(),v(.01,.07,0),.0056)
  const catchPin=b.oval(panel,'copper',0,0,0,.008)
  const follower=group(parent,v(.162,0,.121))
  b.disc(follower,'brass',0,.023,0,.015,.016)
  b.disc(follower,'fir',0,.011,0,.012,.018)
  b.oval(follower,'gold',0,0,0,.008)
  press(follower)
  const crank=v(),pin=v()
  return function turn(drive,lift) {
    for(const [i,wheel] of wheels.entries())wheel.rotation.z=gearAngle(i,drive)
    cam.rotation.z=wheels[1].rotation.z
    crank.set(.019,.022,.008).applyAxisAngle(zAxis,cam.rotation.z).add(cam.position)
    pin.set(.063,.062+.049*lift,.02)
    align(link,crank,pin)
    catchPin.position.copy(pin)
    // 连杆末端的球头抵住盘下的随动座，升降途中保持两端销轴相接。
    follower.position.y=platterHeight(lift)-.1
    align(lever,pin,crank.subVectors(follower.position,panel.position).applyAxisAngle(xAxis,-panel.rotation.x))
  }
}

function barrel(parent,b) {
  const base=group(parent,v(-.021,.087,.243))
  base.name='音筒与音梳'
  const drum=group(base)
  const cradle=group(base)
  b.disc(drum,'brass',0,0,0,.044,.295,horizontal,48)
  b.disc(cradle,'gunmetal',0,0,0,.009,.396,horizontal)
  for(const side of [-1,1]){
    b.disc(drum,'gold',.147*side,0,0,.049,.014,horizontal,32)
    b.band(drum,'polish',.139*side,0,0,.044,.0019,[0,half,0])
    b.disc(drum,'copper',.157*side,0,0,.026,.012,horizontal)
    b.block(cradle,'fir',side*.169,-.028,0,.014,.083,.046,.006)
    b.block(cradle,'brass',side*.169,-.07,0,.023,.008,.052,.003)
    b.disc(cradle,'gold',side*.169,.004,0,.023,.016,horizontal)
  }
  b.block(cradle,'brass',0,-.054,.092,.312,.017,.039,.004)
  b.block(cradle,'bronze',0,-.068,.092,.299,.012,.034,.003)
  b.block(cradle,'fir',0,-.051,.096,.279,.018,.032,.003)
  b.block(cradle,'gold',0,-.044,.108,.318,.005,.005,.001)
  const tineX=key=>(tones.indexOf(key)-(tones.length-1)*.5)*.027
  // 凸点在滚筒上的纬度由击弦时刻反算。转到固定触点的一刻，音梳刚好被顶开。
  const combAngle=.27
  for(const [at,key] of melody) {
    const a=combAngle+angle(at)
    b.disc(drum,'polish',tineX(key),.047*Math.sin(a),.047*Math.cos(a),.0027,.011,[half-a,0,0],9,.0037)
  }
  const tines=[]
  for(const [j,key] of tones.entries()){
    const x=tineX(key),y=-.046+.0043*j,z=.105-.0021*j
    const root=group(base,v(x,y,z))
    const distance=Math.hypot(z-.05,y-.014)
    const reed=group(root)
    b.part(reed,new T.BoxGeometry(.017,.003,distance,1,1,8),j%3?'pewter':'polish',v(0,0,-distance/2))
    b.block(reed,'brass',0,0,-distance+.005,.017,.0035,.003)
    b.disc(reed,'brass',0,.001,-.007,.0029,.002,null,9)
    b.block(cradle,'brass',x,y*.5-.033,z-.006,.019,y+.057,.011,.001)
    press(reed)
    root.rotation.x=Math.atan2(.014-y,z-.05)
    const {position,normal}=reed.children[0].geometry.attributes
    position.setUsage(T.DynamicDrawUsage)
    normal.setUsage(T.DynamicDrawUsage)
    tines.push({key,distance,position,normal,initial:position.clone(),axes:normal.clone(),bend:0})
  }
  press(cradle)
  press(drum)
  return function play(t,s,damping) {
    drum.rotation.x=angle(s)
    for(const tine of tines) {
      const {key,distance,position,normal,initial,axes}=tine
      let bend=0
      const ring=age=>age<-.046?0:age<0?.093*smooth(-.046,0,age):.093*Math.cos(98*age)*Math.exp(-age*10.6)
      for(const [when,n] of melody)if(n===key)bend+=ring(s-when)
      if(key===78)bend+=ring(t-5.731)
      bend*=damping
      // 簧片的根部固定，悬臂末端弯曲最大。同步修正法线，让反光跟随余振。
      if(Math.abs(bend)<.00005)bend=0
      if(tine.bend===bend)continue
      tine.bend=bend
      for(let j=0;j<initial.count;j++){
        const u=-initial.getZ(j)/distance
        const tilt=2*bend*u
        position.setY(j,initial.getY(j)+bend*distance*u*u)
        normal.setY(j,axes.getY(j)-axes.getZ(j)*tilt)
        normal.setZ(j,axes.getZ(j)+axes.getY(j)*tilt)
      }
      position.needsUpdate=normal.needsUpdate=true
    }
  }
}

// 轮齿与棘爪共用同一个多边形截面。按 +Y 方向与齿面相交的位置求棘爪行程，
// 上弦时轮齿带动棘爪，两次卡位后由套筒内的离合器放开前轴。
function escapement(socket,b) {
  const teeth=8,divisions=24,step=TAU/(teeth*divisions)
  const edge=Array.from({length:divisions},(_,i)=>{
    const t=i/divisions
    return .0195+.004*smooth(.085,.7,t)*(1-smooth(.7,.944,t))
  })
  const shape=outline(Array.from({length:teeth*divisions},(_,i)=>{
    const r=edge[i%divisions]
    return [-Math.sin(i*step)*r,Math.cos(i*step)*r]
  }))
  const bore=new T.Path()
  bore.absarc(0,0,.008,0,TAU,true)
  shape.holes.push(bore)
  const wheel=group(socket.parent,v(0,.079,.043))
  wheel.name='发条棘轮'
  b.part(wheel,cutout(shape,.008),'copper')
  b.band(wheel,'polish',0,0,.004,.016,.0011)
  b.disc(wheel,'brass',0,0,.001,.012,.012,face)
  for(let i=0;i<teeth;i++){
    const a=i*TAU/teeth
    b.disc(wheel,'bronze',.014*Math.cos(a),.014*Math.sin(a),.004,.0011,.001,face,9)
  }
  press(wheel)
  const pawl=group(socket.parent,v(0,.099,.043))
  pawl.name='发条棘爪'
  b.part(pawl,cutout([[0,0],[.0025,.006],[.0025,.018],[-.0025,.018],[-.0025,.006]],.006),'gold')
  b.block(pawl,'copper',0,.007,0,.008,.002,.007,.0007)
  press(pawl)
  // 两根夹板形成贯通的滑槽，铜舌沿轮径起落，后方的桥板固定在轴套上。
  b.block(socket,'enamel',0,.108,.023,.019,.02,.017,.005)
  b.block(socket,'brass',0,.113,.033,.02,.006,.012,.001)
  for(const s of [-1,1])b.block(socket,'brass',.006*s,.113,.043,.005,.006,.011,.001)
  b.block(socket,'gold',0,.113,.049,.017,.006,.003,.001)
  return drive=>{
    wheel.rotation.z=-drive
    const phase=drive/step
    const i=Math.floor(phase)%divisions
    const a=(phase-Math.floor(phase))*step
    const r=edge[i],s=edge[(i+1)%divisions]
    pawl.position.y=.079+r*s*Math.sin(step)/(r*Math.sin(a)+s*Math.sin(step-a))
  }
}

function windingKey(parent,b) {
  // 先在丝绒和星花之间落座，再让外壳通过两只耳轴翻起。底台顶面在 .013。
  const bearing=group(parent,v(-.365,.074,.248))
  bearing.name='发条底座'
  const foot=group(bearing)
  foot.name='发条支座'
  b.disc(foot,'bronze',0,-.058,0,.048,.006,null,40,.05)
  b.disc(foot,'fir',0,-.043,0,.039,.025,null,40,.047)
  b.band(foot,'gold',0,-.054,0,.046,.0015,face,40)
  b.disc(foot,'brass',0,-.029,0,.039,.005,null,40)
  b.disc(foot,'enamel',0,-.025,0,.035,.004,null,40)
  for(const s of [-1,1]){
    b.block(foot,'enamel',s*.026,-.011,0,.009,.032,.029,.004)
    b.disc(foot,'brass',s*.026,0,0,.015,.009,horizontal)
    b.disc(foot,'gold',s*.033,0,0,.009,.005,horizontal)
    b.block(foot,'bronze',s*.0355,0,0,.001,.002,.011,0,[.63,0,0])
  }
  b.disc(foot,'pewter',0,0,0,.006,.068,horizontal)
  press(foot)
  const pivot=group(bearing)
  pivot.name='发条翻架'
  const socket=group(pivot)
  socket.name='发条轴套'
  b.disc(socket,'fir',0,0,0,.014,.04,horizontal)
  b.block(socket,'enamel',0,.04,0,.04,.072,.025,.01)
  b.block(socket,'brass',0,.038,.012,.029,.042,.005,.002)
  b.block(socket,'fir',0,.038,.014,.023,.037,.004,.002)
  b.disc(socket,'enamel',0,.079,0,.032,.03,face,40)
  b.disc(socket,'brass',0,.079,.019,.029,.012,face,40)
  b.band(socket,'gold',0,.079,.025,.026,.002)
  b.disc(socket,'bronze',0,.079,.03,.017,.01,face)
  b.disc(socket,'steel',0,.079,.035,.012,.004,face)
  const ratchet=escapement(socket,b)
  press(socket)

  // 至握柄前的轴、隔圈和轮毂是一根连续的刚体，装饰星与端面相接。
  const spindle=group(pivot,v(0,.079,.091))
  spindle.name='发条输出轴'
  const extension=group(spindle)
  b.disc(extension,'pewter',0,0,-.029,.008,.058,face)
  b.disc(extension,'gold',0,0,-.034,.012,.005,face)
  b.disc(extension,'bronze',0,0,-.016,.013,.011,face)
  b.band(extension,'polish',0,0,-.018,.013,.0011)
  b.disc(extension,'brass',0,0,-.001,.018,.02,face,36)
  b.band(extension,'gold',0,0,.009,.016,.0015)
  b.part(extension,star(.013,.003),'polish',v(0,0,.0104))
  press(extension)
  const grip=group(spindle,v(0,.078,0))
  grip.name='双环钥匙'
  b.block(grip,'gold',0,-.038,0,.013,.076,.012,.003)
  b.block(grip,'brass',0,-.032,0,.021,.009,.017,.002)
  b.block(grip,'gold',0,-.051,0,.019,.007,.021,.002)
  b.block(grip,'bronze',0,-.042,.006,.003,.011,.001)
  for(const sign of [-1,1]){
    b.part(grip,hollow(.031,.009,.011,28),'gold',v(sign*.029,.005,0))
    b.band(grip,'polish',sign*.029,.005,.006,.028,.0018)
    b.band(grip,'brass',sign*.029,.005,-.006,.026,.0014)
    b.oval(grip,'copper',sign*.029,.035,0,.004)
    b.oval(grip,'polish',sign*.029,.034,.005,.0022)
  }
  b.oval(grip,'gold',0,0,.001,.014,.014,.009)
  b.oval(grip,'ruby',0,0,.007,.01,.01,.006)
  b.band(grip,'polish',0,0,.008,.01,.0013)
  press(grip)
  const glint=halo(spindle,0,.078,.017,.18,.103,true)
  glint.obj.rotation.x=0
  return {grip,turn(t,age,winding,hover,close) {
    const locked=smooth(5.13,5.98,t)
    pivot.rotation.x=half*(locked-1)
    const clicks=half*(smooth(0,.227,age)+smooth(.265,.463,age))
    const settle=age<.5?0:Math.sin((age-.5)*24)*Math.exp(-9*(age-.5))
    const home=1-smooth(0,.225,close)
    const tension=clicks-.121*smooth(.48,.59,age)-.04*settle-(Math.PI-.121)*smooth(.55,7.74,age)
    spindle.rotation.z=winding&&locked===1?-tension*home:0
    // 松手的齿轮只回落到上一齿。握柄先卸力，整座回到限位才允许折叠。
    const notch=TAU/8
    ratchet(winding?mix(Math.floor(clicks/notch)*notch,clicks,home):0)
    const shine=smooth(5.98,6.24,t)*(1-smooth(6.24,6.62,t))
    glint.alpha.value=locked*home*(hover==='wind'?.54:.33*shine)
  }}
}

const lifts=[
  {x:-.165,z:.003,r:.048,depth:.149,start:2.01,end:2.72},
  {x:.153,z:-.007,r:.084,depth:.137,start:1.69,end:2.43},
  {x:0,z:.087,r:.047,depth:.13,start:2.17,end:3.03},
]

// 内盘冲出三个升降井，金属托片与积雪齐平后，雕像才沿外侧弧槽前行。
function plinth(deck,b) {
  const dish=group(deck)
  const trays=[]
  const plate=new T.Shape()
  plate.absarc(0,0,.249,0,TAU,false)
  for(const item of lifts) {
    const {x,z,r}=item
    const well=new T.Path()
    well.absarc(x,-z,r,0,TAU,true)
    plate.holes.push(well)
    const tray=group(deck,v(x,0,z))
    b.disc(dish,'felt',x,.002,z,r,.001,null,45)
    b.disc(tray,'snow',0,.005,0,r-.001,.011,null,45)
    b.band(tray,'brass',0,.008,0,r-.002,.0017,face,33)
    b.band(dish,'gold',x,.0097,z,r,.0009,face,37)
    press(tray)
    trays.push(tray)
  }
  for(const [index,{x,z}] of lifts.slice(0,2).entries()) {
    const trace=group(trays[index])
    const points=[]
    for(let i=0;i<15;i++){
      const p=i/14
      points.push(v(((index?.094:-.094)-x)*p,.0108,(.079-z)*p+.023*Math.sin(p*Math.PI)))
    }
    b.pipe(trace,'brass',points,.00107,19,5)
    const seat=points.at(-1)
    b.band(trace,'gold',seat.x,.0108,seat.z,.006,.0011,face,13)
    press(trace)
  }
  b.part(dish,cutout(plate,.007,.00027,39),'snow',v(0,.0068,0),[-half,0,0])
  b.band(dish,'gold',0,.009,0,.248,.0019,face,78)
  press(dish)
  return t=>{
    for(const [i,tray] of trays.entries()){
      const {start,end,depth}=lifts[i]
      tray.position.y=-depth*(1-smooth(start,end,t))
    }
  }
}

// 一侧木踏板竖放在底台与内衬之间。双耳轴升到止口上方才翻平，反向时等松鼠离开。
function listeningBoard(parent,width,b) {
  const guide=group(parent)
  const hinge=group(parent,v(.47,0,-.041))
  const plank=group(hinge,v(0,.004,0))
  guide.name='踏台滑槽'
  hinge.name='听琴踏台'
  const span=.234,depth=.484
  b.block(plank,'bronze',span*.5,-.0047,0,span,.006,depth,.002)
  b.block(plank,'bark',span*.5,-.001,0,span-.007,.002,depth-.007,.0008)
  for(let i=1;i<7;i++)b.block(plank,'fir',span*.5,.00004,depth*(i/7-.5),span-.014,.00054,.0016)
  for(const side of [-1,1]){
    const z=.255*side-.041,wall=width*.5-.477
    for(const flank of [-1,1])b.block(guide,'bronze',.47+flank*.0067,-.14,z,.005,.31,.013,.0015)
    for(const y of [-.278,-.024])b.block(guide,'brass',.477+wall*.5,y,z,wall,.024,.014,.002)
    b.block(guide,'gold',.47,.0157,z,.019,.0036,.013,.001)
    b.disc(hinge,'gold',0,0,.24*side,.0035,.051,face,16)
    b.block(plank,'gold',.117,.00004,side*.231,.216,.0006,.002)
    b.block(plank,'brass',.117+side*.107,.00004,0,.002,.0006,.464)
    for(const x of [.013,.221])b.disc(plank,'polish',x,.00022,side*.22,.0038,.00086,null,12)
  }
  press(guide)
  press(hinge)
  const shadow=halo(hinge,.093,.0054,0,.313,.299)
  return (show,close)=>{
    const stage=Math.min(2.968,Math.max(show,0))*(1-smooth(.572,.982,close))
    guide.position.y=-.029*(1-smooth(.577,1.214,stage))
    hinge.position.y=.01-.289*(1-smooth(1.286,2.159,stage))
    hinge.rotation.z=half*(1-smooth(2.175,2.953,stage))
    const t=listenTime(show,close)
    shadow.alpha.value=.79*smooth(4.64,4.832,t)*(1-.536*arc(6.308,6.633,t))
    shadow.obj.position.z=.067-.129*smooth(6.308,6.633,t)
    shadow.obj.visible=shadow.alpha.value>.001
  }
}

function platform(parent,b) {
  const base=group(parent)
  const plate=group(base)
  const under=group(base)
  under.name='丝绒底台'
  b.block(under,'velvet',0,-.016,0,.92,.058,.714,.018)
  for(const sign of [-1,1]){
    b.block(under,'brass',.448*sign,.012,0,.008,.004,.689,.002)
    b.block(under,'gold',0,.012,.344*sign,.898,.004,.008,.002)
    b.block(under,'gold',.439*sign,.012,0,.002,.004,.668)
    b.block(under,'brass',0,.012,.335*sign,.879,.004,.002)
    for(const back of [-1,1]){
      b.disc(under,'fir',sign*.412,.017,back*.31,.022,.006,null,20)
      b.part(under,star(.017,.001),'gold',v(sign*.412,.021,back*.31),[-half,0,0])
      b.band(under,'gold',sign*.412,.021,back*.31,.022,.0015,face,18)
    }
  }
  b.disc(under,'brass',0,.028,-.049,.31,.026,null,72,.331)
  b.disc(under,'fir',0,.045,-.049,.301,.023,null,72)
  b.disc(under,'pearl',0,.069,-.039,.244,.083,null,72,.281)
  b.disc(under,'brass',0,.109,-.039,.25,.017,null,72)
  b.band(under,'gold',0,.113,-.039,.249,.004,face,63)
  for(let i=0;i<21;i++){
    const a=(.46+i*.104)*Math.PI
    b.disc(under,'brass',.24*Math.sin(a),.113,-.039+.24*Math.cos(a),.005,.017,null,7)
  }
  press(under)
  // 中央升轴共有两段，偏心轮把圆盘从壳体中顶出。
  b.disc(plate,'bronze',0,.141,0,.122,.06,null,48)
  b.disc(plate,'gold',0,.172,0,.142,.009,null,48)
  press(plate)
  const stem=group(base)
  b.disc(stem,'fir',0,.145,0,.103,.151,null,48)
  b.disc(stem,'brass',0,.194,0,.127,.009,null,48)
  press(stem)
  const shade=halo(base,0,.013,0,.871,.736)
  shade.alpha.value=.75
  const deck=group(base)
  const rim=group(base)
  rim.name='转盘外缘'
  const chassis=group(rim)
  b.disc(chassis,'gold',0,-.063,0,.29,.015,null,72,.256)
  b.disc(chassis,'fir',0,-.036,0,.289,.041,null,72)
  b.disc(chassis,'pearl',0,-.008,0,.292,.026,null,72,.305)
  b.band(chassis,'gold',0,.002,0,.294,.0045,face,75)
  b.band(chassis,'brass',0,-.017,0,.301,.0045,face,75)
  b.band(chassis,'polish',0,-.055,0,.297,.003,face,75)
  b.part(chassis,hollow(.262,.016,.009,84),'fir',v(0,.005,0),[-half,0,0])
  b.band(chassis,'gold',0,.009,0,.258,.002,face,69)
  for(let j=0;j<20;j++){
    const p=polar(.294,j*TAU/20,-.036)
    const panel=outline([[-.047,-.018],[.047,-.018],[.047,.018],[-.047,.018]])
    for(const x of [-.025,.025]){
      const motif=[]
      for(let k=0;k<24;k++){
        const a=-TAU*k/24,r=[.015,.005,.008,.005][k%4]
        motif.push(new T.Vector2(x+r*Math.sin(a),r*Math.cos(a)))
      }
      panel.holes.push(new T.Path(motif))
    }
    b.part(chassis,cutout(panel,.003,.0004),'brass',p,[0,j*TAU/20,0])
    b.oval(chassis,'gold',p.x*1.01,p.y,p.z*1.01,.0038)
    if(j%4===0){
      const mark=polar(.278,j*TAU/20,.009)
      b.disc(chassis,'ruby',mark.x,mark.y,mark.z,.013,.006,null,15)
      b.band(chassis,'brass',mark.x,mark.y+.002,mark.z,.013,.002,face,15)
      b.part(chassis,star(.010,.001),'polish',mark.clone().add(v(0,.004,0)),[-half,0,j*TAU/20])
    }
  }
  press(chassis)
  const liftTrays=plinth(deck,b)
  const dial=marks(rim)
  return {base,deck,set(t,lift,spin,sweep) {
    base.position.y=-.31*(1-smooth(.01,.986,t))
    deck.position.y=rim.position.y=platterHeight(lift)
    rim.rotation.y=sweep
    deck.rotation.y=spin
    stem.position.y=deck.position.y-.29
    plate.position.y=-.043*(1-lift)
    dial.value=60*smooth(3.36,6.25,t)
    liftTrays(t)
  }}
}

function marks(deck) {
  const count={value:0}
  const material=shader(/* glsl */`
    uniform float tick;
    varying float power;
    void main(){
      power=1.-smoothstep(tick-1.,tick,float(gl_InstanceID));
      gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
    }
  `,/* glsl */`
    varying float power;
    void main(){
      gl_FragColor=vec4(mix(vec3(.12,.058,.019),vec3(1.62,.948,.245),power),1.);
    }
  `,{tick:count})
  const mesh=new T.InstancedMesh(new T.BoxGeometry(.0027,.0024,.015),material,60)
  const token=new T.Object3D()
  for(let i=0;i<60;i++){
    const a=TAU*i/60
    token.position.copy(polar(.278,a,.006))
    token.rotation.y=a
    token.scale.z=i%5?.73:1.27
    token.updateMatrix()
    mesh.setMatrixAt(i,token.matrix)
  }
  deck.add(mesh)
  return count
}

function crystal(parent,b,base,deck) {
  const radius=.263
  const glint={value:0}
  const glass=shader(worldVertex,reflection+/* glsl */`
    uniform float movement;
    void main(){
      vec3 N=normalize(n),V=normalize(cameraPosition-p),R=reflect(-V,N);
      float f=sat(dot(N,V));
      float edge=pow(1.-f,4.);
      float rim=exp(-sq((f-.11)/max(fwidth(f)*.79,.021)));
      float inside=exp(-sq((f-.23)/max(fwidth(f)*.71,.019)));
      float seam=exp(-sq(min(st.x,1.-st.x)/.012));
      float top=exp(-sq((R.y-.756+.12*R.z)/.052))*lobe(R,vec3(.54,.85,.21),.374);
      float paneLight=.83*pane(R,.021);
      float cold=lobe(R,vec3(-.95,.32,-.32),.104);
      float line=lobe(R,vec3(.61,.69,.32),.035)+lobe(R,vec3(-.59,.71,.24),.068);
      vec3 c=vec3(.22,.42,.72)+.32*room(R,.041);
      c+=vec3(.79,.89,1.)*(.45*cold+rim+.37*inside);
      c+=vec3(1.,.67,.28)*(top+line+paneLight+.09*movement);
      float opacity=.006+.38*edge+.62*rim+.45*inside+.63*top+.86*line+.31*cold+.19*paneLight;
      opacity+=seam*(.031+.036*movement);
      gl_FragColor=vec4(min(c,vec3(1.57)),sat(opacity));
    }
  `,{movement:glint},{transparent:true,depthWrite:false})
  // 两边各八片套叠弧窗，前后两根共同的铰轴始终坐在盘沿上。
  // 原来从底板下穿出的半球会扫过折好的钥匙，每片现在只在自己的球壳半径上滑动。
  const shell=group(base)
  shell.name='穹顶铰座'
  const rail=group(shell)
  b.band(rail,'brass',0,-.005,0,.258,.005,face,80)
  for(const sign of [-1,1]){
    b.disc(rail,'brass',0,0,.258*sign,.009,.016,face)
    b.disc(rail,'gold',0,0,.269*sign,.0055,.006,face)
    b.disc(rail,'pewter',0,0,.273*sign,.003,.003,face,14)
  }
  press(rail)
  const layers=8,steps=58
  const halves=[]
  for(const side of [-1,1]){
    const frame=group(shell)
    const edge=radius+(side<0?.002:.005)
    const points=Array.from({length:steps+1},(_,j)=>{
      const a=(j/steps-.5)*Math.PI
      return v(side*edge*Math.cos(a),0,edge*Math.sin(a))
    })
    b.pipe(frame,'gold',points,.0013,steps,7)
    const part=half/layers
    const geo=new T.SphereGeometry(radius,5,steps,side>0?Math.PI:-part,part,.018,Math.PI-.036)
    geo.rotateX(half)
    const body=new T.InstancedMesh(geo,glass,layers)
    body.name='穹顶弧窗'
    body.renderOrder=5
    body.boundingSphere=new T.Sphere(v(),radius)
    shell.add(body)
    const matrix=new T.Matrix4(),scale=v()
    let previous=-1
    halves.push(rise=>{
      if(previous===rise)return
      previous=rise
      frame.rotation.z=side*(part+(half-part-.006)*rise)
      for(let i=0;i<layers;i++){
        const r=radius-(layers-1-i)*.0007
        matrix.makeRotationZ(side*part*i*rise).scale(scale.setScalar(r/radius))
        body.setMatrixAt(i,matrix)
      }
      body.instanceMatrix.needsUpdate=true
    })
  }
  const target=group(parent,v(-.114,.473,.148))
  return {target,set(t,hover,swirl) {
    const rise=smooth(3.22,5.08,t)
    shell.position.y=deck.position.y+.021
    for(const unfold of halves)unfold(rise)
    glint.value=4*(1-rise)*rise+.49*swirl+(hover==='dome'?.31:0)
  }}
}

// 薄壳有金属镶边但不写入深度，白雪仍按球内可用弧高取点。
function winter(deck,b) {
  const pine=tinyFir(deck,b), lamp=lantern(deck,b)
  const dolls=[figure(deck,b,true),figure(deck,b,false)]
  const shade=halo(deck,.003,.012,-.084,.273,.206)
  const light=halo(deck,0,.012,.083,.258,.263,true)
  const aureole=halo(lamp,0,.047,.024,.183,.177,true)
  aureole.obj.rotation.x=0
  const accent=group(deck,v(0,.18,.124))
  b.part(accent,star(.023,.003),'polish')
  const dust=motes(deck,97)
  const rand=random(7095)
  const flakes=Array.from({length:97},()=>{
    const r=Math.sqrt(rand(.11,.92))*.246
    return {r,a:rand(0,TAU),height:Math.sqrt(.247**2-r*r),start:rand(),fall:rand(.17,.31),size:rand(.003,.011)}
  })
  const spots=dolls.map(()=>halo(deck,0,.012,0,.148,.131))
  return {dolls,lamp,update(t,show,wind,embrace,age,rotate,level,reduced){
    const growing=smooth(1.49,2.57,t)
    pine.trunk.scale.y=Math.max(.001,growing)
    for(const [i,tier] of pine.tiers.entries()){
      const leaf=smooth(1.64+.168*i,2.38+.15*i,t)
      tier.visible=leaf>0
      tier.position.y=(.053+.038*i)*growing
      tier.scale.set(leaf,leaf,leaf)
    }
    shade.alpha.value=.73*growing
    lamp.position.y=.009-.13*(1-smooth(2.17,3.03,t))
    const peak=embrace*smooth(.69,1.39,age)*(1-smooth(2.38,3.05,age))
    accent.visible=peak>.003
    accent.position.y=peak>.003?.166+.032*peak:0
    accent.scale.setScalar(peak)
    accent.rotation.y=age*4.1
    for(const [i,{doll,head}] of dolls.entries()){
      const side=i===0?-1:1
      const tray=lifts[i]
      const ascent=smooth(tray.start,tray.end,t)
      const enter=smooth(tray.end-.06,tray.end+.527,t)
      const x=mix(tray.x,side*.094,enter)-side*.059*embrace*embrace
      const z=mix(tray.z,.079,enter)+.085*embrace+.023*Math.sin(enter*Math.PI)
      doll.position.set(x,.011-tray.depth*(1-ascent),z)
      doll.rotation.order='YXZ'
      doll.rotation.y=side*mix(1.57,-.49,smooth(.39,.99,ascent)*.51+.49*enter)-side*.22*embrace
      doll.rotation.z=side*mix(.033,-.041,enter)
      doll.rotation.x=.043*Math.sin(enter*Math.PI)-.053*embrace
      const wait=i===1?smooth(2.47,2.85,t)*(1-smooth(2.89,3.32,t)):0
      head.rotation.y=-side*(.21+.49*wait)
      head.rotation.z=.049*side+.11*embrace
      spots[i].obj.position.set(x,.012,z)
      spots[i].alpha.value=.81*ascent
    }
    const snowing=smooth(4.34,5.09,t)
    if(snowing>0){
      let used=0
      for(const f of flakes) {
        const progress=(f.start+show*f.fall)%1
        const a=f.a+.103*show-.39*rotate+.97*wind*(.46+f.start)
        const high=mix(1-progress,Math.sin(Math.PI*progress),wind*.91)
        const y=.012+high*(f.height-.015)
        const opacity=(.71+.21*f.start)*snowing*smooth(0,.087,progress)*(1-smooth(.86,1,progress))
        dust.put(f.r*Math.sin(a),y,f.r*Math.cos(a),f.size,opacity)
        if(reduced&&++used>=15)break
      }
    }
    dust.flush()
    light.alpha.value=.12+.77*level
    aureole.alpha.value=.11+.24*level
  }}
}

// 灯光经过镂空圈，在随盒盖一起运动的内衬上投出细小剪影。圆盘角就是影纹相位。
function projection(ctx) {
  const phase={value:0},intensity={value:0}
  const mat=shader(/* glsl */`
    varying vec2 q;
    void main(){
      q=uv*2.-1.;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }
  `,/* glsl */`
    uniform float turn, light;
    varying vec2 q;
    float oval(vec2 p,vec2 extent) {
      return 1.-smoothstep(.891,1.123,length(p/extent));
    }
    float pine(vec2 p) {
      float stem=oval(p+vec2(0.,.14),vec2(.018,.097));
      float y=p.y+.143;
      for(int i=0;i<3;i++) {
        float t=float(i);
        float delta=y-.128*t;
        float width=.172-.033*t-delta*.55;
        stem=max(stem,(1.-smoothstep(width-.013,width+.013,abs(p.x)))*smoothstep(.0,.02,delta));
      }
      return stem;
    }
    float animal(vec2 p,float rabbit) {
      float shape=oval(p,vec2(.079,.104));
      shape=max(shape,oval(p-vec2(.012,.112),vec2(.076,.068)));
      if(rabbit>.5){
        shape=max(shape,oval(vec2(p.x+.021+.12*(p.y-.168),p.y-.201),vec2(.016,.077)));
        shape=max(shape,oval(vec2(p.x-.043-.13*(p.y-.19),p.y-.209),vec2(.019,.077)));
      }else{
        shape=max(shape,oval(p-vec2(-.117,.053),vec2(.071,.125)));
        shape=max(shape,oval(p-vec2(.008,.167),vec2(.029,.052)));
      }
      return shape;
    }
    void main(){
      vec2 st=q-vec2(.0,.014);
      float x=mod(st.x+1.24+turn*.65784,2.48)-1.24;
      float a=pine(vec2(x+.42,st.y+.091));
      a=max(a,pine(vec2(x-.603,st.y-.007)*1.49));
      a=max(a,animal(vec2(x-.088,st.y+.057),1.));
      a=max(a,animal(vec2(x-.367,st.y+.053),0.));
      vec2 p=vec2(x+.061,st.y-.39);
      float ray=length(p)*abs(sin(atan(p.y,p.x)*3.+turn));
      a=max(a,(1.-smoothstep(.004,.021,ray))*(1.-smoothstep(.07,.114,length(p))));
      float glow=exp(-2.5*dot(st,st))*(1.-smoothstep(.74,.97,length(st)));
      gl_FragColor=vec4(vec3(1.,.471,.13),light*(1.-.79*a)*glow);
    }
  `,{turn:phase,light:intensity},{transparent:true,blending:T.AdditiveBlending,depthWrite:false})
  const shadow=mesh(ctx.lid,new T.PlaneGeometry(ctx.width*.99,ctx.depth*.98),mat,v(0,0,.008))
  shadow.renderOrder=2
  return function cast(spin,amount) {
    shadow.visible=amount>.001
    phase.value=spin
    intensity.value=amount
  }
}

// 拨钮切换当前明暗。演奏前只有一格余火，曲终则从四格全亮起步。
function lanternMode({played,lamp}) {
  if(lamp==null)return played?'full':'wick'
  return played===lamp?'dim':'full'
}
function lanternLevel(mode,i,shimmer) {
  if(mode==='full')return 2.285
  if(mode==='dim')return .21+.19*shimmer
  return i===0?.81:.125
}

export function makeMusicBox(ctx) {
  const {root}=ctx,b=bench(root)
  const {base,deck,set}=platform(root,b)
  const board=listeningBoard(root,ctx.width,b)
  const rotate=gears(base,b),play=barrel(base,b)
  const key=windingKey(base,b)
  const globe=crystal(root,b,base,deck)
  const scene=winter(deck,b)
  const lidLight=projection(ctx)
  const flower=group(scene.dolls[0].doll,v(0,.079,0))
  const nut=group(scene.dolls[1].doll,v(0,.079,0))
  // 从左上格的玻璃面选取提灯，避免把铰窗中缝当成灯芯。其余三格与灯框认真实表面。
  const candle=group(scene.lamp,v(-.013,.064,.019))
  const focus=v(),up=v(0,1,0)
  b.ready()

  function update(frame) {
    const {state={},action,elapsed=0,close=0,hover,reduced=false}=frame
    const show=Math.max(0,frame.show)
    const t=Math.min(show,performances.musicBox.show)*(1-smooth(.233,1,close))
    const lift=smooth(.69,2.04,t)
    const ready=smooth(2.92,3.34,t)
    const winding=action==='wind'&&show>=performances.musicBox.show
    const age=winding?Math.min(elapsed,8):state.played?8:0
    const wave=action==='dome'?smooth(0,.29,elapsed)*(1-smooth(.39,2.31,elapsed)):0
    const hug=action==='figures'?smooth(.087,.88,elapsed)*(1-smooth(2.29,3.21,elapsed)):0
    const trial=.161*smooth(5.11,5.94,t)
    const run=dialAngle(age)
    const settle=1-smooth(0,.21,close)
    // 透雕滚筒匀速转，内盘经偏心轴往复摆动，末拍提灯与雕像一起回到正面。
    const sweep=trial+run*settle+(age<4.2?0:.6*TAU*(1-settle))
    const spin=(trial+.522*Math.sin(run*5/3)*settle)*(reduced?.23:1)-hug*.044
    const drive=1.26*smooth(.13,1.46,t)+trial*1.34+angle(age)*2.4*settle
    set(t,lift,spin,settle===0?trial:sweep)
    board(show,close)
    rotate(drive,lift)
    play(t,age,settle)
    key.turn(t,age,winding,hover,close)
    globe.set(t,hover,wave)
    const shimmer=reduced?.65:.65+.28*Math.sin(show*1.89)
    const mode=lanternMode(state)
    const change=action==='lamp'||winding?smooth(.038,.241,elapsed):1
    let power=0
    for(let i=0;i<4;i++) {
      const strike=(i+1)*2
      const lit=smooth(strike-.25,strike,age)
      const next=winding?.125+lit*2.16:lanternLevel(mode,i,shimmer)
      const intensity=mix(lanternLevel(state.previousLight,i,shimmer),next,change)
      const warmth=ready*intensity*settle
      b.lamps.setComponent(i,warmth)
      power+=warmth/9.14
    }
    scene.update(t,reduced?6.8:show,wave,hug,elapsed,spin,power,reduced)
    focus.copy(scene.lamp.position)
    focus.y+=.052
    focus.applyAxisAngle(up,spin).add(deck.position)
    b.heater.set(focus.x,focus.y,focus.z,ready*(.26+1.24*power)*settle)
    b.hearth.set(.068,.14,.31,.17*lift)
    b.light()
    lidLight(sweep,smooth(5.05,5.86,t)*(.116+.247*power)*settle)
  }
  function view({show,reduced=false,action,elapsed=0,orbitEnd=0}) {
    // 收起时的机芯、托盘上的小树和右侧的听众依次进入画面。以真实盒径给尾尖留空。
    const small=ctx.slot==='red'
    const side=small?.261:.186,level=small?.385:.293
    const radius=small?3.036:2.526,wide=small?2.384:1.984
    if(reduced){
      // 绿盒前面的雪兔比台面低一层。长焦拉平两侧的距离，横屏留住脚底，窄屏让开尾梢。
      if(ctx.slot==='green')return {aim:v(-.068,-.044,.056),radius:4.85,wide:2.719,yaw:-.521,pitch:.256,fov:24.6}
      return {aim:v(.121,small?.542:.338,.056),radius:small?3.531:2.82,wide:small?2.58:2.266,
        yaw:small?-.514:-.46,pitch:.346,fov:31}
    }
    const gear=smooth(0,1.319,show)*(1-smooth(1.472,2.782,show))
    const rise=smooth(1.212,2.784,show)*(1-smooth(3.14,4.216,show))
    const enter=smooth(2.791,4.118,show)
    const jump=enter*(1-smooth(4.571,6.237,show))
    const hear=smooth(4.709,6.364,show)
    const play=action==='wind'?smooth(1.726,4.485,elapsed)*(1-smooth(5.859,8,elapsed)):0
    const o={
      aim:v(.167*gear+side*enter+.244*jump,
        .214-.116*gear+.075*rise+(level-.214)*enter+(small?.194:.046)*jump,
        .024+.153*gear+.032*enter),
      radius:2.496-.661*gear-.342*rise+(radius-2.496)*enter+.916*jump,
      wide:1.47-.178*gear+(wide-1.47)*enter+.942*jump,
      yaw:.164+.118*gear-.337*smooth(2.47,4.627,show)-.05*hear+.157*play,
      pitch:.401-.104*gear-.174*rise-.041*enter-.046*play,fov:31,
    }
    if(ctx.slot==='green'){
      // 镜头先看琴齿，雪兔落脚后转到侧前方，为两位听众腾出空间。
      const seat=smooth(1.916,4.223,show)
      o.aim.lerp(v(-.101+.185*jump,-.044,.056),seat)
      o.radius=mix(o.radius,4.703+.147*jump,seat)
      o.wide=mix(o.wide,2.572+.43*jump,seat)
      o.yaw=.164+.118*gear-.685*smooth(1.916,5.167,show)+.055*play
      o.pitch=mix(o.pitch,.256-.023*play,seat)
      o.fov=mix(o.fov,24.6,seat)
    }
    if(action==='wind'){
      // 正面操作在第一段扭动时看清双环；刚从侧面回正时等交接结束才进微距。
      const weight=smooth(orbitEnd,orbitEnd+.218,elapsed)*(1-smooth(2.384,2.961,elapsed))
      if(weight){
        const sweep=smooth(.473,2.961,elapsed)
        o.insert={aim:v(-.341+.219*sweep,.136,.288),radius:1.021+.221*sweep,
          wide:.844+.153*sweep,yaw:-.532+.291*sweep,pitch:.341+.045*sweep,fov:30,weight}
      }
    }
    return o
  }
  return {
    update,view,primary:'wind',
    enabled(action,frame) {
      return action!=='wind'||(frame.show>=performances.musicBox.show&&!frame.close)
    },
    targets:[
      {node:key.grip,radius:.071,action:'wind',label:'转动黄铜发条'},
      {node:candle,surface:scene.lamp,padded:true,radius:.053,action:'lamp',label:'切换提灯的明暗'},
      {node:flower,radius:.061,action:'figures',label:'让雪兔和松鼠靠在一起'},
      {node:nut,radius:.059,action:'figures',label:'让松鼠和雪兔靠在一起'},
      {node:globe.target,radius:.116,action:'dome',label:'轻碰穹顶扬起细雪'},
      {node:group(root,v(.138,.466,.118)),radius:.093,action:'dome',label:'轻碰右侧水晶'},
      {node:group(root,v(0,.53,.107)),radius:.073,action:'dome',label:'轻碰顶部水晶'},
    ],
    onOpen(state) { state.lamp=null; state.played=false; state.previousLight='wick' },
    onAction(action,state) {
      if(action==='wind'||action==='lamp')state.previousLight=lanternMode(state)
      if(action==='wind'){state.played=true;state.lamp=null}
      if(action==='lamp')state.lamp=!state.lamp
    },
  }
}


