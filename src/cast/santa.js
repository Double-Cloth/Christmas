import { color, mix, smooth, TAU, v } from '../shared.js'
import { chain, EYE, FUR, HIDE, hinge, KNIT, LIGHT, METAL, WOOL, workshop } from './sculpt.js'

const wool='#f9edd7', cream='#efe1c6', white='#fff3db'
const gold='#ce9b57', umber='#47241a', cordovan='#832332', claret='#9d2234', wine='#651725'
const sides=[-1,1]

// 短绒边的起伏跟随衣服截面，避免一圈等大的绒球。
function trim(s,node,y,w,d,h,z=0,red=false) {
  const c=red?wine:wool
  const neckline=w>.363&&y>.53
  const shape=p=>{if(neckline&&p.z>.077)p.z=.077+.36*(p.z-.077)}
  s.loft(node,c,WOOL,[
    [y-h*.55,w*.89,d*.89,z],[y-h*.413,w*.981,d*.981,z],
    [y,w,d,z],[y+h*.397,w*.985,d*.978,z],[y+h*.51,w*.9,d*.9,z],
  ],{sides:52,shape,plume:.022,folds:21,tint:(c,p,u,t)=>c.multiplyScalar(.713+.31*Math.sin(t*Math.PI))})
  const count=Math.ceil(2*Math.PI*w/(.348*h))
  for(let j=0;j<count;j++) {
    const a=TAU*j/count
    const f=Math.sin(j*7.75), k=.196+.073*Math.sin(j*33.85)
    s.lens(node,c,WOOL,[Math.sin(a)*w*.966,y+h*f*.17,z+Math.cos(a)*d*.965],
      [k*h,.278*h,.139*h],{rot:[.15*f,a,.23*f],shape,sides:9,rings:5,detail:true})
  }
}

function glove(s,body,side) {
  const arm=hinge(s,body,[side*.262,.572,.029],.303,.247)
  s.loft(arm.upper,claret,WOOL,[
    [-.344,.012,.023],[-.321,.089,.084],[-.257,.109,.108],[-.224,.107,.114],
    [-.154,.118,.133],[-.055,.127,.133],[.011,.119,.117],[.079,.088,.082],[.11,.015,.015],
  ],{plume:.049,folds:6,sides:22})
  s.loft(arm.lower,cordovan,WOOL,[
    [-.23,.06,.071],[-.201,.106,.094],[-.127,.107,.103],[-.063,.098,.107],
    [-.025,.106,.109],[.017,.098,.088],[.054,.045,.041],
  ],{sides:19,plume:.053,folds:6})
  trim(s,arm.lower,-.194,.122,.119,.117)
  s.band(arm.lower,gold,METAL,.101,.0044,[0,-.118,0],{rot:[Math.PI/2,0,0],detail:true})
  const palm=arm.end
  s.loft(palm,'#713420',HIDE,[
    [-.184,.001,.001,.033],[-.169,.029,.053,.026],[-.114,.049,.079,.009],
    [-.061,.062,.082,.004],[.004,.052,.072],[.038,.048,.057],[.047,.029,.025],
  ],{sides:19})
  s.string(palm,'#793621',HIDE,[
    [0,-.041,.038,.041],[side*-.028,-.07,.079,.034],
    [side*-.052,-.111,.089,.022],[side*-.054,-.124,.081,.003],
  ],{sides:13})
  const finger=s.joint(palm,0,-.061,.044)
  s.string(finger,'#713420',HIDE,[
    [0,0,0,.028],[0,-.059,.011,.029],[side*-.012,-.106,.006,.022],[side*-.02,-.119,.001,.003],
  ],{sides:10})
  s.stitch(palm,'#d49962',HIDE,.0023,[
    [side*.033,-.008,-.048],[side*.049,-.083,-.043],[side*.051,-.106,-.016],
    [side*.049,-.106,.024],[side*.038,-.024,.039],
  ],{detail:true})
  arm.finger=finger
  arm.grip=s.joint(palm,-.033*side,-.107,.033)
  return arm
}

function boot(s,body,side) {
  const limb=hinge(s,body,[side*.167,.027,0],.311,.291)
  limb.pad=v(0,-.104,.071)
  s.loft(limb.upper,wine,WOOL,[
    [-.36,.032,.038],[-.324,.098,.112],[-.284,.117,.119],[-.233,.124,.128],
    [-.143,.13,.141],[-.011,.138,.146],[.058,.09,.08],
  ],{sides:18,plume:.043,folds:6})
  // 靴筒向脚踝收圆。收脚和深蹲时靴口沿脚背滚过，底圈仍留在鞋面内。
  s.loft(limb.lower,'#47221a',HIDE,[
    [-.296,.015,.016],[-.287,.07,.072],[-.275,.082,.081],[-.242,.092,.094],
    [-.217,.097,.106],[-.184,.106,.111],[-.115,.108,.107],
    [-.062,.113,.119],[-.021,.105,.113],[.039,.089,.091],
  ],{sides:19,plume:.028})
  trim(s,limb.lower,-.094,.128,.136,.074,0,true)
  s.band(limb.lower,'#b8824c',METAL,.121,.004,[0,-.067,0],{rot:[Math.PI*.5,0,0]})
  s.loft(limb.end,'#241715',HIDE,[
    [-.104,.088,.178,.071],[-.099,.109,.189,.071],[-.067,.113,.196,.074],[-.058,.102,.183,.073],
  ],{sides:24})
  s.loft(limb.end,'#4b281c',HIDE,[
    [-.064,.109,.193,.071],[-.044,.114,.19,.079],[-.013,.117,.187,.08],[.016,.109,.17,.067],
    [.043,.105,.138,.035],[.077,.094,.091,0],
  ],{sides:26})
  s.stitch(limb.end,'#a3734a',HIDE,.0032,Array.from({length:25},(_,i)=>{
    const a=i*TAU/24
    return [.114*Math.sin(a),-.057,.073+.194*Math.cos(a)]
  }),{detail:true})
  s.volume(limb.end,.123,0,.031,0)
  return limb
}

function tailoring(s,body,hem,waist) {
  const bind=(t,u,p)=>p.y<.131?[hem,waist,smooth(-.041,.131,p.y)]:[waist,body,smooth(.246,.505,p.y)]
  const bodyShade=(c,p,u,t)=>{
    const depth=smooth(.061,.437,t)*(1-smooth(.623,.951,t))
    c.multiplyScalar(.74+.262*depth+.032*Math.cos(u*TAU*17))
  }
  s.loft(body,claret,WOOL,[
    [-.187,.427,.388,.004],[-.146,.468,.414,.004],[-.082,.455,.398,.014],
    [.031,.439,.391,.025],[.132,.43,.389,.027],[.22,.427,.368,.026],
    [.272,.406,.341,.032],[.368,.415,.353,.024],[.469,.387,.329,.011],
    [.564,.345,.287,.009],[.635,.248,.19,.014],[.676,.179,.165,.032],
  ],{sides:56,plume:.015,folds:13,tint:bodyShade,bind})
  trim(s,hem,-.151,.489,.447,.128,.012)
  trim(s,body,.603,.389,.333,.162,.032)
  s.string(body,cream,WOOL,[
    [0,-.107,.417,.052,.025],[0,.09,.41,.045,.023],[0,.177,.35,.044,.008],[0,.237,.349,.044,.008],
    [0,.41,.368,.041,.019],[0,.593,.29,.063,.038],
  ],{sides:19,plume:.066,bind})
  for(const [y,z] of [[.027,.431],[.354,.393],[.501,.348]]) {
    s.lens(body,gold,METAL,[0,y,z],[.027,.028,.016],{sides:14,bind})
  }
  s.loft(waist,'#402019',HIDE,[
    [.129,.427,.385,.023],[.14,.443,.398,.023],[.205,.439,.393,.023],
    [.244,.431,.375,.028],[.253,.416,.367,.026],
  ],{sides:48})
  for(const side of sides) {
    s.stitch(waist,side<0?'#c49055':'#7b4a2a',HIDE,.0041,Array.from({length:39},(_,j)=>{
      const a=j*TAU/38
      return [(.436-side*.006)*Math.sin(a),.19+side*.042,.025+(.39-side*.013)*Math.cos(a)]
    }),{detail:true})
    for(let i=0;i<6;i++){
      const a=side*(.331+i*.12),y=.058+.005*Math.cos(i*2.1)
      const x=.439*Math.sin(a),z=.027+.392*Math.cos(a)
      s.string(body,'#c8664d',KNIT,[
        [x-.013,y+.012,z+.014,.002],[x,y,z+.009,.0037],[x+.013,y+.012,z+.003,.002],
      ],{sides:5,detail:true,bind})
    }
  }
  const buckle=[[-.091,.124,.435],[-.106,.132,.435],[-.11,.175,.435],[-.104,.251,.433],
    [-.084,.259,.433],[.089,.259,.433],[.11,.246,.433],[.11,.141,.434],
    [.098,.124,.435],[-.091,.124,.435]]
  s.stitch(waist,gold,METAL,.0157,buckle,{sides:10,rings:48})
  s.stitch(waist,'#be8741',METAL,.0074,[[.104,.198,.437],[.012,.19,.444],[-.053,.191,.445]])
  for(let k=0;k<4;k++) {
    const a=.343+k*.144
    s.band(waist,gold,METAL,.012,.0028,[.44*Math.sin(a),.193,.025+.396*Math.cos(a)],{rot:[0,a,0],detail:true})
  }
  for(const side of sides){
    s.string(body,umber,HIDE,[
      [side*.245,.198,.312,.028],[side*.254,.398,.293,.029],[side*.269,.593,.237,.028],
      [side*.224,.65,.046,.036],[side*.198,.641,-.201,.039],[side*.186,.532,-.296,.039],
    ],{sides:11,bind})
    // 口袋沿同一腰围截面弯曲，坐下后袋口与前襟一起折起。
    const pocket=(x,y,z)=>{
      const angle=side*.861+x/.439
      y-=.17*side*x
      const flare=.024*(1-smooth(-.105,.096,y))
      return v((.433+z+flare)*Math.sin(angle),y,.023+(.389+z+.54*flare)*Math.cos(angle))
    }
    s.loft(body,wine,WOOL,[
      [-.092,.021,.004],[-.061,.102,.012],[-.006,.121,.018],[.066,.121,.022],[.089,.117,.021],
    ],{sides:22,bind,relief:p=>pocket(p.x,p.y,p.z+.006)})
    const rim=Array.from({length:12},(_,i)=>{
      const x=(i/11-.5)*.244
      return [...pocket(x,.088,.015),.015]
    })
    s.string(body,cordovan,KNIT,rim,{sides:9,bind})
  }
}

function beard(s,head) {
  const chin=s.joint(head,0,-.12,.103)
  s.loft(chin,cream,WOOL,[
    [-.327,.009,.012,.179],[-.263,.083,.049,.183],[-.214,.139,.082,.167],
    [-.162,.196,.092,.148],[-.071,.233,.113,.091],[.018,.236,.11,.061],[.092,.119,.062,.038],
  ],{plume:.071,folds:17,sides:46})
  const curl=chain(s,chin,[v(0,-.106,.088),v(0,-.223,.19)])
  for(let row=0;row<3;row++)for(let j=-4;j<=4;j++) {
    const x=j*.043,a=Math.abs(j)*.25
    const y=-row*.068+.046*a-.053*(1-a)+.01*Math.sin(j*2.54+row)
    const d=.118+.071*row-.062*a
    const len=(.211-row*.031)*(1-.22*a)+.024*Math.sin(j*7.2+row*3.61)
    const way=j<0?-1:1
    const side=x*(1.-.079*row)
    const w=.036-row*.0031
    const rows=[
      [side,y+.017,d,w*.59],[side*1.061,y-.037,d+.046,w],
      [side*.923,y-len*.55,d+.079,w*.856],[side*.762-.019*way,y-len*.828,d+.067,w*.563],
      [side*.592-.022*way,y-len*.978,d+.048,w*.254],[side*.603+.016*way,y-len,d+.047,.0006],
    ]
    s.string(chin,(j+row)%3===0?white:wool,WOOL,rows,{
      sides:11,rings:14,plume:.074,folds:6,bind:(t,u,p)=>curl.bind((-p.y+.011)/.26),
      tint:(c,p,u,t)=>c.multiplyScalar(.68+.24*t+.126*Math.sin(Math.PI*u)),
    })
  }
  return curl.nodes
}

function face(s,body) {
  const head=s.joint(body,0,.821,.039)
  const pink=color('#f78470')
  s.loft(head,'#efb289',FUR,[
    [-.238,.026,.049,.032],[-.194,.137,.159,.021],[-.133,.21,.208,.009],
    [-.051,.232,.228,.006],[.042,.227,.214,.003],[.123,.199,.189,-.012],
    [.172,.161,.156,-.011],[.214,.104,.121,-.024],[.232,.001,.001,-.037],
  ],{sides:52,rings:36,tint:(c,p)=>{
    const cheek=Math.exp(-(((Math.abs(p.x)-.142)/.052)**2+((p.y+.054)/.062)**2))
    c.lerp(pink,.89*cheek*smooth(.045,.153,p.z))
  }})
  s.lens(head,'#701926',HIDE,[0,-.107,.268],[.059,.032,.019],{sides:23})
  s.lens(head,'#ef8768',FUR,[0,-.12,.285],[.031,.009,.004],{sides:14})
  const eyes=[], brows=[]
  const old=beard(s,head)
  for(const side of sides){
    s.lens(head,'#e99574',FUR,[side*.222,-.025,.019],[.052,.067,.034],{rot:[.16,side*.375,.077],sides:14})
    const eye=s.eye(head,side,.092,.013,.202,.377,.027,.034,'#efae88')
    eyes.push(eye)
    s.lens(eye,'#4d2721',EYE,[0,0,0],[.027,.034,.017],{sides:20})
    s.lens(eye,'#241920',EYE,[-side*.003,.001,.007],[.022,.029,.014],{sides:15})
    s.lens(eye,'#fffbde',LIGHT,[-.006,.012,.019],[.0058,.006,.002],{sides:11})
    const brow=s.joint(head,side*.091,.067,.195)
    s.string(brow,white,WOOL,[
      [-side*.047,.001,.008,.004],[-side*.023,.009,.011,.021],[side*.014,.011,-.006,.024],
      [side*.045,.006,-.02,.018],[side*.074,-.009,-.048,.003],
    ],{sides:12,plume:.084})
    brows.push(brow)
    s.band(head,'#dfae68',METAL,.067,.0045,[side*.101,-.017,.239],{rot:[-.031,side*.243,0],sides:33})
    s.stitch(head,gold,METAL,.0038,[
      [side*.166,-.004,.221],[side*.212,-.003,.148],[side*.232,.005,.059],[side*.237,-.01,.017],
    ],{sides:7})
    s.lens(head,'#ffc2a1',FUR,[side*.154,-.046,.152],[.041,.047,.029],{sides:16})
    for(let k=0;k<6;k++) {
      const x=side*(.219+.01*Math.cos(k)),z=.061-.041*k
      s.string(head,cream,WOOL,[
        [x*.875,.105,z,.023],[x,.058,z,.042],[x*1.005,-.018,z+.02,.042],
        [x,-.112,z+.027,.037],[x*.781,-.189,z+.042,.005],
      ],{sides:9,plume:.062})
    }
    for(let j=0;j<4;j++) {
      const y=-.054-.012*j
      const d=.265+.006*j, w=.027-.002*j
      s.string(head,j%2?wool:white,WOOL,[
        [side*.006,y+.014,d,w*.414],[side*.055,y+.006,d+.007,w],
        [side*.102,y-.029,d-.009,w*.921],[side*.14,y-.027,d-.043,w*.679],
        [side*.163,y-.014,d-.076,.005],
      ],{sides:11,plume:.065})
    }
  }
  s.stitch(head,gold,METAL,.0047,[[-.044,-.012,.254],[0,.006,.262],[.044,-.012,.254]])
  s.lens(head,'#f28b68',FUR,[0,-.047,.247],[.064,.053,.063],{sides:23})
  s.lens(head,'#ffb694',FUR,[-.014,-.031,.304],[.017,.009,.004],{sides:10,detail:true})
  s.volume(head,.226,0,-.011,.016)
  s.volume(old[0],.184,0,-.106,.125)
  return {head,beard:old,eyes,brows}
}

function stockingCap(s,head) {
  const hat=s.joint(head,0,.143,-.014)
  const woolBand=s.joint(hat)
  trim(s,woolBand,0,.257,.245,.122)
  const crown=s.joint(hat,0,.017,.005)
  s.string(crown,claret,WOOL,[
    [0,-.018,0,.225,.216],[.004,.077,-.012,.217,.205],
    [.035,.17,-.028,.166,.165],[.121,.241,-.049,.128,.131],
    [.232,.245,-.06,.091,.098],[.321,.191,-.047,.066,.072],
    [.367,.083,-.029,.046,.044],[.365,.013,.002,.012,.016],
  ],{sides:38,rings:32,plume:.061,folds:9,twist:.61})
  s.stitch(crown,'#ae3040',KNIT,.0048,[
    [-.159,.019,.151],[-.074,.148,.123],[.048,.238,.077],[.189,.255,.054],[.296,.184,.026],[.343,.09,.019],
  ],{detail:true})
  const cord=s.joint(crown,.365,.027,.002)
  s.string(cord,wine,KNIT,[[0,.02,0,.028],[0,-.027,0,.014],[0,-.071,.002,.008]],{sides:9})
  s.lens(cord,wool,WOOL,[0,-.114,.003],[.081,.084,.08],{sides:19})
  for(let j=0;j<32;j++) {
    const a=2.399*j, y=(j/32-.5)*1.95
    const r=.067*Math.sqrt(1-y*y)
    s.lens(cord,j%2?cream:white,WOOL,[Math.cos(a)*r,-.114+y*.067,Math.sin(a)*r],[.021,.022,.022],
      {detail:true,sides:7,rings:5})
  }
  return {hat,crown,cord}
}

// 布袋的束口和翻边分别蒙皮。打开时袋腹展开成方角，袋口比盒子稍宽。
function parcelBag(s,body) {
  const sack=s.joint(body,.083,.336,-.561)
  const cord=s.joint(sack)
  const mouth=s.joint(sack)
  const straps=[]
  const y0=-.437, y1=.541
  const point=(u,y,extra=0)=>{
    const a=u*TAU, sin=Math.sin(a),cos=Math.cos(a)
    const bottom=smooth(-.437,-.31,y)
    const upper=smooth(.113,.395,y)
    const cuff=smooth(.363,.516,y)
    const corner=2.41+3.44*bottom-1.39*upper
    const square=(Math.abs(sin)**corner+Math.abs(cos)**corner)**(-1/corner)
    const folds=.039*Math.sin(15*a+1.1*Math.cos(y*3.71))
      +.027*Math.sin(9*a+y*4.03)+.023*Math.sin(19*a-y*2.71)
    const width=.498+.531*bottom-.118*upper+.086*cuff
    const k=width*(1+folds*(.28+.917*upper)+.031*Math.sin(y*6.+a*2.))+extra
    return v(.383*k*sin*square,y+.027*Math.sin(a*7+.216)*cuff,.286*k*cos*square)
  }
  const bind=(t,u,p)=>{
    if(p.y<.372)return [sack,cord,smooth(-.023,.354,p.y)]
    return [cord,mouth,smooth(.372,.499,p.y)]
  }
  const tint=(c,p,u,t)=>{
    const ripple=Math.sin(u*TAU*15+1.1*Math.cos(p.y*3.71))+.457*Math.sin(u*TAU*19-p.y*2.71)
    c.multiplyScalar((.874+.126*ripple+.044*Math.cos(t*18))*(.592+.403*smooth(y0,-.113,p.y)))
  }
  const panel=(low,high,width,hue,mat,ny,detail=false)=>
    s.plane(sack,hue,mat,96,ny,(u,t)=>point(u,mix(low,high,t),width),{bind,tint,detail})
  panel(y0,y1,0,'#876143',KNIT,42)
  panel(.354,.53,.01,'#813134',WOOL,11)
  panel(-.337,-.276,.022,'#693626',HIDE,4,true)
  s.lens(sack,'#382112',KNIT,[0,-.428,0],[.189,.015,.149],{sides:27})
  const ring=(y,size,hue,width,detail=false)=>{
    const points=Array.from({length:97},(_,j)=>point(j/96,y,width).toArray())
    s.stitch(sack,hue,KNIT,size,points,{bind,rings:96,sides:6,detail})
  }
  ring(.331,.0096,gold,.014)
  ring(.359,.0075,'#ecd19c',.027)
  ring(.528,.015,'#d39f5c',.031)
  ring(.444,.0038,'#bf8044',.023,true)
  ring(-.296,.0046,'#be894e',.027,true)
  // 袋面绣六瓣雪晶。针脚沿起伏的织面，金线与红绒滚边随束口一起收放。
  const needle=(x,y)=>point(x*.422,y,.018).toArray()
  for(let j=0;j<6;j++) {
    const a=j*TAU/6
    const stitch=(start,end,r=.0038)=>{
      const points=Array.from({length:8},(_,i)=>needle(mix(start[0],end[0],i/7),mix(start[1],end[1],i/7)))
      s.stitch(sack,'#d6a966',KNIT,r,points,{bind,sides:5,rings:8})
    }
    const ray=(r,b=a)=>[Math.sin(b)*r,.007+Math.cos(b)*r]
    stitch(ray(.017),ray(.137))
    for(const side of sides)stitch(ray(.071),ray(.112,a+side*.339),.0031)
  }
  for(const side of sides) {
    const law=side===1?.376:.624
    s.stitch(sack,'#c28854',KNIT,.0038,Array.from({length:24},(_,j)=>{
      const y=-.383+j*.031
      return point(law,y,.023).toArray()
    }),{bind,sides:5,detail:true})
    s.stitch(sack,cordovan,KNIT,.012,Array.from({length:18},(_,i)=>{
      const p=point(.516+side*(.019+i*.002),.337-.028*i,.047)
      return p.toArray()
    }),{bind,sides:8})
    // 肩带的下半截与袋颈铜环分别绑定，卸袋时保留皮带末端和搭扣。
    const strap=s.joint(body,side*.186,.532,-.296)
    s.string(strap,'#643922',HIDE,[
      [0,0,0,.033,.017],[0,.067,.007,.032,.015],[0,.172,.006,.032,.014],
      [0,.22,0,.023,.013],[0,.253,0,.021,.013],
    ],{sides:11,rings:13})
    for(const j of sides)s.stitch(strap,'#b98248',KNIT,.0023,
      [[j*.022,.008,.012],[j*.022,.115,.019],[j*.019,.19,.014]],{detail:true})
    s.lens(strap,gold,METAL,[0,.22,.012],[.012,.012,.005],{sides:10})
    const ring=s.joint(sack)
    const eye=Array.from({length:17},(_,i)=>[.008*side*Math.sin(i*TAU/16),
      .029*Math.cos(i*TAU/16),.032*Math.sin(i*TAU/16)])
    s.stitch(ring,gold,METAL,.0065,eye,{sides:8,rings:18})
    s.lens(ring,cordovan,KNIT,[0,-.03,0],[.019,.03,.022],{sides:11})
    straps.push({strap,ring,side})
  }
  // 袋内的承托盘由皮风箱和内筒托起。盘顶整圈同高，盒底与双掌交接时才卸压。
  const bellows=s.joint(sack)
  const tray=s.joint(sack)
  function shell(node,code,material,rows) {
    s.plane(node,code,material,36,rows.length-1,(u,t)=>{
      const [y,x,z]=rows[Math.round(t*(rows.length-1))]
      return v(x*Math.sin(u*TAU),y,z*Math.cos(u*TAU))
    })
  }
  shell(bellows,umber,HIDE,Array.from({length:29},(_,i)=>[
    i/28,i%2?.125:.089,i%2?.109:.074,
  ]))
  for(const y of [.004,.957])shell(bellows,gold,METAL,[
    [y,.121,.107],[y+.014,.133,.113],[y+.034,.133,.113],[y+.039,.121,.107],
  ])
  shell(tray,'#75412b',HIDE,[
    [-.036,.001,.001],[-.036,.206,.167],[-.027,.236,.184],[-.009,.236,.184],
    [0,.228,.178],[0,.001,.001],
  ])
  shell(tray,gold,METAL,[[-.024,.239,.187],[-.014,.239,.187]])
  // 解开肩带后，铜轴上的分节撑杆能拉也能推。两端沿腰带和袋颈滚边滑动。
  const reel=s.joint(body),lead=s.joint(body),eyelet=s.joint(body)
  s.lens(reel,umber,HIDE,[0,0,-.015],[.04,.041,.029],{sides:15})
  s.lens(reel,gold,METAL,[0,0,.002],[.032,.031,.014],{sides:15})
  s.lens(eyelet,gold,METAL,[0,0,0],[.022,.022,.022],{sides:12})
  for(let i=0;i<6;i++){
    const y=i/24,r=.018-.00165*i
    shell(lead,i%2?'#8c562e':'#b57a3d',METAL,[
      [y,r,r],[y+.0417,r,r],[y+.0417,r-.0018,r-.0018],
    ])
    shell(lead,gold,METAL,[[y+.036,r+.0016,r+.0016],[y+.0417,r+.0016,r+.0016]])
  }
  const harness={reel,lead,eyelet,slider:u=>point(u,.359,.027)}
  return {sack,mouth,drawstring:cord,straps,bellows,tray,harness}
}

export function makeSanta(parent) {
  const s=workshop(parent,'santa')
  const hip=s.joint(s.base,0,.605,.0)
  const body=s.joint(hip)
  const hem=s.joint(body)
  // 裤座中间略平，前后按鞍桥的弧度收上去。下鹿后两条裤腿仍由同一片呢料连住。
  s.loft(hip,wine,WOOL,[
    [-.12172,.003,.003],[-.12,.096,.072],[-.117,.168,.116],
    [-.098,.228,.158],[-.066,.273,.201],[.027,.302,.236],[.128,.296,.227],
  ],{sides:44,caps:true,relief:p=>{
    const lift=Math.min(1,(.128-p.y)/.246)
    p.y+=lift*(2.77*p.z*p.z-.035*p.z+.28*p.x*p.x)
    return p
  }})
  const features=face(s,body)
  const hat=stockingCap(s,features.head)
  const arms=sides.map(side=>glove(s,body,side))
  const legs=sides.map(side=>boot(s,hip,side))
  const bag=parcelBag(s,body)
  // 拇指根保留一片饱满的皮革，指尖可单独内收，在掌侧留出一条夹缰的窄槽。
  for(const [i,arm] of arms.entries()){
    const inward=1-2*i
    arm.release=i?61.068:61.449
    arm.thumb=s.joint(arm.end,.052*inward,-.11,.089)
    s.string(arm.thumb,'#793621',HIDE,[
      [0,0,0,.018],[.014*inward,.006,-.007,.019],[.026*inward,.009,-.021,.017],
      [.03*inward,.01,-.038,.015],[.03*inward,.012,-.049,.012],[.027*inward,.012,-.058,.003],
    ],{sides:12})
  }
  const waist=s.joint(body)
  tailoring(s,body,hem,waist)
  s.volume(body,.38,0,.241,.009)
  const chest=s.target(body,.404,0,.348,.034)
  s.target(features.head,.261,0,0,.014)
  s.target(hat.crown,.21,.036,.113,-.041)
  s.target(hip,.36,0,.029,.004)
  for(const a of arms)s.target(a.end,.117,0,-.083,0)
  return {...s.finish(),hip,body,hem,waist,arms,legs,...bag,chest,...features,...hat}
}

