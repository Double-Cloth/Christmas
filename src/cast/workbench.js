import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { color, common, mesh, mix, sequence, shader, smooth, TAU, up, v } from '../shared.js'
import { trunkTime } from '../branches.js'
import { along, hold, liftFrame, threadBeat } from './blocking.js'
import { bank, carrier, cup, drawbar } from './tow.js'
import { sled } from './reel.js'
import { ballNest, bowBeat, forks, gripAt, iceSeat, lacePin, loaded, perchRadius, perchWidth, silk } from './climb.js'
import { rigging, saddle } from './hoist.js'
import { winch } from './winch.js'
import { cradle, swing } from './star.js'
import { boughs, talon } from './perch.js'
import { capLift, parcelLift } from './pressure.js'
import { HIDE, METAL, POWDER, WOOD, WOOL, workshop } from './sculpt.js'

const sides=[-1,1],gilt='#d3a968',mahogany='#69381e',wheat='#ae7341'
function coil(s,parent,size,type) {
  const wood=type==='wire'
  const wrap=wood?'#9a5427':'#7d1e33'
  const kind=wood?METAL:WOOL
  const core=s.joint(parent)
  // 线轴横躺。两侧保留木纹、铜钉和穿轴孔。
  const shape=s.joint(core)
  shape.rotation.z=Math.PI*.5
  shape.scale.setScalar(size)
  // 中段轴颈穿过线筒，两个轮毂各自咬住盘面。放尽铜线以后，铆钉下方仍有木料。
  const cloth=type==='silk'
  s.loft(shape,cloth?'#963240':wheat,cloth?WOOL:WOOD,wood?[
    [-.161,.039,.039],[-.157,.051,.051],[-.151,.066,.066],[-.132,.079,.079],[-.119,.085,.085],
    [-.111,.083,.083],[-.11,.038,.038],[-.109,.026,.026],[.109,.026,.026],[.11,.038,.038],
    [.111,.083,.083],[.119,.085,.085],[.132,.079,.079],[.151,.066,.066],[.157,.051,.051],[.161,.039,.039],
  ]:[
    [-.161,.039,.039],[-.151,.066,.066],[-.119,.085,.085],
    [.119,.085,.085],[.151,.066,.066],[.161,.039,.039],
  ],{sides:21,rings:wood?15:undefined})
  for(const side of sides){
    if(wood){
      s.loft(shape,wheat,WOOD,[
        [-.017,.077,.077],[-.017,.127,.127],[-.014,.166,.166],[-.007,.182,.182],
        [-.002,.184,.184],[.011,.181,.181],[.016,.168,.168],[.019,.127,.127],[.019,.064,.064],
      ],{pos:[0,side*.127,0],rot:side>0?null:[Math.PI,0,0],sides:39})
      s.band(shape,gilt,METAL,.148,.004,[0,.144*side,0],{rot:[Math.PI*.5,0,0],sides:41})
      for(let i=0;i<8;i++) {
        const a=i*TAU/8
        s.lens(shape,'#dbac70',METAL,[.109*Math.sin(a),.145*side,.109*Math.cos(a)],[.009,.004,.009],{sides:7})
      }
    }
    s.band(shape,gilt,cloth?WOOL:METAL,.048,.009,[0,.161*side,0],{rot:[Math.PI*.5,0,0]})
    s.lens(shape,cloth?'#8c2839':'#502717',cloth?WOOL:HIDE,[0,.162*side,0],[.034,.011,.034])
  }
  const drum=wood?s.joint(shape):shape
  // 端缘停在轮毂前，截面按实际行程逐圈采样，避免长轴两端的曲线越过侧盘。
  s.loft(drum,wrap,kind,wood?[
    [-.108,.05,.05],[-.108,.119,.119],[-.107,.133,.133],[-.104,.138,.138],
    [-.101,.14,.14],[-.084,.14,.14],[-.053,.14,.14],[-.018,.14,.14],
    [.018,.14,.14],[.053,.14,.14],[.084,.14,.14],[.101,.14,.14],
    [.104,.138,.138],[.107,.133,.133],[.108,.119,.119],[.108,.05,.05],
  ]:[
    [-.109,.05,.05],[-.107,.133,.133],[-.101,.14,.14],
    [.098,.14,.14],[.107,.133,.133],[.109,.05,.05],
  ],{sides:37,rings:wood?15:undefined})
  if(wood)for(let i=0;i<17;i++){
    s.band(drum,i%3?wrap:'#c47638',METAL,.14,.006,[0,(i-8)*.01247,0],{rot:[Math.PI*.5+.017*Math.cos(i),0,0]})
  }else for(const side of sides) {
    s.band(shape,gilt,cloth?WOOL:METAL,cloth?.141:.137,.004,[0,.1*side,0],{rot:[Math.PI*.5,0,0]})
    for(let i=0;i<4;i++)s.band(shape,i%2?'#ab4457':'#7d1e26',WOOL,.129-i*.018,.008,[0,.112*side,0],
      {rot:[Math.PI*.5,0,0]})
  }
  return {root:core,drum,skids:wood?carriage(s,core):null}
}

// 侧盘固定在两片白蜡木雪橇上，卷铜线的内筒可以在盘间自由转动。
// 两端的铜销穿过立柱，立柱下端随各自橇片的纵坡摆动。
function carriage(s,root) {
  const {rail,height,reach,grip,side:width,radius}=sled
  return sides.map(sign=>{
    const z=sign*rail
    const skid=s.joint(root,0,-height,z)
    skid.userData.bind=new T.Matrix4().makeTranslation(0,height,-z)
    const route=[[-.221,.037],[-.202,.014],[-.174,0],[0,0],[.168,0],[.201,.012],[.235,.044],[.243,.064]]
    const strip=(y,r)=>route.map(([x,h])=>[x,h-height+y,z,r])
    s.string(skid,mahogany,WOOD,strip(0,.015),{sides:8,rings:26})
    s.string(skid,gilt,METAL,strip(-.012,.004),{sides:6,rings:26})
    for(const [x,h] of [route[0],route.at(-1)]){
      s.lens(skid,gilt,METAL,[x,h-height,z],[.016,.014,.016],{sides:10})
    }
    for(const end of sides) {
      const x=end*.169
      const rows=[[end*.143,-.01,z,.016],[x,-.01,z,.014],[x,-.042,z,.012],[x,-height,z,.014]]
      s.string(root,wheat,WOOD,rows,{sides:9,rings:12,bind:t=>[root,skid,smooth(.33,.944,t)]})
      s.lens(root,gilt,METAL,[end*.181,-.021,z],[.005,.009,.009],{sides:8})
    }
    const post=sign*(width-.068)
    s.string(root,mahogany,WOOD,[[-.146,grip,post,.014],[-reach,grip,post,.014]],{sides:10,rings:2})
    s.part(root,new T.CylinderGeometry(radius,radius,.136,14),gilt,METAL,
      {pos:[-reach,grip,width*sign],rot:[Math.PI*.5,0,0]})
    s.lens(root,wheat,WOOD,[-reach,grip,sign*(width+.071)],[.014,.014,.01],{sides:9})
    return skid
  })
}

function basket(s,parent) {
  const bin=s.joint(parent)
  s.lens(bin,mahogany,WOOD,[0,.033,0],[.324,.04,.251],{sides:32})
  const rim=(a,y,r=0)=>v(Math.sin(a)*(.277+y*.24+r),y,Math.cos(a)*(.212+y*.213+r))
  const palette=['#874b30','#9b5e3d','#a56841','#79492c']
  for(let i=0;i<21;i++) {
    const end=(i+.989)/21, start=i/21
    s.plane(bin,palette[i%4],WOOD,4,6,(u,t)=>rim(TAU*mix(start,end,u),.021+t*.201),{
      tint:(c,p,u,t)=>c.multiplyScalar(.66+.31*t+.075*Math.sin(23*u+t*3.1))})
    const p=rim(TAU*(i+.5)/21,.177,.006)
    s.lens(bin,gilt,METAL,p.toArray(),[.007,.008,.007],{sides:7,rings:5})
  }
  for(const y of [.036,.063,.182,.221]){
    const points=Array.from({length:53},(_,i)=>rim(i*TAU/52,y,.003).toArray())
    s.stitch(bin,y>.199?mahogany:gilt,y>.199?WOOD:METAL,y>.199?.013:.005,points,{sides:7,rings:52})
  }
  s.stitch(bin,mahogany,WOOD,.016,Array.from({length:21},(_,i)=>{
    const a=i*Math.PI/20
    return [.288*Math.cos(a),.203+.153*Math.sin(a),-.132-.035*Math.sin(a)]
  }),{sides:10,rings:24})
  // 最先拿走的金球是树上同一个物件。篮内留下较小的哑红球、古铜球和一卷缎带。
  for(const [x,y,z,r,pigment] of [[-.112,.167,-.127,.09,'#93212f'],[.061,.148,-.146,.061,'#d29851'],
      [.212,.158,-.049,.076,'#711a23'],[.174,.127,.128,.058,'#a0663c']]){
    // 独立的毡槽铆在底板上，软沿切在球的下半部，各向倾斜都不会滚到摇杆下。
    const rim=r*.59,tube=.004,h=y-Math.sqrt((r+tube)**2-rim**2)
    const base=.033+.031*Math.sqrt(1-(x/.324)**2-(z/.251)**2)
    s.loft(bin,wheat,WOOD,[[base,rim,rim],[h-.011,rim*.87,rim*.87],[h-.003,rim,rim],
      [h-.003,rim*.93,rim*.93],[y-r-.005,rim*.4,rim*.4]],
      {pos:[x,0,z],sides:16})
    s.band(bin,'#80322c',WOOL,rim,tube,[x,h,z],{rot:[Math.PI*.5,0,0]})
    s.lens(bin,pigment,METAL,[x,y,z],[r,r,r],{sides:24})
    s.lens(bin,gilt,METAL,[x,y+r,z],[r*.196,r*.199,r*.196],{sides:10})
    s.band(bin,gilt,METAL,r*.143,.003,[x,y+r*1.251,z])
  }
  const roll=coil(s,bin,.436,'ribbon').root
  roll.position.set(-.239,.161,0)
  roll.rotation.y=Math.PI*.5
  for(const side of sides){
    const z=side*.079
    s.part(bin,new RoundedBoxGeometry(.028,.12,.009,1,.003),wheat,WOOD,{pos:[-.239,.106,z]})
    s.lens(bin,gilt,METAL,[-.239,.161,z],[.009,.009,.011])
  }
  return bin
}

function handles(s,bin) {
  const {length,pin,radius}=drawbar
  return sides.map(side=>{
    const pivot=s.joint(bin,pin.x,pin.y,-side*pin.z)
    s.lens(bin,gilt,METAL,pivot.position.toArray(),[.028,.027,.022])
    s.stitch(pivot,mahogany,WOOD,.012,[[.002,0,0],[-length*.5,0,0],[-length,0,0]],{sides:10})
    s.lens(pivot,'#9a5d2a',METAL,[0,0,0],[.021,.021,.027])
    s.stitch(pivot,'#e7b061',METAL,radius,[[-length,0,-.047],[-length,0,0],[-length,0,.047]],{sides:12})
    for(const z of [-.046,.046])s.lens(pivot,gilt,METAL,[-length,0,z],[.013,.013,.007],{sides:10})
    return pivot
  })
}

// 两组四铰链使托圈始终水平，提耳垂下才举球。球离座后摇杆收在踏板下方。
function rocker(s,bin) {
  const level=s.joint(bin),seat=s.joint(level),levers=[]
  const {base,length,radius,wire}=cup
  s.band(seat,gilt,METAL,radius,wire,[0,0,0],{rot:[Math.PI*.5,0,0],sides:36})
  for(const side of sides){
    const z=side*.038
    s.part(level,new RoundedBoxGeometry(.071,.039,.015,1,.004),mahogany,WOOD,
      {pos:[base.x,base.y-.028,base.z+z]})
    s.part(seat,new RoundedBoxGeometry(.106,.016,.012,1,.004),wheat,WOOD,{pos:[0,-.012,z]})
    for(const offset of [-.024,.024]){
      const link=s.joint(level,base.x+offset,base.y-.012,base.z+z+side*(offset<0?.012:.025))
      s.part(link,new RoundedBoxGeometry(length+.016,.014,.01,1,.004),wheat,WOOD,{pos:[length*.5,0,0]})
      for(const x of [0,length])s.part(link,new T.CylinderGeometry(.005,.005,.038,10),gilt,METAL,
        {pos:[x,0,-side*.01],rot:[Math.PI*.5,0,0]})
      levers.push(link)
    }
  }
  function update(t){
    const {angle,center}=carrier(t)
    level.rotation.z=-bank(t)
    seat.position.copy(center)
    for(const link of levers)link.rotation.z=angle
  }
  return {update,level,seat,levers}
}

function steplift(s,bin) {
  const {pivot,length,depth,thick,beam,rail,base,bracket}=liftFrame
  const platform=s.joint(bin)
  const deck=s.joint(platform)
  const center=pivot.x-length*.5
  const bars=[]
  function block(node,code,w,h,d,x,y,z,r=.004,kind=WOOD) {
    s.part(node,new RoundedBoxGeometry(w,h,d,1,r),code,kind,{pos:[x,y,z]})
  }
  function pin(node,x,y,z,r,h) {
    s.part(node,new T.CylinderGeometry(r,r,h,12),gilt,METAL,{pos:[x,y,z],rot:[Math.PI*.5,0,0]})
  }
  // 翻板用三条拼接的白蜡木，两侧各有托槽和铰页。铜钉只压在板面边缘。
  for(let i=-1;i<=1;i++){
    block(deck,i===0?'#ce9455':'#b47840',length,thick,depth/3-.002,-length*.5,0,i*depth/3,.005)
    for(const x of [-.035,.035-length]){
      s.lens(deck,gilt,METAL,[x,thick*.5,i*depth/3],[.009,.002,.009],{sides:9})
    }
  }
  for(const x of [-.044,-length+.044])block(deck,mahogany,.033,.015,depth-.022,x,-.021,0)
  for(const side of sides){
    const z=rail*side
    pin(platform,0,0,z*.681,.019,.084)
    block(deck,gilt,.072,.008,.075,-.028,-.021,z*.681,.003,METAL)
    block(platform,gilt,.021,.053,.043,0,-.022,z*.857,.004,METAL)
    block(platform,mahogany,length+.046,.039,.043,-length*.5,-bracket,z)
    block(bin,mahogany,length+.046,.04,.045,center,base,pivot.z+z)
    for(const x of [-.052,.232]) {
      const lip=side*Math.sqrt(1-(x/.33)**2)*.253
      const extent=pivot.z+z-lip
      block(bin,wheat,.039,.056,.051+Math.abs(extent),x,base-.038,lip+extent*.5)
      pin(bin,x,base-.038,lip,.012,.091)
    }
    for(const [parent,x,y,z0] of [[platform,-length*.5,-bracket,z],[bin,center,base,pivot.z+z]]){
      block(parent,'#3b241c',length-.01,.013,.007,x,y,z0+side*.022,.003)
    }
    // 同层两杆在相邻平面交叉，第二层反向叠装，中央和端部均穿销。
    for(let row=0;row<2;row++)for(const dir of sides) {
      const bar=s.joint(bin,center,0,pivot.z+z+side*(.054+.021*dir))
      block(bar,dir===1?'#c79051':'#99633d',beam+.032,.031,.017,0,0,0,.007)
      for(const x of [-beam*.5,0,beam*.5]){
        if(x===0&&dir<0)continue
        pin(bar,x,0,-dir*.011*side,.0091,x===0?.056:.11)
        s.lens(bar,gilt,METAL,[x,0,.016*side],[.012,.012,.006],{sides:9})
      }
      bars.push({bar,row,dir})
    }
  }
  function update(b){
    const {hinge,unfold}=b.lift
    platform.position.subVectors(hinge,b.basket)
    deck.rotation.z=-Math.PI*.5*(1-unfold)
    const height=(platform.position.y-bracket-base)*.5
    const angle=Math.asin(height/beam)
    for(const {bar,row,dir} of bars){
      bar.position.y=base+(row+.5)*height
      bar.rotation.z=angle*dir
    }
  }
  return {update,deck,bars,platform}
}

// 接枝起点绑定到实木。根部与梢部用两根关节插值，载荷只影响末端，左右落脚杈随之下沉。
function roosts(root,plan) {
  let random=sequence(734)
  const tips=sequence(19)
  let frost=sequence(1147)
  const shells=(plan?.ornaments??[]).filter(item=>item.type!=='bow')
  const beds=[],sprigs=[],rails=[],handles=[]
  const grain=(c,p,u,t)=>c.multiplyScalar(.78+.17*Math.cos(TAU*u*4+t*2)+.19*Math.sin(TAU*u*9-t*4))
  let s=workshop(root,'roosts'),count=1
  // 每簇针从同一段侧木抽出。每针两个三角面，共享原枝的蒙皮与绘制批次。
  function spray(twig,bind,p,q,scale,roof,split=false) {
    const axis=q.clone().sub(p).normalize()
    // 两侧针扇在铜线经过处彼此靠近，合并成一根圆柱会把中间的缝隙封死。
    if(!split)rails.push({a:p,b:q.clone().addScaledVector(axis,.083*scale),r:.076*scale})
    const edge=v().crossVectors(axis,up).normalize()
    const shade=(c,_,u,t)=>c.multiplyScalar((.69+t*.52)*(.86+.23*u))
    const tint=['#164535','#265c43','#174632','#346349']
    for(let i=0;i<28;i++){
      const t=(i+frost(.09,.87))/28,side=i%2?1:-1
      const base=p.clone().lerp(q,t)
      const length=frost(.058,.154)*scale*(1-.35*t)
      const span=frost(.004,.0085)*scale
      const end=base.clone().addScaledVector(axis,length*(.54+t*.33))
        .addScaledVector(edge,length*side*frost(.35,.93))
      end.y=Math.min(roof,end.y+length*frost(-.348,.778))
      if(shells.some(o=>end.distanceToSquared(o.point)<(o.radius+.026)**2))continue
      const normal=v().crossVectors(end.clone().sub(base),up).normalize()
      normal.y=frost(-.63,.63)
      // 按真实针片底端半宽包住两面，针尖的截面更小。
      if(split)rails.push({a:base,b:end,r:span*normal.length()+.001})
      s.plane(twig,tint[i%4],WOOD,1,1,(u,k)=>
        (k?end:base).clone().addScaledVector(normal,(u*2-1)*span*(k?.053:1)),{bind,tint:shade})
    }
  }
  function branch(a,b,rise=.046,cushion=false,id=null,bird=null) {
    const cup=id==='ice1'
    if(count+(id==='red'||cup?3:2)>48){
      beds.push(s.finish())
      s=workshop(root,'roosts')
      count=1
    }
    const binding=plan?.roost?.(v(...a))
    const z=v(...b),origin=binding?.origin??v(...a)
    const span=origin.distanceTo(z)
    const stage=id&&gripAt(id).width
    if(stage)z.copy(along(loaded(id,0),forks[id].yaw,0,-.057,.085))
    const twig=s.joint(s.base,...origin)
    const tip=s.joint(twig)
    count+=2
    twig.userData.bind=tip.userData.bind=new T.Matrix4().makeTranslation(-origin.x,-origin.y,-origin.z)
    const start=Math.max(17.875+.102*origin.x,trunkTime(origin.y)+1.195)
    const bind=t=>[twig,tip,smooth(0,1,t)]
    const sprig={twig,tip,binding,start,id,bird,origin}
    sprigs.push(sprig)
    // 接站杈从脚蹬上沿掠过，短梢往木芯一侧长，留下完整的两条承重段。
    const dock=id==='landing'
    const lamp=id==='ice1'||id==='red'||id==='star1'
    const mount=b===rigging.guide||b===saddle||b===rigging.pin
    const tie=id==='climb5'||id==='bow'
    const folded=tie||id==='red3'||id==='rebound'||id==='red'||id?.startsWith('star')||id==='step2'||id==='ice'||id?.startsWith('down')
    // 让两支从右侧抽出的栖枝接到横木同侧，给前后趾留出扣枝的凹口。
    const end=bird&&bird!=='nest'?along(z,boughs[bird].yaw,.221,0,0):id||bird||mount?z:z.clone().lerp(origin,-.108)
    const mid=origin.clone().lerp(end,.56)
    mid.y-=rise
    // 轴座从右侧绕到横梁正下方，给回收中的左索让出侧摆余量。
    if(b===rigging.pin)mid.x+=.119
    // 冰晶下的脚杈绕向灯背。红球下的主杈向外弓起，给线头留出从灯座下方穿过的空间。
    if(id==='rebound')mid.add(v(.038,-.44,-.151))
    if(id==='ice1')mid.x+=.178
    if(id==='down3')mid.z-=.101
    if(id==='ice2')mid.x-=.156
    // 绒结两条长尾会随风摆到枝梢前面。两级承重木沿左下侧拐弯，留出完整的摆幅。
    if(tie)mid.set(1.086,mid.y+.015,2.088)
    if(id==='red')mid.add(v(0,.104,.215))
    if(id==='red3')mid.add(v(-.085,-.112,.061))
    const ladder=id==='low'||['climb1','climb2','climb3','climb4'].includes(id)
    const hook=ladder?along(end,forks[id].yaw,0,-.051,.097):null
    if(ladder)mid.add(along(v(),forks[id].yaw,0,-.099,.121))
    const path=ladder?[origin,mid,hook,end]:tie?[origin,mid,end.clone().add(v(-.31,-.128,-.126)),end]:[origin,mid,end]
    const curve=new T.CatmullRomCurve3(path)
    const bearingWeight=id||mount
    const wood=Array.from({length:11},(_,i)=>[...curve.getPoint(i/10),
      bearingWeight?mix(.044,.026,i/10):mix(.031,bird?.021:.006,i/10)])
    s.string(twig,'#3e3026',WOOD,wood,{sides:10,rings:15,plume:.073,folds:5,bind,tint:grain})
    // 线头在已经长出的脚杈外侧滑过。沿实际枝弧登记短木段，不影响装饰的随机序列。
    const roots=wood.map(row=>v(...row))
    for(let i=1;i<wood.length;i++)rails.push({a:roots[i-1],b:roots[i],r:wood[i-1][3]+.035})
    const k=Math.max(14,Math.floor((stage?span:origin.distanceTo(bird?z:end))*53))
    for(let i=0;i<k;i++) {
      const u=random(.14,.974),p=curve.getPoint(u),f=curve.getTangent(u)
      const norm=v().crossVectors(f,up).normalize()
      const side=i%2?1:-1
      const q=p.clone().addScaledVector(norm,side*random(.027,.108)).addScaledVector(f,random(.042,.134))
      q.y+=random(-.052,.026)
      if(mount)q.lerp(p,.612*smooth(.32,.82,u))
      if(dock)q.lerp(p,.637)
      if(id==='rebound')q.lerp(p,.441)
      if(ladder)q.lerp(p,.45*smooth(.342,.716,u))
      if(tie)q.lerp(p,.537+.275*smooth(.61,.924,u))
      if(id==='ice1'||id==='red')q.lerp(p,.431)
      if(id==='down3')q.z=Math.min(q.z,end.z+.029)
      if(id==='down1')q.lerp(p,.47*smooth(.7,.93,u))
      if(bird)q.y=Math.min(q.y,end.y-.043)
      rails.push({a:p,b:q,r:.011})
      s.string(twig,i%3?'#163128':'#29533b',WOOD,[
        [...p,.005],[...p.clone().lerp(q,.62),.006],[...q,.0003],
      ],{sides:3,rings:3,bind:()=>bind(u)})
    }
    if(id){
      const count=Math.max(4,Math.round(11*(stage?span:origin.distanceTo(end))))
      for(let i=0;i<count;i++){
        const u=.136+.752*(i+frost(.11,.92))/count
        const stem=curve.getPoint(u),f=curve.getTangent(u)
        const side=v().crossVectors(f,up).normalize().multiplyScalar(i%2?1:-1)
        const size=frost(1.024,1.633)*(id==='crown'?.48:id==='home'?.634:1)
        const tip=stem.clone().addScaledVector(side,size*frost(.093,.202)).addScaledVector(f,size*frost(.124,.244))
        const roof=id==='low'?end.y-.047:id==='climb4'?end.y-.046:id==='home'&&u>.31?end.y-.029:u>.661?end.y-.006:end.y+.132
        tip.y=Math.min(roof,tip.y+frost(-.066,.056))
        if(shells.some(o=>tip.distanceToSquared(o.point)<(o.radius+.054)**2))continue
        // 朝攀爬通道的短梢向下抽针，尾根随换脚贴近枝面时，针尖仍在承重段下方。
        const snow=u<.66&&i%3!==0&&Math.abs(tip.y-stem.y)<.57*tip.distanceTo(stem)
        const droop=id==='star5'||id==='down2'?smooth(.137,.331,u):folded?smooth(.29,.493,u):
          ['climb1','climb2','climb3'].includes(id)?smooth(.66,.843,u):
          ['step1','return1','down3'].includes(id)?smooth(.397,.557,u):0
        tip.lerp(stem,.417*droop)
        if(id==='red3')tip.lerp(stem,.437)
        if(id==='down3')tip.lerp(stem,.46*smooth(.39,.71,u))
        // 镜面球下侧枝稍向轴心回弯，给外侧的金球、灯座与灯间的铜线留下回弹余量。
        if(id==='mirror')tip.lerp(stem,.46)
        if(id==='ice2')tip.x=Math.min(tip.x,stem.x+.018)
        if(id==='star3'||id==='star5')tip.addScaledVector(f,-.143*droop)
        tip.y-=.064*droop
        if(tie){
          tip.lerp(stem,.73)
          tip.z=Math.max(tip.z,stem.z)
        }
        if(lamp||id==='rebound'||id==='ice2'||id==='ice3'){
          tip.lerp(stem,.539)
          tip.y-=.063
        }
        if(id==='climb2'&&(i===0||i===2)){
          tip.lerp(stem,.435)
          tip.z-=.088
          // 低翼从接头下方垂落，让两根线头沿针扇上方滑过。
          tip.y-=i===0?.148:.134
        }
        if(ladder){
          const inside=smooth(.215,.724,u)
          tip.lerp(stem,.428*inside)
          tip.y-=.041*inside
        }
        if(dock){
          tip.lerp(stem,.664)
          tip.y=Math.max(end.y-.019,tip.y)
        }
        if(id==='red3'&&i===3)tip.y+=.041
        rails.push({a:stem,b:tip,r:.043})
        const split=id==='climb2'||id==='red3'
        const fixed=()=>bind(u)
        s.string(twig,'#3b342a',WOOD,[[...stem,.012],[...tip,.002]],{bind:fixed,sides:5,rings:2})
        spray(twig,fixed,stem,tip,size*(dock?.418:id==='climb5'?.36:tie?.462:ladder?.67:lamp?.59:id==='mirror'?.497:1-.385*droop),roof-.103*droop,split)
        if(snow){
          // 侧梢的雪从木芯内部起落，随侧梢整体压弯，留出落爪一侧的净空。
          const r=frost(.016,.035)*size
          const points=[.04,.23,.49,.71,.91].map((t,j)=>{
            const p=stem.clone().lerp(tip,t)
            const h=Math.sin(j*Math.PI/4)
            p.y+=h*r*.31
            return [...p,.002+h*r,.002+h*r*.612]
          })
          s.string(twig,'#aabcca',POWDER,points,{bind:fixed,sides:7,rings:8,plume:.061})
        }
      }
    }
    if(cushion)for(const side of sides) {
      const snow=Array.from({length:6},(_,i)=>{
        const q=curve.getPoint(.28+i*.11)
        const h=Math.sin(i/5*Math.PI)
        q.z+=side*(id?.018:.008)*h
        q.y+=(id?.029:.012)*h
        return [...q,.004+.044*h,.004+.026*h]
      })
      s.string(twig,'#a9bbc8',POWDER,snow,{sides:8,plume:.068,bind:t=>bind(.28+.55*t)})
    }
    if(bird){
      const {at,yaw}=boughs[bird],r=talon.radius
      const axis=x=>along(at,yaw,x,talon.sag-r,talon.offset)
      rails.push({a:axis(-.136),b:axis(.203),r:.046})
      const rows=[[-.131,.002],[-.111,.018],[-.084,r],[-.064,r],[-.041,r],[0,r],
        [.041,r],[.064,r],[.084,r],[.121,.017],[.173,.001]]
      s.string(tip,'#553a25',WOOD,rows.map(([x,r])=>[...axis(x),r]),{sides:16,rings:30,side:up,tint:grain})
      const shoot=along(axis(.134),yaw,.063,-.025,.059)
      s.string(tip,'#533922',WOOD,[[...axis(.104),.013],[...shoot,.002]],{sides:7,rings:3})
      spray(tip,null,axis(.104),shoot,.562,shoot.y+.029)
    }
    if(!id)return
    const {yaw}=forks[id]
    const bed=loaded(id,0)
    if(id==='red'||cup){
      // 从两段承重木上伸出一对弯钩，围住薄铜圈。玻璃搁在铜圈的内上沿。
      const ball=cup?iceSeat():ballNest(),rim=cup?.063:.053,wire=cup?.0064:.008
      const seat=ball.clone()
      // 按七棱锥斜率求切点，补偿 35 边托圈的弦高，七条棱同时落在内沿。
      const slope=.764/(3.06-1.54)
      seat.y-=cup?3.06*(plan?.ornaments?.[4]?.radius??.117)+.000267-(rim-wire*Math.hypot(1,slope))/slope:Math.sqrt((.092+wire)**2-rim*rim)
      const cradle=s.joint(tip,...seat.clone().sub(origin))
      count++
      cradle.userData.bind=new T.Matrix4().makeTranslation(-seat.x,-seat.y,-seat.z)
      sprig.nest={cradle,seat,ball}
      s.band(cradle,'#b3814d',METAL,rim,wire,seat.toArray(),{rot:[Math.PI*.5,0,0],sides:cup?35:32})
      for(const side of sides){
        const rows=[
          [...along(bed,yaw,side*perchWidth,-.032,.087),.016],
          [...along(bed,yaw,side*.069,-.026,.181),.014],
          [...along(seat,yaw,side*.045,-.078,-.069),.011],
          [...along(seat,yaw,side*(cup?.054:.044),-.012,-.029),.008],
          [...along(seat,yaw,side*(cup?.054:.044),0,-.029),.006],
        ]
        s.string(tip,'#693a22',WOOD,rows,{sides:8,rings:14,tint:grain,bind:t=>[tip,cradle,smooth(.49,.91,t)]})
      }
    }
    const {back,below,radius}=gripAt(id)
    const stem=id==='rebound'?sequence(3527672951):tips
    const cross=x=>along(bed,yaw,x,below,back)
    const center=x=>along(bed,yaw,x,-.057,.085)
    if(stage){
      // 让承重木在前掌下方分开，脚趾可以沿两边把手之间的空隙越过上一级。
      rails.push({a:center(-.087),b:center(.087),r:.059})
      s.string(tip,'#412d22',WOOD,[[-.091,.012],[-.076,.021],[-.055,.022],[0,.028],
        [.055,.022],[.076,.021],[.091,.012]].map(([x,r])=>[...center(x),r]),
      {sides:12,rings:18,side:up,tint:grain})
    }else{
      rails.push({a:cross(-.123),b:cross(.123),r:.066})
      // 平地短杈由爪心向下扣住，木芯向两边收细后分出平行的两支。
      s.string(tip,'#3e2b1e',WOOD,[[-.119,.002],[-.097,.017],[-.081,radius],[-.049,radius],
        [0,.029],[.049,radius],[.081,radius],[.104,.016],[.123,.001]].map(([x,r])=>[...cross(x),r]),
      {sides:12,rings:24,side:up,tint:grain})
    }
    for(const side of sides){
      const bearing=yaw+side*.103
      const axle=along(bed,yaw,side*perchWidth,-perchRadius,0)
      if(id!=='climb2')rails.push({a:stage?along(axle,bearing,0,0,.051):axle,b:along(axle,bearing,0,0,folded?.149:.283),r:.066})
      if(stage){
        const point=(x,y,z)=>along(bed,yaw,side*x,y,z)
        // 绒结的长尾会随风扫向左杈，握柄从脚杈背面绕出来，短梢向树心抽针。
        const inner=tie&&side<0
        const trunk=[center(side*.064),inner?point(.092,-.069,.043):point(.119,-.069,.065),
          inner?point(.116,-.067,-.011):point(.156,-.067,.029),
          point(stage-.02,-.06,-.042),point(stage-.02,below-.004,back)]
        const colors=side<0?'#432d20':'#4c3323'
        for(let i=1;i<trunk.length;i++)handles.push({a:trunk[i-1],b:trunk[i],r:.052})
        s.string(tip,colors,WOOD,trunk.map((p,j)=>[...p,.024-.0014*j]),{sides:12,rings:16,tint:grain})
        const hold=x=>cross(side*(stage+x))
        handles.push({a:hold(-.031),b:hold(.048),r:radius+.034})
        s.string(tip,colors,WOOD,[[-.031,.004],[-.024,.015],[-.016,.0194],[-.008,radius],[0,radius],
          [.013,radius],[.023,.019],[.037,.013],[.048,.002]].map(([x,r])=>[...hold(x),r]),
        {sides:16,rings:24,side:up,tint:grain})
      }
      const point=(u,r=perchRadius)=>[...along(axle,bearing,0,0,u),r]
      const fan=stem(.039,.084),h=stem(.001,.028),length=stem(.255,.312)
      const rows=stage?[point(.048,.001),point(.059,.018),point(.074,.03),point(.089),point(.09795),
        point(.113),point(.131)]:[[...cross(side*perchWidth),.022],point(-.035,.027),point(.001),point(.034),
        point(.073),point(.099),point(.131)]
      // 脚杈过了前掌便向下分梢。上下行通道的梢端略向木芯回弯，给星角和耳尖让路。
      const split=dock?[[0,-.002,.145],[side*.006,-.008,.16],[side*.009,h-.002,.182]]:
        folded?[[.011,-.019,.151],[.017,-.051,.154],[.026,h-.119,.128]]:
        [[0,0,.159],[side*fan*.39,-.003,.203],[side*fan,h,length]]
      for(const [j,offset]of split.entries())rows.push([...along(axle,bearing,...offset),[.02,.009,.0003][j]])
      // 这支脚蹬的木芯在爪尖后收细，分段包覆曲线，保留末端两支岔开的空间。
      if(id==='climb2')for(let i=1;i<rows.length;i++){
        const a=rows[i-1],b=rows[i]
        rails.push({a:v(...a),b:v(...b),r:Math.max(a[3],b[3])+.007})
      }
      s.string(tip,side===1?'#452f21':'#382a1e',WOOD,rows,
        {sides:12,rings:27,side:v(Math.cos(bearing),0,-Math.sin(bearing)),tint:grain})
      const shoots=dock?[[side*.031,-.018,.081],[side*.021,-.016,.108],[side*.013,-.021,.151]]:
        folded?[[.061,-.07,.008],[.027,-.096,.035],[.071,-.103,.053]]:
        [[side*.092,-.017,.094],[side*.111,-.033,.201],[side*fan,h,length]]
      for(const [i,[x,y,z]]of shoots.entries()){
        const p=along(axle,bearing,side*.017,-.011,stage?.075+i*.019:dock?z-.073:folded?-.016+i*.049:z-.116)
        // 靠近回收绳和外侧飞羽的两个脚杈，短梢朝树心抽针。
        const inward=(id==='down3'||id==='rebound')&&side===1
        const q=tie&&side<0?along(axle,bearing,.023+i*.008,y-.051,.086+i*.022):
          stage?along(axle,bearing,side*(.043+i*.017),y-.053,.128+i*.034):
          tie?along(axle,bearing,.043,y*1.26,z*.71):
          along(axle,bearing,inward?-.018-x*.57:x,y,z)
        if(id==='climb2'&&side===1&&i===2)q.y-=.059
        s.string(tip,'#392d23',WOOD,[[...p,.011],[...q,.001]],{sides:5,rings:3})
        spray(tip,null,p,q,stem(.463,.972)*(stage?.466:dock?.45:tie?.395:inward?.616:id==='mirror'?.623:1),bed.y-(stage?.071:folded?.098:dock?.044:.017))
      }
    }
  }
  // 每组改接的支架之后从原来的随机序列继续，其他木芯上的短梢和积雪保持原位。
  const nextBed={
    climb1:[2128543632,2303385624],
    climb2:[970025786,3640075846],
    climb3:[2594615408,783621469],
    climb4:[428191010,3087005946],
    climb5:[4076170036,3660647307],
    red3:[991839980,3666980874],
    red:[3368571366,1573575358],
    ice1:[2721583096,3978782532],
    ice2:[1563065250,1020505458],
    ice3:[3187654872,4290584190],
    ice:[1276995262,2400824068],
    down1:[630006992,511063946],
    landing:[2720668390,3498990166],
    home:[306055504,4072631527],
    star2:[4134036318,843695717],
  }
  for(const [id,{at,yaw,sag}] of Object.entries(forks)) {
    if(!sag)continue
    const seed=nextBed[id]
    if(seed){
      random=sequence(seed[0])
      frost=sequence(seed[1])
    }
    const q=along(at,yaw,0,sag-perchRadius,-.079)
    const a=q.clone()
    const r=Math.hypot(a.x,a.z)
    const d=Math.max(.12,1-.647/r)
    a.x*=d
    // 下行的第二枝向外侧木芯借力，给导轮、球绳和起升的纪念球让出通道。
    if(id==='down2')a.x-=.63
    a.z*=d
    // 结心固定在偏高的枝尖，下方足杈单独选低处木芯，连接段从腹下绕出。
    a.y-=id==='bow'?.392:.124
    // 回跳用的短杈从飞行路线内侧绕出，最高一枝从上方木芯平伸，避开垂线。
    if(id==='rebound')a.set(2.4,3.399,1.684)
    if(id==='ice')a.set(-.26,6.918,.735)
    // 末级仍从帽檐会顶起的母枝长出，枝头向树内侧收，避开起升通道。
    if(id==='down3')a.set(-1.03,1.694,1.982)
    if(id==='landing')a.set(-.568,2.646,1.873)
    // 首级星枝从下层斜向上长，给原木芯上夹住的铜套留出空间。
    if(id==='star1')a.set(2.054,4.565,1.091)
    branch(a.toArray(),q.toArray(),random(.025,.067)*(id==='landing'?.312:1),random()>.52,id)
  }
  for(const [bird,{at,yaw}] of Object.entries(boughs)) {
    const q=along(at,yaw,-.098,talon.sag-talon.radius,talon.offset)
    const a=v(q.x*.69,q.y-.147,q.z*.71)
    branch(a.toArray(),q.toArray(),.046,true,null,bird)
  }
  branch([.015,8.354,-.005],[.253,8.676,.123],.024)
  branch([-1.478,3.926,1.957],rigging.guide,.026,true)
  branch([-1.45,4.637,1.868],saddle,.064)
  branch([-.688,3.775,2.113],rigging.pin,.101)
  // 牵线期间绞盘已就位，金星仍停在导轮外侧、收拢的摇臂上。
  rails.push({a:rigging.guide,b:rigging.anchor,r:.11})
  rails.push({a:rigging.pin,b:rigging.anchor,r:.145})
  rails.push({a:rigging.pin.clone().add(v(0,-.147,-.401)),b:rigging.pin.clone().add(v(0,-.147,.401)),r:.119})
  rails.push({a:rigging.pin.clone().add(v(0,0,-.548)),b:rigging.pin.clone().add(v(0,0,.548)),r:.131})
  const tray=cradle.center.clone().sub(cradle.pivot).applyAxisAngle(up,swing(threadBeat.first)).add(cradle.pivot)
  tray.y-=cradle.depth
  rails.push({a:cradle.pivot,b:tray,r:.132})
  rails.push(...handles)
  beds.push(s.finish())
  function update(f,b) {
    const t=f.story==null||f.story<5?24:f.story
    const loads=b.squirrelHop?.loads??b.perchStep?.loads??(b.rig?{landing:b.rig.across*(1-smooth(47.763,48.023,t))}:null)
    for(const rig of beds)rig.root.visible=t>=16
    if(t<16)return
    for(const {twig,tip,binding,start,id,bird,origin,nest} of sprigs) {
      if(!binding)twig.position.copy(origin)
      const growth=binding?binding.update(t,twig.position,f.seed,f.reduced):smooth(start,start+.597,t)
      const lift=f.story==null&&f.action?.id==='santa'?capLift(twig.position):parcelLift(twig.position,t)
      if(lift)twig.position.y+=lift
      twig.scale.setScalar(Math.max(.0001,growth))
      const occupied=bird&&b.robinRest?.id===bird
      tip.position.y=(id?-forks[id].sag*(loads?.[id]??0):occupied?-talon.sag*b.robinRest.load:0)-lift
      if(id==='mirror'){
        // 出入白盒时，帽尖先推起镜球下的悬臂，卸力后短促回摆。旋转沿枝根为圆心的弧，末段不拉长。
        tip.quaternion.identity()
        const act=f.action
        if(f.story==null&&act?.id==='santa'&&act.variant===2&&act.box==='ivory'){
          const time=act.t
          const edge=forks.mirror.at
          const raised=hold(1.807,1.969,4.302,4.665,time)
          const after=time-4.665
          const rebound=f.reduced?0:-.015*Math.sin(24*after)*Math.exp(-7*Math.max(0,after))*hold(0,.046,.197,.446,after)
          const level=.291*raised+.284*lift+.121*capLift(edge)+rebound
          const radius=edge.distanceTo(origin)
          const delta=edge.clone().sub(origin)
          const angle=Math.asin((delta.y+level-lift)/radius)-Math.asin(delta.y/radius)
          tip.position.y+=lift
          tip.quaternion.setFromAxisAngle(v(-delta.z,0,delta.x).normalize(),angle)
          const away=-.582*hold(1.631,1.864,4.569,4.838,time)
          tip.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(up,away))
        }
      }
      if(nest){
        // 承重枝伸出母枝后，木钩再向两侧分开。红球和冰晶随各自的托圈展开。
        const {cradle,seat,ball}=nest
        const unfold=binding?.end??start+.597
        cradle.scale.setScalar(Math.max(.0001,smooth(unfold+.05,unfold+.658,t)))
        if(id==='ice1'&&f.story>=16&&t<37.55){
          b.ice.copy(cradle.localToWorld(ball.clone().sub(seat)))
          b.iceScale=twig.scale.x*cradle.scale.x
          b.iceTurn=forks.ice1.yaw-forks.ice.yaw
        }else if(id==='red'&&f.story>=16&&t<35.45){
          b.red.copy(cradle.localToWorld(ball.clone().sub(seat)))
          b.redScale=twig.scale.x*cradle.scale.x
        }
      }
      // 盒沿先压住针叶背侧，抬起空叉。等红松鼠的尾尖通过再回落。
      if(id==='home'&&t>68&&t<70)tip.position.y+=.411*hold(68.334,68.625,69.14,69.537,t)
    }
    for(const rig of beds)rig.update(f.eye,f.quality)
  }
  return {update,sprigs,beds,rails}
}

const stitchVertex=/* glsl */`
  attribute vec3 tint;
  varying vec3 p,n,dye;
  varying vec2 uvBand;
  void main(){
    p=position;
    n=normal;
    dye=tint;
    uvBand=uv;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }
`
const stitchFragment=common+/* glsl */`
  varying vec3 p,n,dye;
  varying vec2 uvBand;
  void main(){
    vec3 N=normalize(n),V=normalize(cameraPosition-p);
    float rim=pow(1.-abs(dot(V,N)),2.7);
    float m=sat(dot(N,moon));
    float stripe=smoothstep(.862,.978,abs(uvBand.x));
    float nap=noise2(uvBand*vec2(32.,525.));
    vec3 C=dye*(vec3(.512,.357,.296)+ice*(.237+m*.634));
    C*=.84+nap*.263;
    C+=ice*rim*(.061+.114*m)+sqrt(dye)*rim*.174;
    C+=vec3(.492,.292,.107)*stripe*uvBand.y*.819;
    C+=fire*(glimmer(p)+boxLight(p))*.142;
    gl_FragColor=vec4(mist(C,p),1.);
  }
`

// 缰绳、牵引绳与丝绒带使用椭圆截面和连续法向。固定容量，每帧只改动控制点及绘制范围。
function bands(root) {
  const geo=new T.BufferGeometry()
  // 绕头与系结短暂重叠。四条绒带、两根脚蹬吊索、过轮绳、吊钩绳和提星绳同时出现。
  const slices=36,sides=10,limit=9,capacity=(slices+1)*sides*limit
  const attr=(key,size)=>{
    const a=new T.BufferAttribute(new Float32Array(capacity*size),size)
    a.setUsage(T.DynamicDrawUsage)
    geo.setAttribute(key,a)
    return a
  }
  const points=attr('position',3),normals=attr('normal',3),uv=attr('uv',2),dye=attr('tint',3)
  const indices=[]
  for(let k=0;k<limit;k++)for(let j=0;j<slices;j++)for(let i=0;i<sides;i++){
    const a=(k*(slices+1)+j)*sides+i
    const b=i===sides-1?a+1-sides:a+1
    indices.push(a,b,a+sides,a+sides,b,b+sides)
  }
  geo.setIndex(indices)
  const mat=shader(stitchVertex,stitchFragment,{},{side:T.DoubleSide})
  const cloth=mesh(root,geo,mat)
  cloth.frustumCulled=false
  const axis=v(),side=v(),cross=v(),q=new T.Quaternion(),n=v(),point=v()
  let count=0
  function add(nodes,size,thick,hue,normal=v(1,0,0),twist=0,trim=false,front=normal===up) {
    const curve=new T.CatmullRomCurve3(nodes,false,'catmullrom',.424)
    const tone=color(hue)
    // 放绳量取渲染用的同一条折线，松绳形成弧垂时也计入卷筒转角。
    let length=0
    const last=v()
    for(let j=0;j<=slices;j++){
      const t=j/slices,a=curve.getTangent(t),at=curve.getPoint(t)
      if(j)length+=last.distanceTo(at)
      last.copy(at)
      if(j===0){
        side.copy(normal)
        if(Math.abs(side.dot(a))>.966)side.copy(up)
        side.addScaledVector(a,-a.dot(side)).normalize()
      }else side.applyQuaternion(q.setFromUnitVectors(axis,a))
      if(trim&&front&&Math.abs(a.dot(normal))<.982)side.copy(normal).addScaledVector(a,-a.dot(normal)).normalize()
      axis.copy(a)
      cross.crossVectors(side,a).normalize()
      for(let i=0;i<sides;i++) {
        const angle=TAU*i/sides+twist*t
        const x=Math.cos(angle),z=Math.sin(angle)
        const index=count*(slices+1)*sides+j*sides+i
        const w=typeof size==='function'?size(t):size
        point.copy(at).addScaledVector(side,w*x).addScaledVector(cross,thick*z)
        n.copy(side).multiplyScalar(x*thick).addScaledVector(cross,z*w).normalize()
        points.setXYZ(index,...point)
        normals.setXYZ(index,...n)
        dye.setXYZ(index,tone.r,tone.g,tone.b)
        uv.setXY(index,x,trim?1:0)
      }
    }
    count++
    return length
  }
  function commit(){
    cloth.visible=count>0
    if(count) {
      geo.setDrawRange(0,count*slices*sides*6)
      for(const a of [points,normals,uv,dye])a.needsUpdate=true
    }
    count=0
  }
  return {add,commit,cloth,slices,sides}
}

function reins(strip,t,d,s) {
  const turns=[]
  for(const [i,side] of sides.entries()) {
    const palm=s.arms[i].end
    const start=d.collar.localToWorld(v(side*.258,.006,.006))
    const latch=d.latch(i)
    const release=s.arms[i].release
    const drop=smooth(release,release+.497,t)
    // 手指松开后皮带从释放处回落，不能继续追随已经张开的手臂。
    const slip=smooth(release,release+.11,t)
    const open=smooth(release+.073,release+.216,t)
    const attach=palm.localToWorld(v(-(.059+.027*slip)*side,-.099-.149*slip,.04-.089*slip))
    const free=d.saddle.localToWorld(i?v(.437,.572,.438):v(-.247,.503,.417))
    attach.lerp(free,open)
    const end=attach.lerp(latch,drop)
    const swing=Math.sin(Math.PI*drop)
    const outward=v(side,0,0).applyQuaternion(d.root.getWorldQuaternion(new T.Quaternion()))
    end.addScaledVector(outward,.062*swing)
    end.addScaledVector(d.root.getWorldDirection(v()),.156*swing)
    const tight=smooth(60.439,60.912,t)*(1-drop)
    const slack=mix(.091+.03*Math.cos(t*15.721),.012,tight)
    const bend=start.clone().lerp(end,.361)
    const back=start.clone().lerp(end,.739)
    bend.addScaledVector(outward,.046+.069*swing)
    back.addScaledVector(outward,.017+.066*swing)
    bend.y-=mix(slack,.086,drop)
    back.y-=mix(slack*.687,.068,drop)
    if(drop){
      // 鹿扭头时内侧卷匣跟着颈部转。余带要先绕出肩峰，再落向鞍扣。
      const turn=drop*(1-smooth(.077,.245,d.body.worldToLocal(start.clone()).x*side))
      bend.addScaledVector(outward,.177*turn).addScaledVector(d.root.getWorldDirection(v()),.096*turn)
      back.addScaledVector(outward,.093*turn)
      const room=smooth(62,62.469,t)
      if(room){
        const p=d.body.worldToLocal(back)
        p.x+=side*room*Math.max(0,.362-p.x*side)
        d.body.localToWorld(p)
      }
    }
    const clasp=palm.localToWorld(v(-(.069+.027*slip)*side,-.154-.149*slip,.002-.089*slip))
    clasp.lerp(back.clone().lerp(end,.515),open)
    // 以渲染用的皮带中心线计长。两只回卷匣独立转动，手指松开后带尾扣回鞍侧。
    const length=strip.add([start,bend,back,clasp,end],u=>.013-.0031*smooth(.61,.86,u),.006,'#744126',outward,.189,true)
    turns.push((length-.527)/.027)
  }
  for(const [i,a] of turns.entries()){
    const mark=r=>d.collar.localToWorld(v(.264*sides[i],.006+r*Math.sin(a),.033+r*Math.cos(a)))
    strip.add([mark(.007),mark(.022)],.0027,.0022,'#dfb773',v(1,0,0).applyQuaternion(d.collar.getWorldQuaternion(new T.Quaternion())))
  }
}

// 一根丝绒从左肩抽出，翻过下颏外侧绕向承重环。左右带耳分别从指腹绕回结心。
function threadBow(strip,t,m,roll,b,item) {
  const local=(x,y,z)=>along(b.squirrel,b.squirrelYaw,x,y,z)
  const loop=hold(31.389,bowBeat.catch,31.899,32.513,t)
  const {center,width,tilt,tight}=silk(item,b.bow,t)
  const x=v(1,0,0),z=v(0,0,1)
  const knot=lacePin.clone().applyAxisAngle(z,-.183)
    .applyAxisAngle(x,.091).applyAxisAngle(z,tilt).applyAxisAngle(up,.17)
    .multiplyScalar(item.radius*width*tight).add(center)
  if(t<32.79){
    const s=roll.scale.y
    const axis=x.clone().applyQuaternion(roll.quaternion)
    const tangent=up.clone().addScaledVector(axis,-up.dot(axis)).normalize()
    const start=roll.position.clone().addScaledVector(tangent,.0862*s)
    const lift=smooth(31.295,31.615,t)
    const outer=local(-.287,.244+.042*lift,.074+.025*lift)
    const crest=local(-.258+.043*lift,.228+.075*lift+.097*loop,.137+.111*lift)
    const lead=local(-.219+.101*lift+.127*loop,.229+.047*lift+.057*loop,.181+.165*lift)
    const q=smooth(bowBeat.feed,31.286,t)
    strip.add([start,start.clone().lerp(outer,q),start.clone().lerp(crest,q),
      start.clone().lerp(lead,q),knot],.024*q*s,.0032*q*s,'#95273d',up,.077,true)
  }
  for(const [i,arm]of m.arms.entries()){
    const sign=2*i-1
    const tug=hold(31.281+.115*i,31.342+.186*i,bowBeat.release+.031*i,33.584+.037*i,t)
    if(!tug)continue
    const slack=t>bowBeat.release&&!i ? .054*Math.sin(Math.PI*tug)*tug : 0
    const at=(x,y,z)=>{
      const p=knot.clone().lerp(arm.end.localToWorld(v(sign*x,-.023+y,z)),tug)
      p.z+=slack
      return p
    }
    const inner=at(-.021,0,.036),outer=at(.021,0,.036)
    const pinch=at(0,0,.02988)
    const a=knot.clone().lerp(at(-.034,0,.069),.877),c=knot.clone().lerp(at(.034,0,.069),.895)
    a.y-=.021*tug
    c.y+=.018*tug
    if(!i){
      const reach=hold(31.861,32.281,33.471,33.715,t)*tug
      c.z+=mix(.058,.068,smooth(32.276,32.771,t))*reach
      c.x+=.019*reach
    }
    const face=up.clone().applyQuaternion(arm.end.getWorldQuaternion(new T.Quaternion()))
    // 从眼孔朝外翻一小段再绕到手边。远掌提带时沿弧面绕过结脊。
    const lip=(toward,side)=>{
      const p=knot.clone().lerp(toward,.338)
      p.y+=side*.009*tug
      p.z=Math.max(p.z,knot.z+.047*tug)
      return p
    }
    const size=u=>mix(.006*width*tight,.013,smooth(0,.188,Math.min(u,1-u)))*tug
    strip.add([knot,lip(a,-1),a,inner,pinch,outer,c,lip(c,1),knot],size,.00255*tug,'#943046',face,.061,true,true)
  }
}

export function makeWorkbench(root,plan,actors) {
  const s=workshop(root,'workbench')
  const bin=basket(s,s.base),spool=coil(s,s.base,1,'wire'),roll=coil(s,s.base,.624,'silk').root
  const lift=steplift(s,bin)
  const levers=handles(s,bin)
  const rockerSeat=rocker(s,bin)
  for(const leg of actors.rabbit.legs)s.volume(leg.end,.055,0,.001,.066)
  s.volume(actors.rabbit.body,.128,0,.069,0)
  const props=s.finish(),roost=roosts(root,plan),strip=bands(root)
  const pulley=winch(root,strip,actors.squirrel,plan.ornaments[0])
  function update(f,b,actors) {
    const t=f.story??80
    const {rabbit:r,squirrel:m,deer:d,santa}=actors
    roost.update(f,b)
    props.root.visible=t>=5&&t<40.14
    if(props.root.visible) {
      const stow=1-smooth(30.32,32.76,t)
      bin.position.copy(b.basket)
      bin.position.y-=.791*(1-stow)
      bin.rotation.z=bank(t)
      rockerSeat.update(t)
      for(const lever of levers)lever.rotation.z=-(b.tow?.angle??(t<25.55?.349:-1.432))
      lift.update(b)
      const {center,yaw,scale,spin,tracks}=b.reel
      if(t>=threadBeat.uncover&&t<threadBeat.rest){
        b.reel.rails=roost.rails
        b.reel.shoulder=m.body.getWorldPosition(v())
        b.reel.brow=m.head.getWorldPosition(v())
      }
      spool.root.position.copy(center)
      spool.root.rotation.y=yaw
      for(const [i,skid]of spool.skids.entries()){
        skid.position.y=tracks[i].drop
        skid.rotation.z=tracks[i].angle
      }
      spool.drum.rotation.y=spin
      spool.drum.scale.set(scale,1,scale)
      const carry=m.root.visible&&t<32.79
      const fill=1-smooth(31.332,32.79,t)
      const mount=m.body.localToWorld(v(-.0933,.141,-.037))
      // 翻过最后两级横杈时绒卷顺着肩带滑向背后，避开外侧星架。
      const shift=hold(30.433,30.608,31.039,31.297,t)
      const shoulder=m.body.localToWorld(v(-.211+.132*shift,.147+.021*shift,-.123-.101*shift))
      roll.position.copy(carry?shoulder:b.squirrel)
      const turn=31.541*(1-fill)
      roll.quaternion.identity()
      if(carry)m.body.getWorldQuaternion(roll.quaternion)
      roll.rotateY(Math.PI*.5)
      roll.rotateX(turn)
      const width=carry?1-smooth(32.414,32.79,t):0
      const radius=carry?fill:0
      roll.scale.set(.0001+width,.0001+radius,.0001+radius)
      if(carry){
        const s=m.body.localToWorld(v(-.0792,.204,-.032))
        const eye=roll.position.clone()
        eye.y+=.013*radius
        strip.add([s,s.clone().lerp(eye,.411).add(v(0,.009,0)),eye,mount],u=>(.001+.011*Math.sin(Math.PI*u))*width,.0013*width,'#984028',up,.171,true)
      }
      props.update(f.eye,f.quality)
    }
    if(t>bowBeat.feed&&t<33.623)threadBow(strip,t,m,roll,b,plan.ornaments[3])
    pulley.update(f,b)
    if(b.starRig){
      const {eye,ring,pull,open,loose}=b.starRig
      const end=ring.clone().addScaledVector(pull,-.028*open)
      const middle=eye.clone().lerp(end,.5)
      const slack=loose*(1-loose)
      middle.x+=.071*Math.sin(t*8.9)*slack
      middle.z+=.084*Math.sin(t*9.931)*slack
      strip.add([eye,middle,end],.0112*open,.0047*open,'#dda857',v(1,0,0),.9,true)
    }
    if(d.root.visible)reins(strip,t<5?80:t,d,santa)
    strip.commit()
  }
  return {update,bin,lift,levers,rockerSeat,roost,pulley,spool,roll,cords:strip}
}
