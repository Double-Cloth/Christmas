import { random, mix, TAU, v, polar, clamp, smooth, up } from './shared.js'
import { span } from './layout.js'

// 原片秒、高度、拔节速度。相邻区间共用切线，顶芽越过木段接缝时不会重新起步。
const axis=[
  [10.04,0,.15],[10.72,.303,.406],[11,.4,.295],[11.78,.64,.337],
  [12.77,1.04,.467],[14,1.8,.724],[18,5.5,1.12],[20.76,8.4,.72],[22.42,9.165,0],
]
export function trunkHeight(t) {
  if(t<=axis[0][0])return 0
  for(let i=1;i<axis.length;i++){
    const [b,y1,s1]=axis[i]
    if(t>b)continue
    const [a,y0,s0]=axis[i-1]
    const q=(t-a)/(b-a),r=1-q
    return y0+(y1-y0)*q*q*(3-2*q)+(b-a)*q*r*(r*s0-q*s1)
  }
  return axis.at(-1)[1]
}

// 仅建模时反求分叉点到达时间。根、树冠和星座套筒均使用同一条轴。
export function trunkTime(y) {
  if(y<=0)return axis[0][0]
  if(y>=axis.at(-1)[1]-1e-9)return axis.at(-1)[0]
  let lo=axis[0][0],hi=axis.at(-1)[0]
  for(let i=0;i<36;i++){
    const mid=(lo+hi)/2
    if(trunkHeight(mid)<y)lo=mid
    else hi=mid
  }
  return hi
}

function trunk(y) {
  const seated=smooth(8.57,8.98,y)
  if(seated===1)return v(.003,y,0)
  return v(mix(.037*Math.sin(y*1.66),.003,seated),y,.022*Math.sin(y*1.37)*(1.-seated))
}
export function trunkPoint(y) {
  const lo=Math.floor(y/.235)*.235
  return trunk(lo).lerp(trunk(lo+.235),(y-lo)/.235)
}

// 一个骨架同时供应木质枝干、针叶、积雪、挂点及拾取遮挡。
export function growFir(plan) {
  const rand = random(112), flurry = random(562)
  const twigs = [], wood = [], snow = [], sources = [], branches=[], leaders=[]
  const delays=random(7323),turns=[]
  const iceTip=plan.ornaments[4].point.clone().addScaledVector(up,-.35)
  const cable=v(-1.171,1.734,2.901),landing=v(-.785,2.712,2.55)
  let layer=0, branch=null
  const green = (a,b,gauge,twist,hue,begin,end,parent,at=0,free=false) => {
    if(b.y<.75||a.distanceToSquared(b)<.0015||plan.inside(b,.112))return false
    const center=a.clone().lerp(b,.49)
    if(plan.inside(center,.112)||plan.inside(a,.07))return false
    const twig={a,b,scale:gauge,twist,hue,center,begin,end,layer,free,parent,at,branch}
    twigs.push(twig)
    return twig
  }
  function stick(a,b,r,tip,begin,end,parent,at=1) {
    const piece={a,b,r,tip,begin,end,layer,parent,at,branch}
    wood.push(piece)
    return piece
  }
  function powder(a,b,size,amount,mature,base,outer=null) {
    const d=b.clone().sub(a)
    const L=d.length()
    if (L<.12 || d.y/L>.65 || flurry()>amount) return
    const start=flurry(-.13,.29)
    const end=flurry(.46,1.04)
    const x=v(d.z,0,-d.x).normalize()
    const count=Math.max(1,Math.ceil(L*flurry(3,6)))
    for(let k=0;k<count;k++) {
      const f=(k+flurry(.1,.94))/count
      const t=mix(start,end,f)
      const width=size*flurry(.064,.148)*(1.16-.41*t)
      const mid=a.clone().addScaledVector(d,t).addScaledVector(up,size*.083).addScaledVector(x,flurry(-.036,.036))
      const len=Math.min(L*.58,flurry(.143,.319)*size)
      if(plan.inside(mid,width)) continue
      const parent=outer&&t>.52?outer:base
      const timing={mature,layer,branch,parent,drift:delays()}
      snow.push({ center:mid, dir:d.clone().setLength(len), width, height:width*flurry(.29,.62), seed:flurry(0,321),...timing })
      if(flurry()<.68) {
        const side=mid.clone().addScaledVector(x,width*flurry(-.96,.96)).addScaledVector(d,flurry(-.18,.19)).addScaledVector(up,-.012)
        snow.push({center:side,dir:d.clone().setLength(len*.64),width:width*.57,height:width*.31,seed:flurry(0,321),side:true,...timing})
      }
    }
  }
  // 一枚侧枝先向外舒展，再发出错位的嫩梢，避免出现匀整的鱼骨排列。
  function fan(a,dir,angle,scale,twist,hue,frost,startTime,parent,at) {
    const leaf=twigs.length,bank=snow.length
    const L=dir.length()
    const top=smooth(6.1,8.4,a.y)
    const duration=(.257+.54*L)*(1-.26*top)
    const midTime=startTime+duration*.52, endTime=startTime+duration
    const b=a.clone().add(dir)
    const bend=a.clone().lerp(b,.52).addScaledVector(up,-L*rand(.025,.134))
    const cut=plan.inside(b,.07)||plan.inside(bend,.05)||plan.inside(a,.04)
    let first,second
    if(!cut){
      first=stick(a,bend,.015*scale,.009*scale,startTime,midTime,parent,at)
      second=stick(bend,b,.009*scale,.003*scale,midTime,endTime,first)
      green(a,bend,scale*.93,twist,hue,startTime+.048,midTime+.155,first)
      green(bend,b,scale*1.04,twist,hue,midTime+.113,endTime+.202,second)
    }
    const n=Math.max(2,Math.round(L*rand(8,12)))
    const side=rand()<.5?1:-1
    for(let i=0;i<n;i++){
      const f=(i+rand(.16,.9))/(n+.22)
      const q=mix(.125,.884,f)
      const start=q<=.52?a.clone().lerp(bend,q/.52):bend.clone().lerp(b,(q-.52)/.48)
      const offset=(i%2===0?1:-1)*side
      const alpha=angle+offset*rand(.41,1.04)*(1.14-q*.38)
      const radius=Math.min(.438,L*rand(.42,.78))*(1.07-.42*q)
      const h=dir.y/(L+.01)+rand(-.18,.49)+twist*offset*.72
      const end=start.clone().add(polar(radius,alpha,radius*h))
      const gauge=scale*rand(.79,1.06),rotation=twist+rand(-.3,.3)
      const begin=startTime+duration*q+delays(.082,.204)
      const mature=begin+(.239+radius*.53)*(1-.24*top)
      if(cut)continue
      const support=q<=.52?first:second
      const u=q<=.52?q/.52:(q-.52)/.48
      const needles=green(start,end,gauge,rotation,hue,begin,mature,support,u,true)
      if(needles&&i<.6*n)powder(start,end,scale*.84,frost*.51,mature,needles)
    }
    if(!cut)powder(a,b,scale*1.03,frost,endTime+.202,first,second)
    // 绞盘上方的侧枝顺着脚蹬外缘伸展。确定各自的针数和雪量后整簇转向，避免后续随机序列错位。
    const crystal=b.distanceToSquared(iceTip)<.285**2
    const hinge=parent?.b===plan.ornaments[4].anchor&&at>.8
    if(!cut&&(hinge||crystal||b.distanceToSquared(landing)<.225**2)){
      const turn=hinge?1.07:crystal?-.37:a.z<landing.z-.211?-.67:.669
      turns.push({a,bend,b,leaf,bank,turn,last:twigs.length,cap:snow.length})
    }
  }
  function limb(root,angle,length,height,scale,age,offset) {
    const start=trunkTime(root.y)+offset
    const duration=(.474+length*.487)*(1-.287*smooth(6.02,8.13,root.y))
    branch={id:branches.length,layer,angle,length,start,end:start+duration}
    branches.push(branch)
    const yaw=rand(-.14,.14)
    const dip=rand(.036,.085)*length
    const harvest=rand(.22,.74)
    const twist=rand(-.24,.24)
    const hue=rand(.64,1.26)
    const curve=t=>{
      const p=polar(t*length,angle+yaw*t)
      const settle=t*.39+.61*smooth(0,1,t)
      p.y=height*settle + Math.sin(t*Math.PI)*.078*length
        -dip*Math.sin(smooth(.4,1.,t)*Math.PI*.9)
        + .021*length*t**9
      return p.add(root)
    }
    const segments=Math.ceil(5+length*2)
    const radius=(.031+.015*length)*scale
    const stem=wood[Math.floor(root.y/.235)]
    const pieces=[]
    for(let i=0;i<segments;i++) {
      const a=curve(i/segments), b=curve((i+1)/segments)
      const begin=start+duration*i/segments, end=start+duration*(i+1)/segments
      const piece=stick(a,b,radius*(1.04-i/segments),radius*(1.04-(i+1)/segments),begin,end,
        i?pieces[i-1]:stem,i?1:(root.y-stem.a.y)/.235)
      pieces.push(piece)
      sources.push(piece)
      if(i>0) green(a,b,scale,twist,hue,begin+.066,end+.188,piece)
    }
    const n=Math.floor(8+length*5.32)
    const startSide=rand()<.5?1:-1
    const baseLength=Math.min(1.05,length*.49)
    for(let i=0;i<n;i++) {
      const t=.106+.886*(i+rand(.06,.92))/n
      const base=curve(t)
      const side=(i%2===0?1:-1)*startSide
      const shoot=(i%5===2 && t<.8)
      const alpha=angle+yaw*t+side*(shoot?rand(0,.59):rand(.53,1.28))*(1.05-t*.36)
      const radius=baseLength*rand(.59,1.22)*(1.08-.85*t*t)
      const rise=shoot?rand( .24,.83):rand(-.46,.155)-age*.164+twist*side
      const dir=polar(radius,alpha,radius*(rise+t**6*.13))
      const size=scale*rand(.89,1.185)
      const frost=harvest*(shoot?.3:(.64+smooth(.38,.76,t)*.61))
      const index=Math.floor(t*segments)
      fan(base,dir,alpha,size,twist+rand(-.28,.28),hue*rand(.87,1.12),frost,
        start+duration*t+delays(.068,.184),pieces[index],t*segments-index)
    }
    const tip=curve(1)
    green(tip,tip.clone().add(polar(.146*scale,angle,.044*scale)),scale,twist,hue,
      start+duration+.035,start+duration+.324,pieces.at(-1),1)
  }
  const radius=y=>.193*(1.-y/9.82)**1.12+.019
  for(let i=0;i<39;i++){
    const y=i*.235
    stick(trunk(y),trunk(y+.235),radius(y),radius(y+.235),trunkTime(y),trunkTime(y+.235),wood[i-1])
  }
  // 套筒承托段的直径保持不变，仅将最后四分之一段收成芽尖。
  const leader=wood.at(-1)
  leader.shoulder=leader.tip
  leader.taper=.75
  leader.tip=.0038
  const levels=[1.32,1.93,2.54,3.13,3.78,4.38,4.98,5.6,6.24,6.88,7.42,7.98,8.48]
  for(const [k,y] of levels.entries()) {
    layer=k+1
    const n=[11,10,10,11,10,10,10,9,10,9,8,8,6][k]
    const age=1-y/9
    const phase=k*2.399963+rand(-.23,.23)
    for(let j=0;j<n;j++) {
      const angle=phase+(j+rand(-.29,.29))*TAU/n
      const x=Math.sin(angle), z=Math.cos(angle)
      const rootY=y+.033+age*.74+rand(-.17,.215)
      const tip=y+rand(-.34,.31)*(k===0?.67:1)
      const short=(j+2*k)%4===0
      let len=span(y)*rand(.884,1.049)*(short?.84:1)
      if(x>.83 && z>-.3 && y>4.4 && y<5.7) len*=.76
      if(x<-.78 && z>-.46 && y>2.38 && y<3.22) len*=1.082
      if(z<-.74 && y>2.36 && y<3.8) len*=1.044
      if(z<-.79 && x<-.08 && y>5.5 && y<6.8) len*=.8
      const top=smooth(6.5,8.5,y)
      const offset=.086+((j*7+k*3)%n)*(.082-.054*smooth(5.09,7.55,y))+delays(0,.055)
      limb(trunk(rootY-(k===12?.236:0)),angle,len-.085,tip-rootY+top*.18,rand(.88,1.11)-top*.19,age,offset)
    }
  }
  // 主梢只长几根参差的新芽，给星座套筒留出位置。
  for(let i=0;i<7;i++) {
    const a=i*2.4
    const len=rand(.087,.276)
    const base=trunk(8.26+i*.037)
    branch={id:branches.length+i,layer,angle:a,length:len}
    leaders.push(branch)
    const stem=wood[Math.floor(base.y/.235)]
    fan(base,polar(len,a,rand(.085,.216)),a,.68,.07,.94,.19,trunkTime(base.y)+.062,stem,(base.y-stem.a.y)/.235)
  }
  branch=null
  for (let i=0;i<4;i++) {
    const y=8.36+i*.14,stem=wood[Math.floor(y/.235)]
    const tuft=green(trunk(y),trunk(8.52+i*.14),.64-.041*i,.1,1.2,trunkTime(y)+.055,
      trunkTime(8.52+i*.14)+.15,stem,(y-stem.a.y)/.235)
    // 最顶端一簇向外舒展约 22°，风吹针尖时也能让开金星的套筒。
    if(tuft&&i===3)tuft.flare=.38
  }

  // 从已有承重枝上找相邻枝杈，长出专门承托挂线的叉枝。
  for(const item of plan.ornaments) {
    const {anchor,angle,type}=item
    const u=polar(1,angle)
    const goal=anchor.clone().addScaledVector(u,-.42).addScaledVector(up,.11)
    let best=Infinity, support
    for(const piece of sources) {
      const s=piece.b
      const cost=s.distanceToSquared(goal)+1.6*Math.abs(anchor.y-s.y-.085)
      if(cost<best) {best=cost;support=piece}
    }
    const foot=support.b
    const middle=foot.clone().lerp(anchor,.54).addScaledVector(up,.052)
    const t=support.end+.044
    branch=support.branch
    layer=support.layer
    const lower=stick(foot,middle,.028,.022,t,t+.19,support)
    const fork=stick(middle,anchor,.022,.014,t+.19,t+.36,lower)
    green(foot,middle,.9,0,1,t+.045,t+.29,lower)
    green(middle,anchor,.95,0,1,t+.29,t+.46,fork)
    const end=anchor.clone().addScaledVector(u,.195).addScaledVector(up,.095)
    // 低处挂环的短梢绕着木钩转开，给上行脚蹬让路。
    if(item===plan.ornaments[11])end.sub(anchor).applyAxisAngle(up,-1.12).add(anchor)
    if(end.distanceToSquared(cable)<.157**2)end.sub(anchor).applyAxisAngle(up,.954).add(anchor)
    const hook=stick(anchor,end,.014,.004,t+.36,t+.52,fork)
    green(anchor,end,.86,0,.93,t+.46,t+.65,hook)
    for(const side of [-1,1]) {
      const a=angle+side*rand(.68,1.23)
      const dir=polar(rand(.218,.414),a,rand(-.089,.093))
      const q=rand(0,.73)
      fan(anchor.clone().lerp(middle,q),dir,a,.88,rand(-.27,.27),.98,type==='glass'?.84:.28,t+.38,fork,1-q)
    }
  }
  // 将礼盒正上方压低的两丛枝梢略微抬高，保留末端自然下垂的形态。
  const moved=new Set()
  function lift(p) {
    if(moved.has(p)) return
    moved.add(p)
    const side=smooth(.7,1.38,p.x)*(1-smooth(2.25,2.96,p.x))
    p.y+=.48*side*smooth(.77,1.91,p.z)*(1-smooth(.94,1.84,p.y))
  }
  for(const part of [...wood,...twigs,...snow]) {
    if(part.a) {lift(part.a);lift(part.b)}
    if(part.center)lift(part.center)
  }
  // 先保留成熟端点和伸向礼盒的避让量，再将枝根回接到实际折线，避免落在曲线与弦之间。
  for(const {a,parent,at} of wood)if(parent&&at<1)a.lerpVectors(parent.a,parent.b,at)
  for(const twig of twigs){
    const {a,b,parent,at}=twig
    if(a!==parent.a&&a!==parent.b)a.lerpVectors(parent.a,parent.b,at)
    twig.center.lerpVectors(a,b,.49)
  }
  // 以回接后的木枝实根为轴，针梢和托雪的相对位置随枝转动。
  for(const {a,bend,b,leaf,bank,turn,last,cap} of turns){
    const cluster=new Set([bend,b])
    for(let i=leaf;i<last;i++)cluster.add(twigs[i].a).add(twigs[i].b).add(twigs[i].center)
    for(let i=bank;i<cap;i++){
      cluster.add(snow[i].center)
      snow[i].dir.applyAxisAngle(up,turn)
    }
    cluster.delete(a)
    for(const p of cluster)p.sub(a).applyAxisAngle(up,turn).add(a)
  }

  const supports=[...branches,...leaders]
  laySnow(supports,snow)
  combShoots(plan,twigs,snow)
  plan.wood=wood
  plan.roost=point=>bindRoost(wood,point)
  return {wood,twigs,snow,branches,supports}
}

// 脚蹬经过树腰、停靠横杈、蹬离的三处空间。小针梢从根部扇开，连同原先承着的雪一起转。
function combShoots(plan,twigs,snow) {
  const way=[[v(-1.23,1.69,2.894),.211],[v(-.813,2.713,2.632),.406],[v(-.697,3.077,2.673),.25]]
  // 两个接力落点的冰尖先沉下去，再随双掌向上离枝。
  way.push([v(.141,5.621,2.11),.253],[v(-.255,6.511,1.84),.247])
  const inside=p=>way.some(([c,r])=>p.distanceToSquared(c)<r*r)
  const turns=new Map()
  for(const twig of twigs) {
    const {a,b,center}=twig
    if(!twig.free||b.z<1.49||!inside(b))continue
    for(const t of [.39,-.39,.72,-.72,1.1,-1.1,1.42,-1.42,1.79,-1.79]){
      const tip=b.clone().sub(a).applyAxisAngle(up,t).add(a)
      const mid=a.clone().lerp(tip,.49)
      if(inside(tip)||plan.inside(tip,.112)||plan.inside(mid,.112))continue
      turns.set(twig,t)
      b.copy(tip)
      center.copy(mid)
      break
    }
  }
  for(const {parent,pin,center,dir} of snow) {
    const t=turns.get(parent)
    if(!t)continue
    for(const p of [pin,center])p.sub(parent.a).applyAxisAngle(up,t).add(parent.a)
    dir.applyAxisAngle(up,t)
  }
}

// 以木段和承雪细梢的实际位置定接触点。积雪从枝面开始，上坡、背风、外侧的小片稍迟。
function laySnow(supports,snow) {
  const rand=random(6153)
  for(const b of supports){
    b.load=Infinity
    b.settled=0
    b.loads=[]
    b.mass=0
  }
  for(const bank of snow) {
    const {parent,branch,layer,center,dir,width,drift}=bank
    const axis=parent.b.clone().sub(parent.a)
    const f=clamp(center.clone().sub(parent.a).dot(axis)/axis.lengthSq(),.035,.952)
    const radius=parent.free?parent.scale*mix(.009,.003,f):mix(parent.r,parent.tip,f)
    const point=parent.a.clone().lerp(parent.b,f)
    bank.at=f
    // 细梢有四边形截面，木段在覆雪之初还会变粗。雪底嵌入最窄时的截面。
    const thickness=parent.free?1:.091+.909*smooth(0,1.02,bank.mature+.051-parent.end)
    bank.pin=point.clone().addScaledVector(up,.62*radius*thickness)
    parent.loaded=true
    // 侧肩仍搭在原雪堆上，弯曲的大枝则把雪带回上表面，避免枝下留缝。
    const offset=center.clone().sub(bank.pin)
    const height=clamp(offset.y,.039,.099)
    offset.y=0
    offset.clampLength(0,.043+.81*width)
    offset.y=height
    center.copy(bank.pin).add(offset)
    const length=dir.length()
    dir.copy(axis).setLength(length)
    const slope=Math.abs(dir.y)/length
    const lee=.5+.5*Math.sin(branch.angle+layer*.31)
    const out=clamp(Math.hypot(point.x,point.z)/branch.length)
    // 低处枝层更宽，雪块数约为树顶的数十倍，给每层分配更长的积雪时间。
    const above=1-(1-(layer-1)/13)**2.36
    const wait=.417*lee+.296*slope+.133*out+.074*f+.888*drift+(bank.side?.121:0)
    const onset=18.113+3.49*above+wait*(1-.665*above)
    bank.begin=Math.max(bank.mature+.051,Math.min(22.129,onset))
    const duration=rand(.649,Math.min(1.158,22.766-bank.begin))
    bank.end=bank.begin+duration
    const mass=width*length*bank.height*(.24+.76*out)
    const load={start:bank.begin,span:duration,mass,weight:mass}
    branch.loads.push(load)
    bank.load=load
    branch.mass+=mass
    branch.load=Math.min(branch.load,bank.begin)
    branch.settled=Math.max(branch.settled,bank.end)
  }
}

export const layerDelay=(variant,layer)=>layer>0?.033*Math.sin(variant+layer*2.33):0

// 逐枝累计覆雪投影面积与厚度，外缘质量的力臂更大。收尾只留一次小回弹。
export function branchFlex(b,t,reduced=false) {
  if(!b?.mass||t>=23.15)return 0
  let pressure=0
  if(t>b.load)for(const part of b.loads){
    const q=(t-part.start)/part.span
    if(q<=0)continue
    pressure+=part.weight*smooth(0,.7,q)*smooth(0,.82,q)*(.33+.67*smooth(.12,1,q))
  }
  const q=clamp((t-b.settled)/Math.min(.465,23.15-b.settled))
  const recoil=reduced?0:.143*Math.sin(TAU*q)*Math.sin(Math.PI*q)*Math.exp(-1.6*q)
  const force=.015+.029*clamp(Math.sqrt(b.mass*2/Math.max(.45,b.length)))
  return force*(1-pressure/b.mass-recoil)
}

export function flexPoint(target,b,t,reduced=false) {
  const r=Math.max(0,Math.hypot(target.x,target.z)-.085)
  target.y+=r*r*branchFlex(b,t,reduced)
  return target
}

// 承重叉枝从最近的木质支撑上长出，成年落脚点和吊绳端点保持原坐标。
function bindRoost(wood,point) {
  const origin=v(),axis=v(),delta=v()
  let nearest=Infinity,parent
  for(const part of wood){
    axis.subVectors(part.b,part.a)
    const at=clamp(delta.subVectors(point,part.a).dot(axis)/axis.lengthSq())
    delta.copy(part.a).addScaledVector(axis,at)
    const d=point.distanceToSquared(delta)
    if(d<nearest){nearest=d;origin.copy(delta);parent=part}
  }
  const b=parent.branch
  const begin=Math.max(parent.end+.086,b?.mass?b.load:18.33)
  const end=Math.min(23.013,begin+.603)
  function update(t,target,seed=0,reduced=false){
    target.copy(origin)
    if(t>=23.2)return 1
    const variant=random((seed|0)+3176)(0,628)
    const local=t-layerDelay(variant,parent.layer)
    flexPoint(target,b,local,reduced)
    return smooth(begin,end,local)
  }
  return {origin,parent,begin,end,update}
}

// 每圈子叶留到同一朝向的成年细枝已舒开。树根附近由最低层外冠接替，轴顶嫩针跟着芽尖走。
export function youngShoots(twigs) {
  const shoots=[],bud=random(7331)
  const rows=[.36,.498,.675,.87,1.096,1.325,1.598,1.863,2.198,2.53,2.86,3.18,3.47,
    3.75,4.03,4.37,4.69,4.96,5.27,5.59,5.91,6.21,6.54,6.86,7.13,7.41,7.67,7.93]
  for(const [i,y] of rows.entries()){
    const a=trunkPoint(y)
    const count=i<2?6:i<9?8:5
    for(let j=0;j<count;j++){
      const angle=TAU*(j+bud(-.25,.25))/count+i*2.4
      const first=i<2, upper=smooth(1.82,4.49,y)
      const size=bud(.823,1.15)*Math.min(.431,y*.381)*(1-.28*upper)
      const b=a.clone().add(polar(size,angle,bud(.26,.87)*size))
      // 斜出的短枝先舒开，直立的长梢多等一拍，让顶芽领着侧枝往上长。
      const lag=(.06+.19*smooth(.15,.31,b.y-a.y))*smooth(.54,.985,y)*(1-upper)
      const begin=trunkTime(y)+(first?.092:.039)+bud(.01,.105)+lag
      const end=begin+(first?.83:.56)-.139*upper
      const target=polar(Math.min(1.28,span(y)*.83),angle,Math.max(y,1.38))
      let cover,nearest=Infinity
      for(const twig of twigs) {
        if(Math.abs(twig.b.y-target.y)>.85)continue
        const d=target.distanceToSquared(twig.b)
        if(d<nearest){nearest=d;cover=twig}
      }
      const settle=Math.max(cover.end+.084,16.32-.44*smooth(.43,1.49,y))+bud(.056,.476)
      shoots.push({a,b,scale:Math.min(.78,.27+y*.33),twist:bud(-.4,.4),hue:1.1,
        center:a.clone().lerp(b,.49),begin,end,settle,retire:Math.min(23.041,settle+bud(.92,1.36)),cover,layer:-1})
    }
  }
  return shoots
}

// 在一张低分辨率体素网格上累积针叶厚度，沿月光方向估计透射率。
export function makeOcclusion(twigs) {
  const S=52, area=S*S, voxels=new Float32Array(area*71)
  function index(x,y,z) {
    return Math.floor(x*6.2+26)+S*Math.floor(z*6.2+26)+area*Math.floor(y*6.2)
  }
  for (const {center:p,scale} of twigs) {
    const key=index(p.x,p.y,p.z)
    voxels[key]+=scale
    for(const offset of [1,-1,S,-S,area,-area]) voxels[key+offset]+=.24*scale
  }
  return p=>{
    let shade=0
    for(let i=1;i<=16;i++){
      const x=p.x-.127*i, y=p.y+.106*i, z=p.z-.074*i
      if(Math.abs(x)>3.83 || Math.abs(z)>3.83 || y>9.3) break
      shade+=voxels[index(x,y,z)]
    }
    const edge=clamp(1.08-(span(p.y)-Math.hypot(p.x,p.z))*.89,.04,1)
    return [Math.exp(-shade*.263),edge]
  }
}
