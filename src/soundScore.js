import { closingBeat, delivery, homeBeat, lightUp, playSeconds, settled, untying, wishBeat } from './beats.js'
import { smooth } from './shared.js'
import { goldBeat, parcelBeat } from './cast/blocking.js'
import { rigging } from './cast/hoist.js'
import { hoofOffset, trot } from './cast/riders.js'
import { starBeat } from './cast/star.js'
import { listeningSteps, listeningEnd, listeningBackRate } from './cast/track.js'
import { melody } from './treasures/musicBox.js'
import { railLength, railPoint, trainDistance } from './treasures/train.js'

// 每行依次为秒、音色、力度、左右声像、MIDI 音高、时长。以动作接触点为准，不用独立计时器。
const ordered=rows=>rows.sort((a,b)=>a[0]-b[0])
const pan={green:-.41,ivory:.06,red:.419}

function storySounds() {
  const notes=[
    [3.304,'glass',.56,.08,81],[4.279,'air',.34,.21],[5.395,'snow',.55,-.21],
    [5.465,'tine',.58,-.13,78],[7.499,'powder',.63,-.49],[8.172,'snow',.76,-.4],
    [8.721,'snow',.95,-.24],[9.197,'wood',.45],[9.431,'split',.81,-.13],
    // 种子在画面中央轻弹两次。稍偏左、分量较重的一声是雪兔退跳落地。
    [9.676,'pat',.49,.027],[9.742,'snow',.74,-.39],[9.818,'pat',.29,.074],
    [10.294,'snow',.29,.08],[10.521,'grain',.39,.067],
    [10.783,'split',.71,.062],[10.803,'powder',.56,.062],
    // 先留出子叶舒展的间隙。下层木枝开始撑开后，换成左右交错的针叶摩擦声。
    [11.167,'sprout',.73,.03],[11.936,'grain',.41,-.13],[12.41,'sprout',.61,.17],
    [13.284,'sprout',.57,-.19],[14.52,'grain',.68,-.27],[14.929,'sprout',.59,.24],
    [15.568,'leaf',.47,-.28],[16.32,'leaf',.69,.32],[16.804,'grain',.49,-.23],
    [17.349,'sprout',.63,.25],[17.893,'leaf',.58,-.31],[18.487,'grain',.39,.19],
    // 只在低、中、高枝已经承雪、开始掉粉时各留一簇。最后一簇随树梢停稳自然消退。
    [19.026,'leaf',.42,.26],[19.59,'powder',.53,-.21],[20.334,'sprout',.43,.087],
    [21.07,'powder',.62,.164],[21.814,'leaf',.39,.19],[22.62,'powder',.47,-.089],
    // 双爪先搭住木耳，篮底滑动才有摩擦声。只强调第一跳与松爪前的落雪。
    [23.917,'pat',.5,-.28],[24.12,'grain',.97,-.21],[24.472,'snow',.53,-.16],
    [24.912,'grain',.63,-.1],[25.244,'snow',.41],[25.554,'glass',.54,.13,78],
    // 踏板展开、木榫起升、挂环承重。脚下的雪只在真正落回地面时踩响。
    [26.196,'wood',.39,-.19],[goldBeat.land,'wood',.78,-.14],[goldBeat.land,'powder',.23,-.16],
    [27.1,'grain',.46,-.11],[27.465,'wood',.36,-.06],
    [goldBeat.hook,'hook',.92],[goldBeat.hook+.077,'glass',.71,.13,83],[28.184,'powder',.57,.26],
    [goldBeat.snow,'snow',.83,-.17],[29.102,'pat',.67,-.18],[29.284,'pat',.53,-.18],
    // 换脚时后掌早于身体到达木叉。留出第一步给拍爪，隔步收轻，再过渡到抽绒带。
    [29.566,'leaf',.69,-.29],[29.9,'pat',.26,-.21],[30.247,'leaf',.59,-.14],
    [30.601,'pat',.29,-.08],[30.991,'leaf',.48,-.04],[31.16,'ribbon',.53,-.16],
    [31.628,'ribbon',.71,.08],[32.288,'ribbon',.66,-.06],[32.844,'lace',.56,.2],[33.409,'ribbon',.47,.18],
    [34.124,'leaf',.59,.23],[34.536,'feather',.58,.51],[34.909,'leaf',.37,.31],
    [35.461,'leaf',.69,.27],[36.032,'feather',.43,-.53],
    [36.95,'hook',.75,.28],[37.056,'glass',.53,.28,81],[37.337,'pat',.31,.26],[37.61,'leaf',.67,.18],
    [38.237,'pat',.34,.11],[38.713,'leaf',.49,-.06],[39.157,'pat',.32,-.19],
    [39.35,'crystal',.65,-.25,88],[40.013,'leaf',.48,-.24],[40.86,'leaf',.59,-.17],
    [41.284,'snow',.72,-.13],[41.507,'glass',.53,.11,74],[41.85,'leaf',.34,-.28],
    [42.228,'air',.44,.16],[42.822,'powder',.43,-.1],
    [43.383,'wood',.37,-.13],[43.725,'wood',.47,.18],[44.136,'ribbon',.47,-.14],[44.512,'tine',.65,.24,81],
    // 双爪收绳时让木轴的摩擦声渐强。第四下横杆已经停住，仅有收去余绳的轻响。
    [rigging.enter,'snow',.37,.13],[rigging.board,'wood',.67,.17],[rigging.taut,'lace',.57,-.16],
    [rigging.rise,'grain',.43,-.18],[46.295,'grain',.62,-.21],[46.796,'grain',.49,-.19],
    [47.297,'ribbon',.31,-.14],[(rigging.step+rigging.land)*.5,'leaf',.41,.1],
    [rigging.hook,'hook',.75,.06],[rigging.release,'glass',.4,.02,78],
    // 扶套筒时用绒爪轻触，金属落座只在内肩抵住木芽的瞬间响一次。
    [starBeat.enter,'feather',.43,-.22],[48.386,'leaf',.47,.07],
    [48.781,'pat',.34,.29],[49.165,'pat',.27,.24],[49.589,'pat',.32,.19],[50.259,'pat',.28,.12],
    [50.654,'leaf',.4,.08],[51.018,'leaf',.32,.03],[starBeat.axis,'grain',.39],[starBeat.seat,'latch',.59],
    [lightUp.star,'star',.62,0,86],[lightUp.start,'air',.56,-.13],
    [52.419,'leaf',.41,.09],[53.19,'leaf',.36,-.26],[lightUp.end,'tine',.44,.22,78],
    [55.283,'leaf',.33,.08],[59.973,'breath',.52,.38],
    [61.068,'ribbon',.71,.28],[61.579,'grain',.46,.22],[62.058,'boot',.97,.14],
    [62.289,'boot',.66,.23],[62.421,'jingle',.35,.28,86],
    // 雪兔落稳后退让四小步，留出礼盒着地的低声，再从左侧轻拍盖沿。
    [64.471,'boot',.66,-.12],[64.782,'snow',.59,-.31],[65.541,'boot',.52,-.23],
    [parcelBeat.leave,'leaf',.51,.27],[66.57,'pat',.48,-.4],
    [parcelBeat.catch,'pat',.39,.18],[parcelBeat.stand,'wood',.38,.14],
    [68.16,'ribbon',.46,.12],[69.84,'ribbon',.42,.13],
    [parcelBeat.back,'pat',.33,.16],[70.921,'snow',.53,.3],[71.147,'boot',.59,.26],
    [parcelBeat.land,'leaf',.45,.34],[72.338,'hook',.43,.38],
    [72.754,'breath',.67,.46],[73.063,'snow',.57,.37],[73.317,'jingle',.43,.38,81],
    [74.382,'pat',.73,.27],[74.485,'powder',.5,.28],[74.777,'pat',.52,.31],
  ]
  // 两只对角蹄同时落地。第一枚铃铛从右后方传来，三枚铃的音高和迟滞各不相同。
  for(let i=0;i<37;i++){
    const at=hoofOffset(1,true)+(i+1)*trot*.5
    const near=smooth(53.26,59.209,at)
    const level=(.18+.77*near)*(1-.619*smooth(59.479,60.718,at))
    const x=.792-.517*near
    notes.push([at,'hoof',level*(i%2?.65:.87),x+(i%2?.05:-.049)])
    if(i%2===0||i===33)notes.push([at+.086+.043*(i%3),'jingle',.157+level*.787,x,[86,81,90][i%3]])
  }
  for(let i=0;i<3;i++) {
    const x=[-.397,.099,.41][i]
    notes.push([delivery[i],'ribbon',.7,x*.42],[delivery[i]+.37,'paper',.51,x*.5],
      [settled[i],'parcel',[.89,.96,1][i],x],[settled[i]+.087,'powder',.73,x])
  }
  return ordered(notes)
}
const story=storySounds()
const W=wishBeat
const wish=[
  [.064,'air',.65],[.213,'glass',.39,-.42,81],[.734,'glass',.43,.34,86],
  [W.release,'air',.91,.32],[1.493,'glass',.47,.21,85],[1.933,'glass',.42,-.21,81],
  [2.337,'glass',.37,.11,78],[W.land,'bloom',.79],[W.land+.178,'powder',.6,-.31],
  [3.372,'crystal',.48,.29,74],[W.lift,'air',.76,-.24],
  ...[62,69,74,78,81,85,88].map((key,i)=>[W.join+i*(W.arrive-W.join)/6,'chime',.58+i*.037,Math.sin(i*2.72+.44)*.56,key]),
  [W.chord,'star',1,0,90],
]

function actor({id,variant,box}) {
  if(id==='rabbit')return [
    [.565,'powder',.42,-.22],[1.154,'snow',.85,-.12],[2.063,'snow',.91,.12],
    ...(variant?[[2.096,'powder',.32],[2.363,'wood',.39],[2.802,'powder',.42],[3.056,'snow',.41]]:
      [[2.73,'pat',.78,.17],[2.849,'ribbon',.42,.24]]),
  ]
  if(id==='squirrel')return [
    [.321,'leaf',.48,-.14],[.617,'leaf',.33],[1.175,'leaf',.57,.08],
    [1.46,'glass',.76,.18,81],[2.213,'ribbon',.28,.12],[3.052,'leaf',.39],[3.585,'leaf',.68,-.27],
  ]
  if(id==='robin')return [
    [.19,'feather',.66,.21],[.638,'feather',.62,-.13],[1.438,'feather',.38,-.53],
    [2.722,'feather',.4,.54],[3.407,'feather',.69,.17],
    // 鸣声在起音 48 毫秒后滑到高点，正好赶上上下喙张到最开。
    [4.064,'bird',.85,.12,95],[4.091,'leaf',.28,.15],[4.32,'bird',.78,.14,98],
  ]
  if(id==='deer')return [
    [.344,'jingle',.43,.21,81],[1.141,'hoof',.9,-.19],[1.688,'hoof',.72,-.19],
    [1.934,'breath',.74,.24],
    ...(variant?[[2.825,'jingle',.42,.21,81],[3.207,'jingle',.33,.23,86]]:[
      [2.815,'powder',.59,.26],[2.825,'jingle',.78,.21,81],[2.98,'jingle',.67,.23,86],
      [3.207,'jingle',.61,.23,90],[3.447,'jingle',.39,.23,86],
    ]),
  ]
  if(variant===0)return [
    [.733,'ribbon',.63,.05],[1.242,'jingle',.47,-.19,86],[2.153,'ribbon',.45,-.32],
    [3.566,'ribbon',.38,-.25],[4.716,'pat',.47],[4.819,'jingle',.39,.08,81],
  ]
  if(variant===1)return [
    [.629,'ribbon',.56],[1.482,'breath',.81],[1.824,'powder',.55,.13],
    [2.74,'chime',.65,-.17,81],[3.408,'chime',.53,.13,86],[4.177,'air',.37],
  ]
  return box?[[1.184,'boot',.79],[2.74,'knock',.86,pan[box]],[3.17,'knock',.72,pan[box]]]:
    [[1.221,'ribbon',.57],[2.673,'chime',.61,.13,86],[3.614,'air',.41]]
}

// 三种盒高使压雪最低点略有差别。相机还须先横移让出合影站位。
const press={green:.072,ivory:.075,red:.064}
const portraitPress={green:.191,ivory:.191,red:.151}
const listenSteps={green:[2.987,3.721,4.224],ivory:[3.191,3.952],red:[3.142,3.893]}
const unbox=[
  [.291,'grain',.51],[.637,'ribbon',.69,-.14],
  [.99,'ribbon',.64,.19],[1.34,'paper',.48,-.09],[1.467,'hook',.44,.15],
  [1.538,'latch',.56],[1.834,'paper',.82],[2.121,'grain',.37],[2.375,'wood',.48],
]
// 起点沿用动作秒，电机滑音与包络需要真实播放时长。
const motor=(start,end,gain,pan,key)=>[start,'motor',gain,pan,key,playSeconds('gift',end-start)]
const display={
  camera:[[.027,'paper',.69,-.19],[.212,'paper',.53,.19],motor(1.3,1.83,.52,.1,67),
    [1.83,'latch',.54],motor(1.95,2.54,.56,.08,72),motor(2.49,4.073,.27,-.12,57),
    [2.54,'latch',.48],[2.731,'latch',.7],motor(4.13,5.03,.36,.03,79),[5.03,'hook',.46]],
  cleats:[[.057,'paper',.72,-.19],[.342,'paper',.66,.19],[1.195,'wood',.54,-.25],
    [1.429,'wood',.5,.26],[2.864,'latch',.47,-.23],[3.133,'lace',.78,-.24],
    [3.556,'lace',.63,.23],[4.198,'lace',.66,-.23],[4.788,'lace',.68,.24],
    [5.157,'lace',.62,-.24],[5.447,'lace',.61,.24],[5.811,'grass',.77,.18],
    [6.194,'net',.38],[6.62,'wood',.45,.34],[7.241,'grass',.45,-.19],[7.423,'grass',.61,.19]],
  train:[[.084,'ribbon',.62],motor(.319,1.019,.35,-.18,58),[1.41,'latch',.61,.25],
    [1.55,'latch',.56,-.25],[1.941,'snow',.32,-.33],[2.762,'wood',.57,-.26],
    [2.982,'rail',.43,-.33],[3.11,'rail',.59,-.26],[3.25,'rail',.51,-.1],
    [3.37,'steam',.58,-.13],[3.451,'rail',.62],[3.542,'ratchet',.54,.19],
    [3.843,'ratchet',.47,.21],[3.85,'steam',.48],[4.163,'rail',.42,.13],[4.772,'wood',.49,.13]],
  musicBox:[[.084,'ribbon',.52],[.586,'ratchet',.43,-.18],[.857,'ratchet',.49,.194],
    [1.148,'latch',.56],[1.689,'motor',.37,.06,55,1.26],[2.953,'latch',.32,.17],
    [4.824,'wood',.54,.23],[5.547,'glass',.39,.19,86],[5.731,'tine',.71,-.12,78],
    [5.98,'latch',.28,-.16],[6.633,'wood',.32,.21]],
  letter:[[.089,'paper',.43],[.479,'latch',.49],[.775,'paper',.68,-.22],
    [1.369,'paper',.74,.14],[2.123,'fold',.87],[2.802,'fold',.66,-.28],
    [3.174,'fold',.59,.31],[3.643,'fold',.69,-.05],[4.079,'fold',.67,.07],
    [4.645,'fold',.56,.22],[5.097,'fold',.45,-.23],[5.322,'jingle',.51,-.06,90],
    [5.661,'snow',.45],[6.104,'snow',.38],[6.503,'snow',.31]],
  whale:[[.12,'latch',.45],[.843,'wave',.77,-.27],[2.717,'glass',.41,.25,81],
    [3.864,'splash',.58,-.28],[4.613,'wave',.56,.16],[5.031,'wood',.3,-.19],[5.389,'jet',.8,-.03],
    [6.332,'chime',.57,.19,86]],
}
const boxes=Object.fromEntries(Object.entries(display).map(([id,rows])=>[
  id,[...unbox,...rows.map(([at,...cue])=>[at+untying,...cue])],
]))

// 同一对车轮越过枕木接缝才发声。由位置反求音点，调速、刹停与轮轨声不会错位。
const journeys=new Map()
function engine({pause=false,fast=false}) {
  const key=Number(pause)+2*Number(fast)
  if(journeys.has(key))return journeys.get(key)
  const cues=[
    [.115,'whistle',.93,.19],[.265,'steam',.69,.26],[2.37,'steam',.56,-.21],
    [4.049,'steam',.54,.29],[5.955,'steam',.5,-.22],[6.821,'steam',.63,.17],
    [6.945,'latch',.7,.08],[7.121,'wood',.58],[7.339,'snow',.54],[7.501,'snow',.39],
  ]
  if(pause)cues.push([.876,'latch',.51],[1.122,'ratchet',.5])
  const distance=elapsed=>trainDistance({show:7,action:'engine',elapsed,state:{pause,fast}})
  const origin=distance(0)
  for(let i=0;i<36;i++){
    const target=origin+(i+.58)*railLength/18
    let a=.15,b=6.92
    for(let j=0;j<17;j++){
      const t=(a+b)*.5
      if(distance(t)<target)a=t
      else b=t
    }
    const p=railPoint(target)
    const level=(i%2?.55:.72)*(p.z<0?.75:1)*(.589+.411*smooth(.15,.92,b)*(1-smooth(6.21,6.92,b)))
    cues.push([b,'rail',level,p.x*1.32,i%2?69:64])
  }
  journeys.set(key,ordered(cues))
  return cues
}

const actions={
  shutter:[[.19,'latch',.51,.213],motor(.588,2.064,.55,.18,62),[.6,'shutter',1,.07],
    [.66,'paper',.28,.12],[1.034,'paper',.54,.12],[1.951,'latch',.48,.02],[2.225,'paper',.43,.07]],
  flip:[[.083,'paper',.65],[.518,'fold',.53]],
  previous:[[.079,'paper',.71,-.22],[.447,'paper',.53,.21]],
  key:[[.059,'ratchet',.78],[.243,'ratchet',.61]],
  lever:[[.083,'latch',.54],[.294,'latch',.76]],
  station:[[.068,'hook',.58],[.201,'tine',.56,.03,81]],
  pine:[[.069,'leaf',.65],[.187,'powder',.88],[.623,'snow',.38]],
  // 旋钮拧两次，八齿棘轮每次越过两齿。只在铜舌真正回落时给一声短响。
  wind:[[.111,'tooth',.54,-.1],[.208,'tooth',.74,-.1],[.362,'tooth',.59,-.1],[.446,'tooth',.68,-.1],
    ...melody.map(([at,key],i)=>[at,'tine',i%3?.876:1,(key-78)*.018,key])],
  dome:[[.043,'glass',.56,.13,81],[.225,'powder',.6],[1.239,'powder',.32,-.14]],
  figures:[[.189,'wood',.54],[.629,'tine',.44,-.16,74],[1.051,'tine',.53,.16,78]],
  lamp:[[.059,'latch',.44],[.191,'tine',.4,0,81]],
  door:[[.281,'knock',.98],[.587,'knock',.86],[.692,'fold',.72],[1.021,'grain',.54],
    [1.419,'wood',.51,-.18],[1.706,'paper',.52,.17],[2.051,'grain',.32,.16],
    [2.341,'ember',.75],[2.833,'ember',.51],[3.331,'ember',.66],[4.539,'ember',.71],
    [4.656,'ember',.6],[5.979,'ember',.67],[6.192,'ember',.55]],
  cups:[[.106,'glass',.51,-.12,76],[.31,'glass',.4,.14,81],[.547,'steam',.37],[1.782,'ember',.66]],
  moon:[[.089,'ratchet',.58,.196],[.155,'wave',.7,-.17],[.853,'splash',.48,-.233],
    [1.139,'whale',.95,-.13],[1.663,'splash',.55,.093],[2.156,'splash',.73,-.276],
    [2.436,'wave',.73,.179],[3.258,'splash',1,.314],[3.812,'splash',.56,-.153],
    [4.09,'chime',.61,-.25,74],[4.768,'chime',.59,.08,81],[5.445,'chime',.55,.31,86]],
  beacon:[[.133,'latch',.51,.19],[.793,'wave',.62,-.17],[2.139,'chime',.56,.28,81]],
  mist:[[.011,'jet',.78],[.919,'chime',.54,.19,86]],
}
function shooting(side,speed) {
  // 两位观众始终守在自己的边线，落雪的左右声像不随射门脚交换。回看整段用同一倍数。
  return [[.437,'grass',.83,-.23*side],[.887,'lace',.46,.19*side],[1.04,'kick',.99,.067*side],
    [1.95,'net',1,-.24*side],[2.134,'net',.4,-.22*side],[2.417,'jingle',.36,0,86],
    [2.484,'snow',.48,-.36],[2.618,'snow',.4,.36],[2.658,'grass',.27,-.26*side],
    [3.54,'grass',.54,.12*side]]
    .map(([at,...cue])=>[at*speed,...cue])
}

function fold({before,id,slot}) {
  const full=before>=untying
  const end=closingBeat(before)
  const shut=full?1.779:Math.max(.121,end*.319)
  const rows=[]
  if(full)rows.push([.086,id==='letter'?'paper':id==='whale'?'wave':'ribbon',.62],
    [.579,id==='letter'?'fold':'motor',.49,0,59,.48],[1.157,'paper',.43])
  if(before>1.54)rows.push([shut,'latch',.57])
  if(before>.66)rows.push([end*.81,'ribbon',.47])
  rows.push([end*.94,'snow',.42])
  if(id==='musicBox'&&slot==='green'){
    const shown=Math.min(before-untying,listeningEnd)
    for(const [leave] of listeningSteps){
      const at=(shown-leave)/listeningBackRate
      if(at>.071)rows.push([at,'pat',.22,-.27])
    }
  }
  return ordered(rows)
}
function ending({order,map}) {
  const b=homeBeat
  const motif={camera:'latch',cleats:'grass',train:'rail',musicBox:'tine',letter:'fold',whale:'wave'}
  const cues=[]
  for(const [i,slot] of order.entries()){
    const at=b.marks[i]+.133
    const x=pan[slot]
    cues.push([at,motif[map[slot]],.41,x,74+i*2],[at+.109,'chime',.415,x,[74,78,81][i]])
  }
  for(let i=0;i<7;i++)cues.push([b.steps+.225+i*.227,'snow',.353-.024*i,pan[order[i%3]]*.61])
  cues.push([b.lift-.098,'chime',.61,0,86],[b.lift+.216,'air',.52],
    [b.glass,'glass',.36,-.132,81],[b.arrive,'tine',.55,.108,78],
    [b.latch,'latch',.31,.13],[b.latch+.123,'hinge',.62,.104],
    [b.open-.29,'ember',.5],[b.open+.224,'ember',.47],[b.reply-.246,'ember',.36],
    [b.reply+.57,'ember',.53],[b.reply+.674,'ember',.28],
    [b.lit-.368,'piano',.61,-.219,50],[b.lit-.274,'piano',.56,.21,57],[b.lit-.134,'tine',.57,0,74])
  return ordered(cues)
}

export function feedbackEvent({key,n,type}) {
  if(key==='house'||key===0)return [[0,'glass',.45,.34,81],[.39,'tine',.55,-.037,74]]
  if(String(key).startsWith('snow:'))return [[0,'leaf',.65],[.04,'powder',.74],[.672,'snow',.38]]
  if(type==='bow')return [[0,'ribbon',.59],[.31,'ribbon',.32,.19]]
  const pitch=[81,78,76,83,74,86][n%6]??81
  return [[0,type==='ice'?'crystal':'glass',.64,Math.sin(n*2.304)*.22,pitch]]
}

function opening({id,slot='green'},reduced){
  const rows=boxes[id]
  if(reduced){
    const accents=id==='musicBox'||id==='train'
      ?rows.filter(([t,voice])=>t>untying&&['glass','wood','tine'].includes(voice)):[rows.at(-1)]
    return [[.768,'ribbon',.51],[2.187,'paper',.57],...accents]
  }
  const at=(id==='camera'?portraitPress:press)[slot]
  const cues=[[at,'snow',.54],...rows]
  if(id==='musicBox'){
    const [leave,...land]=listenSteps[slot]
    cues.push([leave+untying,'leaf',.28,.18])
    for(const time of land)cues.push([time+untying,'snow',.34,.2])
    if(slot==='green')for(const [,at] of listeningSteps)cues.push([at+untying,'pat',.29,-.28])
  }
  return ordered(cues)
}

// 减少动态时沿用机构自己的虚拟秒，省去密集的小声部，避免多声同时挤在同一帧。
export function soundCues(s) {
  if(s.mode==='story')return story
  if(s.mode==='wish')return wish
  if(s.mode==='ending')return ending(s.round)
  if(s.mode==='character')return actor(s.action)
  const g=s.gift
  if(s.mode==='closing')return s.reduced?fold(g).filter(([,voice])=>voice==='latch'||voice==='snow'):fold(g)
  if(s.mode!=='gift')return []
  if(!g.action)return opening(g,s.reduced)
  const a=g.action
  let rows
  if(a==='engine')rows=engine(g.state)
  else if(['kick','right','left','replay'].includes(a)){
    rows=shooting(a==='replay'?g.state.foot??1:a==='left'?-1:1,a==='replay'?2:1)
  }else rows=actions[a]??[]
  if(!s.reduced)return rows
  if(a==='wind')return rows.filter(([,voice],i)=>voice==='tine'||i===1||i===3)
  if(a==='shutter')return rows.filter(([at,voice])=>voice==='shutter'||at===1.034||at===1.951)
  if(a==='door')return rows.filter(([at,voice])=>voice==='knock'||voice==='fold'||voice==='paper'||at===2.341)
  if(a==='engine'){
    let joint=0
    return rows.filter(([,voice])=>voice==='rail'?joint++%4===0:['whistle','latch','wood'].includes(voice))
  }
  if(g.id==='cleats')return rows.filter(([at,voice],i)=>
    voice==='kick'||voice==='snow'||voice==='net'&&at===1.95*(a==='replay'?2:1)||i===rows.length-1)
  return rows.filter(([at],i)=>!i||at-rows[i-1][0]>.449).slice(0,5)
}
