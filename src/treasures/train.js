import * as T from 'three'
import { clamp, group, mix, random, smooth, surface, TAU, v } from '../shared.js'
import { align, bench, cutout, half, halo, motes, pineTree, press, rad, star } from './heritage.js'

const straight=.137, turn=.247, railY=.058, gauge=.032, tire=.021
const end=straight+turn*Math.PI, flatLength=4*straight+TAU*turn
const stationStop=.134, storeAt=-.541, coachSpacing=.215
const horizontal=[0,0,half], forward=[half,0,0]
const roll=t=>t-Math.floor(t)

// 两条直线和两个半圆通过相切点。桥面的坡度也计入弧长，轮轴和轮缘都按行程取样。
class Railway extends T.Curve {
  getPoint(t,out=v()) {
    const s=t*flatLength
    let x,z
    if(s<=straight) {
      x=s
      z=turn
    } else if(s<=end) {
      const a=(s-straight)/turn
      x=straight+turn*Math.sin(a)
      z=turn*Math.cos(a)
    } else if(s<=end+2*straight) {
      x=straight+end-s
      z=-turn
    } else if(s<=flatLength-straight) {
      const a=(s-end-2*straight)/turn
      x=-straight-turn*Math.sin(a)
      z=-turn*Math.cos(a)
    } else {
      x=s-flatLength
      z=turn
    }
    return out.set(x,railY+.064*smooth(.189,.38,x),z)
  }
}
const path=new Railway()
path.arcLengthDivisions=1400
export const railLength=path.getLength()
const middle=path.getLengths()[700]
const tangent=v(),lateral=v(),normal=v(),mat=new T.Matrix4()
export function railPoint(distance,out=v()) {
  return path.getPointAt(roll(distance/railLength),out)
}
function basisAt(s) {
  path.getTangentAt(roll(s/railLength),tangent)
  lateral.set(-tangent.z,0,tangent.x).normalize()
  normal.crossVectors(lateral,tangent)
  mat.makeBasis(tangent,normal,lateral)
}
function offset(s,z=0,y=0) {
  basisAt(s)
  return railPoint(s).addScaledVector(lateral,z).addScaledVector(normal,y)
}

export function trainDistance({action,elapsed=0,show=0,close=0,state={}}) {
  const t=action==='engine'?elapsed:state.arrived?7.6:0
  const trial=mix(storeAt,.042,smooth(2.844,3.653,show))+(stationStop-.042)*smooth(3.682,4.772,show)
  const coast=.207, beat=.224, dt=clamp(t-.668,0,2*coast+beat)
  const wait=state.pause?coast+beat:0
  const duration=6.77-wait
  // 扳道杆只影响第一圈。停车平台的缓入与缓出令停拍两侧速度连续。
  const delay=!wait?0:dt<coast?dt*dt/(2*coast):
    dt<coast+beat?dt-.5*coast:wait-(coast+wait-dt)**2/(2*coast)
  const clock=wait&&dt>=coast&&dt<=coast+beat?.668+.5*coast:t-delay
  const u=clamp((clock-.15)/duration)
  const ease=.136
  const travel=u<ease?u*u/(2*ease):u>1-ease?1-ease-(1-u)**2/(2*ease):u-ease/2
  const run=travel/(1-ease)
  const faster=state.fast?.036*Math.sin(run*Math.PI):0
  // 减少动态固定镜头、收住蒸汽和旗子。列车仍按原节拍走两圈，保留拨杆停拍和上弦加速。
  const distance=trial+railLength*2*(run+faster)
  if(!close)return distance
  // 退出时向前驶入左侧凹位，已停在收纳位时不再兜一整圈。
  const advance=roll((storeAt-distance)/railLength)*railLength
  const target=distance+(advance>railLength-.19?advance-railLength:advance)
  return mix(distance,target,smooth(.02,.47,close))
}

export function trainHead(frame) {
  const s=trainDistance(frame)
  return railPoint(s).add(v(0,tire+.064,0))
}

function makeRails(parent,b,side) {
  const hinge=group(parent,v(side*.472,-.012,0))
  const tray=group(hinge,v(-side*.472,.012,0))
  const fixed=group(tray)
  fixed.name=side<0?'左轨翻板':'右轨翻板'
  const x=side*.241
  // 翻板中央是真实的升降井。站台和松林收在井内，不会穿过整块底板。
  // 下层外缘退一阶。收拢的 27.5 度里，上层仍托住黄铜包边，下层让出踏台的导槽。
  const slab=(center,width,z,depth,bevel)=>{
    b.block(fixed,'fir',center,-.004,z,width,.036,depth,bevel)
    b.block(fixed,'fir',center-side*.006,-.031,z,width-.012,.018,depth-.002,.0029)
  }
  slab(side*.389,.186,0,.372,.004)
  b.block(fixed,'felt',side*.388,.014,0,.182,.015,.372,.002)
  b.block(fixed,'brass',side*.298,.022,0,.004,.004,.371)
  b.block(fixed,'gold',side*.474,.021,0,.006,.006,.735,.002)
  b.block(fixed,'brass',side*.482,-.009,0,.004,.011,.726)
  for(const sign of [-1,1]){
    slab(x,.482,.279*sign,.187,.005)
    b.block(fixed,'felt',x,.014,.277*sign,.477,.015,.181,.002)
    b.block(fixed,'brass',side*.149,.022,.188*sign,.296,.004,.003)
    b.block(fixed,'gold',x,.022,sign*.36,.477,.006,.005,.001)
    b.block(fixed,'gold',x,-.009,sign*.373,.479,.005,.004)
    for(let j=0;j<4;j++) {
      b.block(fixed,'gold',side*(.436-.013*j),.022,sign*(.337-.012*j),.012,.002,.003,0,[0,-side*sign*.72,0])
    }
    b.disc(fixed,'brass',side*.451,.023,sign*.34,.01,.005,null,14)
    b.block(fixed,'bronze',side*.451,.026,sign*.34,.014,.002,.002)
    b.disc(fixed,'gold',side*.475,.001,sign*.236,.009,.06,forward,12)
  }

  // 桥面、枕木、轨头和扣件同属各自的翻板，中心两处留给黄铜锁扣。
  const start=side>0?0:middle, finish=side>0?middle:railLength
  for(const sign of [-1,1]){
    const sills=[]
    const feet=[]
    for(let i=0;i<=72;i++){
      const s=mix(start,finish,i/72)
      const p=offset(s,.033*sign,-.023)
      sills.push(p)
      feet.push(v(p.x,.024,p.z))
    }
    // 木枕下的铜包边路堤只在桥孔处断开。
    for(const [a,c] of side<0?[[0,73]]:[[0,25],[50,73]]){
      const ties=sills.slice(a,c)
      const bottom=feet.slice(a,c)
      b.pipe(fixed,'bark',ties,.010,2*ties.length,6)
      b.pipe(fixed,'bronze',bottom,.006,2*ties.length,5)
      for(let j=0;j<ties.length;j+=2){
        b.rod(fixed,'cedar',bottom[j],ties[j],.007,6)
      }
    }
  }
  for(let j=0;j<35;j++) {
    const s=mix(start,finish,(j+.5)/35)
    const p=offset(s,0,-.010)
    b.block(fixed,j%3?'bark':'cedar',p.x,p.y,p.z,.016,.011,.099,.0018)
      .quaternion.setFromRotationMatrix(mat)
    for(const sign of [-1,1]){
      const pin=offset(s,.041*sign,-.004)
      b.disc(fixed,'brass',pin.x,pin.y,pin.z,.0029,.003,null,7)
    }
  }
  for(const sign of [-1,1]){
    const points=Array.from({length:99},(_,i)=>offset(mix(start,finish,i/98),sign*gauge,-.003))
    b.pipe(fixed,'gold',points,.0036,130,7)
    const under=points.map(p=>p.clone().add(v(0,-.005,0)))
    b.pipe(fixed,'bronze',under,.0048,130,5)
  }
  const rnd=random(side<0?8471:8472)
  for(let i=0;i<5;i++){
    const spot=mix(start,finish,rnd())
    const breadth=rnd(.015,.043)
    for(let j=0;j<7;j++){
      const p=offset(spot+(j-3)*breadth*.52,rnd(.051,.063))
      if(Math.abs(p.x)>.434||p.x*side<.023||side>0&&p.x>.27)continue
      b.oval(fixed,'snow',p.x,.021,p.z,rnd(.01,.031),rnd(.002,.006),rnd(.009,.018),8)
    }
  }
  press(fixed)
  return {hinge,tray,side}
}

// 雪兔保持世界尺寸，红盒的踏台比白盒多伸出一截。站位和两根销轴使用同一块木板。
export function railSeat(slot) {
  const red=slot==='red'||!slot,green=slot==='green'
  const span=red?.338:green?.284:.261
  const depth=red?.426:green?.324:.362
  const z=red?.081:green?.219:.146
  return {span,depth,z,axis:-.492,height:.0085}
}
export const seatTime=(show,close=0)=>mix(Math.min(2.898,show),-.156,clamp(close/.963))

// 折叠踏台竖藏在左侧壁与轨道翻板之间。先沿销槽抬高，完全越过盒沿后才向外放下。
function footboard({root,slot,width=1},b) {
  const {span,depth,z,axis,height}=railSeat(slot)
  const seat=group(root,v(axis,0,z)),guide=group(root,v(0,0,z))
  seat.name='观车踏台'
  guide.name='观车滑槽'
  const x=-span*.5
  b.block(seat,'bronze',x,-.00354,0,span,.00475,depth,.0019)
  b.block(seat,'fir',x,-.00119,0,span-.011,.00229,depth-.011,.00098)
  for(let i=1;i<7;i++){
    const w=depth/7
    b.block(seat,'bark',x,-.00016,w*(i-3.5),span-.013,.00046,.0012)
  }
  for(const s of [-1,1]){
    const edge=s*(depth*.5-.015)
    const rim=s*(depth*.5+.0041),gap=width*.5+axis-.003
    for(const x of [-.003,.003]){
      b.block(guide,'bronze',axis+x,-span*.5-.011,rim,.0024,span+.044,.006,.0007)
    }
    for(const y of [-.023,-span-.007]){
      b.block(guide,'brass',axis-.003-gap*.5,y,rim,gap,.016,.005,.0007)
    }
    b.block(guide,'gold',axis,.0113,rim,.009,.0024,.006,.0008)
    b.disc(seat,'brass',0,0,edge+s*.011,.00158,.022,forward,12)
    b.block(seat,'polish',x,0,edge,span-.029,.00082,.0027)
    b.block(seat,'brass',x+s*(span*.5-.015),0,0,.0026,.00082,depth-.027)
    b.disc(seat,'brass',-.0004,-.00214,edge*.664,.00323,.097,forward,12)
    for(const a of [-.016,.016-span]){
      b.disc(seat,'gold',a,.00047,edge,.005,.00092,null,12)
      b.disc(seat,'bronze',a,.001,edge,.0027,.00053,null,10)
    }
    b.part(seat,star(.011,.00085),'gold',v(x,.0008,edge-s*.009),forward)
  }
  press(guide)
  press(seat)
  const shadow=halo(seat,x,.0013,0,span*.982,depth*.994)
  return (t,close)=>{
    const stage=Math.min(1.55,Math.max(t,0))*(1-smooth(.414,.98,close))
    guide.position.y=-.016*(1-smooth(.049,.293,stage))
    seat.position.y=height-(span+.028)*(1-smooth(.319,1.019,stage))
    seat.rotation.z=half*(smooth(1.026,1.55,stage)-1)
    shadow.alpha.value=.92*smooth(2.493,2.764,seatTime(t,close))
    shadow.obj.visible=shadow.alpha.value>.001
  }
}

function bridge(parent,b) {
  const frame=group(parent)
  const ice=group(frame)
  b.oval(ice,'ice',.331,.022,0,.12,.008,.186,30)
  b.oval(ice,'powder',.288,.023,-.139,.074,.009,.087,12)
  for(let i=0;i<6;i++){
    const x=.31+Math.sin(i*3.74)*.039
    b.block(ice,'pewter',x,.0299,-.089+i*.034,.047,.0008,.001,0,[0,.26,0])
  }
  press(ice)
  const arch=group(frame,v(0,.025,0))
  const span=group(arch,v(0,-.025,0))
  const point=(s,r=.049,h=.016)=>{
    const t=s*2-1
    return offset(.543+t*.188,r,-h)
  }
  for(const side of [-1,1]) {
    const q=side*.049
    const deck=[],curve=[],railing=[]
    for(let i=0;i<=20;i++) {
      const f=i/20
      deck.push(point(f,q,.018))
      curve.push(point(f,q,.035+.042*(f*2-1)**2))
      railing.push(point(f,q,-.005))
    }
    b.pipe(span,'cedar',deck,.008,24,6)
    b.pipe(span,'oak',curve,.0069,24,6)
    b.pipe(span,'brass',railing,.0026,24,5)
    for(let i=0;i<=8;i++){
      const top=point(i/8,q,-.004)
      b.rod(span,'bark',point(i/8,q,.036+.043*(i/4-1)**2),top,.003,6)
      if(i%2===0)b.oval(span,'gold',top.x,top.y+.003,top.z,.004,.004,.004,8)
    }
  }
  for(const side of [-1,1]){
    const p=point(side>0?1:0,0)
    const pier=b.block(span,'cedar',p.x,.044,p.z,.027,.072,.114,.003)
    pier.rotation.y=side>0?2.37:.79
    b.block(span,'bronze',p.x,.027,p.z,.05,.013,.12,.003).rotation.y=pier.rotation.y
  }
  press(span)
  const glint=halo(frame,.344,.031,0,.067,.11,true)
  return {frame,arch,glint}
}

function station(parent,b) {
  const room=group(parent,v(-.04,.032,-.006))
  const cabin=group(room)
  const body=group(cabin)
  b.block(body,'bark',0,.008,.02,.287,.021,.196,.006)
  b.block(body,'cedar',0,.082,.0,.233,.149,.133,.004)
  for(let i=0;i<11;i++) {
    const y=.021+i*.013
    b.block(body,i%3?'oak':'cedar',0,y,.068,.234,.011,.006,.001)
    b.block(body,'bark',0,y,-.068,.234,.011,.005)
  }
  for(const sign of [-1,1]){
    const x=sign*.076
    b.block(body,'bark',x,.086,.074,.057,.067,.006)
    b.block(body,'fire',x,.086,.079,.046,.054,.005)
    b.block(body,'bark',x,.086,.083,.004,.057,.003)
    b.block(body,'bark',x,.089,.083,.049,.004,.003)
    b.block(body,'snow',x,.052,.083,.062,.008,.014,.003)
    b.block(body,'bark',sign*.107,.085,.082,.011,.149,.016,.002)
    b.block(body,'bark',sign*.117,.081,0,.006,.069,.073)
    b.block(body,'lamp',sign*.122,.081,0,.004,.05,.057)
    b.block(body,'bark',sign*.126,.081,0,.003,.053,.005)
    b.block(body,'bark',sign*.126,.081,0,.003,.004,.06)
    b.part(body,cutout([[-.068,0],[.068,0],[0,.053]],.008),'bark',v(sign*.114,.154,0),[0,half,0])
  }
  b.block(body,'fir',0,.069,.077,.056,.109,.011,.002)
  b.block(body,'fire',0,.087,.084,.035,.034,.004)
  b.block(body,'gold',0,.087,.086,.003,.035,.003)
  b.block(body,'gold',0,.087,.086,.038,.002,.003)
  b.oval(body,'gold',.019,.054,.084,.004)
  b.block(body,'wine',0,.132,.083,.064,.013,.005)
  b.block(body,'gold',0,.133,.086,.043,.002,.003)
  b.block(body,'brass',0,.154,.071,.24,.008,.009)
  b.block(body,'bark',0,.159,0,.238,.013,.137)
  b.block(body,'bark',-.076,.199,-.029,.028,.076,.03,.0015)
  b.block(body,'pewter',-.076,.236,-.029,.035,.01,.035)
  b.block(body,'snow',-.076,.244,-.029,.039,.008,.039,.003)
  press(body)

  const roofs=[]
  for(const side of [-1,1]) {
    const joint=group(cabin,v(0,.149,.098*side))
    const lid=group(joint)
    b.block(lid,'fir',0,0,-side*.059,.291,.014,.12,.003)
    b.block(lid,'snow',0,.011,-side*.059,.298,.013,.124,.004)
    b.block(lid,'gold',0,-.002,0,.294,.003,.003)
    for(let i=0;i<16;i++) b.oval(lid,'snow',-.14+i*.018,.009,.001*side,.012,.006+.003*Math.cos(i*2.),.01,8)
    press(lid)
    roofs.push({joint,side})
  }
  const platform=group(room)
  b.block(platform,'bark',.033,.008,.141,.329,.019,.078,.004)
  for(let j=0;j<25;j++){
    b.block(platform,j%5?'oak':'cedar',-.121+j*.0128,.023,.141,.012,.009,.076,.001)
  }
  b.block(platform,'gold',.033,.027,.178,.334,.003,.004)
  b.block(platform,'snow',.155,.018,.069,.073,.03,.083,.01)
  b.block(platform,'ivory',.115,.024,.018,.055,.018,.174,.004)
  press(platform)

  const clock=group(cabin,v(.005,.204,.114))
  const face=group(clock)
  b.block(face,'fir',0,-.019,-.025,.09,.055,.037,.006)
  b.block(face,'gold',0,-.045,-.014,.099,.006,.032,.002)
  b.disc(face,'brass',0,0,0,.043,.014,forward,36)
  b.disc(face,'ivory',0,0,.009,.038,.006,forward,36)
  b.band(face,'gold',0,0,.012,.039,.003,null,38)
  for(let i=0;i<12;i++){
    const a=TAU*i/12
    b.block(face,'bark',Math.sin(a)*.029,Math.cos(a)*.029,.013,.002,i%3?.005:.008,.002,0,[0,0,-a])
  }
  b.rod(face,'bark',v(0,0,.015),v(-.012,.014,.015),.0025)
  b.oval(face,'gold',0,0,.018,.004)
  press(face)
  const minute=group(clock)
  b.block(minute,'ink',0,.013,.016,.0029,.027,.002)

  const post=group(room,v(.174,.029,.082))
  const fixed=group(post)
  b.disc(fixed,'brass',0,.123,0,.003,.246,null,12)
  b.disc(fixed,'gold',0,.019,0,.012,.038,null,14,.016)
  b.oval(fixed,'gold',0,.245,0,.008)
  b.disc(fixed,'ink',0,.125,0,.029,.017,null,8,.011)
  b.disc(fixed,'sun',0,.15,0,.021,.036,null,6,.016)
  b.disc(fixed,'fir',0,.177,0,.004,.018,null,8,.029)
  for(let j=0;j<4;j++){
    const a=j*half
    b.disc(fixed,'gold',.018*Math.cos(a),.15,.018*Math.sin(a),.0019,.043,null,6)
  }
  press(fixed)
  const flag=group(post,v(0,.235,0))
  b.part(flag,cutout([[0,.0],[.052,-.008],[.039,-.023],[.055,-.04],[0,-.038]],.003),'wine')
  b.part(flag,star(.01,.0015),'gold',v(.019,-.02,.002))
  press(flag)
  const shade=halo(room,0,.0,0,.418,.269)
  const glow=halo(room,.162,.03,.092,.187,.171,true)

  // 从第一节客车的内侧台阶，沿着站台逐步走入松林。
  const prints=[]
  for(let i=0;i<15;i++){
    const f=i/14
    const sign=i%2?1:-1
    const x=.014+.182*smooth(.0,.52,f)+sign*.006
    const z=.172-.046*f-.201*smooth(.45,1,f)+sign*.005
    const mark=group(room,v(x,.03+.012*smooth(.47,.67,f),z))
    b.oval(mark,'beam',0,.001,0,.0038,.0018,.006,8)
    b.oval(mark,'beam',0,.001,.009,.003,.001,.0028,8)
    mark.rotation.y=-.55-.4*f+sign*.14
    press(mark)
    prints.push(mark)
  }
  return {room,cabin,minute,roofs,flag,post,prints,glow,shade}
}

function makeBody(parent,b,index) {
  const shell=group(parent)
  const length=index?.153:.165, doorNodes=[]
  const accent=index===1?'wine':'fir'
  b.block(shell,'bark',0,.019,0,length,.019,.081,.003)
  b.block(shell,index?'brass':'ruby',0,.029,0,length+.008,.011,.091,.002)
  for(const sign of [-1,1]){
    b.block(shell,'gold',0,.032,sign*.046,length,.003,.002)
    b.band(shell,'brass',sign*length*.568,.018,0,.009,.0023,[half,0,0],12)
    for(const n of [-1,1]){
      b.disc(shell,'coal',length*.503*sign,.019,n*.023,.004,.013,horizontal,8)
      b.disc(shell,'brass',length*.55*sign,.019,n*.023,.007,.004,horizontal,12)
    }
  }
  const lamplight=group(parent)
  if(!index){
    // 珐琅锅炉、铜束带、两重炉门、驾驶室、蒸汽包、汽笛和外撇烟囱。
    b.disc(shell,'enamel',.02,.068,0,.034,.112,horizontal,28)
    for(const x of [-.021,.013,.054,.076])b.disc(shell,'gold',x,.068,0,.035,.004,horizontal)
    b.disc(shell,'gunmetal',.08,.068,0,.033,.011,horizontal,28)
    b.disc(shell,'steel',.087,.068,0,.028,.004,horizontal,28)
    b.band(shell,'gold',.089,.068,0,.024,.0019,[0,half,0])
    b.part(shell,star(.011,.0018),'polish',v(.091,.068,0),[0,half,0])
    b.block(shell,'brass',.077,.104,0,.023,.009,.023,.002)
    b.disc(shell,'brass',.08,.117,0,.014,.021,horizontal)
    b.disc(shell,'beam',.091,.117,0,.011,.004,horizontal)
    b.band(shell,'polish',.095,.117,0,.012,.002,[0,half,0],18)
    b.disc(shell,'coal',.049,.122,0,.012,.042,null,18,.009)
    b.disc(shell,'gunmetal',.049,.144,0,.018,.016,null,18,.011)
    b.disc(shell,'gold',.049,.15,0,.019,.004,null,20)
    b.disc(shell,'coal',.049,.153,0,.013,.004,null,17)
    b.disc(shell,'brass',.009,.104,0,.012,.013)
    b.oval(shell,'gold',.009,.111,0,.013,.009,.013)
    b.disc(shell,'gold',-.014,.11,.019,.004,.042,null,9)
    b.disc(shell,'polish',-.014,.131,.019,.007,.009,null,8,.004)
    b.block(shell,'fir',-.055,.07,0,.053,.076,.09,.004)
    for(const sign of [-1,1]){
      b.block(shell,'gold',-.055,.081,.045*sign,.044,.046,.003)
      b.block(shell,'lamp',-.055,.083,.047*sign,.036,.036,.004)
      b.block(shell,'fir',-.055,.084,.049*sign,.003,.036,.002)
      b.block(shell,'gold',-.055,.052,.046*sign,.046,.002,.002)
      b.rod(shell,'gold',v(-.026,.058,sign*.036),v(.067,.058,sign*.036),.0023)
      b.block(shell,'wine',.026,.07,.034*sign,.028,.011,.002)
      b.oval(shell,'gold',.026,.07,.035*sign,.004,.004,.002,9)
      b.block(shell,'coal',.072,.003,.043*sign,.023,.012,.012,.002)
    }
    b.block(shell,'wine',-.054,.11,0,.075,.009,.104,.004)
    b.block(shell,'brass',-.054,.105,0,.073,.003,.102)
    for(let j=-3;j<=3;j++){
      b.rod(shell,'copper',v(.083,.029,j*.012),v(.098,.003,j*.014),.0018)
    }
    b.block(shell,'ruby',.098,.003,0,.005,.004,.09)
    const glow=halo(lamplight,.092,.117,0,.075,.075,true)
    glow.obj.rotation.set(0,half,0)
    glow.alpha.value=.55
  } else {
    b.block(shell,accent,0,.071,0,.147,.078,.082,.003)
    for(const sign of [-1,1]){
      const z=sign*.042
      b.block(shell,'gold',0,.061,z,.145,.002,.002)
      b.block(shell,'gold',0,.036,z,.148,.003,.002)
      b.block(shell,'bark',0,.081,z,.141,.037,.002)
      for(let j=0;j<4;j++){
        const x=-.053+j*.024
        b.block(shell,'lamp',x,.081,z+.002*sign,.019,.03,.002,.001)
        b.block(shell,'brass',x,.087,z+.003*sign,.02,.002,.001)
      }
      b.block(shell,'ink',.051,.068,z,.035,.067,.004)
      b.block(shell,'fire',.051,.069,z+.002*sign,.028,.061,.003)
      const door=group(parent,v(.052,0,z+.005*sign))
      b.block(door,accent,0,.069,0,.034,.067,.004)
      b.block(door,'lamp',0,.081,.0025*sign,.018,.029,.002)
      b.block(door,'gold',.011,.056,.003*sign,.003,.009,.003)
      b.block(door,'brass',0,.041,.003*sign,.033,.003,.002)
      press(door)
      const step=group(parent,v(.051,.023,z+.003*sign))
      b.block(step,'gold',0,0,sign*.012,.03,.003,.024)
      doorNodes.push({door,step,sign})
    }
    const roof=surface(4,14,(s,t)=>v((s-.5)*.163,.107+.012*Math.sin(Math.PI*t),(t-.5)*.101))
    b.part(shell,roof,'gunmetal')
    b.block(shell,'gold',0,.106,0,.162,.003,.101,.001)
    for(const x of [-.038,.038]) b.disc(shell,'brass',x,.121,0,.008,.007,null,10)
    for(const x of [-.062,-.037,.0,.037,.062]) {
      const points=Array.from({length:8},(_,i)=>v(x,.108+.012*Math.sin(i*Math.PI/7),(i/7-.5)*.102))
      b.pipe(shell,'steel',points,.0014,9,4)
    }
  }
  press(shell)
  return {doorNodes,lamplight}
}

function wheelPair(parent,b,engine) {
  const axle=group(parent)
  b.disc(axle,'steel',0,0,0,.003,.071,forward,8)
  for(const sign of [-1,1]){
    const z=sign*gauge
    b.disc(axle,'bronze',0,0,z,.0209,.008,forward,20)
    b.disc(axle,'coal',0,0,z+sign*.004,.0193,.006,forward,20)
    b.band(axle,engine?'ruby':'gold',0,0,z+sign*.007,.016,.0022,null,18)
    for(let i=0;i<7;i++){
      const a=i*TAU/7
      b.rod(axle,engine?'ruby':'brass',v(0,0,z+sign*.007),v(.016*Math.sin(a),.016*Math.cos(a),z+sign*.007),.0018,5)
    }
    b.disc(axle,'gold',0,0,z+.008*sign,.005,.005,forward,10)
    if(engine)b.disc(axle,'polish',.011,0,z+.011*sign,.0034,.008,forward,8)
  }
  return press(axle)
}

function rollingStock(parent,b,index) {
  const body=group(parent)
  const {doorNodes,lamplight}=makeBody(body,b,index)
  const distances=index?[-.048,.048]:[-.05,-.007,.036]
  const axles=distances.map(()=>wheelPair(parent,b,!index))
  const mechanics=[]
  for(const sign of index?[]:[-1,1]){
    const link=b.rod(parent,'pewter',v(),v(.06,0,0),.0028)
    const piston=b.rod(parent,'gold',v(),v(.057,0,0),.0022)
    const crank=v(),end=v(),pusher=v()
    mechanics.push({sign,link,piston,crank,end,pusher})
  }
  const shade=halo(body,0,-.018,0,.274,.211)
  shade.alpha.value=.71
  const point=v(),rear=v(),front=v()
  function update(s,doors,power) {
    // 每组轮轴都按自己的轨道切向转弯。车体取前后轮之间的弦，不把车厢刚性粘到机车上。
    const first=distances[0],last=distances.at(-1)
    railPoint(s+first,rear)
    railPoint(s+last,front)
    tangent.subVectors(front,rear).normalize()
    lateral.set(-tangent.z,0,tangent.x).normalize()
    normal.crossVectors(lateral,tangent)
    body.quaternion.setFromRotationMatrix(mat.makeBasis(tangent,normal,lateral))
    body.position.lerpVectors(rear,front,-first/(last-first)).addScaledVector(normal,tire)
    body.updateMatrix()
    for(let j=0;j<axles.length;j++) {
      const axle=axles[j], at=s+distances[j]
      basisAt(at)
      railPoint(at,axle.position).addScaledVector(normal,tire)
      axle.quaternion.setFromRotationMatrix(mat)
      axle.rotateZ(-s/tire)
      axle.updateMatrix()
    }
    for(const h of mechanics) {
      const z=h.sign*.044
      h.crank.set(.011,0,z).applyMatrix4(axles[0].matrix)
      h.end.set(.011,0,z).applyMatrix4(axles[2].matrix)
      align(h.link,h.crank,h.end)
      h.crank.set(.011,0,z).applyMatrix4(axles[1].matrix)
      h.pusher.set(.073+.011*Math.cos(s/tire),.0,z).applyMatrix4(body.matrix)
      align(h.piston,h.crank,h.pusher)
    }
    for(const {door,step,sign} of doorNodes){
      door.position.x=.052-.035*doors
      step.rotation.x=-sign*half*(1-doors)
      step.position.y=.023-.014*doors
    }
    lamplight.visible=power>.45
    return point.set(0,0,0).applyMatrix4(body.matrix)
  }
  return {body,update}
}

function fittings(left,right,b) {
  const key=group(left,v(-.302,.048,.313))
  b.disc(key,'brass',0,0,0,.026,.043,null,24,.036)
  b.disc(key,'gold',0,.02,0,.027,.006)
  const grip=group(key,v(0,.031,0))
  b.disc(grip,'gold',0,.017,0,.006,.041,null,12)
  for(const sign of [-1,1]){
    b.band(grip,'gold',sign*.019,.041,0,.0178,.0044,null,18)
    b.oval(grip,'polish',.003*sign,.041,0,.006)
  }
  press(grip)
  const lever=group(right,v(.291,.044,.309))
  b.disc(lever,'bronze',0,0,0,.034,.039,null,24,.037)
  b.disc(lever,'gold',0,.018,0,.033,.004)
  const arm=group(lever,v(0,.018,0))
  b.disc(arm,'gold',0,.033,0,.004,.069,null,12)
  b.oval(arm,'ruby',0,.069,0,.016,.019,.016)
  b.band(arm,'gold',0,.069,0,.016,.002,[half,0,0],18)
  press(arm)
  return {key,grip,lever,arm}
}

export function makeTrain(ctx) {
  const {root}=ctx
  const b=bench(root)
  const left=makeRails(root,b,-1),right=makeRails(root,b,1)
  const seat=footboard(ctx,b)
  const stationBase=group(root)
  const platform=group(stationBase)
  b.block(platform,'bark',0,.003,0,.583,.039,.36,.012)
  b.block(platform,'snow',0,.02,0,.578,.022,.355,.01)
  const rnd=random(9483)
  for(let i=0;i<42;i++){
    const x=rnd(.196,.269)*(i%2?1:-1), z=rnd(-.161,.16)
    b.oval(platform,'snow',x,.022,z,rnd(.009,.024),rnd(.01,.024),rnd(.013,.029),9)
  }
  press(platform)
  const depot=station(stationBase,b)
  const {grip,arm}=fittings(left.tray,right.tray,b)
  const viaduct=bridge(right.tray,b)
  const trees=[
    [-.226,-.084,.235],[-.181,-.134,.257],[.157,-.136,.246],[.221,-.082,.191],
    [-.25,.01,.171],[-.21,.052,.13],[.196,.034,.132],
  ].map(([x,z,h],i)=>{
    const tree=pineTree(stationBase,b,x,.032,z,h,i%2?'leaf':'pine')
    tree.rotation.y=i%2?.42:-.18
    return tree
  })
  const train=group(left.tray)
  const units=[0,1,2].map(i=>rollingStock(train,b,i))
  const hooks=[1,2].map(()=>b.rod(train,'brass',v(),v(.17,0,0),.0033))
  const catches=[-1,1].map(side=>{
    const lock=group(root,v(0,.05,side*turn))
    b.block(lock,'brass',0,0,0,.048,.006,.048,.002)
    for(const x of [-1,1])b.disc(lock,'polish',x*.016,.004,0,.004,.003,null,9)
    return press(lock)
  })
  const steam=motes(train,42,true),snow=motes(stationBase,31)
  const bulb=v(),linkStart=v(),linkEnd=v()
  b.ready()

  function update(frame) {
    const {action,elapsed=0,state={},hover,close=0,reduced=false}=frame
    const show=Math.max(0,frame.show)
    const run=action==='engine'?elapsed:state.arrived?7.6:0
    const t=Math.min(6.4,show)*(1-smooth(.43,1,close))
    const presentation=smooth(0,1.26,t)
    const lift=mix(-.204,0,presentation)
    seat(show,close)
    stationBase.position.y=mix(-.34,0,smooth(1.41,2.88,t))
    for(const {hinge,side} of [left,right]){
      hinge.position.y=lift-.012
      hinge.rotation.z=side*.48*(1-smooth(side>0?.28:.09,side>0?1.36:1.19,t))
    }
    catches.forEach((lock,i)=>{
      const catchTime=smooth(1.23+i*.09,1.41+i*.09,t)
      lock.rotation.y=half*(1-catchTime)
      lock.position.y=.046-(1-catchTime)*.041-.423*(1-smooth(.15,1.33,t))
    })
    viaduct.arch.scale.y=.043+.957*smooth(1.1,1.91,t)
    depot.cabin.position.y=-.047*(1-smooth(1.81,2.81,t))
    depot.post.position.y=-.106*(1-smooth(2.15,2.97,t))
    depot.flag.position.y=.235-.147*(1-smooth(4.8,5.77,t))
    depot.flag.rotation.y=reduced?0:.21*Math.sin(show*3.2)
    depot.minute.rotation.z=rad(30)*(1-smooth(2.92,3.18,t))
    for(const {joint,side} of depot.roofs){
      joint.rotation.x=side*mix(-1.47,.59,smooth(2.16,3.13,t))
    }
    const flick=action==='pine'?Math.sin(21*elapsed)*Math.exp(-4*elapsed):0
    trees.forEach((tree,i)=>{
      const grow=smooth(1.47+i*.154,2.13+i*.154,t)
      tree.position.y=.032-(1-grow)*.091
      tree.rotation.x=(1-grow)*-.31
      tree.rotation.z=i===0?flick*.22:0
    })
    grip.rotation.x=-1.3*(1-smooth(2.73,3.4,t))
    arm.rotation.x=-1.24*(1-smooth(4.43,5.1,t))
    const keyTurn=action==='key'?smooth(0,.54,elapsed):1
    grip.rotation.y=Math.PI*(smooth(3.38,3.94,t)+((state.turns??0)-1+keyTurn))
    grip.rotation.z=hover==='key'?.11:0
    const latch=state.wait?.52:-.52
    const releasing=action==='engine'&&state.pause
    arm.rotation.z=action==='lever'?mix(-latch,latch,smooth(0,.315,elapsed)):
      releasing?mix(.52,-.52,smooth(.872,1.186,run)):latch
    const s=trainDistance(frame)
    const previous=state.returning?1-smooth(0,.221,run):0
    const open=(previous+smooth(6.86,7.32,run))*(1-smooth(0,.103,close))
    const headPower=smooth(3.13,3.47,t)*(1-smooth(.04,.42,close))
    const current=[]
    for(const [j,car] of units.entries()) {
      const slack=.007*(1-smooth(3.55+j*.086,3.93+j*.11,t))
      const progress=s-j*(coachSpacing-slack)
      current.push(car.update(progress,j===1?open:0,headPower))
      if(j){
        linkStart.set(-.074,.018,0).applyMatrix4(units[j-1].body.matrix)
        linkEnd.set(.073,.018,0).applyMatrix4(car.body.matrix)
        align(hooks[j-1],linkStart,linkEnd)
      }
    }
    bulb.set(.091,.117,0).applyMatrix4(units[0].body.matrix)
    const arrival=action==='station'?elapsed:state.station?1.16:Math.max(0,run-6.867)
    const windows=state.station?(action==='station'?smooth(0,.387,elapsed):1):
      Math.max(previous,smooth(6.67,7.06,run))
    const flicker=reduced?0:.061*Math.cos(show*4.71)
    const trigger=action==='engine'&&run<.7?smooth(0,.19,run)*(1-smooth(.34,.7,run)):0
    b.lamps.set(headPower*(1.64+.32*trigger),
      smooth(2.6,3.04,t)*(.69+windows*1.02),
      smooth(4.95,5.83,t)*(1.21+windows*1.52+flicker),
      headPower*(2.14+trigger*2.1+(hover==='engine'?.96:0)))
    b.heater.set(bulb.x+.042,bulb.y,bulb.z,.35*headPower)
    b.hearth.set(.131,.161,.077,.38*b.lamps.z)
    depot.glow.alpha.value=b.lamps.z*.39
    depot.prints.forEach((mark,i)=>{
      const amount=smooth(i*.044,i*.044+.133,arrival)*(1-smooth(0,.18,close))
      mark.visible=amount>0
      mark.scale.setScalar(Math.max(.001,amount))
    })
    viaduct.glint.alpha.value=0
    for(const p of current){
      const k=smooth(.217,.379,p.x)
      if(k>viaduct.glint.alpha.value){
        viaduct.glint.alpha.value=k*.83
        viaduct.glint.obj.position.z=p.z
      }
    }
    // 蒸汽的起点取排汽时刻真正的烟囱坐标，转弯时不会跟着车头横着滑动。
    if(!reduced&&show>3.2&&close<.16) {
      const plume=(age,index,departure,scale=1)=>{
        if(age<0||age>.96)return
        const p=offset(departure+.049,0,tire+.155)
        const t=age/.96
        for(let j=0;j<3;j++){
          const u=index*3.21+.97*j
          steam.put(p.x+t*(.058*Math.cos(u)*.59-.039),p.y+t*(.139+.024*j),
            p.z+.039*Math.sin(u)*t,scale*(.026+.095*t),
            (.19+.24*Math.sin(Math.PI*t))*(1-smooth(.38,1,t))*(1-smooth(.02,.16,close)))
        }
      }
      for(const [i,at] of [3.37,3.85].entries())plume(show-at,i,trainDistance({show:at}),1.13-i*.34)
      if(action==='engine'){
        const tick=Math.floor(Math.min(6.87,run)*5.56)
        for(let i=Math.max(1,tick-6);i<=tick;i++) {
          const at=i/5.56
          plume(run-at,i,trainDistance({...frame,elapsed:at,close:0}),.83)
        }
      }
    }
    steam.flush()
    if(action==='pine'&&elapsed<1.3&&!reduced){
      for(let j=0;j<28;j++){
        const a=elapsed-.012*j
        if(a<0||a>.91)continue
        snow.put(trees[0].position.x+.16*a*Math.sin(j*2.39),
          .231-.32*a*a+.01*Math.cos(j*5.5),-.084+.18*a*Math.cos(j*4.52),
          .005+.002*(j%3),1-smooth(.51,.89,a))
      }
    }
    snow.flush()
    b.light()
  }

  function view({show,action,elapsed=0,reduced=false,state={}}) {
    const lock=smooth(0,.92,show)*(1-smooth(1.54,2.42,show))
    const bridge=smooth(1.32,2.25,show)*(1-smooth(2.35,3.59,show))
    const start=smooth(2.58,3.56,show)*(1-smooth(4.35,6.35,show))
    const ride=action==='engine'?elapsed:state.arrived?7.6:0
    const follow=smooth(0,1.012,ride)*(1-smooth(1.27,2.943,ride))
    const stop=smooth(5.87,7.13,ride)+(state.returning?1-smooth(0,.814,ride):0)
    const idle=smooth(4.61,6.32,show)
    // 板面离雪地的高度和每只盒子的起跳点不同。让出左上角，等后跟踩实再推回站台。
    const small=ctx.slot==='red',low=ctx.slot==='green'
    if(reduced)return {
      aim:v(small?-.453:-.343,small?.587:low?.328:.409,.037),
      radius:small?3.903:3.162,wide:small?3.139:2.559,yaw:.147,pitch:.481,fov:31,
    }
    const rabbit=smooth(.651,2.163,show)
    const jump=smooth(.523,1.867,show)*(1-smooth(2.498,3.995,show))
    return {
      aim:v(.029*bridge+.052*follow-rabbit*(small?.197:.139)-jump*(small?.243:low?.217:.123),
        .12-.059*lock+.032*bridge+rabbit*(small?.283:.168)+jump*(small?.175:low?.046:.109),
        .166*lock+.047*start+.058*follow+.042*stop),
      radius:2.541-.422*lock-.045*bridge-.116*start-.134*follow-.114*stop+
        rabbit*(small?.397:.117)+jump*(small?.936:low?.417:.537),
      wide:1.632+rabbit*(small?.455:.349)+jump*(small?.878:low?.613:.416),
      yaw:.173+.174*bridge+.167*start-.37*idle+.289*follow+.063*stop,
      pitch:.602-.243*lock-.206*bridge-.287*start-.086*follow+.136*stop,fov:31,
    }
  }
  return {
    update,view,primary:'engine',
    targets:[
      {node:group(units[0].body,v(.016,.071,0)),radius:.107,action:'engine',label:'点车头发车'},
      {node:group(grip,v(0,.04,0)),radius:.05,action:'key',label:'上弦，让下一圈快一点'},
      {node:group(arm,v(0,.069,0)),radius:.039,action:'lever',label:'拨动扳道杆，桥前停一停'},
      {node:group(depot.cabin,v(0,.142,.033)),surface:depot.cabin,radius:.116,action:'station',label:'点亮车站与脚印'},
      {node:group(trees[0],v(0,.145,0)),radius:.073,action:'pine',label:'轻摇覆雪松树'},
    ],
    onOpen(state) {
      Object.assign(state,{turns:0,wait:false,fast:false,pause:false,arrived:false,station:false,returning:false})
    },
    onAction(action,state) {
      if(action==='engine') {
        state.returning=!!state.arrived
        state.fast=!!state.turns
        state.pause=!!state.wait
        state.arrived=true
        state.wait=false
        state.turns=0
      }
      if(action==='key')state.turns=(state.turns??0)+1
      if(action==='lever')state.wait=!state.wait
      if(action==='station')state.station=true
    },
  }
}

