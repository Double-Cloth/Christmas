import { smooth } from '../shared.js'
import { finishMat, range, shot } from './atelier.js'
import { makeCetacean } from './atelierCetacean.js'
import { makeSea, seaMotion } from './atelierSea.js'
import { makeBeacon } from './atelierBeacon.js'
import { makeAurora } from './atelierAurora.js'
import { makeSpray } from './atelierSpray.js'

const reveal=[
  [0,0,.044,0,2.443,.561,.852,31],
  [1.312,.007,.112,.004,1.821,.422,.348,29],
  [2.367,-.134,.31,-.104,1.462,.184,.235,28],
  [3.006,-.062,.289,-.071,1.84,-.193,.171,29],
  [3.739,.016,.23,.069,1.363,-.179,.114,29],
  [4.73,.021,.224,.008,1.683,.422,.926,30],
  [5.49,-.026,.235,.026,1.617,.314,.493,29],
  [6.224,.041,.307,.011,1.783,.18,.315,29],
  [7,0,.298,0,2.09,-.142,.279,30],
]
const leap=[
  [0,0,.298,0,2.09,-.142,.279,30],
  [.687,.063,.234,.061,1.811,-.318,.265,29],
  [1.335,.042,.224,.021,1.79,-.168,.132,28],
  [1.972,-.024,.311,.034,1.869,.157,.145,28],
  [2.72,.008,.412,.02,2.023,.312,.149,29],
  [3.345,.038,.321,.024,1.88,.321,.22,29],
  [4.018,.046,.209,.01,1.873,.338,.416,30],
  [4.755,.008,.376,-.051,2.282,.086,.233,30],
  [5.436,-.042,.544,-.108,2.935,-.03,.113,31],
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
  function view(frame) {
    if(frame.action==='moon')return {...shot(frame.elapsed,frame.state.wasFull?reprise:scene),wide:1.31}
    if(frame.state.fullMoon)return {...shot(5.8,scene),wide:1.31}
    return {...shot(frame.show,reveal),wide:1.31}
  }
  return {primary:'moon',targets,update,onAction,view}
}
