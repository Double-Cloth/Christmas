import * as T from 'three'
import { clamp, polar, random, TAU, up, v } from './shared.js'

// 雪面起伏、接触阴影与礼盒造型共享同一组位置与尺寸。
export const gifts = [
  {x:-1.88,z:1.22,yaw:-.265,w:1.5,h:.699,d:.99,dye:'#0e4137',band:.148},
  {x:1.38,z:1.10,yaw:.24,w:1.19,h:.876,d:1.035,dye:'#e1ceb0',band:.216,velvet:true},
  {x:2.30,z:1.80,yaw:.31,w:.938,h:.591,d:.776,dye:'#70152a',band:.127,tag:true},
]

// 以星尖为 10，正面沿 +Z 方向看向树心。此曲线只决定枝长，不参与绘制。
export function span(y) {
  return 3.12 * Math.pow(clamp((8.86 - y) / 7.43), .735) + .04
}

const front = [
  // 类型、球心或结心、半径或宽度、挂点到中心的距离、雪花编号
  ['glass', v(-1.50,3.00,2.39), .347, .846, 0],
  ['gold',  v(-.96,3.56,2.47), .152, .36],
  ['red',   v(-1.96,2.56,2.00), .106, .268],
  ['bow',   v(1.23,5.29,1.68), 1.34, .04],
  ['ice',   v(-.672,7.27,1.091), .117, .674],
]

// 按方位为各面分别排布。正面左腰有意留空。
const jewels = [
  // 角度，高度，材质，半径，相对枝尖的距离，特殊挂件编号
  [27,8.01,'red',.109,.015], [-124,7.89,'gold',.094,-.03],
  [66,6.79,'gold',.166,.07], [4,6.44,'gold',.104,-.155],
  [-62,6.10,'red',.143,.015], [87,5.55,'red',.098,-.02],
  [12,4.24,'red',.188,.15,1], [-7,4.57,'polish',.083,-.115],
  [67,4.28,'gold',.113,.01], [49,3.62,'red',.092,-.015],
  [-68,3.74,'gold',.126,.075], [-54,3.14,'red',.084,-.04],
  [20,3.02,'gold',.112,-.04], [55,2.79,'gold',.215,.055],
  [-9,2.04,'red',.178,.025], [28,1.81,'gold',.208,-.015],
  [4,1.59,'gold',.092,-.145], [-43,1.65,'gold',.153,.015],
  [77,1.94,'red',.13,.008], [-78,1.95,'red',.205,-.045],
  [-22,1.32,'polish',.079,-.24], [88,3.26,'ice',.093,.02],
  [100,7.48,'polish',.083,.0], [135,7.09,'red',.126,.055],
  [167,7.88,'gold',.105,-.03], [-130,7.31,'gold',.098,.04],
  [-119,6.55,'ice',.09,.015], [183,6.69,'ice',.111,.055],
  [106,6.05,'gold',.13,.056], [-142,6.03,'red',.154,.08,2],
  [-101,5.46,'gold',.126,-.13], [152,5.92,'gold',.166,.076],
  [177,5.49,'red',.087,.01], [122,5.15,'bow',.9,.08],
  [-154,4.71,'bow',1.14,.02], [159,4.36,'gold',.209,.135,3],
  [175,4.01,'polish',.106,.08], [108,4.09,'red',.149,.005],
  [-99,4.52,'red',.115,.01], [-123,3.86,'gold',.211,.05],
  [-86,3.35,'polish',.11,.08], [-168,3.13,'gold',.162,.035],
  [-147,2.76,'red',.109,.02], [-132,2.54,'gold',.102,-.07],
  [-107,2.36,'red',.171,.08,4], [129,3.13,'gold',.103,.046],
  [155,3.32,'red',.123,.065], [186,2.44,'red',.209,.04],
  [140,2.67,'bow',.96,.064], [118,2.16,'gold',.136,.018],
  [116,1.67,'polish',.091,.04], [158,1.66,'gold',.208,.066],
  [-108,1.41,'gold',.115,-.072], [-152,1.76,'ice',.095,.037],
  [-179,1.36,'gold',.125,-.05], [-125,5.12,'polish',.079,-.048],
  [23,7.04,'polish',.071,-.07], [-94,5.09,'red',.087,-.054],
  [83,4.83,'polish',.086,-.082],
]

export function planTree() {
  const rand = random(801)
  const ornaments = []
  function place(type, point, radius, drop, special) {
    const angle = Math.atan2(point.x,point.z)
    const anchor = point.clone().add(v(0,drop,0))
    const size = type==='bow' ? .34*radius : type==='ice' ? 1.65*radius : radius
    ornaments.push({ type, point, angle, radius, drop, special, anchor, size })
  }
  for(const item of front) place(...item)
  for(const [deg,y,type,r,depth,id] of jewels) {
    const angle=deg*Math.PI/180
    const pt=polar(span(y)+depth,angle,y)
    const drop=type==='bow'?.04:type==='ice'?rand(.38,.53):r*1.46+rand(.1,.246)
    place(type,pt,r,drop,id)
  }

  // 让小枝向挂球两侧生长，保留纪念球正面的取景通道。
  function inside(point, padding=0) {
    for(const o of ornaments) {
      if(o.type==='bow' && o.point.y===5.29) {
        const y=o.point.y-point.y
        if(y>-.38 && y<1.37 && point.z>1.45-padding) {
          const x=point.x-o.point.x
          if (y<.26 && Math.abs(x)<.66+padding) return true
          if (y>.01 && Math.abs(x-.337*y)<.201+padding && y<1.19) return true
          if (y>.01 && Math.abs(x+.605*y)<.164+padding && y<.80) return true
        }
      }
      if(Math.abs(o.point.y-point.y)>o.size+padding+.24) continue
      if(o.type==='ice' && Math.abs(o.point.y-point.y)<o.radius*3.24+padding) {
        if(Math.hypot(point.x-o.point.x,point.z-o.point.z)<o.radius+padding)return true
        if(o.point.y===7.27 && Math.abs(o.point.x-point.x)<.194+padding && point.z>.94)return true
      }
      if(point.distanceToSquared(o.point)<(o.size+padding)**2) return true
      if(o.type==='glass' && point.z>o.point.z-.073
        && Math.abs(point.x-o.point.x)<.43+padding && Math.abs(point.y-3.04)<.42+padding) return true
    }
    return false
  }
  return {ornaments,inside}
}

// 灯座夹住铜线，灯罩和内芯同轴。先试竖直，遇到回折的线再向四周逐级倾斜。
// 铜线用和管面相同的七段折线，椭球用外接球留量。只在建模时求一次，不随帧重新挑选。
function lampFittings(lights,cord,sticks=[]) {
  const samples=cord.getPoints((lights.length-1)*7)
  const edges=samples.slice(1).map((p,i)=>new T.Line3(samples[i],p))
  const poses=[],q=v(),line=new T.Line3()
  const levels=new Map()
  function put(a,b,part,key) {
    for(let j=Math.floor((Math.min(a.y,b.y)-.18)*4);j<=Math.floor((Math.max(a.y,b.y)+.18)*4);j++){
      if(!levels.has(j))levels.set(j,{wire:[],wood:[]})
      levels.get(j)[key].push(part)
    }
  }
  for(const l of edges)put(l.start,l.end,l,'wire')
  for(const p of sticks)put(p.a,p.b,p,'wood')
  for(const lamp of lights) {
    const {pos,phase}=lamp
    const base=pos.clone().add(v(0,-.038,0))
    const size=.89+.28*(3*phase%1)
    const radius=.029*1.28*size
    const band=levels.get(Math.floor(base.y*4))
    const close=(a,b,r)=>line.set(a,b).closestPointToPoint(base,true,q).distanceToSquared(base)<r*r
    const wire=band.wire.filter(e=>close(e.start,e.end,.14))
    const wood=band.wood.filter(({a,b,r})=>close(a,b,.14+r))
    const near=poses.filter(l=>l.center.distanceToSquared(base)<.23**2)
    const other=lights.filter(l=>l.pos!==pos&&l.pos.distanceToSquared(pos)<.207**2)
    const axis=v(),center=v(),origin=Math.atan2(pos.x,pos.z)
    let extension
    fit: for(const extra of [0,.008,.017,.026])for(let i=0;i<=256;i++){
      const y=1-i/128,side=Math.sqrt(Math.max(0,1-y*y)),a=origin+i*2.39996
      axis.set(side*Math.sin(a),y,side*Math.cos(a))
      center.copy(base).addScaledVector(axis,radius+.007+extra)
      if(wire.some(e=>e.closestPointToPoint(center,true,q).distanceToSquared(center)<(radius+.0047)**2))continue
      if(wood.some(({a,b,r,tip})=>{
        line.set(a,b)
        const k=line.closestPointToPointParameter(center,true)
        return line.at(k,q).distanceToSquared(center)<(radius+.002+r*(1-k)+tip*k)**2
      }))continue
      if(near.some(l=>l.center.distanceToSquared(center)<(radius+l.radius+.003)**2))continue
      if(other.some(l=>q.copy(l.pos).addScaledVector(up,-.038).distanceToSquared(center)<(radius+.031)**2))continue
      extension=extra
      break fit
    }
    if(extension==null)throw new Error('灯罩与铜线没有足够的间隙，第 '+(poses.length+1)+' 盏')
    Object.assign(lamp,{center,axis,base,size,radius,extension})
    poses.push(lamp)
  }
}

// 穿灯时选取每个扇区真正长出来的枝梢，灯泡在交替的枝杈间穿行。
export function stringLights(plan,twigs) {
  const rand=random(905)
  const lights=[],steps=[]
  // 只遍历目标高度附近的针梢。每个高度区间保留原生成顺序，距离相等时仍选原先那一根。
  const rows=new Map()
  for(const twig of twigs){
    for(let i=Math.floor(twig.b.y-.66);i<=Math.floor(twig.b.y+.66);i++){
      if(!rows.has(i))rows.set(i,[])
      rows.get(i).push(twig)
    }
  }
  const count=300
  for(let i=0;i<count;i++){
    const f=i/(count-1)
    const t=f*.69+f*f*.31
    const a=t*TAU*4.47+rand(-.048,.048)
    const wave=.42*Math.sin(i*.697)+.234*Math.sin(i*.243+1.)+rand(-.207,.207)
    const y=clamp(1.58+t*7.11+wave*Math.min(1.,(1.-t)*5.,.29+t*6.),1.32,8.73)
    const dip=i%9<3?rand(.26,.66):rand(-.116,.208)
    const aim=polar(Math.max(.08,span(y)-dip-(i<5?.46:0)),a,y)
    // 左腰把铜线绕到第二层枝下，在纪念球上方留出完整的深绿枝面。
    if(aim.z>0&&aim.x<-.11&&aim.x>-1.82&&y>4.21&&y<5.65) {
      aim.x*=.73
      aim.z*=i%5===2?.88:.56
    }
    let point=aim, error=Infinity
    for (const twig of rows.get(Math.floor(y))??[]) {
      const p=twig.b
      if(Math.abs(p.y-y)>.66)continue
      const d=aim.distanceToSquared(p)
      if(d>=error || (i && steps[i-1].distanceToSquared(p)<.025))continue
      error=d
      point=p
    }
    const outward=i%9<3?-.07:rand(-.043,.095)
    const pos=point.clone().add(polar(outward,a,rand(.018,.098)))
    if(i===78)pos.set(-1.803,3.537,1.898)
    if(i===79)pos.set(-1.127,3.511,1.847)
    if(i===267)pos.set(-.902,7.137,.988)
    if(i===269)pos.set(-.463,7.51,1.064)
    if(i===274||i===276||i===277)pos.z*=.61
    if(i===297)pos.set(-.243,8.47,-.171)
    if(i===299)pos.set(-.126,8.645,-.104)
    for(const o of plan.ornaments) {
      const space=o.size+.113
      if(pos.distanceTo(o.point)<space) {
        const to=o.point.clone().sub(pos)
        pos.addScaledVector(to.normalize(),pos.distanceTo(o.point)-space)
      }
    }
    if(pos.x<-.98 && pos.x>-2.01 && pos.y>2.54 && pos.y<3.51) pos.z=Math.min(pos.z,1.94)
    // 脚蹬经过的横杈转开了，绕行后的铜线够不到原梢时，把这一盏的灯座扣在最近的木梢上。
    if(i===80&&pos.distanceToSquared(point)>.12**2){
      let seat,nearest=Infinity
      for(const {b,free} of twigs){
        if(free)continue
        const distance=pos.distanceToSquared(b)
        if(distance<nearest){nearest=distance;seat=b}
      }
      if(seat)pos.copy(seat).y+=.043
    }

    // 树尖的空间很小，让相邻玻璃灯罩之间也有间隙，铜丝从底座接出。
    for(let pass=0;pass<3;pass++)for(const other of lights) {
      const gap=pos.distanceTo(other.pos)
      if(gap<.102)pos.addScaledVector(pos.clone().sub(other.pos),.106/(gap||1)-1)
    }
    steps.push(pos.clone().add(v(0,-.038,0)))
    const phase=rand(0,TAU)
    const power=rand(.53,1.32)*(i===267||i===269?.62:1)
    const speed=i%10===0?TAU/rand(3,7):0
    const outer=clamp(1.2-(span(pos.y)-Math.hypot(pos.x,pos.z))*2)
    lights.push({pos,phase,power,speed,outer})
  }
  const cord=new T.CatmullRomCurve3(steps)
  cord.arcLengthDivisions=12*(steps.length-1)
  // 引线沿树脚雪面和树皮向上，再从低枝下方接入灯座。经过通道里给靴底和礼袋留空。
  const lengths=cord.getLengths()
  const ascent=new T.CurvePath()
  const foot=new T.CatmullRomCurve3([
    v(.042,.152,.488),v(.035,.208,.416),v(.027,.293,.289),v(.019,.398,.238),
    v(.033,.887,.232),v(.024,1.433,.219),v(.023,1.659,.229),v(.026,1.738,.32),
    v(.015,1.716,.734),v(.042,1.687,1.269),v(.049,1.682,1.756),steps[0],
  ])
  foot.arcLengthDivisions=660
  ascent.add(foot)
  ascent.add(cord)
  ascent.add(new T.CatmullRomCurve3([steps.at(-1),v(.128,8.923,.22),v(0,9.442,.237)]))
  // 从木轴多放出的这段在首灯之前渐快又减速。回到首灯时恢复原速与全树点灯时序。
  const lead=1.841068739234445,slack=foot.getLength()-lead
  const distance=ascent.getLength(),total=distance-slack
  const at=ascent.getPoint.bind(ascent)
  // 用平滑阶跃的积分连接两段弧速，接线处速度为零，经过首灯时回到每秒原有的弧长。
  const ramp=.113*lead,peak=(foot.getLength()-.5*ramp)/(lead-ramp)
  const ease=d=>{
    const x=clamp(d/ramp)
    return ramp*x*x*x*(1-.5*x)+Math.max(0,d-ramp)
  }
  ascent.getPoint=(t,out)=>{
    const d=t*total
    const s=d>=lead?d+slack:peak*ease(d)+(1-peak)*ease(d-lead+ramp)
    return at(Math.min(1,s/distance),out)
  }
  for(let i=0;i<count;i++)lights[i].t=(lead+lengths[i*12])/total

  lampFittings(lights,cord,plan.wood)
  // 按半米网格找周围灯泡，烘焙到针簇、积雪和树枝属性中。
  const bins = new Map()
  const cell=p=>Math.floor(p.x*2)+Math.floor(p.y*2)*40+Math.floor(p.z*2)*1600
  for (const l of lights) {
    const q=cell(l.center)
    for(let i=-1;i<=1;i++) for(let j=-1;j<=1;j++) for(let k=-1;k<=1;k++) {
      const id=q+i+j*40+k*1600
      if(!bins.has(id)) bins.set(id,[])
      bins.get(id).push(l)
    }
  }
  function nearest(p) {
    let distance=.58*.58, best
    for (const l of bins.get(cell(p))??[]) {
      const d=p.distanceToSquared(l.center)
      if(d<distance){distance=d; best=l}
    }
    return best
  }
  return {cord,ascent,lights,nearest,footSlack:slack}
}
