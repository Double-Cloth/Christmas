// 等级同时控制像素、几何和后处理。小屏在最低档仍保留足够的横向像素。
export const levels=[.5,.7,.86,1]

export function initialQuality(device,mode) {
  if(mode==='low')return .5
  return device.hardwareConcurrency<=4||device.deviceMemory<=4?.7:1
}

export function resolution(w,h,dpr,quality,limit) {
  const pixels=quality<.6?520000:quality<.8?1040000:quality<1?2050000:3650000
  const scale=quality<.6?.625:quality
  return Math.min(2*scale,dpr*scale,Math.sqrt(pixels/(w*h)),limit/Math.max(w,h))
}

export function frameBudget() {
  let elapsed=0,headroom=0
  const frames=[]
  function reset(){
    frames.length=0
    elapsed=headroom=0
  }
  function sample(dt,quality,idle){
    if(!(dt>0))return quality
    elapsed+=dt
    frames.push(dt)
    if(elapsed<1.25||frames.length<6)return quality
    // 过滤编译、读回产生的少量长帧。持续过载时一次跨档，恢复只在空闲时逐级进行。
    frames.sort((a,b)=>a-b)
    const count=Math.floor(frames.length*.94)
    let total=0
    for(let i=0;i<count;i++)total+=frames[i]
    const fps=count/total
    frames.length=0
    elapsed=0
    headroom=idle&&fps>55?headroom+1:0
    if(headroom>=9&&quality<1){
      headroom=0
      return levels[levels.indexOf(quality)+1]
    }
    if(fps<24)return .5
    if(fps<34)return quality<=.7?.5:.7
    if(fps<47&&quality>.7)return quality===1?.86:.7
    return quality
  }
  return {sample,reset}
}
