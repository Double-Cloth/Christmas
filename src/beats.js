import { settings } from './settings.js'

// 动作曲线和审片入口沿用原片秒。只有推进时钟、排程和界面需要换算。
export const storyDuration=80, untying=2.4
export function playbackRate(mode) {
  const rate=settings.playback[mode==='closing'?'gift':mode]
  return Number.isFinite(rate)&&rate>0?rate:1
}
export const playSeconds=(mode,sample)=>sample/playbackRate(mode)
export const sampleSeconds=(mode,real)=>real*playbackRate(mode)
export const closingBeat=before=>before>=untying?2.46:.65+before*.38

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

