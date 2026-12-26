// 中间档仅供开发定帧对照。正常播放由画质按钮在 1 和 .5 之间切换。
export const levels=[.5,.7,.86,1]

export function resolution(w,h,dpr,quality,limit) {
  const pixels=quality<.6?520000:quality<.8?1040000:quality<1?2050000:3650000
  const scale=quality<.6?.625:quality
  return Math.min(2*scale,dpr*scale,Math.sqrt(pixels/(w*h)),limit/Math.max(w,h))
}
