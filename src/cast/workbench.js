import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { color, common, mesh, mix, sequence, shader, smooth, TAU, up, v } from '../shared.js'
import { trunkTime } from '../branches.js'
import { along, hold, liftFrame } from './blocking.js'
import { bank, carrier, cup, drawbar } from './tow.js'
import { forks, handhold, loaded, perchRadius, perchWidth } from './climb.js'
import { rigging } from './hoist.js'
import { cradle, starBeat, swing, unfold } from './star.js'
import { boughs, talon } from './perch.js'
import { capLift, parcelLift } from './pressure.js'
import { HIDE, METAL, POWDER, WOOD, WOOL, workshop } from './sculpt.js'

const sides=[-1,1],gilt='#d3a968',mahogany='#69381e',wheat='#ae7341'
function coil(s,parent,size,type) {
  const wood=type==='wire'
  const wrap=wood?'#9a5427':'#7d1e33'
  const kind=wood?METAL:WOOL
  const core=s.joint(parent)
  // 线轴横躺。转角跟随放线长度；两侧保留木纹、铜钉和穿轴孔。
  const shape=s.joint(core)
  shape.rotation.z=Math.PI*.5
  shape.scale.setScalar(size)
  s.loft(shape,wheat,WOOD,[
    [-.161,.039,.039],[-.151,.066,.066],[-.119,.085,.085],
    [.119,.085,.085],[.151,.066,.066],[.161,.039,.039],
  ],{sides:21})
  for(const side of sides){
    if(wood){
      s.loft(shape,wheat,WOOD,[
        [-.022,.13,.13],[-.018,.173,.173],[-.009,.184,.184],[.014,.181,.181],[.021,.13,.13],
      ],{pos:[0,side*.126,0],sides:39})
      s.band(shape,gilt,METAL,.148,.004,[0,.144*side,0],{rot:[Math.PI*.5,0,0],sides:41})
      for(let i=0;i<8;i++) {
        const a=i*TAU/8
        s.lens(shape,'#dbac70',METAL,[.109*Math.sin(a),.145*side,.109*Math.cos(a)],[.009,.004,.009],{sides:7})
      }
    }
    s.band(shape,gilt,METAL,.048,.009,[0,.161*side,0],{rot:[Math.PI*.5,0,0]})
    s.lens(shape,'#502717',HIDE,[0,.162*side,0],[.034,.011,.034])
  }
  s.loft(shape,wrap,kind,[
    [-.109,.05,.05],[-.107,.133,.133],[-.101,.14,.14],
    [.098,.14,.14],[.107,.133,.133],[.109,.05,.05],
  ],{sides:37})
  if(wood)for(let i=0;i<17;i++){
    s.band(shape,i%3?wrap:'#c47638',METAL,.14,.006,[0,(i-8)*.01247,0],{rot:[Math.PI*.5+.017*Math.cos(i),0,0]})
  }else for(const side of sides) {
    s.band(shape,gilt,METAL,.137,.004,[0,.1*side,0],{rot:[Math.PI*.5,0,0]})
    for(let i=0;i<4;i++)s.band(shape,i%2?'#ab4457':'#7d1e26',WOOL,.129-i*.018,.008,[0,.112*side,0],
      {rot:[Math.PI*.5,0,0]})
  }
  return core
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
  const roll=coil(s,bin,.436,'ribbon')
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
  const stem=sequence(19)
  let frost=sequence(1147)
  const shells=(plan?.ornaments??[]).filter(item=>item.type!=='bow')
  const beds=[],sprigs=[]
  const grain=(c,p,u,t)=>c.multiplyScalar(.78+.17*Math.cos(TAU*u*4+t*2)+.19*Math.sin(TAU*u*9-t*4))
  let s=workshop(root,'roosts'),count=1
  // 每簇针从同一段侧木抽出。每针两个三角面，共享原枝的蒙皮与绘制批次。
  function spray(twig,bind,p,q,scale,roof) {
    const axis=q.clone().sub(p).normalize()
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
      s.plane(twig,tint[i%4],WOOD,1,1,(u,k)=>
        (k?end:base).clone().addScaledVector(normal,(u*2-1)*span*(k?.053:1)),{bind,tint:shade})
    }
  }
  function branch(a,b,rise=.046,cushion=false,id=null,bird=null) {
    if(count+2>48){
      beds.push(s.finish())
      s=workshop(root,'roosts')
      count=1
    }
    const binding=plan?.roost?.(v(...a))
    const z=v(...b),origin=binding?.origin??v(...a)
    const twig=s.joint(s.base,...origin)
    const tip=s.joint(twig)
    count+=2
    twig.userData.bind=tip.userData.bind=new T.Matrix4().makeTranslation(-origin.x,-origin.y,-origin.z)
    const start=Math.max(17.875+.102*origin.x,trunkTime(origin.y)+1.195)
    const bind=t=>[twig,tip,smooth(0,1,t)]
    sprigs.push({twig,tip,binding,start,id,bird,origin})
    // 接站杈从脚蹬上沿掠过，短梢往木芯一侧长，留下完整的两条承重段。
    const dock=id==='landing'
    const folded=id?.startsWith('star')||id==='step2'||id==='ice'||id?.startsWith('down')
    // 让两支从右侧抽出的栖枝接到横木同侧，给前后趾留出扣枝的凹口。
    const end=bird&&bird!=='nest'?along(z,boughs[bird].yaw,.221,0,0):id||bird?z:z.clone().lerp(origin,-.108)
    const mid=origin.clone().lerp(end,.56)
    mid.y-=rise
    const curve=new T.CatmullRomCurve3([origin,mid,end])
    const bearingWeight=id||b===rigging.guide||b===rigging.anchor||b===rigging.pin
    const wood=Array.from({length:11},(_,i)=>[...curve.getPoint(i/10),
      bearingWeight?mix(.044,.026,i/10):mix(.031,bird?.021:.006,i/10)])
    s.string(twig,'#3e3026',WOOD,wood,{sides:10,rings:15,plume:.073,folds:5,bind,tint:grain})
    const k=Math.max(14,Math.floor(origin.distanceTo(bird?z:end)*53))
    for(let i=0;i<k;i++) {
      const u=random(.14,.974),p=curve.getPoint(u),f=curve.getTangent(u)
      const norm=v().crossVectors(f,up).normalize()
      const side=i%2?1:-1
      const q=p.clone().addScaledVector(norm,side*random(.027,.108)).addScaledVector(f,random(.042,.134))
      q.y+=random(-.052,.026)
      if(dock)q.lerp(p,.637)
      if(id==='down1')q.lerp(p,.47*smooth(.7,.93,u))
      if(bird)q.y=Math.min(q.y,end.y-.043)
      s.string(twig,i%3?'#163128':'#29533b',WOOD,[
        [...p,.005],[...p.clone().lerp(q,.62),.006],[...q,.0003],
      ],{sides:3,rings:3,bind:()=>bind(u)})
    }
    if(id){
      const count=Math.max(4,Math.round(11*origin.distanceTo(end)))
      for(let i=0;i<count;i++){
        const u=.136+.752*(i+frost(.11,.92))/count
        const stem=curve.getPoint(u),f=curve.getTangent(u)
        const side=v().crossVectors(f,up).normalize().multiplyScalar(i%2?1:-1)
        const size=frost(1.024,1.633)*(id==='crown'?.48:id==='home'?.634:1)
        const tip=stem.clone().addScaledVector(side,size*frost(.093,.202)).addScaledVector(f,size*frost(.124,.244))
        const roof=id==='home'&&u>.31?end.y-.029:u>.661?end.y-.006:end.y+.132
        tip.y=Math.min(roof,tip.y+frost(-.066,.056))
        if(shells.some(o=>tip.distanceToSquared(o.point)<(o.radius+.054)**2))continue
        // 朝攀爬通道的短梢向下抽针，尾根随换脚贴近枝面时，针尖仍在承重段下方。
        const snow=u<.66&&i%3!==0&&Math.abs(tip.y-stem.y)<.57*tip.distanceTo(stem)
        const droop=id==='star5'||id==='down2'?smooth(.137,.331,u):folded?smooth(.29,.493,u):
          ['climb1','climb2','climb3'].includes(id)?smooth(.66,.843,u):
          ['step1','return1','down3'].includes(id)?smooth(.397,.557,u):0
        tip.lerp(stem,.417*droop)
        if(id==='star3'||id==='star5')tip.addScaledVector(f,-.143*droop)
        tip.y-=.064*droop
        if(dock){
          tip.lerp(stem,.664)
          tip.y=Math.max(end.y-.019,tip.y)
        }
        const fixed=()=>bind(u)
        s.string(twig,'#3b342a',WOOD,[[...stem,.012],[...tip,.002]],{bind:fixed,sides:5,rings:2})
        spray(twig,fixed,stem,tip,size*(dock?.418:1-.385*droop),roof-.103*droop)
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
    const {back,below,radius}=handhold
    const cross=x=>along(bed,yaw,x,below,back)
    // 横生的短杈由爪心向下扣住。木芯向两边收细后分叉，前掌落在两支平行的着力段。
    s.string(tip,'#3e2b1e',WOOD,[[-.119,.002],[-.097,.017],[-.081,radius],[-.049,radius],
      [0,.029],[.049,radius],[.081,radius],[.104,.016],[.123,.001]].map(([x,r])=>[...cross(x),r]),
    {sides:12,rings:24,side:up,tint:grain})
    for(const side of sides){
      const bearing=yaw+side*.103
      const axle=along(bed,yaw,side*perchWidth,-perchRadius,0)
      const point=(u,r=perchRadius)=>[...along(axle,bearing,0,0,u),r]
      const fan=stem(.039,.084),h=stem(.001,.028),length=stem(.255,.312)
      const rows=[[...cross(side*perchWidth),.022],point(-.035,.027),point(.001),point(.034),point(.073),
        point(.099),point(.131)]
      // 脚杈过了前掌便向下分梢。上下行通道的梢端略向木芯回弯，给星角和耳尖让路。
      const split=dock?[[0,-.002,.145],[side*.006,-.008,.16],[side*.009,h-.002,.182]]:
        folded?[[.011,-.019,.151],[.017,-.051,.154],[.026,h-.119,.128]]:
        [[0,0,.159],[side*fan*.39,-.003,.203],[side*fan,h,length]]
      for(const [j,offset]of split.entries())rows.push([...along(axle,bearing,...offset),[.02,.009,.0003][j]])
      s.string(tip,side===1?'#452f21':'#382a1e',WOOD,rows,
        {sides:12,rings:27,side:v(Math.cos(bearing),0,-Math.sin(bearing)),tint:grain})
      const shoots=dock?[[side*.031,-.018,.081],[side*.021,-.016,.108],[side*.013,-.021,.151]]:
        folded?[[.061,-.07,.008],[.027,-.096,.035],[.071,-.103,.053]]:
        [[side*.092,-.017,.094],[side*.111,-.033,.201],[side*fan,h,length]]
      for(const [i,[x,y,z]]of shoots.entries()){
        const p=along(axle,bearing,side*.017,-.011,dock?z-.073:folded?-.016+i*.049:z-.116)
        const q=along(axle,bearing,x,y,z)
        s.string(tip,'#392d23',WOOD,[[...p,.011],[...q,.001]],{sides:5,rings:3})
        spray(tip,null,p,q,stem(.463,.972)*(dock?.45:1),bed.y-(folded?.098:dock?.044:.017))
      }
    }
  }
  for(const [id,{at,yaw,sag}] of Object.entries(forks)) {
    if(!sag)continue
    // 仅在组间恢复原枝序的随机起点，避免下行、接站的改动波及归巢和树梢。
    if(id==='home'){
      random=sequence(306055504)
      frost=sequence(4072631527)
    }
    if(id==='landing'){
      random=sequence(2720668390)
      frost=sequence(3498990166)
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
    // 末级仍从帽檐会顶起的母枝长出，枝头向树内侧收，避开起升通道。
    if(id==='down3')a.set(-1.03,1.694,1.982)
    if(id==='landing')a.set(-.568,2.646,1.873)
    branch(a.toArray(),q.toArray(),random(.025,.067)*(id==='landing'?.312:1),random()>.52,id)
  }
  for(const [bird,{at,yaw}] of Object.entries(boughs)) {
    const q=along(at,yaw,-.098,talon.sag-talon.radius,talon.offset)
    const a=v(q.x*.69,q.y-.147,q.z*.71)
    branch(a.toArray(),q.toArray(),.046,true,null,bird)
  }
  branch([.015,8.354,-.005],[.253,8.676,.123],.024)
  branch([-1.478,3.926,1.957],rigging.guide,.026,true)
  branch([-1.375,4.211,1.861],rigging.anchor,.027)
  branch([-.782,3.989,2.11],rigging.pin,.039)
  beds.push(s.finish())
  function update(f,b) {
    const t=f.story==null||f.story<5?24:f.story
    const loads=b.squirrelHop?.loads??b.perchStep?.loads??(b.rig?{landing:b.rig.across*(1-smooth(47.763,48.023,t))}:null)
    for(const rig of beds)rig.root.visible=t>=16
    if(t<16)return
    for(const {twig,tip,binding,start,id,bird,origin} of sprigs) {
      if(!binding)twig.position.copy(origin)
      const growth=binding?binding.update(t,twig.position,f.seed,f.reduced):smooth(start,start+.597,t)
      const lift=f.story==null&&f.action?.id==='santa'?capLift(twig.position):parcelLift(twig.position,t)
      if(lift)twig.position.y+=lift
      twig.scale.setScalar(Math.max(.0001,growth))
      const occupied=bird&&b.robinRest?.id===bird
      tip.position.y=(id?-forks[id].sag*(loads?.[id]??0):occupied?-talon.sag*b.robinRest.load:0)-lift
      // 盒沿先压住针叶背侧，抬起空叉。等红松鼠的尾尖通过再回落。
      if(id==='home'&&t>68&&t<70)tip.position.y+=.411*hold(68.334,68.625,69.14,69.537,t)
    }
    for(const rig of beds)rig.update(f.eye,f.quality)
  }
  return {update,sprigs,beds}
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
  // 绕头与系结短暂重叠，两条篮带、四条绒带、两根脚蹬吊索和一根提星绳同时出现。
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
  function add(nodes,size,thick,hue,normal=v(1,0,0),twist=0,trim=false) {
    const curve=new T.CatmullRomCurve3(nodes,false,'catmullrom',.424)
    const tone=color(hue)
    for(let j=0;j<=slices;j++){
      const t=j/slices,a=curve.getTangent(t),at=curve.getPoint(t)
      if(j===0){
        side.copy(normal)
        if(Math.abs(side.dot(a))>.966)side.copy(up)
        side.addScaledVector(a,-a.dot(side)).normalize()
      }else side.applyQuaternion(q.setFromUnitVectors(axis,a))
      if(trim&&normal===up&&Math.abs(a.y)<.982)side.copy(up).addScaledVector(a,-a.y).normalize()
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
  }
  function commit(){
    cloth.visible=count>0
    if(count) {
      geo.setDrawRange(0,count*slices*sides*6)
      for(const a of [points,normals,uv,dye])a.needsUpdate=true
    }
    count=0
  }
  return {add,commit}
}

function reins(strip,t,d,s) {
  for(const side of sides) {
    const hand=s.arms[side===1?1:0].grip.getWorldPosition(v())
    const start=d.collar.localToWorld(v(side*.227,.024,.042))
    const saddle=d.saddle.localToWorld(v(side*.172,.11,.239))
    const end=hand.lerp(saddle,smooth(60.57,60.985,t))
    const bend=start.clone().lerp(end,.36)
    bend.y-=.132+.042*Math.cos(t*15.721)
    const tick=start.clone().lerp(end,.766)
    tick.y-=.089+.039*Math.cos(t*19.331)
    strip.add([start,bend,tick,end],.016,.006,'#78412a',up,.317,true)
  }
}

function winch(root,strip,actor) {
  const {pin,anchor,guide,width,thick,depth,taut,hook}=rigging
  const s=workshop(root,'winch')
  for(const leg of actor.legs)s.volume(leg.end,.049,0,0,.045)
  const bar=s.joint(s.base)
  const yoke=s.joint(s.base,...pin)
  const brass='#cd9455'
  const spacing=width*.5-.018
  const rolls=[]
  const eyes=[]
  const block=(node,code,w,h,d,pos,kind=WOOD)=>{
    s.part(node,new RoundedBoxGeometry(w,h,d,2,.006),code,kind,{pos})
  }
  function wheel(parent,offset) {
    const axle=s.joint(parent,...offset)
    s.part(axle,new T.CylinderGeometry(.046,.046,.071,20),mahogany,WOOD,{rot:[0,0,Math.PI/2]})
    for(const side of sides){
      s.part(axle,new T.CylinderGeometry(.059,.059,.012,24),brass,METAL,
        {pos:[side*.032,0,0],rot:[0,0,Math.PI/2]})
      s.lens(axle,'#51281c',METAL,[side*.041,0,0],[.008,.022,.022])
      s.lens(axle,gilt,METAL,[side*.049,0,0],[.008,.013,.013])
    }
    for(let j=-2;j<=2;j++)s.band(axle,'#bc864f',WOOD,.047,.005,[j*.01,0,0],{rot:[0,Math.PI/2,0]})
    rolls.push(axle)
  }
  // 木横杆上表面为脚掌的局部零高。铜套靠外，两个眼环由独立绳股牵住。
  for(const side of sides){
    block(bar,side<0?'#ad6734':'#be824a',width,thick,depth*.5-.001,[0,-thick*.5,side*depth*.25])
    const x=spacing*side
    block(bar,brass,.029,thick+.005,depth+.003,[x,-thick*.5,0],METAL)
    const eye=s.joint(bar,x,.018,0)
    s.band(eye,gilt,METAL,.019,.005,[0,0,0])
    eyes.push(eye)
    for(const z of [-.055,.055])s.lens(bar,gilt,METAL,[x,.003,z],[.008,.004,.008])
    wheel(yoke,[x,0,0])
  }
  block(yoke,brass,width+.057,.031,.021,[0,0,0],METAL)
  for(const at of [guide,anchor])wheel(s.base,at)
  // 导轮外端的弯木支座接住星底。短铜销插进套筒，外翻边坐在平肩上。
  const post=s.joint(s.base,...guide)
  const arm=s.joint(post,...cradle.pivot.clone().sub(guide))
  const top=cradle.center.clone().sub(cradle.pivot)
  top.y-=cradle.depth
  const tray=s.joint(arm,...top)
  s.part(post,new T.CylinderGeometry(.021,.021,.059,18),brass,METAL,
    {pos:[-.074,0,0],rot:[0,0,Math.PI/2]})
  s.part(arm,new T.CylinderGeometry(.032,.032,.117,22),brass,METAL)
  for(const y of [-.052,.043])s.band(arm,gilt,METAL,.032,.005,[0,y,0],{rot:[Math.PI/2,0,0]})
  s.string(arm,'#875032',WOOD,[
    [0,.036,0,.029],[-.037,.117,-.014,.037],[-.121,.191,-.024,.031],
    [-.169,.284,-.031,.027],[-.225,.384,-.021,.023],[top.x,top.y-.059,top.z,.026],
  ],{sides:14,rings:22})
  // 斜撑卷进木梁，用铆钉接在座圈和销轴下，摆出时仍是同一个刚体。
  s.string(arm,brass,METAL,[
    [0,.017,0,.012],[-.145,.067,-.004,.013],[-.207,.136,-.017,.011],[-.207,.207,-.025,.009],
    [-.161,.224,-.026,.009],[-.118,.199,-.028,.008],
  ],{sides:9,rings:26})
  s.lens(arm,gilt,METAL,[-.128,.202,-.029],[.016,.016,.037])
  const profile=[[.024,-.086],[.034,-.059],[.042,-.028],[.074,-.012],
    [.074,0],[.024,0],[.024,cradle.pin-.009],[.017,cradle.pin],[0,cradle.pin]]
  s.part(tray,new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),24),brass,METAL)
  s.band(tray,gilt,METAL,.073,.0038,[0,-.007,0],{rot:[Math.PI/2,0,0]})
  s.band(tray,gilt,METAL,.033,.0048,[0,-.054,0],{rot:[Math.PI/2,0,0]})
  const tab=s.joint(s.base)
  s.band(tab,gilt,METAL,.0124,.0038,[0,-.0124,0],{sides:17})
  s.lens(tab,'#a53422',WOOL,[0,-.027,0],[.009,.009,.008])
  s.band(tab,gilt,METAL,.0082,.0024,[0,-.032,0],{rot:[Math.PI/2,0,0],sides:12})
  const rig=s.finish()
  const rope=(a,b,size,slack=0)=>{
    const half=a.clone().lerp(b,.5)
    half.x+=slack
    half.y-=.23*slack
    strip.add([a,half,b],size,.94*size,'#d6a25c')
  }
  function update(f,b,r) {
    const t=f.story??80
    const hoist=b.rig
    const open=unfold(t)
    rig.root.visible=open>0
    if(!open)return
    const offset=pin.clone().add(v(0,-.147,.093))
    bar.position.copy(hoist?.top??offset)
    bar.rotation.y=yoke.rotation.y=hoist?.yaw??4.712
    for(const body of [bar,yoke,post,...rolls]){
      body.scale.setScalar(open)
    }
    arm.rotation.y=swing(t)
    tab.scale.setScalar(open)
    if(b.starRig){
      const {ring,pull}=b.starRig
      tab.position.copy(ring)
      tab.quaternion.setFromUnitVectors(up,pull)
    }else{
      tab.position.copy(cradle.spindle).addScaledVector(up,cradle.stop).applyAxisAngle(up,starBeat.yaw).add(b.star)
      tab.quaternion.identity()
    }
    const length=hoist?.length??offset.distanceTo(pin)
    for(const [i,axle] of rolls.entries())axle.rotation.x=length/.047*(i===2?-1:1)
    rig.update(f.eye,f.quality)
    for(const [i,eye] of eyes.entries()){
      const from=yoke.localToWorld(v((2*i-1)*spacing,-.03,0))
      const to=eye.getWorldPosition(v())
      rope(from,to,.0076*open)
    }
    if(!hoist)return
    const {loop,tension}=hoist
    const tassel=hold(43.95,44.43,47.997,48.446,t)
    if(tassel){
      const knot=bar.localToWorld(v(spacing,-.027,.037))
      const tip=knot.clone().add(v(.038*Math.cos(t*10.21),-.119,.042))
      strip.add([knot,tip.clone().lerp(knot,.313),tip],.018*tassel,.0061,'#9d2633',v(1,0,0),.17,true)
    }
    const pay=hold(44.136,45.372,hook+.078,48.278,t)
    if(!pay)return
    const cord=.0074*pay
    const slack=1-tension
    const near=anchor.clone().lerp(loop,pay)
    rope(anchor,near,cord,.174*slack)
    rope(guide,anchor,cord,-.019*slack)
    const grasp=hold(45.549,taut,47.659,47.901,t)
    const hand=r.arms.map(a=>a.end.localToWorld(v(0,-.019,.022)))
    const a=r.root.localToWorld(v(-.121,.438,.336)).lerp(hand[0],grasp).lerp(guide,1-pay)
    const z=r.root.localToWorld(v(-.077,.302,.351)).lerp(hand[1],grasp).lerp(guide,1-pay)
    const q=guide.clone().lerp(a,.561)
    q.x-=.117*slack
    const tail=z.clone().add(v(.016,-.133+.023*Math.sin(17.5*t),.017))
    strip.add([guide,q,guide.clone().lerp(a,.957),a,z,tail],cord,.94*cord,'#c9924c')
  }
  return {bar,yoke,eyes,rig,tray,tab,update}
}

export function makeWorkbench(root,plan,actors) {
  const s=workshop(root,'workbench')
  const bin=basket(s,s.base),spool=coil(s,s.base,1,'wire'),roll=coil(s,s.base,.624,'ribbon')
  const lift=steplift(s,bin)
  const levers=handles(s,bin)
  const rockerSeat=rocker(s,bin)
  for(const leg of actors.rabbit.legs)s.volume(leg.end,.055,0,.001,.066)
  s.volume(actors.rabbit.body,.128,0,.069,0)
  const props=s.finish(),roost=roosts(root,plan),strip=bands(root)
  const pulley=winch(root,strip,actors.squirrel)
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
      const pushing=hold(33.42,33.683,39.243,40.063,t)
      spool.position.copy(b.spool)
      spool.position.y+=.17-.401*(1-pushing)
      spool.rotation.x=-t*6.68
      spool.rotation.y=-.131
      const unreel=smooth(30.991,31.246,t)
      const handle=m.arms[0].end.getWorldPosition(v()).lerp(m.arms[1].end.getWorldPosition(v()),.5)
      const shoulder=m.body.localToWorld(v(-.156,.132,-.072))
      roll.position.copy(shoulder).lerp(handle,unreel)
      roll.rotation.set(.069-(t-31.036)*7.53*unreel,b.squirrelYaw+1.416*(1-unreel),.061,'YXZ')
      roll.scale.setScalar(.0001+hold(28.989,29.039,31.167,31.611,t))
      if(t>=29.013&&unreel<1){
        const p=m.body.localToWorld(v(-.078,.218,-.016))
        strip.add([p,shoulder.clone().add(v(0,.057,.044)),shoulder,
          m.body.localToWorld(v(-.072,.134,-.088))],.01*(1-unreel),.003,'#984028',up,.171,true)
      }
      props.update(f.eye,f.quality)
    }
    if(t>=30.926&&t<32.891){
      const wrap=hold(31.276,31.676,32.093,32.612,t)
      const size=hold(30.931,31.264,32.229,32.879,t)
      const at=(x,y,z)=>m.head.localToWorld(v(x,y,z))
      const p=roll.position.clone(),q=b.bow.clone()
      const low=at(-.151,-.119,.123).lerp(p,.79*(1-wrap))
      const high=at(.145,-.077,.029).lerp(q,.783*(1-wrap))
      const middle=at(.053,-.125+.01*Math.sin(t*12),.172).lerp(p.clone().lerp(q,.5),1-wrap)
      strip.add([p,low,middle,high,q],.035*size,.004,'#8f2639',up,.077,true)
    }
    if(t>=31.162&&t<33.585){
      const tug=hold(31.162,31.404,33.394,33.585,t)
      const center=along(b.bow,.17,0,.014,.11*tug)
      for(const [i,arm] of m.arms.entries()){
        const pinch=arm.end.localToWorld(v(0,-.022,.022))
        const bend=along(pinch,b.squirrelYaw,(2*i-1)*.039,.048,.032)
        strip.add([center,bend,pinch,center],.018*tug,.0029,'#9b3042',up,-.317,true)
      }
    }
    pulley.update(f,b,r)
    if(b.starRig){
      const {eye,ring,pull,open,loose}=b.starRig
      const end=ring.clone().addScaledVector(pull,-.028*open)
      const middle=eye.clone().lerp(end,.5)
      const slack=loose*(1-loose)
      middle.x+=.071*Math.sin(t*8.9)*slack
      middle.z+=.084*Math.sin(t*9.931)*slack
      strip.add([eye,middle,end],.0112*open,.0047*open,'#dda857',v(1,0,0),.9,true)
    }
    if(t>=53.061&&t<=62.173)reins(strip,t,d,santa)
    strip.commit()
  }
  return {update,bin,lift,levers,rockerSeat,roost,pulley}
}
