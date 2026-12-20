import { clamp, mix, smooth, v } from '../shared.js'
import { terrain } from '../clearing.js'
import { closingBeat, untying } from '../beats.js'

// 所有动作可从任意秒数直接采样。穿过中间控制点时，使用相邻割线的调和斜率保持速度连续。
function velocity(a,b,c,k) {
  if(!a||!c)return 0
  const r=(b[k]-a[k])/(b[0]-a[0]), s=(c[k]-b[k])/(c[0]-b[0])
  return r*s>0?2*r*s/(r+s):0
}
export function interpolate(keys,i,k,t) {
  const a=keys[i],b=keys[i+1],d=b[0]-a[0]
  const f=clamp((t-a[0])/d), g=1-f
  return mix(a[k],b[k],f*f*(3-2*f))
    +d*f*g*(g*velocity(keys[i-1],a,b,k)-f*velocity(a,b,keys[i+2],k))
}
export function path(t,...keys) {
  let i=0
  while(i<keys.length-2 && t>keys[i+1][0])i++
  return v(interpolate(keys,i,1,t),interpolate(keys,i,2,t),interpolate(keys,i,3,t))
}
export function pose(t,...keys) {
  let i=0
  while(i<keys.length-2 && t>keys[i+1][0])i++
  return interpolate(keys,i,1,t)
}
export const arc=(a,b,t)=>{
  const f=clamp((t-a)/(b-a))
  return 4*f*(1-f)
}
export const hold=(a,b,c,d,t)=>smooth(a,b,t)*(1-smooth(c,d,t))
export const along=(p,angle,x,y,z)=>v(p.x+x*Math.cos(angle)+z*Math.sin(angle),p.y+y,p.z+z*Math.cos(angle)-x*Math.sin(angle))
export const ground=(x,z,offset=0)=>v(x,terrain(x,z)+offset,z)
export const listenTime=(show,close=0)=>mix(Math.min(6.764,show),2.901,clamp(close/.958))

// 绿盒的雪兔沿左侧缓坡听琴。收盒时先走回远侧，再让盒身滑回原处。
export const listeningSteps=[[.765,1.34],[1.494,2.016],[2.18,2.681]]
export const listeningBackRate=1.253
export const listeningEnd=2.816
export function listeningTime({show,close=0,before,age}){
  // 实时的 close 只记机构折叠，后半段盒身移动由 age 计时。
  // 单独取姿时没有收盒起点，close 自身表示完整的收起进度。
  const fold=close>0&&before!=null&&age!=null
    ?Math.min(.45,close*.48)+.55*clamp(1-age/untying)
    :clamp(close)
  return Math.min(show,listeningEnd)-fold*closingBeat(untying)*listeningBackRate
}

// 每跳由上一处支点起飞，到达下一处后停稳再蹬地。转向只发生在腾空期间。
export function hopRoute(t,origin,heading,steps,kind='snow') {
  let from={at:origin,yaw:heading,kind},press=0
  // 连跳的下一次蹬地有时已在落地前开始蓄力。跨段先合成压低量，避免腰部突然下移一截。
  for(const [start,end] of steps){
    press=Math.max(press,arc(start-.132,start,t),arc(end,end+.127,t))
    if(t<start-.132)break
  }
  for(const [start,end,at,yaw,rise,dx=0,dz=0,surface='snow'] of steps){
    if(t<=start)break
    const turn=yaw-from.yaw
    const to={at,yaw:from.yaw+Math.atan2(Math.sin(turn),Math.cos(turn)),kind:surface}
    if(t>=end){from=to;continue}
    const travel=(t-start)/(end-start),air=arc(start,end,t)
    const position=from.at.clone().lerp(at,travel)
    position.x+=air*dx
    position.y+=air*rise
    position.z+=air*dz
    const angle=mix(from.yaw,to.yaw,smooth(.016,.948,travel))
    const loads=from.kind==='branch'?{home:1-smooth(0,.178,travel)}:null
    return {from,to,position,yaw:angle,travel,air,press,loads}
  }
  const loads=from.kind==='branch'?{home:1}:null
  return {from,to:from,position:from.at,yaw:from.yaw,travel:0,air:0,press,loads}
}

// 手掌与纸盖共同使用这一刻的受力曲线，避免指节到达时纸面仍在上一次回弹的位置。
export function lidTap(action,index) {
  if(action?.id==='rabbit'&&!action.variant&&index===0)return Math.exp(-(((action.t-2.73)*17)**2))
  if(action?.id!=='santa'||action.variant!==2||action.box!==['green','ivory','red'][index])return 0
  return Math.exp(-(((action.t-2.74)*21)**2))+Math.exp(-(((action.t-3.17)*21)**2))
}
