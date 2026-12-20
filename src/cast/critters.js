import { color, smooth, TAU, v } from '../shared.js'
import { chain, EAR, EYE, FUR, HIDE, hinge, KNIT, LIGHT, METAL, SCARF, WOOD, WOOL, workshop } from './sculpt.js'
import { talon } from './perch.js'

const sides=[-1,1], fur='#f8edda', rose='#d98c7a', cinnamon='#ac4822'
const blush=color('#f5ac92'), russet=color('#722516'), toffee=color('#d2703a')

function eye(s,parent,x,y,z,r,yaw,side,tone) {
  const lid=s.eye(parent,side,x,y,z,yaw,r*1.091,r*1.137,tone)
  const bead=(tint,finish,dx,dy,dz,rx,ry,rz,detail=false)=>{
    s.lens(lid,tint,finish,[dx*r,dy*r,dz*r],[rx*r,ry*r,rz*r],{sides:detail?10:19,detail})
  }
  bead('#643625',FUR,0,.069,-.086,1.091,1.137,.572)
  bead('#a35428',EYE,0,-.036,.014,1.,1.024,.636)
  bead('#190f10',EYE,-.075*side,.101,.215,.869,.918,.608)
  bead('#fff8df',LIGHT,-.24,.414,.773,.165,.182,.087)
  bead('#cfb58b',LIGHT,.326,-.359,.706,.073,.064,.054,true)
  return lid
}

// 吻部和下巴与两颊共用一张曲面。短针脚沿同一条曲线落下，近看没有突出的两块圆垫。
function whiskerPad(x,y) {
  return .0292-2.46*(Math.abs(x)-.014)**2-3.73*(y+.019)**2-8*Math.max(-.033-y,0)**2
    -.0017*Math.exp(-((x/.008)**2))
}

function cheeks(rabbit) {
  const r=rabbit?1:.781,base=rabbit?.139:.149,y0=rabbit?-.044:-.036
  const cream=color(rabbit?'#fff3de':'#ffddaa'),brow=color(rabbit?'#dcb593':'#9f3f1a')
  const socket=(x,y)=>Math.exp(-(((Math.abs(x)-(rabbit?.091:.078))/.039)**2+((y-(rabbit?.045:.052))/.021)**2))
  return {
    relief(p) {
      if(p.z<=0)return p
      const edge=smooth(.009,.069,p.z)
      const x=p.x/r,y=(p.y-y0)/r
      const w=(1-smooth(.036,.083,Math.abs(x)))*(1-smooth(.034,.061,Math.abs(y+.007)))*edge
      const cheek=Math.exp(-(((Math.abs(x)-.111)/.056)**2+((y+.007)/.029)**2))
      p.z+=edge*(.0085*socket(p.x,p.y)+(rabbit?.007:.012)*cheek)
      p.z+=(base+r*whiskerPad(x,y)-p.z)*w
      return p
    },
    tint(c,p,u,t) {
      const edge=smooth(.006,.092,p.z)
      const x=Math.abs(p.x)/r,y=(p.y-y0)/r
      if(!rabbit){
        const band=smooth(.327,.459,t)*(1-smooth(.642,.811,t))
        c.lerp(russet,.18*band+.36*smooth(.53,1,t))
        c.lerp(color('#ecaf6e'),(1-smooth(-.064,-.014,p.y))*edge)
      }
      const cheek=Math.exp(-(((x-.119)/.041)**2+((y-.002)/.035)**2))
      const bib=(1-smooth(.019,.066,y+.014*(x/.06)**2))*(1-smooth(.037,.087,x))
      c.lerp(blush,(rabbit?.746:.292)*cheek*edge)
      c.lerp(cream,bib*edge)
      c.lerp(brow,socket(p.x,p.y)*edge*(rabbit?.337:.422))
    },
  }
}

function muzzle(s,head,rabbit) {
  const y0=rabbit?-.044:-.036,base=rabbit?.139:.149
  const nose=s.joint(head,0,y0,base)
  const r=rabbit?1:.781
  const pad=(x,y,z=0)=>[x*r,y0+y*r,base+r*(whiskerPad(x,y)+z)]
  for(const side of sides) {
    s.stitch(head,'#743f32',HIDE,.00213*r,
      [pad(0,-.008),pad(0,-.019),pad(.014*side,-.033),pad(.026*side,-.032),pad(.032*side,-.027,-.001)],
      {detail:true,sides:7,rings:12})
    for(let i=0;i<3;i++) {
      const y=-.012-i*.011
      const x=side*(.031+.005*(i%2))
      s.string(head,rabbit?'#ead5b9':'#ffcf9d',FUR,[
        [...pad(x,y,-.002),.00116],[side*.078*r,y0+(y+.007-i*.005)*r,base+.033*r,.00096],
        [side*(.149-.011*i)*r,y0+(y+.013-i*.018)*r,base+.006*r,.00016],
      ],{detail:true,sides:5})
      s.lens(head,rabbit?'#bc8870':'#995939',FUR,pad(x,y),[.002,.0021,.0015],{detail:true,sides:8})
    }
  }
  s.loft(nose,rabbit?rose:'#38211b',HIDE,[
    [-.021*r,.003,.003],[-.017*r,.011*r,.008*r],[-.008*r,.022*r,.014*r],[.001,.024*r,.013*r],
    [.006,.019*r,.011*r],[.009,.003,.002],
  ],{pos:[0,0,.029*r],sides:22,tint:(c,p,u,t)=>c.multiplyScalar(.67+.54*t)})
  s.lens(nose,rabbit?'#ffc0a4':'#b4795c',EYE,[-.007*r,.001,.041*r],[.005*r,.002,.002],{sides:10,detail:true})
  return nose
}

function ear(s,head,side,rabbit) {
  const ear=s.joint(head,(rabbit?.064:.066)*side,rabbit?.097:.079,-.014)
  const rise=rabbit?.244:.13
  const e=(x,y,z,w,d)=>[side*x,y*rise,z,w,d]
  const outline=rabbit?[
    e(0,0,0,.024,.027),e(.004,.167,-.016,.036,.031),e(.009,.384,-.03,.046,.032),
    e(.015,.567,-.038,.049,.029),e(.018,.776,-.042,.039,.023),e(.02,.938,-.035,.021,.012),
    e(.02,1,-.029,.0006,.0006),
  ]:[
    e(0,0,0,.034,.027),e(.004,.188,-.008,.043,.026),e(.008,.419,-.013,.041,.022),
    e(.016,.651,-.017,.028,.017),e(.024,.846,-.023,.016,.011),e(.029,.984,-.031,.0006,.0006),
  ]
  const inside=color(rabbit?'#f39b93':'#ffc28a')
  const rim=color(rabbit?'#ffd7b2':'#ef9456')
  const hollow=(u,t)=>smooth(.47,.921,Math.cos(u*TAU))*smooth(.044,.284,t)*(1-smooth(.637,.909,t))
  s.string(ear,rabbit?fur:cinnamon,EAR,outline,{
    sides:30,rings:29,
    relief:(p,u,t)=>{p.z-=(rabbit?.021:.014)*hollow(u,t);return p},
    tint(c,p,u,t) {
      c.lerp(rim,smooth(.51,.986,t)*.425)
      c.lerp(inside,hollow(u,t)**.56)
      c.multiplyScalar(.748+.283*smooth(.034,.446,t))
    },
  })
  if(!rabbit){
    // 耳尖有三绺主毛和几根短毫，粗轮廓在中远景也能保留。
    for(const [i,[x,y,z,w]] of [[-.008,.973,-.022,.011],[.019,1.113,-.051,.013],[.046,1.062,-.036,.009],
      [.003,1.039,-.039,.006],[.035,1.148,-.042,.005],[.058,.927,-.032,.004]].entries()){
      s.string(ear,i%2?'#803115':'#c56632',FUR,[
        e(.012+x*.194,.56,-.016,w,w*.9),e(.009+x*.552,.798,-.024,w*.748,w*.582),
        e(x+.007,y,z,.00031,.00027),
      ],{sides:7,rings:8,detail:i>2,tint:(c,p,u,t)=>c.lerp(toffee,.334*t)})
    }
  }
  return ear
}

function scarf(s,parent) {
  const red='#a72637', oxblood='#781022', gold='#dda95e'
  const center=s.joint(parent,0,.267,.011)
  for(let i=0;i<3;i++) {
    const y=-.028+i*.031
    s.loft(center,i===0?oxblood:red,SCARF,[
      [y-.021,.109,.101],[y-.016,.128,.121],[y,.139,.135],[y+.016,.128,.122],
      [y+.021,.113,.109],
    ],{rot:[.039+i*.034,.021,.127-.086*i],sides:48,plume:.013,folds:18})
  }
  for(const side of sides)for(let i=0;i<14;i++) {
    const a=side*(i+.5)*.102
    const x=Math.sin(a)*.138,z=Math.cos(a)*.134
    s.stitch(center,'#bd3442',KNIT,.0023,[[x-.004,-.008,z],[x+.002,.003,z+.002],[x-.003,.011,z]],
      {sides:4,detail:true})
  }
  // 前襟用扣固定，两条围巾尾从肩后折出，给双腕向胸前合拢留出位置。
  const tail=s.joint(center,.093,-.019,-.086)
  tail.rotation.set(0,2.347,0,'YXZ')
  for(let i=0;i<2;i++){
    const x=i?.035:-.034
    const y=i?-.113:-.191
    const z=i?.062:.05
    const rows=[[.008,.007,.0,.032,.013],[x*.49,-.036,.031,.038,.016],[x*.75,y*.673,z-.006,.036,.011],
      [x,y,z,.039,.009]]
    s.string(tail,i?red:oxblood,SCARF,rows,{sides:15,twist:.229})
    for(let j=0;j<2;j++)s.stitch(tail,j===0?gold:'#ed8590',KNIT,.0033,[
      [x-.034,y+.012+.014*j,z+.003],[x,y+.009+.014*j,z+.009],[x+.033,y+.01+.014*j,z+.003],
    ],{detail:false})
    for(let j=0;j<9;j++) {
      const y0=y-.004*Math.cos(j*3.31), x0=x+(j-4)*.0081
      s.string(tail,j%2?oxblood:red,KNIT,[
        [x0,y0+.005,z,.0039],[x0,y0-.012,z,.0036],[x0-.004,y0-.025+.003*Math.sin(j),z+.004,.001],
      ],{detail:true,sides:5})
    }
  }
  s.lens(center,'#8a1a2c',KNIT,[.089,-.013,.104],[.048,.034,.041],{rot:[.1,-.24,.28]})
  s.band(center,gold,METAL,.018,.0027,[.102,-.012,.143],{rot:[0,.297,0]})
  s.lens(center,gold,METAL,[.102,-.012,.143],[.011,.012,.006],{sides:10})
  return tail
}

function paws(s,body,side,rabbit) {
  const arm=hinge(s,body,[side*(rabbit?.098:.071),rabbit?.234:.209,.046],rabbit?.131:.112,rabbit?.112:.097)
  const width=rabbit?.053:.037

  const glove=rabbit?'#fff3db':'#733117', r=width*.84
  s.lens(arm.end,glove,FUR,[0,-.011,0],[r,r*1.22,r*.82],{sides:18})
  for(let i=0;i<3;i++) {
    const x=r*.461*(i-1)
    s.lens(arm.end,glove,FUR,[x,-r*1.041,r*.167],[r*.372,r*.543,r*.572],{detail:true,sides:11})
  }
  s.lens(arm.end,glove,FUR,[side*-r*.702,-.003,r*.42],[r*.464,r*.637,r*.482],{sides:10})
  s.lens(arm.end,rabbit?'#efbeae':'#a45e39',HIDE,[0,-.023,r*.763],[r*.348,r*.409,r*.114],{detail:true,sides:10})
  return arm
}

function rearFoot(s,parent,side,rabbit) {
  const foot=hinge(s,parent,[side*(rabbit?.093:.069),rabbit?.149:.116,-.038],
    rabbit?.111:.087,rabbit?.101:.084)
  const r=rabbit?.086:.065
  foot.pad=v(0,-r*.41,.044+r*.83)
  const toe=color(rabbit?'#f0e1c6':'#95431e')
  // 前端分成三趾，槽口从毛面渐入，整圈脚底仍压在同一承重面。
  const relief=(p,u,t)=>{
    p.y=Math.max(foot.pad.y,p.y)
    if(t<=.2||p.z<.042)return p
    const front=smooth(.042,.044+r*.997,p.z)
    const out=smooth(.2,.472,t)*(1-smooth(.631,.916,t))*front
    const x=Math.abs(p.x)/r
    const cleft=Math.exp(-(((x-.172)/.052)**2))
    p.z+=r*out*(.136-.174*cleft+.118*smooth(.16,.433,x))
    p.y-=r*out*(.106*cleft-.021)*smooth(.436,.597,t)
    return p
  }
  s.loft(foot.end,rabbit?'#fff2d8':'#783114',FUR,[
    [-r*.41,.001,.001,.044],[-r*.41,r*.477,r*.83,.044],[-r*.31,r*.64,r*1.034,.041],[0,r*.71,r*1.273,.047],
    [r*.36,r*.572,r*1.014,.031],[r*.631,r*.061,r*.127,.001],
  ],{sides:42,rings:15,focus:.512,relief,tint:(c,p)=>c.lerp(toe,smooth(.044+r*.733,.044+r*1.327,p.z))})
  return foot
}

// 袖口、肘弯与肩胛连续取样，宽度沿上臂舒展，靠爪的一侧收细。
function sleeve(s,arm,rabbit) {
  const w=rabbit?.053:.037,fore=-arm.end.position.y,upper=-arm.lower.position.y
  const cuff=v(-arm.upper.position.x*.421,.004,-.032)
  s.loft(arm.lower,rabbit?fur:'#b95025',FUR,[
    [-fore-.006,w*.35,w*.31],[-fore+.004,w*.589,w*.573],
    [-fore*.727,w*.693,w*.713],[-fore*.469,w*.758,w*.736],
    [-fore*.171,w*.769,w*.715],[0,w*.75,w*.734],
    [upper*.228,w*.812,w*.787],[upper*.53,w*.961,w*.957],
    [upper*.781,w*1.041,w],[upper,w*1.02,w*.941],[upper+.023,w*.841,w*.716],
    [upper+.036,w*.16,w*.129],
  ],{sides:20,rings:30,bind:arm.fold(w*1.967,cuff),tint:(c,p,u,t)=>{
    c.multiplyScalar(.902+.099*smooth(.04,.493,t))
    if(!rabbit)c.lerp(russet,.492*(1-smooth(.001,.25,t)))
  }})
}

function haunch(s,leg,rabbit) {
  const r=rabbit?.086:.065,shin=-leg.end.position.y,thigh=-leg.lower.position.y
  const hip=v(-leg.upper.position.x*.41,.028,.013)
  s.loft(leg.lower,rabbit?'#e9d8bf':'#a84620',FUR,[
    [-shin-.002,r*.243,r*.26],[-shin*.894,r*.451,r*.478],[-shin*.607,r*.567,r*.598],
    [-shin*.215,r*.621,r*.666],[0,r*.694,r*.715],
    [thigh*.214,r*.812,r*.836],[thigh*.458,r*.912,r*.968],
    [thigh*.786,r*.984,r*1.036],[thigh*1.073,r*.927,r*.949],
    [thigh*1.274,r*.654,r*.731],[thigh*1.371,r*.138,r*.154],
  ],{sides:25,rings:30,bind:leg.fold(r*1.324,hip,true),tint:(c,p,u,t)=>{
    c.multiplyScalar(.842+.166*smooth(.113,.658,t))
  }})
}

function brushTail(s,torso) {
  const root=s.joint(torso,0,.033,-.099)
  // 尾根先向后，从尾腹最厚处翻上去。回钩内沿的弯曲半径要大于毛层厚度。
  const points=[
    [0,0,.017,.031,.032],[.013,.011,-.066,.044,.046],[.029,.043,-.134,.056,.061],
    [.051,.097,-.192,.076,.081],[.076,.169,-.224,.097,.107],[.116,.248,-.249,.118,.127],
    [.161,.329,-.251,.134,.139],[.208,.411,-.236,.138,.137],[.258,.477,-.197,.127,.123],
    [.298,.513,-.143,.101,.093],[.319,.508,-.078,.066,.059],[.321,.468,-.032,.031,.029],
    [.307,.422,-.026,.0004,.0004],
  ]
  const control=chain(s,root,[3,6,9,11].map(i=>v(...points[i])))
  const bind=t=>control.bind(Math.max(t,1.5*t-.375))
  const tint=(c,p,u,t)=>{
    const a=TAU*u+t*.64
    c.lerp(toffee,smooth(.21,.88,t)*.47)
    c.lerp(blush,smooth(.71,1,t)*.223)
    c.multiplyScalar(.683+.325*t+.088*Math.sin(a)+.041*Math.sin(5*a+t*4.5))
  }
  // 从同一圈真实截面取样出毛束。随着截面转向，毛根贴合内层，毛尖错落翘出。
  const surface=[], sides=36, rings=48
  s.string(root,'#a7421f',FUR,points,{sides,rings,bind,tint,
    shape:(p,u,t)=>{surface[Math.round(t*rings)*(sides+1)+Math.round(u*sides)]=p.clone()},
  })
  for(let i=0;i<45;i++) {
    const start=4+(17*i)%26,span=9+2*(7*i%5),side=(23*i)%sides
    const rows=[],wide=i%4===0
    for(let j=0;j<=4;j++){
      const t=Math.round(start+span*j/4)
      const a=side+Math.round(j*(.61*Math.sin(i*.829)+.14))
      const p=surface[t*(sides+1)+(a+sides)%sides].clone()
      const k=Math.min(11,Math.floor(t/4)),center=v(...points[k]).lerp(v(...points[k+1]),t/4-k)
      const r=[.003,.011,.013,.008,.0002][j]*(wide?1:.561)
      p.lerp(center,[.26,.123,.057,.009,-.108][j]*(wide?1:.758))
      rows.push([p.x,p.y,p.z,r,r*.759])
    }
    s.string(root,['#ae4820','#a13d1d','#b95023','#9a3e1f','#b7481c'][i%5],FUR,rows,
      {detail:!wide,sides:wide?9:6,rings:12,bind:t=>bind((start+span*t)/rings),tint:(c,p,u,t)=>tint(c,p,side/sides,(start+span*t)/rings)})
  }
  return control.nodes
}

export function pinecone(s,parent,size) {
  const cone=s.joint(parent)
  s.lens(cone,'#582d1b',WOOD,[0,0,0],[size*.324,size*.48,size*.31],{sides:14})
  for(let l=0;l<6;l++) {
    const q=(l+.5)/6, count=l<5?7:4
    for(let i=0;i<count;i++){
      const a=(i+(l%2)*.5)*TAU/count
      const r=Math.sin(Math.PI*(q*.79+.15))*.286*size
      const p=[r*Math.sin(a),(q-.5)*size*.86,r*Math.cos(a)]
      s.lens(cone,(l+i)%2?'#a06434':'#975329',WOOD,p,[size*.149,size*.181,size*.093],
        {rot:[.61,a,0,'YXZ'],sides:8,rings:5,detail:true})
    }
  }
  return cone
}

export function makeCritter(parent,rabbit) {
  const id=rabbit?'rabbit':'squirrel'
  const s=workshop(parent,id)
  const body=s.joint(s.base,0,rabbit?.099:.067,0)
  const coat=rabbit?fur:cinnamon
  const bib=color(rabbit?'#fff2dc':'#ffd99f')
  const linen=color(rabbit?'#dcc2a1':'#f0ac65')
  const border=p=>{
    const side=Math.abs(p.x)
    const spread=rabbit?.091:.064
    return spread*(.481+.637*Math.sin(smooth(-.034,.289,p.y)*Math.PI))
      +.0023*Math.cos(165*p.y+31*p.x)+.0011*Math.cos(377*p.y-126*p.x)-side
  }
  const tint=(c,p,u,t)=>{
    const band=border(p)
    const front=smooth(.004,.065,p.z)
    c.lerp(linen,smooth(-.015,.001,band)*front*.512)
    c.lerp(bib,smooth(-.007,.014,band)*front)
    if(rabbit)c.multiplyScalar(1-.173*Math.exp(-(((p.y-.226)/.019)**2)))
    c.multiplyScalar(.72+.265*Math.sin(t*Math.PI))
  }
  const relief=p=>{
    // 颈下毛被围巾压平，沿下沿稍鼓。腹毛在同一张曲面上过渡到背毛。
    if(rabbit) {
      const pinch=.009*Math.exp(-(((p.y-.201)/.019)**2))-.012*Math.exp(-(((p.y-.236)/.021)**2))
      const f=pinch/Math.max(.001,Math.hypot(p.x,p.z))
      p.x*=1+f
      p.z*=1+f
    }
    p.z+=(rabbit?.007:.013)*smooth(.024,.074,p.z)*smooth(-.024,.032,border(p))
    return p
  }
  if(rabbit) {
    s.loft(body,coat,FUR,[
      [-.076,.033,.042,-.029],[-.052,.104,.102,-.021],[.022,.148,.139,-.021],
      [.093,.155,.142,-.009],[.171,.136,.123,.013],[.25,.109,.096,.017],[.319,.066,.071,.011],
    ],{sides:45,rings:33,plume:.013,tint,relief})
    s.lens(body,'#efe8d2',WOOL,[0,.046,-.182],[.084,.076,.076],{sides:20})
  }else{
    s.loft(body,coat,FUR,[
      [-.048,.033,.033,-.032],[-.024,.082,.089,-.036],[.044,.107,.115,-.022],[.117,.107,.108,.009],
      [.204,.09,.09,.015],[.265,.064,.068,.017],[.302,.044,.043,.024],
    ],{sides:48,rings:33,plume:.013,tint,relief})
  }
  const head=s.joint(body,0,rabbit?.385:.317,rabbit?.039:.049)

  s.loft(head,coat,FUR,rabbit?[
    [-.116,.031,.035,.039],[-.104,.105,.098,.033],[-.083,.147,.131,.022],
    [-.057,.164,.139,.017],[-.017,.169,.144,.003],[.044,.155,.143,-.011],[.092,.121,.111,-.018],
    [.127,.072,.065,-.018],[.14,.001,.001,-.024],
  ]:[
    [-.095,.014,.011,.046],[-.082,.076,.084,.049],[-.065,.111,.109,.033],
    [-.039,.133,.119,.021],[-.008,.132,.115,.008],[.032,.123,.111,-.006],
    [.067,.111,.101,-.013],[.091,.088,.085,-.019],[.114,.046,.05,-.013],[.123,.001,.001,-.018],
  ],{sides:64,rings:42,caps:true,...cheeks(rabbit)})
  const ears=[],eyes=[],arms=[],legs=[]
  for(const side of sides){
    ears.push(ear(s,head,side,rabbit))
    eyes.push(rabbit?eye(s,head,.095,.008,.118,.0275,.653,side,fur):eye(s,head,.079,.017,.085,.0271,.812,side,cinnamon))
    const x=side*(rabbit?.106:.087), y=rabbit?.05:.064
    s.string(head,rabbit?'#af8361':'#6c2816',FUR,[
      [x*.777,y,rabbit?.109:.067,.0005],[x*.954,y+.005,rabbit?.097:.053,.0047],[x*1.096,y-.004,rabbit?.081:.041,.0004],
    ],{sides:8})
    if(!rabbit)for(const [j,[x,y,z,w]] of [[.129,-.052,.031,.012],[.142,-.036,.038,.014],[.139,-.022,.034,.011],[.148,-.028,.025,.008]].entries()) {
      s.string(head,j%2?'#bb642e':'#db8b47',FUR,[
        [side*.082,y+.008,.088,w],[side*.114,y-.001,.065,w*.93],
        [side*x,y,z,.00036],
      ],{sides:8,detail:j>2})
    }
    arms.push(paws(s,body,side,rabbit))
    legs.push(rearFoot(s,s.base,side,rabbit))
  }
  const nose=muzzle(s,head,rabbit)
  const tie=rabbit?scarf(s,body):null
  const tail=rabbit?[]:brushTail(s,body)
  const cone=pinecone(s,body,rabbit?.144:.155)
  for(const arm of arms)sleeve(s,arm,rabbit)
  for(const leg of legs)haunch(s,leg,rabbit)
  s.volume(body,rabbit?.136:.106,0,.11,.006)
  s.volume(head,rabbit?.151:.127,0,-.01,.016)
  for(const a of arms)s.volume(a.upper,rabbit?.06:.047,0,-.061,0)
  if(rabbit)s.volume(body,.129,0,.26,.023)
  else s.volume(tail[2],.127,0,.054,0)
  const chest=s.target(body,rabbit?.167:.136,0,.096,0)
  s.target(head,rabbit?.176:.152)
  if(rabbit)for(const ear of ears)s.target(ear,.079,0,.113,-.028)
  else s.target(tail[2],.153,.047,.091,0)
  return {...s.finish(),body,head,eyes,ears,nose,arms,legs,tail,tie,cone,chest}
}

function makeTalon(s,body,side) {
  const foot=hinge(s,body,[side*talon.width,-.052,.018],.039,.049)
  const amber='#b17442',umber=color('#593828')
  s.loft(foot.upper,'#866347',FUR,[
    [.013,.012,.014],[-.012,.015,.015],[-.032,.009,.01],[-.044,.006,.006],
  ],{sides:11})
  s.loft(foot.lower,amber,HIDE,[
    [.006,.006,.006],[-.003,.0066,.007],[-.021,.0044,.005],[-.042,.0047,.0051],[-.0494,.0049,.0049],
  ],{sides:9})
  for(const y of [-.031,-.036,-.041])s.band(foot.lower,'#b87d48',HIDE,.0047,.00059,
    [0,y,0],{rot:[Math.PI*.5,0,0],sides:9,detail:true})
  s.lens(foot.end,amber,HIDE,[0,0,0],[.011,talon.pad,.008],{sides:12})
  for(const side of sides){
    const root=s.joint(foot.end)
    const tip=s.joint(root,0,-.009,.0201*side)
    if(side===1){foot.front=root;foot.fingers=tip}
    else {foot.rear=root;foot.hallux=tip}
    for(const i of side===1?[-1,0,1]:[0]){
      const x=i*.0134
      s.string(root,amber,HIDE,[
        [0,0,0,.0053],[x*.411,-.0012,.009*side,.0044],[x*.722,-.0033,.013*side,.0048],
        [x*.911,-.0061,.017*side,.0038],[x,-.0097,.0201*side,.0043],
      ],{sides:8,rings:10})
      s.string(tip,'#a86235',HIDE,[
        [x,.001,0,.0042],[x*1.148,-.0064,.0047*side,.0037],
        [x*1.255,-.012,.0065*side,.0041],[x*1.29,-.015,.0072*side,.0033],
        [x*1.33,-.0217,.0066*side,.0029],
      ],{sides:8,rings:9})
      s.string(tip,'#73452e',HIDE,[
        [x*1.33,-.0191,.0068*side,.0035],[x*1.354,-.026,.005*side,.0028],
        [x*1.391,-.031,.0018*side,.0016],[x*1.361,-.035,-.0028*side,.0001],
      ],{sides:8,rings:8,tint:(c,p,u,t)=>c.lerp(umber,smooth(.071,.482,t))})
    }
  }
  return foot
}

// 腹、喉、头顶是一张连续的梨形截面。颈环借用头的转轴，静止时仍用胸口的坐标。
function plumage(s,body,head) {
  const neck=s.joint(head,0,-head.position.y,-head.position.z)
  const throat=color('#ff933d'),rust=color('#cc5724'),cream=color('#f5e6c8'),smoke=color('#81725e')
  const feather=(a,y)=>.0036*Math.sin(a*18+78*y)+.0027*Math.sin(31*a-16*y)
  s.loft(body,'#574337',FUR,[
    [-.086,.002,.006,.018],[-.079,.043,.068,.013],[-.058,.081,.128,.002],
    [-.024,.099,.163,-.002],[.013,.104,.17,.002],[.044,.099,.15,.02],
    [.067,.091,.115,.054],[.087,.085,.093,.08],[.106,.081,.083,.085],
    [.128,.072,.074,.083],[.151,.056,.058,.081],[.168,.032,.034,.08],[.175,.001,.001,.079],
  ],{sides:52,rings:42,plume:.007,focus:.19,
    bind:(t,u,p)=>[body,neck,smooth(-.102,.181,p.y+.522*p.z)],
    relief(p,u) {
      const a=u*TAU-.19*Math.sin(u*TAU)
      const down=smooth(-.065,.004,p.y)*(1-smooth(.068,.102,p.y))
      p.z+=down*(.0032+.36*feather(a,p.y))*Math.cos(a)
      return p
    },
    tint(c,p,u) {
      const a=u*TAU-.19*Math.sin(u*TAU),tuft=feather(a,p.y)
      const face=smooth(.042,.113,p.y)
      const chin=smooth(-.059,-.031,p.y-.267*Math.abs(p.x)+tuft)
      const eye=1-smooth(.088,.132,p.y-.103*Math.abs(p.x)+tuft)
      const bib=smooth(.066,.132,p.z-.116*Math.abs(p.x)+1.62*tuft)*chin*eye
      c.lerp(smoke,smooth(.116,.172,p.y)*.624)
      c.lerp(cream,(1-smooth(-.056,.038,p.y))*smooth(-.106,-.018,p.z))
      c.lerp(rust,bib)
      c.lerp(throat,bib*(.923-.374*face+.068*Math.sin(a*17+p.y*122)))
    },
  })
}

function robinFace(s,head) {
  const beak=s.joint(head,0,-.004,.081)
  const lower=s.joint(beak,0,-.0096,0)
  const bill=s.joint(beak,0,-.005,.059)
  const tip=color('#201716')
  s.string(beak,'#543321',HIDE,[
    [0,-.001,-.005,.02,.014],[0,.001,.011,.017,.012],[0,0,.027,.012,.008],
    [0,-.002,.047,.006,.004],[0,-.005,.06,.0005,.0006],
  ],{sides:16,rings:13,relief:p=>{if(p.y<-.006)p.y=-.006+(p.y+.006)*.126;return p},
    tint:(c,p,u,t)=>c.lerp(tip,.249+.681*t)})
  s.string(lower,'#b47548',HIDE,[
    [0,.001,-.004,.015,.006],[0,.001,.017,.013,.006],[0,.002,.035,.009,.004],
    [0,.004,.046,.005,.002],[0,.0041,.056,.0004,.0004],
  ],{sides:13,rings:11,tint:(c,p,u,t)=>c.lerp(tip,.885*t*t)})
  const eyes=[]
  for(const side of sides) {
    s.lens(beak,'#271a16',HIDE,[.0098*side,.0102,.014],[.0021,.0016,.0042],
      {rot:[.12,side*-.21,side*-.57],sides:8,detail:true})
    // 绒羽眼圈在眼睑下方，眨眼时眼缘不跟着角膜移动。
    const x=.052*side,z=.059
    const surround={pos:[x,.013,z],rot:[-.119,.763*side,0,'YXZ'],detail:true,sides:7,rings:12}
    s.string(head,'#633922',FUR,[
      [-.017,.004,.001,.0003],[-.011,.014,.001,.0029],
      [0,.017,.001,.0032],[.012,.014,.001,.0027],[.018,.004,.001,.0002],
    ],surround)
    s.string(head,'#d4a46a',FUR,[
      [-.017,.002,.002,.0002],[-.011,-.013,.004,.0013],
      [0,-.017,.003,.0018],[.012,-.013,.004,.0015],[.018,.001,.002,.0002],
    ],surround)
    eyes.push(eye(s,head,.052,.013,z,.015,.814,side,'#785039'))
  }
  return {beak,bill,lower,eyes}
}

// 羽片两侧有一道浅麦色羽缘。主飞羽成对相叠，次飞羽绕腕下收，覆羽跨住翼根。
function flightFeathers(s,body,side) {
  const wing=s.joint(body,side*.078,.045,.041)
  const tip=s.joint(wing,side*.088,.004,-.015)
  const primaries=Array.from({length:4},()=>s.joint(tip))
  const second=s.joint(wing,side*.013,0,-.027)
  const rim=color('#c3a26f')
  const tint=(c,p,u,t)=>c.lerp(rim,.126*Math.sin(TAU*u)**6+.117*smooth(.826,.987,t))
  s.lens(wing,'#78563b',FUR,[side*.037,0,-.029],[.072,.027,.057],
    {rot:[.136,-side*.196,.013],sides:19})
  const tips=[[.126,-.041],[.138,-.064],[.134,-.087],[.119,-.109],[.094,-.131],
    [.069,-.151],[.044,-.156],[.018,-.153]]
  for(const [j,[span,z]] of tips.entries()) {
    const x=side*span,y=.004-.0021*j
    s.string(primaries[j>>1],j%2?'#544236':'#453a33',FUR,[
      [0,y*.5,-.008*j,.01,.005],[x*.38,y+.007,z*.381,.019,.006],
      [x*.784,y+.005,z*.766,.017,.005],[x*.953,y,z*.928,.01,.003],
      [x,y-.003,z,.0004,.0003],
    ],{side:v(side*-z,0,Math.abs(x)).normalize(),sides:8,rings:10,tint})
  }
  for(let j=0;j<6;j++) {
    const dx=side*(.091-.013*j),dz=-.123+.006*j
    s.string(second,j%2?'#705544':'#634935',FUR,[
      [side*.012,0,0,.009,.007],[dx*.807,.004,dz*.455,.016,.007],
      [dx*.99,.002,dz*.816,.014,.004],[dx,-.004,dz,.0007,.0003],
    ],{sides:8,rings:8,tint})
    const reach=side*(.115-.013*j),span=-.037-.015*j
    s.string(wing,j%2?'#7e6047':'#71513d',FUR,[
      [side*.008,.013,-j*.006,.012,.006],[side*.039,.023,-.009-j*.008,.014,.007],
      [reach*.894,.017,span*.79,.015,.005],[reach,.009,span,.0005,.0003],
    ],{side:v(0,0,1),sides:7,rings:7,tint,detail:true})
    const h=-.023-.0004*j
    s.string(wing,j%2?'#916749':'#866243',FUR,[
      [side*-.003,h*.567,-.007*j,.01,.006],[side*.046,h,-.013*j,.014,.009],
      [side*(.093-.004*j),h+.001,-.011-.016*j,.014,.006],
      [side*(.118-.007*j-.003*Math.cos(j*3)),h+.002,-.022-.016*j,.0007,.0005],
    ],{side:v(0,0,1),sides:8,rings:8,tint})
    s.string(wing,j%2?'#936a4a':'#9d7250',FUR,[
      [side*.004,-.015,-.007*j,.009,.004],[side*.031,-.029,-.011*j,.012,.005],
      [side*(.058-.002*j),-.029,-.007-.011*j,.009,.004],
      [side*(.071-.003*j),-.026,-.013-.013*j,.0005,.0003],
    ],{side:v(0,0,1),sides:7,rings:7,tint,detail:true})
  }
  return {wing,tip,primaries,second}
}

export function makeRobin(parent) {
  const s=workshop(parent,'robin')
  const body=s.joint(s.base,0,.125,.002)
  const head=s.joint(body,0,.089,.083)
  const tail=s.joint(body,0,.014,-.106)
  plumage(s,body,head)
  const face=robinFace(s,head)
  const fan=[]
  for(let i=-3;i<=3;i++){
    const feather=s.joint(tail,i*.005,-.002*Math.abs(i))
    const z=-.195+.008*Math.abs(i)
    fan.push(feather)
    s.string(feather,i%2?'#635243':'#493c32',FUR,[
      [0,0,0,.01,.005],[0,.011,z*.496,.019,.008],
      [0,.033,z*.896,.016,.005],[0,.038,z*.974,.009,.003],
      [0,.039,z,.0008,.0003],
    ],{sides:8,rings:10})
  }
  const wings=sides.map(side=>flightFeathers(s,body,side))
  const legs=sides.map(side=>makeTalon(s,body,side))
  s.volume(body,.105,0,0,0)
  s.volume(head,.082,0,.002,.004)
  s.target(body,.147,0,.031,0)
  return {...s.finish(),body,head,...face,wings,legs,tail,fan}
}
