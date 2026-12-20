import { Euler } from 'three'
import { mix, smooth, up, v } from '../shared.js'
import { rigging } from './hoist.js'
import { hold, path, pose } from './track.js'

export const starBeat={approach:46.069,catch:47.564,enter:47.813,clear:47.941,axis:51.138,seat:51.48,release:51.547,free:52.142,yaw:.225}
const {approach,catch:grasp,enter,clear,axis,seat,release,free}=starBeat
export const cradle={
  pivot:rigging.guide.clone().add(v(-.102,0,0)),
  center:v(-2.407,4.925,2.393),depth:.4485,pin:.077,
  spindle:v(0,.547,.004),cord:.346,stop:.051,
}
// 牵引脚蹬展开，导轮外侧的摆臂水平转出。取走金星后让空托慢慢收回。
export const swing=t=>-1.42*(1-hold(44.377,46.215,48.144,50.211,t))
export const unfold=t=>t<5?1:smooth(23.2,23.92,t)
const {center,pivot,cord,stop}=cradle
const arm=center.clone().sub(pivot)
const seated=v(.003,9.442,0)

// 牵引端先升过木芽，待横向速度和倾角归零才沿主轴落入。松鼠不承担牵引绳的拉力。
export function guideStar(t) {
  const open=unfold(t)
  if(!open||t>=free||t<5)return {star:seated.clone(),starGrip:0}
  // 星和铜托从导轮轴上一起展开。喙先衔住提耳、再扶直，套筒拔出短销才朝树梢飞。
  const swivel=swing(t)
  const star=t<=enter?arm.clone().applyAxisAngle(up,swivel).add(pivot).lerp(rigging.guide,1-open):path(t,
    [enter,...center],[clear,center.x,center.y+.167,center.z],
    [48.071,-1.792,5.356,2.817],[48.298,.546,5.592,2.912],[48.549,2.106,5.694,2.152],
    [48.781,2.317,5.776,1.872],[48.879,2.317,5.817,1.872],[49.018,2.118,6.249,1.698],
    [49.165,1.901,6.426,1.745],[49.236,1.901,6.466,1.745],[49.41,1.732,7.18,1.32],
    [49.589,1.55,7.436,1.367],[49.737,1.55,7.49,1.367],[49.995,1.241,8.238,1.015],
    [50.259,.936,8.619,.961],[50.377,.936,8.677,.961],[50.503,.76,9.068,.657],[50.65,.432,9.247,.528],
    [50.9,.088,9.631,.128],[51.041,.003,9.648,0],[axis,.003,9.648,0],[seat,...seated])
  const starGrip=hold(48.713,48.781,48.879,48.923,t)+hold(49.124,49.165,49.236,49.285,t)
    +hold(49.536,49.589,49.737,49.794,t)
    +hold(50.223,50.259,50.377,50.415,t)+hold(51.046,axis,51.671,51.922,t)
  const yaw=t<clear?.547+swivel:pose(t,[clear,.547],[48.633,-.866],[49.69,-.626],[50.31,-.411],[axis,starBeat.yaw])
  const roll=t<=clear||t>=axis?0:smooth(clear,48.22,t)*(1-smooth(50.887,axis,t))*(1-starGrip)*(.084*Math.sin(7.34*t)-.026)
  const rotation=new Euler(0,yaw,roll)
  const eye=star.clone().add(cradle.spindle.clone().applyEuler(rotation).multiplyScalar(open))
  const sleeve=star.clone().add(v(0,-.371,0).applyEuler(rotation).multiplyScalar(open))
  const lead=v(1,.552,.037).applyAxisAngle(up,swivel).normalize().lerp(
    v(.339+.194*Math.sin(t*7),1,.331+.131*Math.cos(t*4)).normalize(),smooth(grasp,enter,t))
  const loose=smooth(release,free,t)
  const tip=eye.clone().add(lead.setLength(cord*open))
  // 卸下拉力后小卷簧收进绳股。铜耳落进止口，仍留在星尖。
  const pull=lead.normalize().lerp(up,loose).normalize()
  const ring=eye.clone().addScaledVector(pull,mix(cord,stop,loose)*open)
  // 飞过牵绳的前方，绕开导轮和星的右角，再减速落喙。
  const beak=t>approach&&t<grasp?path(t,
    [46.06,-2.366,2.815,2.973],[46.556,-2.176,3.703,3.297],[46.919,-1.739,4.052,3.353],
    [47.255,-1.559,4.942,2.856],[47.437,-1.773,5.68,2.41],[grasp,...tip]):tip
  return {star,starGrip,starRig:{rotation,eye,sleeve,beak,loose,ring,pull,open,weight:smooth(approach,46.563,t)*(1-loose)}}
}
