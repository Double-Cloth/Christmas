import { random, mix, TAU, v, polar, clamp, smooth, up } from './shared.js'
import { span } from './layout.js'

// 用树干生长曲线的反函数定下每个附着点的最早萌发时刻。
export function trunkTime(y) {
  if(y<=.4)return 10.12+2.2*y
  if(y<=1.8)return 11+3*(y-.4)/1.4
  if(y<=5.5)return 14+4*(y-1.8)/3.7
  if(y<=8.4)return 18+2.76*(y-5.5)/2.9
  return 20.76+2.12*(y-8.4)
}

// 一个骨架同时供应木质枝干、针叶、积雪、挂点及拾取遮挡。
export function growFir(plan) {
  const rand = random(112), flurry = random(562)
  const twigs = [], wood = [], snow = [], sources = []
  const delays=random(7323), supports=new Map()
  let settle=0, layer=0
  const green = (a,b,gauge,twist,hue,begin,end,free=false) => {
    if(b.y<.75||a.distanceToSquared(b)<.0015||plan.inside(b,.112))return false
    const center=a.clone().lerp(b,.49)
    if(plan.inside(center,.112)||plan.inside(a,.07))return false
    twigs.push({a,b,scale:gauge,twist,hue,center,begin,end,settle,layer,free})
    return true
  }
  const stick = (a,b,r,tip,begin,end) => wood.push({a,b,r,tip,begin,end,settle,layer})
  function powder(a,b,size,amount,mature) {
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
      const begin=Math.max(mature+.23,18.06+Math.hypot(mid.x,mid.z)*.42)+delays(.02,.29)
      const timing={begin,end:begin+.32,settle,layer}
      snow.push({ center:mid, dir:d.clone().setLength(len), width, height:width*flurry(.29,.62), seed:flurry(0,321),...timing })
      if(flurry()<.68) {
        const side=mid.clone().addScaledVector(x,width*flurry(-.96,.96)).addScaledVector(d,flurry(-.18,.19)).addScaledVector(up,-.012)
        snow.push({center:side,dir:d.clone().setLength(len*.64),width:width*.57,height:width*.31,seed:flurry(0,321),...timing})
      }
    }
  }
  // 一枚侧枝先向外舒展，再发出错位的嫩梢，避免出现匀整的鱼骨排列。
  function fan(a,dir,angle,scale,twist,hue,frost,startTime) {
    const L=dir.length()
    const duration=.21+.52*L
    const midTime=startTime+duration*.52, endTime=startTime+duration
    const b=a.clone().add(dir)
    const bend=a.clone().lerp(b,.52).addScaledVector(up,-L*rand(.025,.134))
    const cut=plan.inside(b,.07)||plan.inside(bend,.05)||plan.inside(a,.04)
    if(!cut){
      stick(a,bend,.015*scale,.009*scale,startTime,midTime)
      stick(bend,b,.009*scale,.003*scale,midTime,endTime)
      green(a,bend,scale*.93,twist,hue,startTime+.036,midTime+.086)
      green(bend,b,scale*1.04,twist,hue,midTime+.086,endTime+.139)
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
      const begin=startTime+duration*q+delays(.056,.15)
      const mature=begin+.19+radius*.52
      if(!cut&&green(start,end,gauge,rotation,hue,begin,mature,true)&&i<.6*n)powder(start,end,scale*.84,frost*.51,mature)
    }
    if(!cut)powder(a,b,scale*1.03,frost,endTime+.14)
  }
  function limb(root,angle,length,height,scale,age,offset) {
    const start=trunkTime(root.y)+offset
    const duration=.43+length*.422
    settle=start+duration+.19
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
    for(let i=0;i<segments;i++) {
      const a=curve(i/segments), b=curve((i+1)/segments)
      const begin=start+duration*i/segments, end=start+duration*(i+1)/segments
      stick(a,b,radius*(1.04-i/segments),radius*(1.04-(i+1)/segments),begin,end)
      sources.push(b)
      supports.set(b,{end,settle,layer})
      if(i>0) green(a,b,scale,twist,hue,begin+.045,end+.115)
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
      fan(base,dir,alpha,size,twist+rand(-.28,.28),hue*rand(.87,1.12),frost,start+duration*t+delays(.041,.13))
    }
    const tip=curve(1)
    green(tip,tip.clone().add(polar(.146*scale,angle,.044*scale)),scale,twist,hue,start+duration,start+duration+.25)
  }
  const trunk=t=>{
    const seated=smooth(8.57,8.98,t)
    return v(mix(.037*Math.sin(t*1.66),.003,seated),t,.022*Math.sin(t*1.37)*(1.-seated))
  }
  const radius=y=>.193*(1.-y/9.82)**1.12+.019
  for(let i=0;i<39;i++){
    const y=i*.235
    stick(trunk(y),trunk(y+.235),radius(y),radius(y+.235),trunkTime(y),trunkTime(y+.235))
  }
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
      const offset=.075+((j*5+k)%n)*(.108-.028*top)+delays(0,.066)
      limb(trunk(rootY-(k===12?.236:0)),angle,len-.085,tip-rootY+top*.18,rand(.88,1.11)-top*.19,age,offset)
    }
  }
  // 主梢只长几根参差的新芽，给星座套筒留出位置。
  for(let i=0;i<7;i++) {
    const a=i*2.4
    const len=rand(.087,.276)
    const base=trunk(8.26+i*.037)
    settle=trunkTime(base.y)+.27
    fan(base,polar(len,a,rand(.085,.216)),a,.68,.07,.94,.19,trunkTime(base.y)+.05)
  }
  for (let i=0;i<4;i++) green(trunk(8.36+i*.14),trunk(8.52+i*.14),.64-.041*i,.1,1.2,trunkTime(8.36+i*.14)+.03,trunkTime(8.52+i*.14)+.15)

  // 从已有承重枝上找相邻枝杈，长出专门承托挂线的叉枝。
  for(const item of plan.ornaments) {
    const {anchor,angle,type}=item
    const u=polar(1,angle)
    const goal=anchor.clone().addScaledVector(u,-.42).addScaledVector(up,.11)
    let best=Infinity, foot
    for(const s of sources) {
      const cost=s.distanceToSquared(goal)+1.6*Math.abs(anchor.y-s.y-.085)
      if(cost<best) {best=cost;foot=s}
    }
    const middle=foot.clone().lerp(anchor,.54).addScaledVector(up,.052)
    const support=supports.get(foot)
    const t=support.end+.044
    settle=support.settle
    layer=support.layer
    stick(foot,middle,.028,.022,t,t+.19)
    stick(middle,anchor,.022,.014,t+.19,t+.36)
    green(foot,middle,.9,0,1,t+.045,t+.29)
    green(middle,anchor,.95,0,1,t+.29,t+.46)
    const end=anchor.clone().addScaledVector(u,.195).addScaledVector(up,.095)
    stick(anchor,end,.014,.004,t+.36,t+.52)
    green(anchor,end,.86,0,.93,t+.46,t+.65)
    for(const side of [-1,1]) {
      const a=angle+side*rand(.68,1.23)
      const dir=polar(rand(.218,.414),a,rand(-.089,.093))
      fan(anchor.clone().lerp(middle,rand(0,.73)),dir,a,.88,rand(-.27,.27),.98,type==='glass'?.84:.28,t+.38)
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
  return {wood,twigs,snow}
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
