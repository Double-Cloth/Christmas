import { color, smooth, TAU, v } from '../shared.js'
import { EAR, EYE, FUR, HIDE, hinge, LIGHT, METAL, POWDER, WOOL, workshop } from './sculpt.js'
import { hornRest, talon } from './perch.js'

const sides=[-1,1], umber='#593222', chestnut='#92512e', brass='#dbad68'
const cloak='#873027', cream='#e7d0a4', scarlet='#862537'

function bell(s,parent,a) {
  const nod=s.joint(parent,.238*Math.sin(a),-.033,.251*Math.cos(a))
  nod.rotation.y=a
  s.band(nod,brass,METAL,.019,.004,[0,-.012,.011],{rot:[0,1.571,0],sides:13})
  s.loft(nod,brass,METAL,[
    [-.119,.008,.008],[-.113,.042,.041],[-.109,.051,.05],
    [-.102,.049,.05],[-.077,.039,.039],[-.049,.032,.032],
    [-.039,.027,.027],[-.033,.018,.018],[-.031,.006,.006],
  ],{sides:19,plume:.011})
  s.lens(nod,'#7a4828',METAL,[0,-.114,0],[.019,.015,.018],{sides:10})
  s.band(nod,'#f2c780',METAL,.047,.0041,[0,-.101,0],{rot:[Math.PI*.5,0,0],sides:23})
  return nod
}

function crown(s,head,side,flakes) {
  const tip=color('#f4d6a1')
  const horn=(name,rows,perch=false)=>{
    const points=rows.map(([x,y,z,r])=>[x*side,y,z,r])
    const [x,y,z,r]=points.at(-1)
    if(!perch){
      // 末段先渐密再收圆。若长角干直接连到极短的末圈，曲线切向会在尖端反转。
      const previous=points.at(-2),d=v(x,y,z).sub(v(...previous)),length=d.length()
      d.normalize()
      points.pop()
      for(const amount of [-2.47,-1.19,-.409,.134,.584,.896,1]){
        if(-amount*r>length*.743)continue
        const width=amount<0?r-amount*r/length*(previous[3]-r):r*Math.sqrt(1.0001-amount**2)
        points.push([x+amount*r*d.x,y+amount*r*d.y,z+amount*r*d.z,width])
      }
    }
    s.string(head,name,FUR,points,{
      sides:perch?18:14,rings:perch?(rows.length-1)*4:(points.length-1)*3,
      plume:perch?0:.029,folds:7,
      tint(c,p,u,t){
        c.lerp(tip,.563*smooth(.218,.98,t))
        c.multiplyScalar(.717+.321*t+.052*Math.sin(TAU*u*5+t*3))
      },
    })
    if(perch)s.lens(head,'#d5b58a',FUR,[x,y,z],[r*1.03,r*1.04,r*1.02],{sides:11})
  }
  const tilt=side<0?-.016:.011
  horn('#a7734d',[
    [.083,.08,-.051,.038],[.098,.145,-.056,.056],[.119,.206,-.084,.047],
    [.172,.251,-.125,.041],[.244,.329,-.165,.039],[.321,.404,-.177,.031],
    [.351,.498,-.132,.024],[.35,.562+tilt*.52,-.077,.018],[.354-tilt,.613+tilt,-.033,.012],
  ])
  horn('#ac744d',[
    [.167,.248,-.125,.022],[.193,.278,-.114,.033],[.2,.332,-.092,.026],
    [.178,.398,-.047,.02],[.165+.53*tilt,.451+tilt,.014,.012],
  ])
  horn('#b98a5a',[
    [.286,.371,-.174,.022],[.299,.404,-.176,.027],[.289,.455,-.157,.022],
    [.263,.53,-.139,.018],[.263+tilt,.581-tilt,-.102,.011],
  ])
  if(side<0)horn('#bb8a58',[
    [.334,.443,-.158,.021],[.369,.47,-.15,.028],[.438,.489,-.156,.024],
    [.499,.508,-.178,.02],[.532,.538,-.18,.016],[.55,.575,-.164,.011],
  ])
  else {
    const {x,y,z}=hornRest,r=talon.radius
    // 最外侧的角叉保留平缓的承托面和实测半径，知更鸟的爪尖避开内侧角枝。
    horn('#bb8a58',[[.339,.451,-.157,.027],[x-.109,y-r-.003,-.147,.024],
      ...[-.081,-.064,-.041,0,.041,.064,.081].map(d=>[x+d,y-r,z,r]),
      [x+.108,y-.019,z-.002,.021],[x+.13,y-.004,z-.006,.017],
      [x+.144,y+.021,z-.005,.014],[x+.15,y+.047,z+.001,.01]],true)
  }
  horn('#97643e',[
    [.116,.181,-.076,.027],[.121,.216,-.042,.033],[.124,.233,.003,.024],
    [.151,.254,.055,.017],[.147,.302+tilt*.68,.096,.011],
  ])
  // 薄雪压住角叉朝上的斜面，轻摇时只收矮积雪，避免沿着颅骨缩放而脱离角面。
  const ice=(x,y,z,r)=>[x*side,y-.37,z,r]
  s.string(flakes,'#dbe6ef',POWDER,[
    ice(.177,.282,-.129,.003),ice(.198,.333,-.146,.021),
    ice(.235,.368,-.164,.023),ice(.277,.407,-.172,.016),ice(.32,.424,-.166,.002),
  ],{sides:11,plume:.077})
  for(const [x,y,z,r] of [[.202,.344,-.14,.016],[.22,.359,-.147,.018],[.248,.382,-.165,.017],[.291,.415,-.164,.014]]){
    s.lens(flakes,'#ecf3fb',POWDER,[x*side,y-.37,z],[r,r*.849,r*.97],{sides:9,rings:6,detail:true})
  }
}

// 耳根厚、外缘圆，耳窝沿弧面向内压出，薄耳尖在逆光下略透暖色。
function pinna(s,head,side){
  const ear=s.joint(head,.122*side,.084,-.066)
  const hollow=(u,t)=>smooth(.094,.254,t)*(1-smooth(.474,.764,t))*smooth(.228,.968,Math.cos(u*TAU))
  const lining=color('#f3a386'),edge=color('#efd2a3')
  s.string(ear,chestnut,EAR,[
    [side*-.026,-.008,.003,.019,.016],[side*.012,.004,.006,.037,.027],
    [side*.074,.031,-.008,.061,.041],[side*.132,.063,-.04,.055,.03],
    [side*.188,.096,-.068,.032,.017],[side*.213,.116,-.073,.014,.009],
    [side*.222,.121,-.072,.0002,.0002],
  ],{
    side:v(0,-side,0),sides:26,rings:23,
    relief(p,u,t){
      const cup=hollow(u,t)
      p.z-=.029*cup
      p.y-=.0035*cup
      return p
    },
    tint(c,p,u,t){
      const cup=hollow(u,t)
      c.lerp(edge,.39*smooth(.46,.976,t)+.38*cup)
      c.lerp(lining,smooth(.21,.84,cup)).multiplyScalar(.923+.12*t-.183*cup)
    },
  })
  return ear
}

// 额骨、鼻梁和下颌共用一组闭合截面，毛色从耳根绕过眼窝，在颊下渐变到乳白。
function muzzle(s,head) {
  const cream=color('#f5d4a4'),honey=color('#d1935b'),umber=color('#71381e')
  const brow=(x,y)=>Math.exp(-(((Math.abs(x)-.104)/.052)**2+((y-.077)/.026)**2))
  const orbit=(x,y)=>Math.exp(-(((Math.abs(x)-.126)/.042)**2+((y-.03)/.033)**2))
  const corner=(x,z)=>.011*smooth(.046,.094,Math.abs(x))*smooth(.185,.249,z)
  s.loft(head,chestnut,FUR,[
    [-.178,.013,.024,.191],[-.167,.068,.139,.192],[-.151,.092,.19,.173],
    [-.133,.107,.211,.166],[-.103,.118,.225,.151],[-.073,.138,.229,.122],
    [-.034,.155,.218,.066],[.029,.168,.185,.022],[.086,.149,.138,-.002],
    [.127,.123,.107,-.018],[.154,.082,.076,-.03],[.171,.021,.028,-.032],
  ],{
    sides:44,rings:44,caps:true,focus:.164,
    relief(p){
      const front=smooth(.041,.122,p.z)
      const cheek=Math.exp(-(((Math.abs(p.x)-.124)/.064)**2+((p.y+.044)/.05)**2))
      p.z+=front*(.013*brow(p.x,p.y)-.003*orbit(p.x,p.y))
      p.x*=1+front*(.051*cheek+.135*smooth(.258,.32,p.z)*(1-smooth(-.08,-.013,p.y))*smooth(-.127,-.089,p.y))
      p.y+=corner(p.x,p.z)*Math.exp(-(((p.y+.133)/.028)**2))
      return p
    },
    tint(c,p){
      const {x,y,z}=p
      const stripe=1-smooth(-.068,.005,y+.048*smooth(.09,.196,z))
      const waterline=1-smooth(-.137,-.119,y)
      c.lerp(umber,.43*smooth(.034,.138,z)*orbit(x,y))
      c.lerp(honey,.336*brow(x,y)*smooth(.026,.145,z))
      c.lerp(cream,.907*stripe*smooth(-.143,-.007,z))
      c.lerp(honey,.789*smooth(.209,.309,z)*(1-.58*waterline))
      c.lerp(cream,.52*waterline*smooth(.067,.264,z))
    },
  })
  // 让唇线贴着口鼻的同一圈截面，嘴角与两颊一起抬起。
  const smile=[]
  for(let i=-8;i<=8;i++){
    const u=i*TAU/44,a=u-.164*Math.sin(u)
    const x=.107*Math.sin(a),z=.166+.211*Math.cos(a)
    smile.push([x,-.133+corner(x,z),z,.00231*(1-.817*smooth(5,8,Math.abs(i)))])
  }
  s.string(head,'#542613',HIDE,smile,{sides:7,rings:32,detail:true})
}

function noseTip(s,head) {
  const nose=s.joint(head,0,-.072,.35)
  const dimple=(x,y)=>Math.exp(-(((Math.abs(x)-.053)/.014)**2+((y+.013)/.009)**2))
  const black=color('#120d12')
  s.loft(nose,'#2e2023',EYE,[
    [-.056,.018,.021],[-.037,.069,.041],[-.015,.092,.051],
    [.013,.086,.049],[.033,.057,.032],[.042,.016,.02],
  ],{
    sides:42,rings:23,caps:true,focus:.216,
    relief(p){
      p.z-=.008*dimple(p.x,p.y)*smooth(.011,.031,p.z)
      return p
    },
    tint(c,p){
      c.lerp(black,.956*smooth(.13,.814,dimple(p.x,p.y)))
      c.multiplyScalar(.692+.352*smooth(-.032,.025,p.y))
    },
  })
  return nose
}

function headModel(s,neck) {
  const head=s.joint(neck,0,.424,.223)
  const ears=[],eyes=[]
  muzzle(s,head)
  for(const side of sides){
    ears.push(pinna(s,head,side))
    const eye=s.eye(head,side,.122,.031,.139,.831,.049,.051,'#925431')
    s.lens(eye,'#7e452c',FUR,[0,.001,-.027],[.042,.041,.021],{sides:19})
    s.lens(eye,'#653116',EYE,[0,0,-.006],[.039,.041,.024],{sides:21})
    s.lens(eye,'#161013',EYE,[-side*.002,.001,.004],[.031,.033,.0165],{sides:18})
    s.lens(eye,'#fff6d9',LIGHT,[-.011,.013,.019],[.007,.007,.004],{sides:10})
    s.lens(eye,'#fbd79e',LIGHT,[.012,-.008,.018],[.0027,.0027,.0018],{sides:8,detail:true})
    eyes.push(eye)
    s.string(head,umber,FUR,[
      [.063*side,.089,.125,.001],[.089*side,.096,.111,.007],
      [.125*side,.092,.075,.006],[.145*side,.077,.043,.001],
    ],{sides:9,detail:true})
  }
  const nose=noseTip(s,head)
  const hornSnow=s.joint(head,0,.37,0)
  for(const side of sides)crown(s,head,side,hornSnow)
  s.volume(head,.174,0,-.004,.049)
  s.target(head,.222,0,-.017,.089)
  s.target(nose,.097)
  s.target(head,.235,0,.31,-.074)
  return {head,ears,eyes,nose,hornSnow}
}

function harness(s,body) {
  const saddle=s.joint(body,0,.244,-.067)
  s.loft(saddle,scarlet,WOOL,[
    [-.089,.261,.319],[-.062,.263,.322],[-.047,.239,.3],[.016,.146,.241],
  ],{sides:31})
  for(const side of sides) {
    s.plane(saddle,scarlet,WOOL,18,10,(u,t)=>{
      const a=.12+t*1.277, z=(u-.5)*.684
      const m=1.043+.052*Math.cos(z*6.17)
      return v(side*m*.286*Math.sin(a),-.276+m*.317*Math.cos(a)-t*t*.153,z)
    },{tint:(c,p,u,t)=>c.multiplyScalar(.8+.23*u)})
  }
  for(const side of sides) {
    s.stitch(saddle,brass,METAL,.006,[
      [side*.157,-.022,-.327],[side*.235,-.124,-.327],[side*.277,-.258,-.327],
      [side*.297,-.338,-.306],[side*.308,-.347,-.156],[side*.313,-.35,0],[side*.303,-.341,.252],
      [side*.29,-.289,.327],[side*.239,-.121,.327],[side*.184,-.043,.327],
    ],{sides:7,rings:27,detail:true})
  }
  s.loft(saddle,'#67341f',HIDE,[
    [-.021,.225,.299],[-.002,.253,.273],[.039,.211,.243],[.049,.18,.215],
  ],{sides:23})
  for(const side of sides)s.lens(saddle,umber,HIDE,[0,.032,side*.211],[.216,.074,.072],{sides:19})
  return saddle
}

function leg(s,body,side,fore) {
  const limb=hinge(s,body,[side*(fore?.144:.137),fore?.066:.022,fore?.326:-.354],fore?.439:.411,fore?.383:.397)
  const w=fore?.109:.138, h=fore?.447:.423
  const tint=(c,p,u,t)=>c.lerp(color(umber),smooth(.32,.1,t)*.72)
  s.loft(limb.upper,chestnut,FUR,[
    [-h-.018,.021,.026],[-h+.016,.064,.065],[-h*.826,.068,.088],
    [-h*.638,w*.82,w*1.05],[.005-h*.284,w,w*1.18],[.016,w*1.02,w*1.21],[.092,w*.883,w],[.148,.012,.016],
  ],{sides:18,tint})
  s.loft(limb.lower,'#76412b',FUR,[
    [-.396,.024,.027],[-.362,.043,.044],[-.309,.049,.051],[-.26,.045,.042],
    [-.111,.059,.063],[-.024,.063,.067],[.029,.056,.057],[.051,.02,.02],
  ],{sides:15,tint:(c,p,u,t)=>c.lerp(color('#d5ae84'),1-smooth(.15,.265,t))})
  const hoof=s.joint(limb.end,0,-.076,.026)
  s.string(limb.end,umber,FUR,[[0,.04,0,.042],[0,-.007,-.003,.048],[0,-.059,.016,.043],[0,-.094,.031,.035]],
    {sides:13})
  for(const toe of sides) {
    s.loft(hoof,'#2e1c1b',HIDE,[
      [-.067,.021,.071,.021],[-.062,.033,.086,.019],[-.035,.031,.079,.014],
      [-.003,.027,.061,.002],[.012,.016,.042,.001],
    ],{pos:[toe*.029,0,0],sides:14,rot:[0,toe*.083,.04*toe]})
  }
  return {...limb,side,fore,hoof}
}

export function makeDeer(parent) {
  const s=workshop(parent,'deer')
  const body=s.joint(s.base,0,.936,0)
  const light=color('#dab27e')
  s.string(body,chestnut,FUR,[
    [0,.047,-.61,.012,.014],[0,.011,-.555,.141,.165],[0,-.011,-.383,.244,.256],
    [0,-.031,-.197,.259,.281],[0,-.034,.058,.251,.293],[0,-.022,.266,.238,.289],
    [0,.01,.411,.213,.254],[0,.025,.526,.137,.184],[0,.034,.573,.031,.034],
  ],{sides:41,rings:32,plume:.017,tint:(c,p,u,t)=>{
    c.lerp(light,smooth(-.071,-.253,p.y)*.829)
    c.multiplyScalar(.821+.184*Math.sin(t*Math.PI))
  }})
  const tail=s.joint(body,0,.133,-.479)
  s.string(tail,cream,FUR,[[0,0,0,.029],[0,.016,-.081,.076],[0,-.027,-.149,.058],[0,-.076,-.167,.003]],
    {sides:15,plume:.128})
  const neck=s.joint(body,0,.107,.342)
  s.string(neck,'#ab7043',FUR,[
    [0,-.16,-.025,.153,.162],[0,-.046,.052,.22,.227],[0,.085,.091,.231,.241],
    [0,.188,.121,.197,.204],[0,.294,.166,.149,.164],[0,.39,.202,.122,.125],[0,.456,.237,.083,.072],
  ],{sides:32,plume:.047,tint:(c,p,u,t)=>c.lerp(light,smooth(.152,.314,p.z)*.8)})
  for(let j=0;j<13;j++) {
    const x=(j-6)*.026
    const z=.271-.057*Math.abs(j-6)/6
    s.string(neck,j%2?'#dbb27c':'#cfa16e',FUR,[
      [x,.218,z-.078,.02],[x,.079,z,.037],[x*.86,-.024,z+.021,.027],
      [x*.861,-.126+.028*Math.sin(j*2.4),z-.019,.008],
    ],{detail:true,sides:8})
  }
  const collar=s.joint(neck,0,.191,.124)
  collar.rotation.x=.426
  s.loft(collar,cloak,HIDE,[
    [-.058,.219,.226],[-.052,.236,.241],[.044,.209,.212],[.052,.201,.204],
  ],{sides:36})
  for(const side of sides)s.band(collar,brass,METAL,.226-.013*side,.004,[0,side*.04,0],{rot:[Math.PI/2,0,0],sides:37})
  const bells=[-.749,0,.749].map(a=>bell(s,collar,a))
  const features=headModel(s,neck)
  const saddle=harness(s,body)
  const legs=[]
  for(const side of sides)for(const fore of [true,false])legs.push(leg(s,body,side,fore))
  s.target(body,.287,0,.01,.256)
  s.target(body,.308,0,-.017,-.176)
  s.target(neck,.225,0,.144,.118)
  s.volume(body,.292,0,-.036,.25)
  s.volume(body,.283,0,-.037,-.244)
  s.volume(neck,.215,0,.105,.126)
  return {...s.finish(),body,tail,neck,saddle,legs,bells,collar,...features}
}

