import { color, smooth, TAU, v } from '../shared.js'
import { chain, EYE, FUR, HIDE, hinge, KNIT, LIGHT, METAL, WOOD, WOOL, workshop } from './sculpt.js'
import { talon } from './perch.js'

const sides=[-1,1], cream='#f0e1c6', fur='#f8edda', rose='#d98c7a', cinnamon='#ac4822'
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

function muzzle(s,head,rabbit) {
  const nose=s.joint(head,0,rabbit?-.044:-.036,rabbit?.139:.149)
  const r=rabbit?1:.78
  for(const side of sides) {
    s.lens(nose,rabbit?'#fff4e5':'#ffe1af',FUR,[.027*r*side,-.024*r,-.003],[.045*r,.036*r,.032*r],
      {rot:[0,side*.219,side*.201],sides:22})
    s.stitch(nose,'#7d4e3d',HIDE,.0023,
      [[0,-.019*r,.03*r],[.012*side*r,-.034*r,.031*r],[side*.029*r,-.032*r,.028*r]],{detail:true})
    for(let i=0;i<3;i++) {
      const y=(-.019-i*.011)*r
      s.string(nose,rabbit?'#ecd6be':'#ffdab7',FUR,[
        [side*.036*r,y,.027*r,.0014],[side*.083*r,y+.009-i*.005,.033*r,.00121],
        [side*(.146-.007*i)*r,y+.016-i*.019,.01*r,.00015],
      ],{detail:true,sides:4})
      s.lens(nose,rabbit?'#c89478':'#a66d4c',FUR,[side*r*(.028+.006*(i%2)),y,.0286*r],[.0023,.002,.0017],{detail:true,sides:7})
    }
  }
  s.loft(nose,rabbit?rose:'#38211b',HIDE,[
    [-.023*r,.001,.001],[-.017*r,.011*r,.008*r],[-.008*r,.022*r,.014*r],[.001,.024*r,.013*r],
    [.006,.019*r,.011*r],[.009,.004,.002],
  ],{pos:[0,0,.029*r],sides:18})
  s.lens(nose,rabbit?'#ffc0a4':'#b4795c',EYE,[-.007,.001,.041*r],[.005,.002,.002],{sides:8,detail:true})
  return nose
}

function ear(s,head,side,rabbit) {
  const ear=s.joint(head,(rabbit?.064:.066)*side,rabbit?.097:.079,-.014)
  const rise=rabbit?.244:.13
  const e=(x,y,z,w,d)=>[side*x,y*rise,z,w,d]
  const outline=rabbit?[
    e(0,0,.0,.021,.021),e(.003,.203,-.021,.038,.029),e(.012,.502,-.037,.049,.032),
    e(.018,.778,-.041,.039,.029),e(.021,.944,-.03,.021,.017),e(.02,1,-.02,.001,.001),
  ]:[
    e(0,0,0,.04,.025),e(.006,.254,-.014,.042,.022),e(.013,.625,-.012,.028,.018),
    e(.018,.854,-.024,.013,.012),e(.025,1.06,-.03,.001,.001),
  ]
  s.string(ear,rabbit?fur:'#a44820',FUR,outline,{sides:20,rings:22})
  const inner=rabbit?[
    e(.004,.101,.016,.001,.001),e(.004,.341,.002,.021,.004),
    e(.013,.562,-.005,.028,.004),e(.018,.792,-.013,.019,.003),e(.021,.918,-.014,.001,.001),
  ]:[
    e(.001,.09,.017,.001,.002),e(.005,.309,.009,.024,.006),
    e(.013,.576,.005,.014,.004),e(.015,.806,-.011,.001,.001),
  ]
  s.string(ear,rabbit?'#ffa696':'#ecc28c',WOOL,inner,{sides:16,
    tint:(c,p,u,t)=>c.multiplyScalar(.73+.27*t)})
  if(!rabbit)for(let i=0;i<5;i++){
    const x=(i-2)*.009
    s.string(ear,i%2?'#783217':'#bb5a27',FUR,[
      e(x+.011,.638,-.017,.01,.012),e(x+.013,.86,-.023,.006,.008),
      e(.027+x*.71,1.016+.138*Math.sin(i*2.421),-.041,.0003,.0003),
    ],{sides:6,detail:true})
  }
  return ear
}

function scarf(s,parent) {
  const red='#a72637', oxblood='#781022', gold='#dda95e'
  const center=s.joint(parent,0,.267,.011)
  for(let i=0;i<3;i++) {
    const y=-.028+i*.031
    s.loft(center,i===0?oxblood:red,KNIT,[
      [y-.021,.109,.101],[y-.016,.128,.121],[y,.139,.135],[y+.016,.128,.122],
      [y+.021,.113,.109],
    ],{rot:[.039+i*.034,.021,.127-.086*i],sides:48,plume:.013,folds:18})
  }
  for(const side of sides)for(let i=0;i<14;i++) {
    const a=side*(i+.5)*.102
    const x=Math.sin(a)*.132,z=Math.cos(a)*.127
    s.stitch(center,'#bd3442',KNIT,.0023,[[x-.004,-.008,z],[x+.002,.003,z+.002],[x-.003,.011,z]],
      {sides:4,detail:true})
  }
  const tail=s.joint(center,.084,-.019,.092)
  for(let i=0;i<2;i++){
    const x=i?.041:-.037
    const y=i?-.113:-.191
    const rows=[[.008,.012,.0,.032,.013],[x*.49,-.036,.049,.038,.016],[x*.75,y*.673,.078,.036,.011],
      [x,y,.084,.039,.009]]
    s.string(tail,i?red:oxblood,KNIT,rows,{sides:15,twist:.229})
    for(let j=0;j<2;j++)s.stitch(tail,j===0?gold:'#ed8590',KNIT,.0033,[
      [x-.034,y+.012+.014*j,.088],[x,y+.009+.014*j,.096],[x+.033,y+.01+.014*j,.088],
    ],{detail:false})
    for(let j=0;j<9;j++) {
      const y0=y-.004*Math.cos(j*3.31), x0=x+(j-4)*.0081
      s.string(tail,j%2?oxblood:red,KNIT,[
        [x0,y0+.005,.085,.0039],[x0,y0-.012,.084,.0036],[x0-.004,y0-.025+.003*Math.sin(j),.089,.001],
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
  const tint=rabbit?fur:'#bc5726'
  const limb=(joint,length,w,t)=>{
    s.loft(joint,t,FUR,[
      [-length-.009,w*.28,w*.26],[-length,w*.698,w*.702],[-length*.69,w*.854,w*.812],
      [-length*.274,w,w],[-.001,w*.821,w*.82],[.015,w*.2,w*.27],
    ],{sides:16,plume:.021})
  }
  limb(arm.upper,-arm.lower.position.y,width,tint)
  limb(arm.lower,-arm.end.position.y,width*.84,tint)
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
  s.lens(foot.upper,rabbit?'#ebdcc6':'#ae491e',FUR,[0,-.049,.008],[r*.916,r*1.365,r],{sides:20})
  s.lens(foot.lower,rabbit?'#e7d7bd':'#994321',FUR,[0,-.031,0],[r*.672,r*.946,r*.708],{sides:15})
  s.loft(foot.end,rabbit?'#fff2d8':'#783114',FUR,[
    [-r*.41,.001,.001,.044],[-r*.41,r*.477,r*.83,.044],[-r*.31,r*.64,r*1.034,.041],[0,r*.71,r*1.273,.047],
    [r*.36,r*.572,r*1.014,.031],[r*.631,r*.061,r*.127,.001],
  ],{sides:18})
  for(let i=-1;i<=1;i++){
    s.lens(foot.end,rabbit?cream:'#8d441d',FUR,[i*r*.33,-.004,.042+r*1.081],[.022,.021,.026],{detail:true,sides:10})
  }
  return foot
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
  const tint=(c,p,u,t)=>{
    if(!rabbit) {
      const belly=smooth(.77,.956,Math.cos(u*TAU))*(1-smooth(.564,.911,t))
      c.lerp(color('#ffe2af'),belly*.85)
    }
    c.multiplyScalar(.72+.265*Math.sin(t*Math.PI))
  }
  if(rabbit) {
    s.loft(body,coat,FUR,[
      [-.076,.033,.042,-.029],[-.052,.104,.102,-.021],[.022,.148,.139,-.021],
      [.093,.155,.142,-.009],[.171,.136,.123,.013],[.25,.109,.096,.017],[.319,.066,.071,.011],
    ],{sides:34,plume:.017,tint})
    s.lens(body,'#efe8d2',WOOL,[0,.046,-.182],[.084,.076,.076],{sides:20})
  }else{
    s.loft(body,coat,FUR,[
      [-.048,.033,.033,-.032],[-.024,.082,.089,-.036],[.044,.107,.115,-.022],[.117,.107,.108,.009],
      [.204,.09,.09,.015],[.265,.064,.068,.017],[.302,.044,.043,.024],
    ],{sides:30,plume:.012,tint})
    s.loft(body,'#f5c78d',FUR,[
      [-.019,.013,.011,.048],[.052,.073,.034,.072],[.134,.068,.029,.095],
      [.203,.063,.028,.09],[.288,.026,.015,.071],
    ],{sides:23})
  }
  const head=s.joint(body,0,rabbit?.385:.317,rabbit?.039:.049)
  const muzzleTint=(c,p,u,t)=>{
    if(rabbit) {
      const cheek=Math.exp(-(((Math.abs(p.x)-.122)/.054)**2+((p.y+.051)/.042)**2))
      c.lerp(blush,.73*cheek*smooth(0,.093,p.z))
    }else{
      const band=smooth(.327,.459,t)*(1-smooth(.642,.811,t))
      c.lerp(russet,.18*band+.41*smooth(.53,1,t))
      c.lerp(color('#edb375'),(1-smooth(-.061,-.003,p.y))*smooth(.023,.108,p.z))
    }
  }
  s.loft(head,coat,FUR,rabbit?[
    [-.116,.036,.041,.039],[-.102,.116,.105,.028],[-.061,.164,.142,.019],
    [-.017,.171,.154,.0],[.044,.155,.143,-.011],[.092,.121,.111,-.018],
    [.127,.072,.065,-.018],[.14,.001,.001,-.024],
  ]:[
    [-.091,.012,.011,.049],[-.077,.097,.099,.044],[-.042,.127,.132,.032],[-.007,.13,.127,.017],
    [.043,.128,.109,-.011],[.091,.088,.085,-.019],[.114,.046,.05,-.013],[.123,.001,.001,-.018],
  ],{sides:44,rings:32,tint:muzzleTint})
  const ears=[],eyes=[],arms=[],legs=[]
  for(const side of sides){
    ears.push(ear(s,head,side,rabbit))
    eyes.push(rabbit?eye(s,head,.095,.008,.118,.0275,.653,side,fur):eye(s,head,.079,.017,.085,.0271,.812,side,cinnamon))
    const x=side*(rabbit?.106:.087), y=rabbit?.05:.064
    s.string(head,rabbit?'#af8361':'#6c2816',FUR,[
      [x*.777,y,rabbit?.109:.067,.0005],[x*.954,y+.005,rabbit?.097:.053,.0047],[x*1.096,y-.004,rabbit?.081:.041,.0004],
    ],{sides:8})
    if(!rabbit)for(let j=0;j<3;j++) {
      s.string(head,j%2?'#ad5626':'#e39956',FUR,[
        [side*.084,-.035+j*.009,.089,.021],[side*.107,-.047+j*.01,.064,.021],
        [side*(.131+j*.004),-.055+j*.015,.033,.003],
      ],{sides:8})
    }
    arms.push(paws(s,body,side,rabbit))
    legs.push(rearFoot(s,s.base,side,rabbit))
  }
  const nose=muzzle(s,head,rabbit)
  const tie=rabbit?scarf(s,body):null
  const tail=rabbit?[]:brushTail(s,body)
  const cone=pinecone(s,body,rabbit?.144:.155)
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
  const amber='#b17442',umber='#6d4029'
  s.loft(foot.upper,'#866347',FUR,[
    [.013,.012,.014],[-.012,.015,.015],[-.032,.009,.01],[-.044,.006,.006],
  ],{sides:11})
  s.loft(foot.lower,amber,HIDE,[
    [.006,.006,.006],[-.003,.0066,.007],[-.021,.0044,.005],[-.042,.0047,.0051],[-.051,.006,.006],
  ],{sides:9})
  s.lens(foot.end,amber,HIDE,[0,0,0],[.011,.006,.008],{sides:12})
  for(const side of sides){
    const root=s.joint(foot.end)
    const tip=s.joint(root,0,-.009,.0201*side)
    if(side===1){foot.front=root;foot.fingers=tip}
    else {foot.rear=root;foot.hallux=tip}
    for(const i of side===1?[-1,0,1]:[0]){
      const x=i*.0134
      s.string(root,amber,HIDE,[
        [0,0,0,.0057],[x*.411,-.0014,.009*side,.0047],[x*.827,-.0051,.0156*side,.0043],
        [x,-.0097,.0201*side,.0041],
      ],{sides:8,rings:8})
      s.string(tip,'#995531',HIDE,[
        [x,.001,0,.0042],[x*1.148,-.0064,.0047*side,.004],[x*1.29,-.015,.0072*side,.0035],
        [x*1.33,-.0217,.0066*side,.0029],
      ],{sides:8,rings:8})
      s.string(tip,umber,HIDE,[
        [x*1.33,-.0191,.0068*side,.0035],[x*1.354,-.026,.005*side,.0028],
        [x*1.391,-.031,.0018*side,.0016],[x*1.361,-.035,-.0028*side,.0001],
      ],{sides:7,rings:7})
    }
  }
  return foot
}

export function makeRobin(parent) {
  const s=workshop(parent,'robin')
  const body=s.joint(s.base,0,.125,.002)
  const head=s.joint(body,0,.089,.083)
  const tail=s.joint(body,0,.014,-.106)
  const wings=[],eyes=[],legs=[]
  const throat=color('#fc8533'), breast=color('#efb87f'), belly=color('#efe4ca')
  s.loft(body,'#6a513b',FUR,[
    [-.087,.008,.013,.021],[-.064,.074,.113,.01],[-.023,.096,.165,-.004],[.014,.099,.158,.001],
    [.067,.081,.117,.018],[.103,.046,.063,.047],[.118,.004,.003,.052],
  ],{sides:32,tint:(c,p,u,t)=>{
    const chest=smooth(.011,.108,p.z-p.y*.16)
    c.lerp(belly,smooth(.074,-.057,p.y)*.91)
    c.lerp(breast,smooth(.018,.137,p.z)*.7)
    c.lerp(throat,chest*smooth(-.075,-.021,p.y))
  }})
  s.loft(head,'#644f3c',FUR,[
    [-.081,.001,.002,.024],[-.064,.053,.064,.017],[-.034,.078,.078,.013],[.000,.084,.084,.006],
    [.030,.078,.076,.002],[.056,.062,.063,-.001],[.076,.039,.041,-.002],[.086,.001,.001,-.002],
  ],{sides:30,tint:(c,p,u,t)=>{
    c.lerp(throat,smooth(.29,.882,Math.cos(u*TAU))*(1-smooth(.014,.042,p.y)))
  }})
  const beak=s.joint(head,0,-.004,.081)
  s.string(beak,'#412c23',HIDE,[[0,0,0,.018,.013],[0,-.001,.026,.012,.009],
    [0,-.006,.06,.0004,.0004]],{sides:14,rings:8})
  const lower=s.joint(beak,0,-.011,0)
  s.string(lower,'#ab7142',HIDE,[[0,0,0,.013,.006],[0,0,.023,.012,.007],[0,.004,.052,.001,.001]],{sides:10})
  const bill=groupTip(s,beak,0,-.005,.059)
  for(let i=-3;i<=3;i++){
    const spread=i*.019
    s.string(tail,i%2?'#635545':'#443728',FUR,[
      [spread*.21,0,0,.009,.004],[spread*.6,.009,-.093,.014,.009],
      [spread,.033,-.168+.009*Math.abs(i),.013,.004],[spread,.039,-.196+.012*Math.abs(i),.001,.001],
    ],{sides:8,rings:9})
  }
  for(const side of sides) {
    eyes.push(eye(s,head,.054,.013,.059,.015,.814,side,'#8b5437'))
    const wing=s.joint(body,side*.078,.045,.041)
    const tip=s.joint(wing,side*.088,.004,-.015)
    wings.push({wing,tip})
    s.lens(wing,'#70533c',FUR,[side*.041,0,-.041],[.076,.024,.061],{rot:[.136,-side*.196,.013],sides:16})
    for(let j=0;j<9;j++){
      const x=side*(.138-.011*j)
      const z=.017-j*.014
      s.string(tip,j%2?'#4f4037':'#645341',FUR,[
        [0,.008,z*.31,.012,.01],[x*.47,.019-j*.002,z-.044,.016,.011],
        [x*.894,.014-j*.003,z-.098,.013,.006],[x,.003-j*.003,z-.104,.001,.001],
      ],{side:v(0,0,1),rings:9,sides:8})
      s.string(wing,j%2?'#9c7552':'#886543',FUR,[
        [side*.001,-.016,z*.49,.009,.007],[side*.044,-.022+j*.0003,z*.674,.011,.006],
        [side*(.093-j*.004),-.021+j*.001,z-.01,.012,.005],
        [side*(.123-j*.003),-.019+j*.0008,z-.018,.001,.001],
      ],{side:v(0,0,1),sides:7,rings:7,detail:j%2===1})
    }
    legs.push(makeTalon(s,body,side))
  }
  s.volume(body,.105,0,0,0)
  s.volume(head,.082,0,.002,.004)
  s.target(body,.147,0,.031,0)
  return {...s.finish(),body,head,eyes,wings,legs,tail,beak,bill,lower}
}

function groupTip(s,parent,x,y,z) {
  const tip=s.joint(parent,x,y,z)
  return tip
}

