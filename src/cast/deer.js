import { color, smooth, v } from '../shared.js'
import { EYE, FUR, HIDE, hinge, LIGHT, METAL, POWDER, WOOL, workshop } from './sculpt.js'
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
  const horn=(name,rows,material=FUR)=>{
    const points=rows.map(([x,y,z,r])=>[x*side,y,z,r])
    s.string(head,name,material,points,{sides:15,rings:(rows.length-1)*4,plume:.043,folds:7,tint:(c,p,u,t)=>{
      c.lerp(color('#ead4a2'),smooth(.263,.99,t)*.37)
      c.multiplyScalar(.78+.242*t)
    }})
    const [x,y,z,r]=points.at(-1)
    s.lens(head,'#d5b58a',FUR,[x,y,z],[r*1.03,r*1.04,r*1.02],{sides:11})
  }
  horn('#a7734d',[
    [.084,.11,-.044,.043],[.112,.186,-.071,.043],[.167,.247,-.126,.041],
    [.244,.329,-.165,.038],[.321,.404,-.177,.029],[.351,.498,-.132,.024],
    [.345,.565,-.074,.016],[.352,.62,-.042,.012],
  ])
  horn('#b68053',[[.188,.267,-.124,.032],[.195,.328,-.098,.027],
    [.179,.405,-.051,.019],[.169,.446,.014,.012]])
  horn('#b99063',[[.303,.39,-.167,.026],[.289,.455,-.157,.023],[.263,.53,-.139,.019],[.264,.6,-.12,.012]])
  if(side<0)horn('#bb8a58',[[.348,.49,-.141,.023],[.401,.519,-.157,.021],[.435,.568,-.163,.014]])
  else {
    const {x,y,z}=hornRest,r=talon.radius
    // 最外侧的角叉有一段平缓的承托面，爪尖避开靠耳的长枝。
    horn('#bb8a58',[[.339,.451,-.157,.026],[x-.102,y-r,-.147,.024],
      ...[-.081,-.064,-.041,0,.041,.064,.081].map(d=>[x+d,y-r,z,r]),
      [x+.115,y+.005,z-.01,.017],[x+.125,y+.048,z+.004,.011]])
  }
  horn('#97643e',[[.12,.203,-.072,.027],[.124,.233,.003,.026],
    [.153,.252,.056,.02],[.145,.297,.096,.013]])
  s.string(flakes,'#dbe6ef',POWDER,[
    [side*.189,.312,-.125,.002],[side*.228,.363,-.157,.029],[side*.271,.406,-.168,.023],
    [side*.304,.428,-.172,.001],
  ],{sides:10,plume:.1})
  for(let i=0;i<4;i++) {
    s.lens(flakes,'#deeaf4',POWDER,[side*(.303+.021*i),.485+.018*i,-.155],[.021,.011,.019],{sides:8,rings:5})
  }
}

function headModel(s,neck) {
  const head=s.joint(neck,0,.424,.223)
  const ears=[],eyes=[]
  const white=color('#eed4af'), auburn=color('#6c3520')
  const chin=(c,p,u,t)=>{
    c.lerp(white,(1-smooth(-.141,-.067,p.y))*.81)
    c.lerp(auburn,smooth(.19,.36,p.z)*.72)
  }
  s.loft(head,chestnut,FUR,[
    [-.18,.008,.014,.138],[-.153,.089,.148,.146],[-.102,.12,.217,.117],
    [-.034,.155,.218,.066],[.029,.168,.185,.022],[.086,.149,.138,-.002],
    [.127,.123,.107,-.018],[.154,.082,.076,-.03],[.171,.021,.028,-.032],
  ],{sides:37,rings:28,tint:chin})
  for(const side of sides){
    const ear=s.joint(head,.122*side,.084,-.066)
    s.string(ear,chestnut,FUR,[
      [0,0,0,.038,.021],[side*.062,.028,-.031,.058,.037],
      [side*.133,.051,-.041,.049,.028],[side*.197,.08,-.054,.026,.018],
      [side*.216,.094,-.067,.001,.001],
    ],{sides:16,rings:16})
    s.string(ear,'#ca8d69',FUR,[
      [side*.016,.003,.009,.013,.006],[side*.071,.034,.001,.034,.007],
      [side*.13,.049,-.016,.029,.006],[side*.177,.071,-.036,.001,.001],
    ],{sides:11})
    ears.push(ear)
    const eye=s.joint(head,side*.121,.031,.137)
    eye.rotation.y=side*.88
    s.lens(eye,'#3f231b',HIDE,[0,.006,-.012],[.055,.056,.029],{sides:23})
    s.lens(eye,'#4c2a18',EYE,[0,-.001,0],[.041,.042,.023],{sides:20})
    s.lens(eye,'#120f13',EYE,[-side*.004,.002,.009],[.032,.036,.017],{sides:18})
    s.lens(eye,'#fff2de',LIGHT,[-.011,.014,.023],[.008,.008,.005],{sides:10})
    eyes.push(eye)
    s.string(head,umber,FUR,[
      [.082*side,.084,.119,.001],[.104*side,.09,.109,.008],[.146*side,.085,.055,.005],
      [.16*side,.069,.038,.001],
    ],{sides:9,detail:true})
    s.string(head,cream,FUR,[
      [.085*side,-.127,.256,.008],[.116*side,-.113,.185,.021],[.139*side,-.071,.12,.013],
      [.15*side,-.031,.049,.001],
    ],{sides:9})
  }
  s.loft(head,'#ce9565',FUR,[
    [-.161,.039,.069,.303],[-.146,.087,.09,.297],[-.103,.11,.119,.285],
    [-.064,.106,.104,.255],[-.03,.071,.064,.241],
  ],{sides:21})
  const nose=s.joint(head,0,-.072,.35)
  s.loft(nose,'#251919',EYE,[
    [-.056,.018,.021],[-.037,.069,.041],[-.015,.092,.051],
    [.013,.086,.049],[.033,.057,.032],[.042,.016,.02],
  ],{sides:27})
  for(const side of sides){
    s.lens(nose,'#0c0b0e',HIDE,[side*.061,-.015,.032],[.016,.012,.013],
      {rot:[.1,side*.385,.2*side],sides:13})
    s.stitch(head,'#532515',HIDE,.0035,[
      [side*.007,-.136,.389],[side*.054,-.139,.365],[side*.086,-.133,.334],[side*.092,-.124,.321],
    ],{sides:7,detail:true})
  }
  const hornSnow=s.joint(head)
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

