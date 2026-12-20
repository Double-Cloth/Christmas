import { color, mix, smooth, TAU, v } from '../shared.js'
import { EAR, EYE, FUR, HIDE, hinge, LIGHT, METAL, POWDER, WOOL, workshop } from './sculpt.js'
import { hornRest, talon } from './perch.js'
import { interpolate } from './track.js'

const sides=[-1,1], umber='#593222', chestnut='#92512e', brass='#dbad68'
const cloak='#873027', cream='#e7d0a4', scarlet='#862537'

function bell(s,parent,a) {
  const si=Math.sin(a),co=Math.cos(a)
  const at=(x,y,z)=>[(.231+z)*si+x*co,y,(.236+z)*co-x*si]
  const rot=[0,a,0]
  // 皮袢压在胸带上，固定扣和可摆动的吊环一横一纵，扣轴是吊环的转心。
  s.lens(parent,cloak,HIDE,at(0,-.018,.013),[.019,.031,.019],{rot,sides:16})
  s.lens(parent,brass,METAL,at(0,-.001,.028),[.009,.009,.005],{rot,sides:11})
  const lean=1.084
  s.band(parent,brass,METAL,.014,.0031,at(0,-.062+.014*Math.cos(lean),.043-.014*Math.sin(lean)),{
    rot:[-lean,a,0,'YXZ'],sides:24,
  })
  const nod=s.joint(parent,...at(0,-.062,.043))
  nod.rotation.set(0,a,0,'YXZ')
  s.band(nod,brass,METAL,.017,.0031,[0,-.0106,0],{rot:[0,Math.PI/2,0],sides:24})
  s.loft(nod,'#cf9652',METAL,[
    [-.103,.046,.046],[-.097,.047,.047],[-.084,.041,.041],
    [-.052,.033,.033],[-.036,.028,.028],[-.029,.018,.018],[-.026,.007,.007],
  ],{sides:22})
  s.loft(nod,'#774822',METAL,[
    [-.103,.046,.046],[-.094,.042,.042],[-.073,.033,.033],[-.045,.027,.027],[-.033,.005,.005],
  ],{sides:19})
  s.lens(nod,'#9a592c',METAL,[0,-.098,0],[.013,.018,.013],{sides:11})
  s.stitch(nod,'#89592d',METAL,.004,[[0,-.034,0],[0,-.079,0],[0,-.096,0]],{sides:7,rings:5})
  s.band(nod,'#f2c780',METAL,.046,.0039,[0,-.102,0],{rot:[Math.PI*.5,0,0],sides:23})
  s.band(nod,'#e4b16d',METAL,.037,.0016,[0,-.068,0],{rot:[Math.PI*.5,0,0],sides:21,detail:true})
  return nod
}

function breastplate(s,neck) {
  const collar=s.joint(neck,0,.191,.124)
  collar.rotation.x=.426
  s.loft(collar,cloak,HIDE,[
    [-.057,.219,.225],[-.057,.228,.234],[-.053,.232,.238],[-.045,.231,.237],
    [.041,.207,.211],[.048,.205,.209],[.052,.202,.205],[.052,.192,.194],
  ],{sides:44})
  for(const sign of sides){
    const r=sign<0?.23:.208
    s.band(collar,brass,METAL,r,.0039,[0,sign*.041,0],{
      rot:[Math.PI/2,0,0],sides:44,shape:p=>{p.z*=sign<0?1.026:1.018},
    })
  }
  for(const side of sides){
    // 胸带两侧各嵌一只小卷匣，皮缰沿卷芯外侧引出。匣面有一圈黄铜护边。
    const pos=[.241*side,.006,.033],rot=[0,0,-side*Math.PI/2]
    s.loft(collar,'#61291b',HIDE,[
      [-.027,.03,.03],[-.022,.035,.035],[.014,.034,.034],[.022,.031,.031],
    ],{pos,rot,sides:22,caps:true})
    s.band(collar,brass,METAL,.031,.0037,[.263*side,.006,.033],{rot:[0,Math.PI/2,0],sides:22})
    s.lens(collar,brass,METAL,[.264*side,.006,.033],[.005,.009,.009])
  }
  return collar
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

// 上层和里衬沿同一条滚边合拢。先铺两面，再缝四边，滚边的金线沿着布面走。
function panel(s,body,nx,ny,mat,kind,patch,edging) {
  function piece(w,h,uv,code=mat,type=kind,detail=false) {
    const at=(u,t)=>patch(...uv(u,t))
    s.plane(body,code,type,w,h,(u,t)=>at(u,t).point,{
      detail,bind:(t,u)=>at(u,t).bind,
      tint(c,p,u,t){
        if(type===METAL)return
        const [x,z,y]=uv(u,t)
        const edge=1-smooth(0,.098,Math.min(x,1-x,z,1-z))
        c.multiplyScalar(.734+.276*y-.128*edge+.015*Math.cos(18*TAU*x))
      },
    })
  }
  piece(nx,ny,(u,t)=>[u,t,1])
  piece(nx,ny,(u,t)=>[1-u,t,0])
  const seam=[
    (u,v)=>[u,v],(u,v)=>[1-v,u],
    (u,v)=>[1-u,1-v],(u,v)=>[v,1-u],
  ]
  for(const [i,side] of seam.entries()){
    const count=i%2?ny:nx
    piece(count,4,(u,t)=>[...side(u,-.007*Math.sin(t*Math.PI)*smooth(0,.11,Math.min(u,1-u))),t])
    if(edging)piece(count,3,(u,t)=>{
      const v=(i%2?.038:.016)+(i%2?.017:.009)*t
      const a=i%2?.016:.038
      return [...side(a+u*(1-2*a),v),1.009+.038*Math.sin(t*Math.PI)]
    },brass,METAL,true)
  }
}

function harness(s,body,drape,cushion) {
  // 鞍毯内面跟着脊背弯曲，后角收进臀肌和大腿之间的凹口。两侧都保留绒面厚度。
  function blanket(u,t,layer){
    const edge=(2*u-1)**2,cross=2*t-1
    const angle=1.673*cross*(1-.108*edge**5)
    const shoulder=smooth(.12,.954,Math.abs(cross))
    const row=mix(2.266+.83*shoulder,5.372+.107*shoulder,u)
    const depth=.0011+.021*layer+.0036*shoulder+.003*edge
    return drape(row,angle,depth)
  }
  panel(s,body,26,42,scarlet,WOOL,blanket,true)
  // 鞍座中间略低，前后桥上卷。压力从座面向里衬衰减，到鞍毯处为零。
  const seat=(u,t,height)=>{
    const lip=(2*u-1)**2,side=(2*t-1)**2
    const row=3.728+(u-.5)*(2.386-.397*side**2)
    const angle=(t-.5)*(1.389-.211*lip**2)
    const bridge=.039*smooth(.141,.871,lip)-.013*smooth(.827,1,lip)
    const depth=.021+(.056+bridge-.018*side-.008*side**4)*height
    const piece=drape(row,angle,depth)
    piece.bind=[body,cushion,smooth(0,1,height)]
    return piece
  }
  panel(s,body,32,24,'#783c22',HIDE,seat,false)
  // 肚带从鞍座两端穿过，沿毯边收向腹部。铜框两侧落在带外，横舌穿过中央扣眼。
  function girth(u,t,layer){
    const a=.471+t*(TAU-.942),angle=a>Math.PI?a-TAU:a
    const over=1-smooth(1.676,1.967,Math.abs(angle))
    const depth=.0028+.0244*over+.009*layer
    return drape(3.859+(u-.5)*.398,angle,depth)
  }
  panel(s,body,6,52,'#613220',HIDE,girth,false)
  for(const side of sides){
    const buckle=(z,y,d)=>drape(3.859+z*5.85,side*(1.171-y*3.56),d)
    const edge=Array.from({length:33},(_,i)=>{
      const a=TAU*i/32
      const shoulder=x=>Math.tanh(1.217*x)/Math.tanh(1.217)
      const z=.044*shoulder(Math.cos(a)),y=.043*shoulder(Math.sin(a))
      return [z,y]
    })
    const brassLine=(points,r)=>{
      const at=t=>{
        const i=t*(points.length-1),j=Math.min(Math.floor(i),points.length-2)
        const [z,y]=points[j]
        return buckle(mix(z,points[j+1][0],i-j),mix(y,points[j+1][1],i-j),.041)
      }
      const line=points.map((p,i)=>at(i/(points.length-1)).point.toArray())
      s.stitch(body,brass,METAL,r,line,{sides:8,rings:points.length-1,bind:t=>at(t).bind})
    }
    brassLine(edge,.0067)
    brassLine([[0,-.041],[0,-.023],[0,-.006],[0,.006]],.0052)
    for(const y of [.008,.082,.118]){
      const {point,bind}=buckle(0,y,.036)
      s.lens(body,y===.008?brass:umber,y===.008?METAL:HIDE,point.toArray(),[.0079,.0077,.0083],
        {sides:9,detail:y!==.008,bind:()=>bind})
    }
  }
}

function leg(s,body,side,fore) {
  const thigh=fore?.466:.431,shin=fore?.409:.404
  const limb=hinge(s,body,[side*(fore?.144:.137),fore?.066:.022,fore?.326:-.354],thigh,shin)
  // 后肢的跗突朝后，前肢的腕骨朝前。内侧落在胸腹里，外侧收进肩胛和臀部。
  const fold=limb.fold(.14,v(-side*(fore?.049:.056),.007,fore?-.027:.029),true)
  const fetlock=s.joint(limb.end,0,shin,0)
  const hickory=color('#543228'),biscuit=color('#e0b982'),honey=color('#d7904c')
  const knee=fore?[
    [-.145,.041,.043,.002],[-.077,.049,.051,.004],[-.031,.057,.061,.009],
    [.006,.061,.067,.012],[.051,.063,.065,.002],[.118,.066,.076,-.012],
    [.211,.074,.094,-.021],[.299,.092,.124,-.029],[.367,.103,.135,-.017],
    [.437,.113,.139,-.004],[.513,.105,.119,.004],[.574,.062,.081,.004],[.61,.006,.01],
  ]:[
    [-.147,.042,.044],[-.076,.051,.058,-.004],[-.025,.058,.071,-.014],
    [.006,.064,.084,-.02],[.031,.062,.083,-.013],[.071,.066,.078,.004],
    [.134,.083,.104,.023],[.209,.111,.147,.043],[.292,.128,.164,.035],
    [.37,.144,.17,.012],[.446,.141,.159,-.009],[.51,.111,.117,-.012],
    [.561,.062,.067,-.008],[.584,.012,.013],
  ]
  s.loft(limb.lower,chestnut,FUR,[
    [-shin-.092,.022,.029,.029],[-shin-.073,.039,.046,.024],[-shin-.042,.044,.048,.013],
    [-shin-.011,.048,.055,-.003],[-shin+.018,.048,.055,-.006],
    [-shin+.056,.041,.042,-.002],[-shin+.092,.037,.039],
    [-.24,.036,.039,.001],...knee,
  ],{
    sides:22,rings:42,caps:true,
    bind(t,u,p){
      if(p.y<-shin+.199)return [limb.lower,fetlock,1-smooth(-shin-.081,-shin+.199,p.y)]
      return fold(t,u,p)
    },
    tint(c,p,u){
      const inner=.5-.5*side*Math.sin(u*TAU)
      c.lerp(honey,.396*inner*smooth(.08,.312,p.y))
      c.lerp(hickory,.823*(1-smooth(-.132,.197,p.y)))
      c.lerp(biscuit,.849*(1-smooth(-shin+.008,-shin+.114,p.y+.009*Math.cos(14*TAU*u))))
      c.multiplyScalar(.772+.206*smooth(-.152,.192,p.y)+.167*inner)
    },
  })
  const hoof=s.joint(limb.end,0,-.076,.026)
  for(const toe of sides) {
    // 两瓣在蹄跟靠拢，到前缘微张，蹄底定位在共同切面上。
    s.loft(hoof,'#4b3025',HIDE,[
      [-.067,.021,.064,.021],[-.066,.025,.073,.021],[-.061,.028,.08,.022],
      [-.052,.029,.081,.022],[-.032,.029,.071,.016],[-.007,.027,.058,.006],
      [.008,.022,.047,.003],[.014,.013,.033,.003],
    ],{
      sides:18,rings:21,pos:[toe*.032,0,0],caps:true,
      relief(p){p.x+=toe*.006*smooth(-.016,.093,p.z);return p},
      tint(c,p,u){c.multiplyScalar((.38+.636*smooth(-.064,-.013,p.y))*(.911+.137*Math.cos(u*TAU)))},
    })
    s.string(limb.end,'#5c3a29',HIDE,[
      [toe*.029,.008,-.036,.01],[toe*.032,-.009,-.045,.014],
      [toe*.035,-.026,-.049,.01],[toe*.034,-.035,-.054,.002],
    ],{sides:10,detail:true})
  }
  return {...limb,side,fore,hoof}
}

// 沿脊背、胸骨两条轮廓取截面。腰背较平，肩胛处转成斜截面，胸骨连续抬升到锁带下沿。
function coat(s,body,neck,saddle) {
  const throat=s.joint(neck,0,-neck.position.y,-neck.position.z)
  const sternum=s.joint(body)
  const scarf=(y,w,d)=>{
    const co=Math.cos(.426),si=Math.sin(.426)
    const top=.298+y*co,center=.466+y*si
    return [top+d*si,center-d*co,top-d*si,center+d*co,w]
  }
  const section=[
    [.055,-.605,.039,-.605,.008],[.197,-.552,-.167,-.539,.167],
    [.249,-.404,-.269,-.382,.24],[.244,-.231,-.301,-.209,.253],
    [.238,-.054,-.327,-.016,.257],[.244,.035,-.324,.162,.25],
    [.256,.111,-.288,.342,.245],[.271,.157,-.199,.509,.237],
    [.287,.186,-.043,.611,.231],
    scarf(-.094,.227,.236),scarf(-.053,.22,.226),scarf(.002,.207,.213),
    scarf(.052,.193,.195),scarf(.124,.153,.164),scarf(.205,.129,.138),
    scarf(.267,.093,.098),scarf(.304,.043,.042),
  ]
  const rings=(section.length-1)*4
  const outline=section.map(([a,b,c,d,w])=>[(a+c)*.5,w,(d-b)*.5,(b+d)*.5])
  const contour=section.map(([a,,c],i)=>[i,(a-c)*.5])
  const tilt=Array.from({length:rings+1},(_,j)=>interpolate(contour,Math.min(section.length-2,j>>2),1,j*.25))
  const honey=color('#ddb376'),ivory=color('#f2d29d'),mocha=color('#743f28')
  const back=[]
  function seam(row,u){
    const underside=.5+.5*Math.cos(u*TAU)
    const start=4.91-2.523*underside,mid=7.171-1.451*underside
    return row<mid?[body,sternum,smooth(start,mid,row)]:[sternum,throat,smooth(mid,9.438,row)]
  }
  s.loft(body,chestnut,FUR,outline,{
    rings,sides:44,caps:true,
    relief(p,u,t){
      const a=TAU*u,front=Math.cos(a),row=t*(section.length-1)
      p.y-=tilt[Math.round(t*rings)]*front
      const chest=smooth(6,8.4,row)*(1-smooth(8.6,10.1,row))*smooth(.556,.991,front)
      p.z+=chest*(.022+.011*Math.cos(22*a+.21*Math.sin(17*a)+row*.31))
      p.y-=chest*(.016+.009*Math.cos(22*a+row*.31))
      if(row>=2&&row<=6)(back[Math.round(4*row)]??=[])[Math.round(44*u)]=p.clone()
      return p
    },
    bind(t,u){
      // 低头时胸毛会聚，背皮相对展开。分两段分摊弯度，避免胸前在最深处反折。
      return seam(t*(section.length-1),u)
    },
    tint(c,p,u,t){
      const a=TAU*u,front=Math.cos(a),row=t*(section.length-1)
      const bib=smooth(5.4,8.25,row)
      c.lerp(mocha,.386*smooth(.26,.939,-front))
      c.lerp(honey,.768*smooth(.215,.93,front+.096*Math.cos(2.46*row+3*a)))
      c.lerp(ivory,.827*bib*smooth(.526,.913,front+.036*Math.sin(32*a+.75*row)))
      c.multiplyScalar(.908+.101*Math.sin(1.14*row)-.189*smooth(8.971,10.46,row)*(1-smooth(11.43,12.68,row)))
    },
  })
  // 使用刚做好的背毛截面铺毯，蒙皮权重也从同一截面取得。
  function drape(row,angle,depth){
    const u=.5-angle/TAU,r=4*row,c=44*u,i=Math.floor(r),j=Math.min(43,Math.floor(c))
    const at=y=>back[y][j].clone().lerp(back[y][j+1],c-j)
    const point=at(i).lerp(at(i+1),r-i)
    point.x+=depth*Math.sin(angle)
    point.y+=depth*Math.cos(angle)
    return {point,bind:seam(row,u)}
  }
  const cushion=s.joint(body)
  cushion.add(saddle)
  harness(s,body,drape,cushion)
  // 扣眼缝在毯边而非刚性的躯干轴上。转头时沿用同一肩部截面的蒙皮权重。
  const clips=sides.map(side=>{
    const {point,bind}=drape(5.11,side*1.53,.048)
    const offset=x=>[point.x+side*x,point.y,point.z]
    const pin={bind:()=>bind}
    s.stitch(body,'#703623',HIDE,.012,[offset(-.034),offset(-.023),offset(-.013)],pin)
    s.band(body,brass,METAL,.018,.0043,offset(-.005),{sides:20,...pin})
    s.stitch(body,brass,METAL,.0036,[offset(-.021),offset(-.005),offset(.01)],pin)
    return {point,weight:bind[2]}
  })
  const latch=i=>{
    const {point,weight}=clips[i]
    return body.localToWorld(point.clone()).lerp(sternum.localToWorld(point.clone()),weight)
  }
  return {sternum,cushion,latch}
}


export function makeDeer(parent) {
  const s=workshop(parent,'deer')
  const body=s.joint(s.base,0,.936,0)
  // 宽阔的躯干在肩胛处接入颈根，统一处理背脊和胸毛。
  const tail=s.joint(body,0,.133,-.479)
  s.string(tail,cream,FUR,[[0,0,0,.029],[0,.016,-.081,.076],[0,-.027,-.149,.058],[0,-.076,-.167,.003]],
    {sides:15,plume:.128})
  const neck=s.joint(body,0,.107,.342)

  const collar=breastplate(s,neck)
  const bells=[-.749,0,.749].map(a=>bell(s,collar,a))
  const features=headModel(s,neck)
  const saddle=s.joint(body,0,.244,-.067)
  const legs=[]
  for(const side of sides)for(const fore of [true,false])legs.push(leg(s,body,side,fore))
  const {sternum,cushion,latch}=coat(s,body,neck,saddle)
  s.target(body,.287,0,.01,.256)
  s.target(body,.308,0,-.017,-.176)
  s.target(neck,.225,0,.144,.118)
  s.volume(body,.292,0,-.036,.25)
  s.volume(body,.283,0,-.037,-.244)
  s.volume(neck,.215,0,.105,.126)
  const trail=[new Float64Array(1560),new Float64Array(1560)]
  const actor=s.finish(),tip=[]
  const {bone,position}=actor.blocks[0].geometry.attributes
  for(let i=0;i<bone.count;i++){
    if(bone.getX(i)===features.nose.userData.bone&&position.getZ(i)>.019)tip.push(v().fromBufferAttribute(position,i))
  }
  return {...actor,body,tail,neck,sternum,saddle,cushion,latch,legs,bells,collar,trail,tip,...features}
}

