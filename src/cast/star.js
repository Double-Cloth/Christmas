import { Euler } from 'three'
import { smooth, v } from '../shared.js'
import { hold, path, pose } from './track.js'

export const starBeat={approach:47.668,enter:47.813,axis:51.138,seat:51.48,release:51.547,free:52.142,yaw:.225}
const {approach,enter,axis,seat,release,free}=starBeat
const seated=v(.003,9.442,0)

// 牵引端先升过木芽，待横向速度和倾角归零才沿主轴落入。松鼠不承担牵引绳的拉力。
export function guideStar(t) {
  if(t<approach||t>=free)return {star:seated.clone(),starGrip:0}
  const star=path(t,[enter,-1.41,5.393,2.415],[48.226,.581,5.592,2.84],[48.549,2.106,5.694,2.152],
    [48.781,2.317,5.776,1.872],[48.879,2.317,5.817,1.872],[49.018,2.118,6.249,1.698],
    [49.165,1.901,6.426,1.745],[49.236,1.901,6.466,1.745],[49.41,1.732,7.18,1.32],
    [49.589,1.55,7.436,1.367],[49.737,1.55,7.49,1.367],[49.995,1.241,8.238,1.015],
    [50.259,.936,8.619,.961],[50.377,.936,8.677,.961],[50.503,.76,9.068,.657],[50.65,.432,9.247,.528],
    [50.9,.088,9.631,.128],[51.041,.003,9.648,0],[axis,.003,9.648,0],[seat,...seated])
  const starGrip=hold(48.713,48.781,48.879,48.923,t)+hold(49.124,49.165,49.236,49.285,t)
    +hold(49.536,49.589,49.737,49.794,t)
    +hold(50.223,50.259,50.377,50.415,t)+hold(51.046,axis,51.671,51.922,t)
  const yaw=pose(t,[enter,1.14],[48.633,-.866],[49.69,-.626],[50.31,-.411],[axis,starBeat.yaw])
  const roll=t>=axis?0:(1-smooth(50.887,axis,t))*(1-starGrip)*(.084*Math.sin(7.34*t)-.026)
  const rotation=new Euler(0,yaw,roll)
  const eye=star.clone().add(v(0,.547,.004).applyEuler(rotation))
  const sleeve=star.clone().add(v(0,-.371,0).applyEuler(rotation))
  const lead=v(.339+.194*Math.sin(t*7),1,.331+.131*Math.cos(t*4)).setLength(.346)
  const beak=eye.clone().add(lead)
  const loose=smooth(release,free,t)
  return {star,starGrip,starRig:{rotation,eye,sleeve,beak,loose,weight:smooth(approach,enter,t)*(1-loose)}}
}
