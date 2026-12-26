import { settings } from './settings.js'

// 动作曲线和审片入口沿用原片秒。只有推进时钟、排程和界面需要换算。
export const snowMark=Object.freeze([-1.198,.068,4.287])
export const storyDuration=80, untying=2.4
export function playbackRate(mode) {
  const rate=settings.playback[mode]??(mode==='closing'?settings.playback.gift:1)
  return Number.isFinite(rate)&&rate>0?rate:1
}
export const playSeconds=(mode,sample)=>sample/playbackRate(mode)
export const sampleSeconds=(mode,real)=>real*playbackRate(mode)
export const closingBeat=before=>before>=untying?2.46:.65+before*.38

// 归家只用实际秒。先到灯前停一拍，门开足后再让远屋的四格窗作答。
export const homeBeat=Object.freeze({
  marks:Object.freeze([.22,.76,1.3]),steps:2.4,gather:4.12,lift:4.5,glass:6.31,
  arrive:6.8,latch:7.15,open:8.5,welcome:8.79,reply:9.47,lit:10.86,
  return:11.2,distance:12.41,shut:13.14,closed:14.16,end:14.5,
})

// 前后留出的短距离分别用于星阵回接铜线和星芯到尖端。
export const wishBeat = Object.freeze({
  release:1.2, land:2.8, lift:4, join:4.32, arrive:10.48,
  points:10.8, inward:11, chord:11.27, quiet:12.5, end:14,
})
export const delivery = [63.15,67.15,70.55]
export const settled = [66.04,69.63,72.12]
export const lightUp = { star:51.51, start:51.93, end:53.18 }

export function ascentProgress(t) {
  const q=(t-wishBeat.join)/(wishBeat.arrive-wishBeat.join)
  if(q<=0||q>=1)return q
  return q-Math.sin(2*Math.PI*q)*.23/(2*Math.PI)
}

