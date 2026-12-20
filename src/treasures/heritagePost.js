import * as T from 'three'
import { group, mix, random, smooth, TAU, v } from '../shared.js'
import { align, cutout, half, halo, outline, pineTree, press, star } from './heritage.js'

const pageWidth=.551, pageHeight=.546, spineZ=-.341, baseY=.121
const openAngle=Math.PI/3
const frontEdge=.552
const halfSheet=.284
const halfWidth=.439
const here=v(),there=v()
const gilded='brass'
const flat=[-half,0,0]

function line(b,g,coat,x,y,z,X,Y,Z,thickness=.0014) {
  return b.rod(g,coat,v(x,y,z),v(X,Y,Z),thickness,6)
}

// 松针是热压在纸上的细小棱面。两只角花互为镜像，共用同一组雕版比例。
function gildedPine(parent,b,x,y,z,turn=0,size=1,coat=gilded) {
  const item=group(parent,v(x,y,z))
  item.scale.setScalar(size)
  item.rotation.z=turn
  line(b,item,coat,0,0,0,.003,.111,0,.00167)
  for(const side of [-1,1]){
    for(let j=0;j<9;j++) {
      const q=j/9
      const ay=.012+.0097*j
      const ax=side*(.026-.019*q)
      const tip=.024-.008*q
      b.part(item,cutout([[0,ay],[ax*.62,ay+tip*.39],[ax,ay+tip],[ax*.5,ay+tip*.71]],
        .00086),coat,v(.002*q,0,.001))
    }
  }
  for(const [cx,cy] of [[-.009,.011],[.002,.021],[.012,.008]]){
    b.oval(item,'wax',cx,cy,.002,.006,.006,.003,9)
    b.oval(item,'gold',cx-.001,cy+.002,.005,.0014,.0014,.001,6)
  }
}

function stamp(parent,b,side) {
  const piece=group(parent)
  const wax=group(piece)
  // 左右蜡片的边缘在中轴精确对齐。外圈细微起伏保留手压蜡印的厚边。
  const edge=[]
  const rim=[]
  for(let i=0;i<=48;i++) {
    const a=i*Math.PI/48
    const r=.079+.0026*Math.sin(a*13)+.002*Math.cos(a*4)
    edge.push([Math.sin(a)*r,Math.cos(a)*r])
    rim.push(v(.067*Math.sin(a),.067*Math.cos(a),.012))
  }
  b.part(wax,cutout(edge,.014,.002),'wax')
  b.pipe(wax,'wine',rim,.0053,48,7)
  const profile=Array.from({length:6},(_,k)=>{
    const r=k%2?.028:.061
    return [Math.sin(k*Math.PI*.2)*r,Math.cos(k*Math.PI*.2)*r]
  })
  b.part(wax,cutout(profile,.005,.0012),'brass',v(0,0,.0097))
  const geom=new T.BufferGeometry(),points=[]
  for(let i=0;i<5;i++)points.push(0,0,.026,...profile[i],.012,...profile[i+1],.012)
  geom.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geom.computeVertexNormals()
  b.part(wax,geom,'gold')
  for(let i=0;i<13;i++){
    const a=Math.PI*(i+.5)/13
    b.oval(wax,'brass',.067*Math.sin(a),.067*Math.cos(a),.016,.0018,.0018,.0014,6)
  }
  wax.scale.x=side
  press(wax)
  return piece
}

function envelope(parent,b) {
  const packet=group(parent)
  const pocket=group(packet)
  // 信封背纸、左右斜折、下舌与折缝均有厚度；夹层 64 毫单位，正好容纳折好的两页。
  b.block(pocket,'ivory',0,.0,-.037,.638,.599,.007,.003)
  for(const s of [-1,1]){
    b.block(pocket,'paper',s*.315,.0,0,.008,.597,.073,.002)
    b.part(pocket,cutout([[s*.318,.289],[0,.021],[s*.318,-.294]],.006,.0007),'paper',v(0,0,.034))
    line(b,pocket,'brass',s*.303,.245,.039,s*.303,-.272,.039,.0011)
    line(b,pocket,'gold',s*.297,.238,.039,s*.297,-.266,.039,.00079)
  }
  b.block(pocket,'cut',0,-.294,0,.635,.009,.076,.002)
  b.part(pocket,cutout([[-.318,-.298],[.318,-.298],[.318,-.262],[.067,.054],
    [.046,.064],[-.047,.064],[-.068,.054],[-.318,-.262]],.006,.0009),'ivory',v(0,0,.041))
  for(const s of [-1,1]){
    line(b,pocket,'brass',s*.308,-.272,.046,s*.046,.047,.046,.0012)
    line(b,pocket,'cut',s*.318,-.26,.046,s*.071,.047,.046,.00073)
    for(const i of [0,1])gildedPine(pocket,b,s*.246,-.239,.046,s*(i?.039:.91),i?.702:.971)
    b.part(pocket,star(.017,.001),'brass',v(s*.254,-.252,.047))
  }
  for(const h of [-.278,-.272])line(b,pocket,'brass',-.303,h,.046,.303,h,.046,h<-.275?.0015:.00072)
  b.block(pocket,'rouge',0,-.196,.047,.074,.167,.005,.0015)
  for(const s of [-1,1]){
    line(b,pocket,'gold',s*.032,-.267,.050,s*.032,-.113,.05,.0011)
  }
  b.part(pocket,star(.021,.002),'gold',v(0,-.208,.051))
  press(pocket)
  const crease=group(packet,v(0,.296,-.037))
  const rolled=b.block(crease,'ivory',0,0,.5,.634,.008,1)
  const flap=group(packet)
  const leaf=group(flap)
  b.part(leaf,cutout([[-.317,.001],[.317,.001],[.317,-.035],[.059,-.316],
    [.034,-.331],[-.034,-.331],[-.059,-.316],[-.317,-.035]],.007,.0012),'ivory')
  for(const s of [-1,1]) {
    line(b,leaf,'brass',s*.301,-.033,.005,s*.043,-.306,.005,.00143)
    line(b,leaf,'gold',s*.289,-.035,.005,s*.039,-.299,.005,.00083)
    gildedPine(leaf,b,s*.084,-.188,.006,-s*.73,1.12)
  }
  for(const h of [-.024,-.018])line(b,leaf,'brass',-.302,h,.005,.302,h,.005,.00138)
  for(let j=-3;j<=3;j++)b.part(leaf,star(j===0?.021:.009,.0016),'gold',v(j*.04,-.062,.006))
  b.block(leaf,'rouge',0,-.296,.006,.068,.141,.005)
  b.block(leaf,'gold',0,-.353,.009,.057,.003,.003)
  press(leaf)
  const left=stamp(packet,b,-1),right=stamp(flap,b,1)
  const glow=halo(right,0,0,.031,.22,.213,true)
  glow.obj.rotation.x=0
  return {packet,fold(t) {
    const lift=smooth(0,.937,t)
    const tilt=smooth(.329,1.49,t)
    const pull=smooth(1.36,2.042,t)
    const park=smooth(2.018,2.36,t)
    packet.position.set(.0,mix(-.132,.213,lift)-.391*pull-.016*park,
      mix(.023,.188,lift)+.041*tilt-.046*pull-.076*park)
    packet.rotation.x=-half+.786*tilt+.638*pull-.644*park
    const open=smooth(.76,1.41,t)
    const breakSeal=smooth(.46,.876,t)
    const curl=smooth(.036,.74,open)
    flap.position.set(.0,.296,-.037+.091*(1-curl))
    flap.rotation.x=-Math.PI*(open+smooth(2.08,2.47,t))
    crease.scale.z=Math.max(.001,.091*(1-curl))
    rolled.visible=curl<.999
    left.position.set(-.001-.032*breakSeal,-.001-.126*breakSeal,.069-.009*breakSeal)
    left.rotation.z=-.29*breakSeal
    right.position.set(.001+.026*breakSeal,-.297,.014+.019*Math.sin(Math.PI*breakSeal))
    right.rotation.z=.17*breakSeal
    glow.alpha.value=.36*Math.sin(Math.PI*breakSeal)
    return pull
  }}
}

function folio(parent,b,side) {
  const sheet=group(parent)
  const paper=group(sheet)
  const boundary=outline([[0,0],[pageWidth,0],[pageWidth,pageHeight-.006],
    [pageWidth-.006,pageHeight],[.004,pageHeight],[0,pageHeight-.004]])
  for(const y of [.065,.175]){
    boundary.holes.push(new T.Path([
      new T.Vector2(.33,y),new T.Vector2(.39,y),
      new T.Vector2(.39,y+.011),new T.Vector2(.33,y+.011),
    ]))
  }
  b.part(paper,cutout(boundary,.0056,.00061),'paper')
  b.block(paper,'dusk',.275,.281,.0037,.523,.505,.002)
  b.block(paper,'fir',.275,.309,.005,.503,.42,.001)
  for(const x of [.019,pageWidth-.023])line(b,paper,'brass',x,.03,.006,x,.523,.006,.0013)
  for(const y of [.032,.522])line(b,paper,'brass',.019,y,.006,.528,y,.006,.0013)
  b.block(paper,'cut',.008,.273,.0034,.0012,.543,.001)
  b.block(paper,'gold',.012,.273,.0034,.0012,.543,.001)
  const rand=random(7810+side)
  for(let j=0;j<24;j++){
    const x=rand(.058,.504), y=rand(.242,.481)
    const r=rand(.004,.012)
    if(j%3===0)b.part(paper,star(r,.0009),j%2?'gold':'powder',v(x,y,.006))
    else b.oval(paper,'powder',x,y,.006,r*.245,r*.245,.001,7)
  }
  if(side===1){
    const moon=group(paper,v(.431,.439,.0067))
    b.disc(moon,'gold',0,0,0,.04,.001,[half,0,0],38)
    b.disc(moon,'fir',-.012,.011,.0012,.035,.001,[half,0,0],38)
  } else {
    b.part(paper,star(.029,.002),'gold',v(.441,.433,.006))
    for(let j=0;j<7;j++){
      const a=(j+.28)*TAU/7
      line(b,paper,'gold',.441+.037*Math.sin(a),.433+.037*Math.cos(a),.007,
        .441+.046*Math.sin(a),.433+.046*Math.cos(a),.007,.00087)
    }
  }
  const skyline=[[.024,.064],[.524,.064]]
  for(let j=0;j<=17;j++)skyline.push([.524-j*.5/17,rand(.174,.307)])
  b.part(paper,cutout(skyline,.0022),'dusk',v(0,0,.007))
  for(let j=0;j<17;j++){
    const [x,y]=skyline[j+2]
    const [X,Y]=skyline[j+3]
    line(b,paper,'powder',x,y,.0086,X,Y,.0086,.0021)
  }
  const ridge=[[.024,.042],[.524,.042]]
  for(let j=0;j<=22;j++)ridge.push([.524-j*.5/22,.154+.046*Math.cos(j*.27+side)])
  b.part(paper,cutout(ridge,.002),'powder',v(0,0,.009))
  const firs=group(paper)
  for(let i=0;i<9;i++) {
    const x=.038+i*.057
    const fir=pineTree(firs,b,x,.082,.011,rand(.066,.188),i%2?'pine':'dusk',true)
    fir.rotation.z=rand(-.038,.038)
  }
  for(const y of [.065,.175]){
    b.block(paper,'ink',.361,y,.013,.059,.005,.002)
    b.block(paper,'gold',.361,y-.003,.014,.059,.001,.001)
  }
  b.block(paper,'snow',.27,.044,.014,.518,.041,.003)
  // 外封烫印在合页转到侧面时可见。
  for(const x of [.026,.521])line(b,paper,'brass',x,.028,-.004,x,.517,-.004,.0013)
  for(const y of [.028,.517])line(b,paper,'brass',.026,y,-.004,.521,y,-.004,.0013)
  b.band(paper,'brass',.272,.296,-.004,.093,.0015,null,44)
  b.part(paper,star(.063,.002),'gold',v(.272,.296,-.005))
  for(const s of [-1,1])gildedPine(paper,b,.27+s*.003,.13,-.006,-s*.91,1.61)
  paper.scale.x=side
  press(paper)
  const link=group(sheet,v(side*.36,.065,.015))
  const curl=group(link)
  b.block(curl,'cut',0,.0,.064,.059,.003,.131)
  b.block(curl,'paper',0,.001,.064,.052,.003,.129)
  b.block(curl,'brass',0,.003,.061,.041,.001,.003)
  press(curl)
  return {sheet,link,side}
}

function support(parent,b) {
  const base=group(parent)
  const tray=outline([[-.47,-.365],[.47,-.365],[.47,.365],[-.47,.365]])
  tray.holes.push(new T.Path([[-.344,-.359],[.344,-.359],[.344,-.047],[-.344,-.047]]
    .map(([x,y])=>new T.Vector2(x,y))))
  b.part(base,cutout(tray,.017,.0012),'velvet',v(0,-.213,0),flat)
  for(const s of [-1,1]){
    b.block(base,'brass',s*.458,-.204,0,.004,.003,.715)
    b.block(base,'gold',0,-.204,s*.359,.921,.003,.003)
    b.block(base,'brass',s*.351,-.204,.204,.004,.002,.31)
    for(const n of [-1,1])b.part(base,star(.015,.002),'gold',v(s*.424,-.202,n*.315),flat)
  }
  press(base)
  const rail=group(parent,v(0,0,spineZ))
  b.block(rail,'brass',0,-.006,.007,.432,.012,.04,.002)
  b.block(rail,'gold',0,.006,.027,.445,.016,.007,.002)
  for(const s of [-1,1]){
    b.block(rail,'fir',.157*s,-.145,.008,.029,.279,.031,.004)
    b.band(rail,'brass',.157*s,-.041,.008,.022,.002,[half,0,0],20)
    b.block(rail,'brass',.157*s,-.103,.008,.032,.148,.034,.002)
  }
  press(rail)
  const pulls=[]
  for(const s of [-1,1]){
    const band=b.block(parent,'wine',0,0,0,.034,1,.002)
    const gold=b.block(parent,'brass',0,0,0,.003,1,.0028)
    const loop=b.band(parent,'gold',0,0,0,.019,.003,[0,half,0],22)
    pulls.push({s,band,gold,loop})
  }
  const shadow=halo(parent,0,-.202,0,.766,.652)
  return (t,packet) => {
    shadow.alpha.value=.51*(1-smooth(.19,1.31,t))
    rail.position.y=baseY-.313*(1-smooth(1.32,2.52,t))
    for(const {s,band,gold,loop} of pulls){
      here.set(.382*s,-.205,.013)
      there.set(.319*s,0,.003).applyQuaternion(packet.quaternion).add(packet.position)
      loop.position.copy(there)
      loop.rotation.x=packet.rotation.x
      align(band,here,there)
      align(gold,here,there)
      gold.position.z+=.002
    }
  }
}

function floorHalves(book,b) {
  const leaves=[]
  for(const side of [-1,1]){
    const pivot=group(book)
    const slab=group(pivot)
    const outline=[[.0,.011],[.462,.278],[.462,.534],[.451,frontEdge],[0,frontEdge]]
    b.part(slab,cutout(outline,.011,.00068),'paper',v(0,.001,0),[half,0,0])
    b.part(slab,cutout(outline,.003,.00064),'snow',v(0,.008,0),[half,0,0])
    b.block(slab,'brass',.458,.01,.411,.002,.001,.24)
    b.block(slab,'gold',.224,.01,.545,.441,.002,.003)
    b.block(slab,'cut',.002,.0101,.282,.0013,.001,.531)
    b.block(slab,'fir',.224,-.01,.549,.45,.021,.009,.001)
    b.block(slab,'brass',.224,-.004,.554,.448,.002,.003)
    for(let j=0;j<6;j++){
      const x=.013+.073*j
      b.part(slab,star(.006,.001),'gold',v(x,-.012,.555))
    }
    slab.scale.x=side
    press(slab)
    leaves.push({pivot,side})
  }
  return degree=>{
    const spread=smooth(.23,.99,degree)
    for(const {pivot,side} of leaves){
      pivot.rotation.z=side*half*(1-spread)
      pivot.position.x=side*(.006*(1-spread))
    }
  }
}

// 折叠信笺放在雪台夹层里。先将折口送过盒边，再把两张折面翻到同一平面。
function message(book,b) {
  const rollers=group(book)
  const frame=group(rollers)
  const paper=group(frame,v(0,-halfSheet,.005))
  const leaves=[]
  const tongue=group(rollers)
  for(const side of [-1,1]){
    const fold=group(frame)
    const second=group(fold,v(.0,-halfSheet,0))
    for(const [i,leaf] of [fold,second].entries()){
      const page=group(leaf)
      b.block(page,'letter',halfWidth*.5,-halfSheet*.5,0,halfWidth,halfSheet,.004)
      const yEdge=i?.018-halfSheet:-.018
      line(b,page,'brass',.001,yEdge,.0026,.422,yEdge,.0026,.0013)
      line(b,page,'gold',.001,yEdge+(i?.005:-.005),.0026,.417,yEdge+(i?.005:-.005),.0026,.00075)
      line(b,page,'brass',.422,.0,.003,.422,-halfSheet,.003,.0011)
      line(b,page,'gold',.418,.0,.003,.418,-halfSheet,.003,.00078)
      b.part(page,star(.015,.0012),'brass',v(.396,yEdge+(i?.024:-.024),.0037))
      if(i){
        for(const f of [0,.8])gildedPine(page,b,.389,yEdge+.016,.0035,f,.501)
        b.block(page,'ivory',halfWidth*.5,-.00057,.002,.437,.00058,.0007)
      }else{
        // 折页钉放在外侧双线旁，避让正文和翻页时的纸张纤维。
        b.band(page,'brass',.406,-halfSheet+.011,.0029,.0057,.0012,null,14)
        b.oval(page,'gold',.406,-halfSheet+.011,.0029,.0036,.0036,.0014,9)
      }
      page.scale.x=side
      press(page)
    }
    leaves.push({fold,second,side})
    b.block(tongue,'fir',side*.398,.007,-.167,.027,.007,.334,.001)
    b.block(tongue,'brass',side*.398,.011,-.167,.004,.002,.334)
    for(let j=0;j<8;j++){
      b.part(tongue,star(.012,.002),j%2?'brass':'gold',v(side*(.027+j*.046),.009,-.153),flat)
    }
  }
  b.block(tongue,'enamel',0,.005,-.167,.794,.006,.334,.001)
  b.block(tongue,'fir',0,.011,-.004,.821,.011,.021,.003)
  b.block(tongue,'brass',0,.012,.005,.814,.003,.008,.001)
  press(tongue)
  return {paper,paperSize:[.812,.516],open(spread,signal) {
    // 纸面朝下藏在双层底板，沿铜箔活页翻出后 +Z 面始终朝阅读者。
    const draw=smooth(.59,1.51,signal)
    const turn=smooth(1.32,2.16,signal)
    const lift=smooth(.35,1,spread)
    const tilt=mix(half,-.528,turn)
    const extension=.422*draw+.284*draw*(1-turn)+.067*Math.sin(Math.PI*turn)
    rollers.position.set(0,-.018-.011*lift,frontEdge+extension)
    frame.rotation.x=tilt
    tongue.visible=draw>.003
    tongue.scale.z=Math.max(.0001,extension/.334)
    for(const {fold,second,side} of leaves){
      fold.rotation.y=side*half*(1-lift)
      second.rotation.x=-Math.PI*(1-turn)
      second.position.z=.0053*(1-turn)
    }
  }}
}

export function correspondence(root,b) {
  const post=envelope(root,b)
  const base=support(root,b)
  const book=group(root)
  const sides=[-1,1].map(side=>folio(book,b,side))
  const floor=floorHalves(book,b)
  const page=message(book,b)
  const crease=group(book)
  b.block(crease,'cut',0,pageHeight*.5,.003,.017,pageHeight,.005,.0018)
  b.block(crease,'brass',0,pageHeight*.5,.007,.005,pageHeight,.002)
  press(crease)
  function set(t,signal) {
    const pull=post.fold(t)
    const {packet}=post
    base(t,packet)
    const shift=smooth(2.002,2.784,t)
    const turn=smooth(2.017,2.74,t)
    const spread=smooth(2.118,2.815,t)
    const low=.624*pull-pageHeight/2
    const alpha=packet.rotation.x
    book.position.set(-pageWidth*.5*(1-turn),
      mix(packet.position.y+Math.cos(alpha)*low,baseY,shift)+.026*Math.sin(Math.PI*shift),
      mix(packet.position.z+Math.sin(alpha)*low,spineZ,turn))
    book.rotation.set(alpha*(1-turn),half*(1-turn),.031*Math.sin(Math.PI*turn),'XYZ')
    for(const {sheet,link,side} of sides) {
      sheet.rotation.y=side*(openAngle*spread-half)
      sheet.position.set(side*mix(.024,.008,spread),0,0)
      link.rotation.x=mix(-half,.401,smooth(.57,1,spread))
    }
    floor(spread)
    page.open(spread,signal)
    return spread
  }
  return {book,set,paper:page.paper,paperSize:page.paperSize}
}

