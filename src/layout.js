import * as T from 'three'
import { clamp, mix, polar, random, smooth, TAU, v } from './shared.js'

// 以星尖为 10，正面沿 +Z 方向看向树心。此曲线只决定枝长，不参与绘制。
export function span(y) {
  return 3.12 * Math.pow(clamp((8.86 - y) / 7.43), .735) + .04
}

const front = [
  // 类型、球心或结心、半径或宽度、挂点到中心的距离、雪花编号
  ['glass', v(-1.50,3.00,2.39), .347, .846, 0],
  ['gold',  v(-.96,3.56,2.47), .152, .36],
  ['red',   v(-1.96,2.56,2.00), .106, .268],
  ['bow',   v(1.23,5.29,1.55), 1.34, .04],
  ['ice',   v(-.56,7.27,.87), .105, .569],
]

// 按方位为各面分别排布。正面左腰有意留空。
const jewels = [
  // 角度，高度，材质，半径，相对枝尖的距离，特殊挂件编号
  [27,8.01,'red',.109,.015], [-59,7.78,'gold',.094,-.03],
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
  [-92,6.74,'ice',.09,.015], [183,6.69,'ice',.111,.055],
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
  [140,2.67,'bow',.96,.064], [98,2.47,'gold',.136,.014],
  [116,1.67,'polish',.091,.04], [158,1.66,'gold',.208,.066],
  [-108,1.41,'gold',.115,-.072], [-152,1.76,'ice',.095,.037],
  [-179,1.36,'gold',.125,-.05], [-125,5.12,'polish',.079,-.048],
  [23,7.04,'polish',.071,-.07], [-4,5.30,'red',.087,-.205],
  [83,4.83,'polish',.086,-.082], [-75,5.08,'bow',.78,-.055],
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
      if(Math.abs(o.point.y-point.y)>o.size+padding+.2) continue
      if(point.distanceToSquared(o.point)<(o.size+padding)**2) return true
      if(o.type==='glass' && point.z>o.point.z-.06
        && Math.abs(point.x-o.point.x)<.43+padding && Math.abs(point.y-3.04)<.42+padding) return true
    }
    return false
  }
  return {ornaments,inside}
}

// 穿灯时选取每个扇区真正长出来的枝梢，灯泡在交替的枝杈间穿行。
export function stringLights(plan,twigs) {
  const rand=random(905)
  const lights=[],steps=[]
  const count=300
  for(let i=0;i<count;i++){
    const f=i/(count-1)
    const t=f*.69+f*f*.31
    const a=t*TAU*4.47+rand(-.048,.048)
    const wave=.42*Math.sin(i*.697)+.234*Math.sin(i*.243+1.)+rand(-.207,.207)
    const y=clamp(1.58+t*7.11+wave*Math.min(1.,(1.-t)*5.,.29+t*6.),1.32,8.73)
    const dip=i%9<3?rand(.26,.66):rand(-.116,.208)
    const aim=polar(Math.max(.08,span(y)-dip-(i<5?.46:0)),a,y)
    let point=aim, error=Infinity
    for (const twig of twigs) {
      const p=twig.b
      if(Math.abs(p.y-y)>.66)continue
      const d=aim.distanceToSquared(p)
      if(d>=error || (i && steps[i-1].distanceToSquared(p)<.025))continue
      error=d
      point=p
    }
    const outward=i%9<3?-.07:rand(-.043,.095)
    const pos=point.clone().add(polar(outward,a,rand(.018,.098)))
    for(const o of plan.ornaments) {
      const space=o.size+.113
      if(pos.distanceTo(o.point)<space) {
        const to=o.point.clone().sub(pos)
        pos.addScaledVector(to.normalize(),pos.distanceTo(o.point)-space)
      }
    }
    if(pos.x<-.98 && pos.x>-2.01 && pos.y>2.54 && pos.y<3.51) pos.z=Math.min(pos.z,1.94)
    steps.push(pos)
    const phase=rand(0,TAU)
    const power=rand(.53,1.32)
    const speed=i%10===0?TAU/rand(3,7):0
    const outer=clamp(1.2-(span(pos.y)-Math.hypot(pos.x,pos.z))*2)
    lights.push({pos,phase,power,speed,outer})
  }
  const cord=new T.CatmullRomCurve3(steps)
  cord.arcLengthDivisions=12*(steps.length-1)
  const lengths=cord.getLengths()
  for (let i=0;i<count;i++) lights[i].t=lengths[i*12]/lengths.at(-1)

  // 按半米网格找周围灯泡，烘焙到针簇、积雪和树枝属性中。
  const bins = new Map()
  const cell=p=>Math.floor(p.x*2)+Math.floor(p.y*2)*40+Math.floor(p.z*2)*1600
  for (const l of lights) {
    const q=cell(l.pos)
    for(let i=-1;i<=1;i++) for(let j=-1;j<=1;j++) for(let k=-1;k<=1;k++) {
      const id=q+i+j*40+k*1600
      if(!bins.has(id)) bins.set(id,[])
      bins.get(id).push(l)
    }
  }
  function nearest(p) {
    let distance=.58*.58, best
    for (const l of bins.get(cell(p))??[]) {
      const d=p.distanceToSquared(l.pos)
      if(d<distance){distance=d; best=l}
    }
    return best
  }
  return {cord,lights,nearest}
}
