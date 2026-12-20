import { mix, smooth, v } from '../shared.js'
import { bench } from './heritage.js'
import { correspondence } from './heritagePost.js'
import { cottage } from './heritageHome.js'

// 动作时钟与场景时钟分离，停留读信多久都不改变展开的信页或阅读视角。
export function letterPose(frame) {
  const {action,elapsed=0,close=0,state={}}=frame
  const show=Math.max(0,frame.show)
  const age=action==='door'?elapsed:state.knocked||action==='cups'?6.6:0
  const signal=Math.min(age,2.483)*(1-smooth(.0,.307,close))
  const t=Math.min(7.2,show)*(1-smooth(.292,1,close))
  const crack=.096*smooth(.629,.933,signal)
  const open=crack+.904*smooth(.924,1.739,signal)
  const blend=action==='cups'?smooth(0,.87,elapsed)*(1-smooth(1.44,2.861,elapsed)):0
  return {show,age,t,signal,open,blend}
}

export function makeLetter({root}) {
  const b=bench(root)
  const post=correspondence(root,b)
  const house=cottage(post.book,b)
  b.ready()
  function update(frame) {
    const {show,t,signal,open,blend}=letterPose(frame)
    post.set(t,signal)
    const {reduced,hover}=frame
    house.animate(t,signal,reduced?7.2:show,open,blend,reduced,hover)
  }
  function view(frame) {
    const {show,age}=letterPose(frame)
    // 减少动态时同时留出屋顶和落款，不在敲门的一帧里从门环跳到信纸。
    if(frame.reduced)return {aim:v(0,.073,.18),radius:2.973,yaw:0,pitch:.216,fov:33,focus:2.59}
    const seal=1-smooth(.501,2.154,show)
    const pull=smooth(1.04,2.08,show)*(1-smooth(2.13,3.43,show))
    const build=smooth(2.27,3.69,show)*(1-smooth(4.64,6.96,show))
    const dock=smooth(4.78,7.1,show)
    const read=smooth(.627,2.42,age)
    return {
      aim:v((-.038*pull+.068*dock)*(1-read),.249-.091*seal+.138*pull+.064*build-.228*read,
        .096+.108*pull+.046*seal+.125*read),
      radius:(2.867-.869*seal-.482*pull-.619*build)*(1-.05*read),
      yaw:(.186+.123*pull-.338*build-.117*dock)*(1-read),
      pitch:mix(.291+.487*seal+.095*build,.16,read),fov:33,
      focus:mix(2.717-.786*seal-.296*pull-.392*build,2.476,read),
    }
  }
  return {
    update,view,primary:'door',paper:post.paper,paperSize:post.paperSize,
    targets:[
      {node:house.strike,radius:.071,action:'door',label:'敲两下黄铜门环'},
      {node:house.cups,radius:.062,action:'cups',label:'让两杯热茶的水汽相遇'},
    ],
    onOpen(state){state.knocked=false},
    onAction(action,state){if(action==='door'||action==='cups')state.knocked=true},
    enabled(action,frame) {
      return action==='door'?!frame.state?.knocked:action==='cups'&&letterPose(frame).age>=1.739
    },
  }
}
