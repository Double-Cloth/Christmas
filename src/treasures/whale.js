import { smooth, v } from '../shared.js'
import { finishMat, range, shot } from './atelier.js'
import { makeCetacean } from './atelierCetacean.js'
import { makeSea, seaMotion } from './atelierSea.js'
import { makeBeacon } from './atelierBeacon.js'
import { makeAurora } from './atelierAurora.js'
import { makeSpray } from './atelierSpray.js'

// 海面与灯塔共用稳定的地平线。鲸背浮出再抬高一点，看清水珠和尾鳍。
const reveal=[
  [0,0,.053,0,2.528,.241,.622,31],
  [1.312,.007,.123,.004,1.942,.205,.388,30],
  [2.367,-.108,.305,-.104,1.74,.087,.266,29],
  [3.124,-.05,.294,-.048,1.836,-.088,.236,29],
  [3.782,.016,.261,.041,1.694,-.103,.229,29],
  [4.78,.025,.257,.018,1.824,.108,.461,30],
  [5.535,-.019,.274,.024,1.946,.142,.532,30],
  [6.255,.021,.303,.011,2.039,.037,.384,30],
  [7,0,.298,0,2.09,-.142,.279,30],
]
const leap=[
  [0,0,.298,0,2.09,-.142,.279,30],
  [.737,.044,.261,.043,1.93,-.197,.231,29],
  [1.371,.035,.231,.02,1.875,-.106,.159,29],
  [2.012,-.016,.338,.029,1.948,.093,.142,29],
  [2.72,.009,.436,.019,2.211,.239,.156,29],
  [3.341,.028,.329,.024,2.041,.269,.226,29],
  [4.012,.028,.247,.012,2.08,.204,.354,30],
  [4.812,-.005,.382,-.049,2.439,.073,.214,30],
  [5.461,-.037,.531,-.107,2.875,-.037,.135,31],
  [5.8,-.032,.523,-.107,2.85,-.065,.131,31],
]

export function makeWhale(ctx) {
  const m={
    gold:finishMat('#edbe74',.248,.712,1),brass:finishMat('#c8934a',.289,.71,1),
    silver:finishMat('#cedff2',.216,.536,1),navy:finishMat('#0b2336',.281,.13,4),
    blue:finishMat('#204783',.212,.078,4),ocean:finishMat('#256d89',.266,.113,4),
    mint:finishMat('#80cec9',.233,.24,4),belly:finishMat('#f2ddbc',.363,.041,5),
    fold:finishMat('#bf9960',.39,.241,1),eye:finishMat('#041128',.158,.413,4),
    sheen:finishMat('#dfebfc',.206,.27),ivory:finishMat('#f6ecd9',.532,.01,5),
    wine:finishMat('#8e2030',.316,.113,4),glass:finishMat('#d1eaee',.167,.127,4,.356),
    rock:finishMat('#304558',.632,.111,2),amber:finishMat('#fec273',.25,.26),
    fire:finishMat('#ffba65',.321,.094),shine:finishMat('#e3f6ff',.182,.511),
    drop:finishMat('#b0e4fe',.16,.21,4),
    waves:['#4a7e9e','#3987a8','#439bc0'].map((d,i)=>finishMat(d,.218,.16,4,.735-.054*i)),
  }
  m.sheen.uniforms.emit.value=.23
  m.shine.uniforms.emit.value=3.08
  m.drop.uniforms.emit.value=1.18
  const whale=makeCetacean(ctx.root,m)
  const platform=makeSea(ctx,m)
  const dial=makeBeacon(ctx,m)
  const aurora=makeAurora(ctx,m,whale,dial)
  const spray=makeSpray(ctx,m,whale,dial)
  const targets=[
    {node:dial.disc,radius:.132,action:'moon',label:'转动月盘，看蓝鲸跃出海面'},
    {node:dial.head,radius:.092,action:'beacon',label:'让灯塔光束绕行一周'},
    {node:whale.spot,radius:.13,action:'mist',label:'轻触鲸背，再喷一次星雾'},
  ]
  function onAction(action,state) {
    if(action==='moon')state.wasFull=!!state.fullMoon
  }
  function update(frame) {
    const {action,state,show,close}=frame
    const sea=seaMotion(frame)
    if(action==='moon'&&close===0)state.fullMoon=sea.t>=5.8
    if(!action&&show<.25)state.fullMoon=false
    const prior=state.wasFull?7.6*(1-smooth(.002,.451,sea.t)):0
    const progress=action==='moon'?Math.max(prior,(sea.t-4.09)/.226):
      state.fullMoon?7.6:0
    const lights=range(7,i=>smooth(i-.372,i+.12,progress)*(1-smooth(.092,.339,close)))
    platform(frame,sea)
    whale.update(frame,lights,sea.level)
    dial.update(frame,sea)
    aurora(frame,sea,progress)
    spray(frame,sea)
  }
  const scene=leap.map(key=>key.slice())
  if(ctx.slot==='red'){
    for(const key of scene.slice(-2)){
      key[2]+=.054
      key[4]+=.272
    }
  }
  const reprise=scene.slice()
  reprise[0]=[0,...scene.at(-1).slice(1)]
  reprise[1]=[.897,.029,.32,.018,2.253,-.143,.203,30]
  function view(frame) {
    if(frame.reduced)return {aim:v(-.026,.481,-.073),radius:2.934,yaw:-.067,pitch:.204,fov:31,wide:1.606}
    if(!frame.state.fullMoon&&frame.action!=='moon')return {...shot(frame.show,reveal),wide:1.31}
    const t=frame.action==='moon'?frame.elapsed:5.8
    const aurora=smooth(3.985,5.484,t)+(frame.state.wasFull?1-smooth(0,1.233,t):0)
    return {...shot(t,frame.state.wasFull?reprise:scene),wide:1.31+(ctx.slot==='red'?.28:.149)*aurora}
  }
  return {primary:'moon',targets,update,onAction,view}
}
