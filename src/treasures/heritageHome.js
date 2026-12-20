import * as T from 'three'
import { clamp, group, mix, random, smooth, TAU, v } from '../shared.js'
import { cutout, half, halo, motes, pineTree, press, star } from './heritage.js'

// 保留远处木屋的立面坐标。缩浅侧墙与进深，给折页和后方灯片留出空间。
const unit=.232
const pitch=.68, height=2.078, front=.445
const roomWidth=1.028
const windowTones=['lamp','fire','sun','beam']
const face=[half,0,0]
const flat=[-half,0,0]

function mullions(parent,b,x,y,z,w,h,yaw=0) {
  const root=group(parent,v(x,y,z))
  root.rotation.y=yaw
  b.block(root,'bark',0,0,0,w+.123,h+.117,.024,.006)
  for(let j=0;j<4;j++){
    b.block(root,windowTones[j],(j%2?.256:-.256)*w,(j<2?-.256:.256)*h,.019,.475*w,.471*h,.014,.003)
  }
  for(const s of [-1,1]){
    b.block(root,'oak',s*(w*.5+.019),0,.028,.036,h+.132,.032)
    b.block(root,'gold',s*(w*.5+.002),0,.032,.011,h+.023,.038)
    b.block(root,'oak',0,s*(h*.5+.022),.026,w+.114,.044,.052)
  }
  b.block(root,'bark',0,0,.036,.023,h+.021,.027)
  b.block(root,'bark',0,0,.036,w+.064,.023,.027)
  b.block(root,'paper',0,-h*.5-.069,.042,w+.173,.042,.118,.012)
  b.block(root,'snow',0,-h*.5-.038,.067,w+.129,.032,.088,.012)
  b.block(root,'snow',.061,h*.5+.062,.034,w-.026,.034,.071,.011)
  return root
}

function walls(cab,b,s) {
  const hinge=group(cab)
  const face=group(hinge)
  const wall=group(face)
  // 止口直接从墙体扣掉，门后是一间有进深的小屋。
  const board= s<0
    ? [[0,0],[roomWidth,0],[roomWidth,1.201],[0,2.034]]
    : [[0,0],[.036,0],[.036,1.043],[.83,1.043],[.83,0],[roomWidth,0],[roomWidth,1.201],[0,2.034]]
  b.part(wall,cutout(board,.031,.0012),'bark')
  for(let j=0;j<18;j++){
    const y=.059+j*.109
    const w=Math.min(roomWidth,(2.039-y)/.809)
    const start=s>0&&y<1.047?.837:0
    b.block(wall,j%4?'timber':'cedar',(w+start)*.5,y,.023,w-start,.104,.022,.004)
    if(w-start>.23&&j%2)b.block(wall,'cut',w*.58+start*.42,y-.044,.035,(w-start)*.732,.0022,.004)
  }
  b.block(wall,'bark',.983,.622,.047,.09,1.25,.054,.009)
  b.block(wall,'cut',.973,.58,.076,.009,1.16,.005)
  if(s<0)b.block(wall,'cedar',.512,.049,.041,1.025,.083,.031)
  if(s===1){
    // 门框为三条独立压纸边，不封住下方的门洞。
    for(const x of [.026,.834]){
      b.block(wall,'bark',x,.518,.056,.059,1.028,.064,.006)
      b.block(wall,'oak',x,.518,.092,.018,1.028,.016,.003)
    }
    b.block(wall,'bark',.428,1.053,.059,.913,.079,.077,.009)
    b.block(wall,'brass',.428,1.083,.097,.796,.018,.007)
    b.block(wall,'snow',.419,1.116,.07,.907,.051,.104,.013)
    b.block(wall,'bronze',.919,.916,.093,.094,.191,.068,.009)
    b.block(wall,'sun',.919,.921,.146,.101,.101,.062,.014)
    b.block(wall,'fir',.919,.993,.15,.14,.026,.101,.006)
    b.block(wall,'gold',.919,.858,.15,.124,.019,.1)
  }else{
    mullions(wall,b,.492,.612,.049,.484,.453)
    // 一圈冬青和莓果组成的窗下花环。
    for(let i=0;i<17;i++) {
      const x=.176+i*.039
      const y=.29-.051*Math.sin(i*Math.PI/16)
      b.oval(wall,i%2?'leaf':'pine',x,y,.111,.043,.026,.025,8).rotation.z=i%2?.46:-.39
      if(!(i%3))b.oval(wall,'ruby',x,y,.132,.022,.022,.018,8)
    }
  }
  wall.scale.x=s
  press(face)
  const panel=group(cab)
  const side=group(panel)
  b.block(side,'bark',0,.598,-.371,.029,1.201,.742)
  for(let j=0;j<11;j++){
    b.block(side,j%3?'timber':'cedar',s*.021,.057+j*.109,-.37,.024,.104,.737,.003)
  }
  mullions(side,b,s*.045,.685,-.349,.393,.419,s*half)
  b.block(side,'bark',0,.58,-.739,.045,1.172,.063)
  press(side)
  return {hinge,panel,move(t){
    const k=smooth(3.039+(s>0?.06:0),3.987,t)
    const a=half*(1-k)
    const x=s*(.006+.032*(1-k))
    hinge.position.x=x
    hinge.rotation.y=s*a
    panel.position.set(x+s*roomWidth*Math.cos(a),0,-roomWidth*Math.sin(a))
    panel.rotation.y=-s*Math.PI*(1-k)
  }}
}

function roofs(cab,b,s) {
  const seam=group(cab,v(.019*s,height,0))
  const base=group(seam)
  const face=group(base)
  b.block(face,'bark',.827,0,-.427,1.649,.052,1.107,.009)
  b.block(face,'cedar',.831,.013,.14,1.68,.062,.046,.006)
  b.block(face,'brass',.821,.019,.165,1.64,.009,.007)
  b.block(face,'bark',1.649,-.009,-.433,.064,.093,1.173,.009)
  // 木瓦边和积雪是不同深度的纸层。切口不使用透明贴图。
  for(let j=0;j<9;j++){
    const x=.111+j*.188
    b.block(face,'timber',x,.037,-.422,.178,.023,1.085,.005)
    b.block(face,'bark',x,.054,-.435,.009,.013,1.106)
  }
  face.scale.x=s
  press(base)
  const snowFold=group(seam,v(0,.056,.139))
  const bank=group(snowFold)
  const snow=group(bank)
  const rand=random(7014+s)
  b.block(snow,'snow',.828,.028,-.582,1.691,.072,1.17,.026)
  for(let i=0;i<18;i++){
    b.oval(snow,'snow',.042+i*.094,.024,.002,rand(.062,.131),rand(.031,.067),rand(.018,.049),9)
    if(i%5===0)b.part(snow,cutout([[-.027,0],[.032,0],[.005,-.073-rand(.0,.067)]],.018),
      'powder',v(.046+i*.094,.013,.024))
  }
  for(let i=0;i<12;i++)b.oval(snow,'snow',1.665,.013,-.05-i*.093,.049,rand(.041,.082),.097,9)
  snow.scale.x=s
  press(bank)
  return {seam,set(t){
    const hinge=smooth(s<0?3.68:3.819,s<0?4.423:4.604,t)
    seam.rotation.z=-s*mix(half,pitch,hinge)
    seam.position.z=-.204*(1-hinge**3)
    // 两张积雪卡沿檐线贴合；折起时薄雪贴在屋瓦内侧。
    snowFold.rotation.x=.178*(1-smooth(4.13,4.86,t))
  }}
}

function chimney(cab,b) {
  const anchor=group(cab)
  const leaf=group(anchor)
  const cigar=group(leaf)
  b.block(cigar,'dusk',0,.376,0,.265,.772,.176,.017)
  for(let j=0;j<7;j++){
    b.block(cigar,j%2?'timber':'cedar',0,.145+j*.084,0,.281,.078,.193,.004)
    b.block(cigar,'cut',j%2?.041:-.047,.143+j*.084,.099,.011,.074,.004)
  }
  b.block(cigar,'bark',0,.729,0,.344,.103,.254,.011)
  b.block(cigar,'snow',0,.786,0,.362,.068,.265,.023)
  b.block(cigar,'ink',0,.823,0,.156,.004,.096)
  press(cigar)
  const stack=group(leaf,v(0,.824,0))
  return {stack,set(t){
    const angle=mix(half,pitch,smooth(3.819,4.604,t))
    const x=.649/Math.cos(pitch)
    const out=smooth(4.289,4.989,t)
    anchor.position.set(x*Math.cos(angle),height-x*Math.sin(angle),-.526)
    leaf.rotation.x=-half*(1-out)
  }}
}

function wreath(b,door) {
  for(let i=0;i<27;i++) {
    const a=TAU*i/27
    const x=-.408+.178*Math.sin(a),y=.737+.162*Math.cos(a)
    b.oval(door,i%2?'pine':'leaf',x,y,.057,.039,.027,.022,8).rotation.z=-a+(i%2?.374:-.39)
    if(!(i%3))b.oval(door,'ruby',x,y,.079,.018,.018,.014,9)
  }
  for(const s of [-1,1]){
    b.oval(door,'rouge',-.408+.03*s,.573,.079,.045,.024,.017,9).rotation.z=s*.35
  }
  b.oval(door,'gold',-.408,.575,.091,.019)
  b.part(door,star(.094,.008),'brass',v(-.408,.736,.046))
}

function entry(wall,b) {
  const joint=group(wall,v(.802,.052,.057))
  const door=group(joint)
  const length=.203,depth=.027,rest=Math.asin(depth/length)
  const anvilY=.438-length*Math.cos(rest)
  const first=.281,second=.587
  b.block(door,'fir',-.374,.486,.0,.758,.969,.051,.013)
  for(let j=0;j<7;j++)b.block(door,'leaf',-.056-j*.107,.487,.029,.103,.936,.014,.004)
  for(const y of [.127,.863]){
    b.block(door,'gunmetal',-.067,y,.045,.216,.043,.022,.006)
    for(const x of [-.041,-.109,-.155])b.oval(door,'brass',x,y,.057,.011,.011,.008,8)
  }
  b.block(door,'brass',-.441,.303,.05,.168,.207,.036,.011)
  b.oval(door,'bronze',-.441,.299,.075,.067,.073,.023,13)
  // 砧面和转轴同深。扣头静止时抵住砧心，向外提环才会离开。
  b.disc(door,'brass',-.441,anvilY,.088,.041,.05,face,28)
  b.band(door,'gold',-.441,anvilY,.111,.038,.004)
  b.disc(door,'bronze',-.441,.437,.054,.03,.045,face)
  b.oval(door,'gold',-.441,.437,.083,.052,.036,.035)
  b.block(door,'gold',-.423,.119,.043,.453,.018,.021)
  wreath(b,door)
  press(door)
  const ring=group(joint,v(-.441,.438,.113))
  const handle=group(ring)
  b.band(handle,'gold',0,-.097,0,.108,.022,null,46)
  b.oval(handle,'brass',0,-length,0,.031,.033,depth,16).rotation.x=rest
  b.oval(handle,'polish',0,-.21,.016,.021,.018,.013)
  press(handle)
  const strike=group(ring,v(0,-.098,0))
  const glint=halo(ring,0,-.102,.038,.536,.477,true)
  glint.obj.rotation.x=0
  const bell=group(wall,v(.449,1.188,.133))
  const hanger=group(bell)
  b.band(hanger,'gold',0,-.018,0,.028,.005)
  b.disc(hanger,'brass',0,-.073,0,.033,.085,null,23,.065)
  b.band(hanger,'gold',0,-.11,0,.064,.011,face,27)
  b.oval(hanger,'pewter',0,-.127,0,.015)
  b.part(hanger,star(.018,.004),'gold',v(0,-.077,.054))
  press(hanger)
  return {strike,set(t,age,open,hover,close){
    // 提起后加速落下，砧面只允许朝外回弹。收合中卸去余摆，不倒放两次敲击。
    const free=1-smooth(0,.23,close)
    const bob=(start,hit)=>{
      const fall=clamp((age-start-.151)/(hit-start-.151))
      // 贴砧停足一帧再回弹，30 帧画面也能看到接触点。
      const bounce=clamp((age-hit-.028)/.052)
      return smooth(start,start+.147,age)*(1-fall*fall)+.047*Math.sin(Math.PI*bounce)*(1-bounce)
    }
    const knock=bob(.012,first)+bob(.333,second)
    const sway=Math.max(0,t-5.781)
    const wobble=age>0?0:free*Math.sin(sway*7)**2*Math.exp(-sway*2.117)*(1-smooth(6.68,7.19,t))
    ring.rotation.x=-rest-1.019*free*knock-.29*wobble
    ring.rotation.z=.097*wobble
    joint.rotation.y=-1.523*open
    bell.rotation.x=-half*(1-smooth(4.94,5.384,t))
    const ringBell=dt=>dt>0?Math.sin(dt*19)*Math.exp(-dt*2.9):0
    bell.rotation.z=.23*Math.sin(Math.max(0,t-5.199)*14)*Math.exp(-Math.max(0,t-5.199)*2.71)
       +free*(.13*ringBell(age-first)+.11*ringBell(age-second))
    glint.alpha.value=smooth(5.8,6.39,t)*(.178+.448*Math.abs(wobble)+(hover==='door'?.33:0))*(1-open)
  }}
}

function chair(parent,b,side) {
  const frame=group(parent)
  const wood=group(frame)
  for(const s of [-1,1]) {
    const x=.089*s
    b.block(wood,'bark',x,.113,.064,.021,.226,.021,.004)
    b.block(wood,'cedar',x,.263,-.071,.024,.518,.024,.004)
    b.oval(wood,'gold',x,.524,-.071,.017,.018,.017,9)
    b.block(wood,'oak',x*.51,.379,-.071,.014,.216,.016,.004)
  }
  b.block(wood,'cedar',0,.226,0,.213,.034,.187,.009)
  b.block(wood,'wine',0,.249,0,.191,.021,.164,.011)
  b.block(wood,'oak',0,.481,-.071,.178,.056,.031,.008)
  b.part(wood,star(.023,.004),'brass',v(0,.481,-.052))
  b.block(wood,'cedar',0,.312,-.071,.178,.019,.033,.003)
  press(wood)
  frame.rotation.y=side<0?.69:-1.017
  return frame
}

function room(cab,b) {
  const interior=group(cab,v(.0,.059,.0))
  const objects=group(interior)
  const lamp=group(objects,v(.235,.374,-.433))
  b.block(objects,'cedar',.449,.0,-.324,.842,.021,.734)
  b.block(objects,'bark',.435,.562,-.726,.841,1.17,.023)
  for(let j=0;j<9;j++)b.block(objects,'timber',.431,.068+j*.125,-.701,.814,.114,.022)
  b.block(objects,'bark',.469,.657,-.639,.693,.043,.169)
  for(const [x,h,coat] of [[.324,.154,'wine'],[.361,.197,'gold'],[.397,.182,'fir'],[.478,.194,'dusk']]){
    b.block(objects,coat,x,.682+h*.5,-.597,.034,h,.067)
    b.block(objects,'gold',x,.706,-.558,.03,.006,.01)
  }
  // 一张车制桌、两只瓷杯、一碟糖霜姜饼、一盏提灯。杯口与把手保留中空轮廓。
  const table=group(objects,v(.422,0,-.272))
  b.disc(table,'bark',0,.043,0,.119,.059,null,22,.172)
  b.disc(table,'cedar',0,.169,0,.036,.29,null,18,.049)
  for(const y of [.111,.241,.286])b.band(table,'brass',0,y,0,.048,.008,face,16)
  b.disc(table,'bark',0,.317,0,.256,.046,null,42,.238)
  b.disc(table,'oak',0,.348,0,.273,.032,null,42)
  b.band(table,'gold',0,.332,0,.271,.006,face,36)
  for(const side of [-1,1]){
    const cup=group(table,v(.113*side,.367,-.031))
    const glaze=side<0?'ivory':'wine'
    b.disc(cup,'ivory',0,.008,.0,.081,.013,null,24,.067)
    b.band(cup,'brass',0,.014,.0,.078,.004,face,24)
    b.disc(cup,glaze,0,.074,0,.062,.118,null,25,.042)
    b.band(cup,glaze,.066*side,.078,.0,.027,.008,null,20)
    b.disc(cup,'bark',0,.134,0,.058,.003,null,24)
    b.band(cup,'gold',0,.134,0,.06,.005,face,26)
    b.band(cup,'brass',0,.037,0,.047,.004,face,24)
    b.part(cup,star(.026,.004),side<0?'ruby':'polish',v(0,.086,.054),[.179,0,0])
    b.oval(cup,'paper',.008,.137,-.019,.026,.002,.009,8)
  }
  b.disc(table,'ivory',0,.371,.143,.099,.013,null,26,.087)
  b.band(table,'brass',0,.379,.143,.095,.004,face,28)
  for(const [j,[x,z]] of [[-.034,.142],[.019,.164],[.015,.112]].entries()){
    const h=.389+j*.013
    b.part(table,star(.049,.012),'biscuit',v(x,h,z),[-half,0,.72*j])
    b.part(table,star(.029,.004),'ivory',v(x,h+.009,z),flat)
    b.oval(table,'ruby',x,h+.014,z,.009,.004,.009,7)
  }
  b.disc(lamp,'bark',0,.017,0,.043,.028,null,16,.057)
  b.disc(lamp,'gold',0,.073,0,.009,.136,null,14)
  b.oval(lamp,'beam',0,.142,0,.042,.071,.042)
  b.disc(lamp,'sun',0,.176,0,.042,.088,null,8,.074)
  b.band(lamp,'brass',0,.135,0,.075,.004,face,16)
  b.oval(lamp,'gold',0,.221,0,.013)
  press(objects)
  const rest=chair(interior,b,-1), invitation=chair(interior,b,1)
  rest.position.set(.17,0,-.473)
  const heat=motes(interior,54,true)
  const target=group(interior,v(.422,.504,-.251))
  const light=halo(interior,.205,.548,-.372,.584,.564,true)
  light.obj.rotation.x=0
  return {target,set(open,t,pull,blend,reduced){
    interior.visible=open>.017
    // 桌椅随侧墙收进纸夹层。抽椅的距离留在门框之内，椅背避开向内开的门扇。
    interior.rotation.y=half*(1-smooth(3.44,4.022,t))
    invitation.position.set(.646+.022*pull,0,-.253+.27*pull)
    invitation.rotation.y=-1.099+.284*pull
    light.alpha.value=.543*open
    if(open>.12)for(const side of [-1,1])for(let j=0;j<23;j++){
      const p=(j/23+(reduced?.0:t*(side>0?.54:.49)))%1
      const x=.422+side*.113*(1-blend*smooth(0,.74,p))+.026*Math.sin(p*6.2+t*2.15)*(1-.74*blend)
      const y=.512+.349*p
      const z=-.303+.033*Math.cos(p*4.6+side)
      heat.put(x,y,z,.034+.061*p,.175*open*Math.sin(Math.PI*p))
    }
    heat.flush()
  }}
}

function park(book,b) {
  const grove=[]
  const frame=group(book)
  const trees=[
    [-.338,.245,.283],[-.394,.285,.348],[.34,.241,.317],[.403,.304,.273],
    [-.444,.346,.222],[.433,.383,.234],[-.365,.393,.204],[.363,.425,.152],
  ]
  for(const [j,[x,z,h]] of trees.entries()){
    const tree=pineTree(frame,b,x,0,z,h,j%3?'pine':'leaf',true)
    const shade=halo(frame,x,.0015,z+.035,.182,.174)
    const side=Math.sign(x)
    grove.push({tree,shade,side,j,x})
  }
  const fences=[]
  for(const side of [-1,1]){
    const hinge=group(frame,v(side<0?-.274:.344,.008,.5))
    const fence=group(hinge)
    const length=side<0?.328:.177
    const count=side<0?11:6
    for(const y of [.025,.062])b.block(fence,'cut',0,y,0,length,.013,.007)
    for(let j=0;j<count;j++){
      const x=length*(j/(count-1)-.5)
      const h=j%4?.079:.093
      b.part(fence,cutout([[-.01,0],[.01,0],[.01,h-.008],[0,h],[-.01,h-.008]],.007,.00048),
        j%4?'paper':'ivory',v(x,0,.003))
      b.block(fence,'snow',x,h-.003,.003,.025,.008,.011,.003)
      b.oval(fence,'brass',x,.062,.007,.002,.002,.0015,7)
      if(j%3===0){
        b.oval(fence,'pine',x,.054,.012,.014,.007,.004,9).rotation.z=.41
        b.oval(fence,'wax',x,.053,.015,.005,.005,.003,9)
      }
    }
    press(fence)
    const shadow=halo(frame,hinge.position.x,.0016,.517,length*1.41,.065)
    fences.push({hinge,shadow,side,x:hinge.position.x})
  }
  return t=>{
    const spread=smooth(.23,.99,smooth(2.118,2.815,t))
    const roll=half*(1-spread)
    frame.position.y=.011
    for(const {tree,shade,side,j,x} of grove) {
      const p=smooth(2.624+j*.066,3.299+j*.068,t)
      tree.position.setX(x*Math.cos(roll)).setY(Math.abs(x)*Math.sin(roll))
      tree.rotation.order='ZYX'
      tree.rotation.z=side*(roll+half*(1-p))
      tree.rotation.y=roll+side*(.043+.027*j)*spread
      shade.obj.visible=p>0
      shade.alpha.value=.74*p
    }
    for(const {hinge,shadow,side,x} of fences) {
      const p=smooth(4.679+side*.061,5.189+side*.061,t)
      hinge.position.setX(x*Math.cos(roll)).setY(.008+Math.abs(x)*Math.sin(roll))
      hinge.rotation.order='ZYX'
      hinge.rotation.z=side*roll
      hinge.rotation.x=-half*(1-p)
      hinge.rotation.y=side*.143*p
      shadow.obj.visible=p>0
      shadow.alpha.value=.86*p
    }
  }
}

function path(book,b) {
  const approach=group(book,v(.1,.014,.449))
  const steps=group(approach)
  const center=t=>v(-.152*t+.014*Math.sin(t*Math.PI*2),.0,.086*t+.009*Math.sin(t*Math.PI))
  const pts=Array.from({length:18},(_,i)=>center(i/17))
  const left=pts.map((p,i)=>[p.x-.037+.009*i/17,p.z-.009])
  const right=pts.map((p,i)=>[p.x+.037-.009*i/17,p.z+.009])
  b.part(steps,cutout([...left,...right.reverse()],.003,.00039),'powder',v(),[half,0,0])
  for(const s of [-1,1]) {
    const row=pts.map((p,i)=>p.clone().add(v(s*(.036-.013*i/17),.002,s*.009)))
    b.pipe(steps,'paper',row,.0021,24,5)
  }
  for(let j=0;j<2;j++){
    b.block(steps,'cedar',0,.007+j*.008,.035-.021*j,.221-j*.02,.012,.034,.003)
    b.block(steps,'snow',0,.013+j*.008,.042-.021*j,.229-j*.02,.005,.019,.002)
  }
  press(steps)
  const prints=[]
  for(let i=0;i<11;i++){
    const f=1-i/11,s=i%2?1:-1
    const p=center(f)
    p.x+=s*.006
    p.z+=s*.005
    p.y=.0026+.013*smooth(.309,.53,1-f)+.008*smooth(.72,.78,1-f)
    const foot=group(approach,p)
    b.oval(foot,'dusk',0,0,-.002,.0034,.001,.005,9)
    b.oval(foot,'dusk',0,0,.005,.0029,.001,.0025,9)
    foot.rotation.y=-.868-.114*s
    press(foot)
    prints.push(foot)
  }
  // 从门缝向纸路投出由窄到宽的梯形暖光，不越过雪台前沿。
  const fan=group(approach,v(-.089,.026,.0))
  const geom=new T.BufferGeometry()
  geom.setAttribute('position',new T.Float32BufferAttribute([
    .0,.0,0, .18,.0,0, -.071,-.011,.093, .251,-.011,.093,
  ],3))
  geom.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,0,1,1,1],2))
  geom.setIndex([0,2,1,1,2,3])
  const weight={value:0}
  const mat=new T.ShaderMaterial({
    uniforms:{power:weight},transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,
    vertexShader:/* glsl */`
      varying vec2 q;
      void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,fragmentShader:/* glsl */`
      varying vec2 q;
      uniform float power;
      void main(){
        float a=smoothstep(0.,.073,q.x)*(1.-smoothstep(.92,1.,q.x));
        gl_FragColor=vec4(1.,.486,.118,power*a*(1.-smoothstep(.05,1.,q.y)));
      }
    `,
  })
  const glow=new T.Mesh(geom,mat)
  fan.add(glow)
  glow.renderOrder=2
  return (t,open) =>{
    const p=smooth(4.583,5.107,t)
    approach.visible=p>.005
    approach.rotation.x=half*(1-p)
    prints.forEach((foot,i)=>{
      const amount=smooth(5.59+i*.112,5.789+i*.112,t)
      foot.visible=amount>0
      foot.scale.setScalar(Math.max(.003,amount))
    })
    fan.scale.x=Math.max(.002,open)
    weight.value=.844*Math.sqrt(open)
  }
}

export function cottage(book,b) {
  const cab=group(book,v(0,.017,front))
  cab.scale.setScalar(unit)
  const frontWalls=[walls(cab,b,-1),walls(cab,b,1)]
  const roof=[roofs(cab,b,-1),roofs(cab,b,1)]
  const pipe=chimney(cab,b)
  const dormer=group(cab,v(.018,1.48,.072))
  mullions(dormer,b,0,0,0,.279,.316)
  press(dormer)
  const eaves=group(cab,v(0,height+.068,-.451))
  b.block(eaves,'snow',0,.0,.0,.164,.107,1.23,.039)
  const latch=entry(frontWalls[1].hinge,b)
  const kitchen=room(cab,b)
  const verge=park(book,b),paving=path(book,b)
  const window=halo(cab,-.492,.612,.177,1.174,1.046,true)
  window.obj.rotation.x=0
  const stairs=halo(book,.091,.017,.502,.391,.166,true)
  const shade=halo(book,.0,.013,.37,.756,.48)
  const smoke=motes(book,18,true), snow=motes(book,48)
  const rand=random(9823)
  const flakes=Array.from({length:48},()=>({
    x:rand(-.419,.421),z:rand(.479,.551),speed:rand(.28,.42),phase:rand(),r:rand(.003,.009),
  }))
  const tip=v(),cabLight=v()
  function animate({t,signal,show,open,blend,age},{reduced,hover,close=0}){
    if(reduced)show=7.2
    const p=smooth(3.06,4.12,t)
    const warm=smooth(5.39,6.19,t)
    // 合拢时各纸层沿书脊压平，书页先张开，木屋才依次展开侧墙和屋瓦。
    cab.scale.x=unit*mix(.19,1,smooth(2.188,3.056,t))
    for(const wall of frontWalls)wall.move(t)
    for(const side of roof)side.set(t)
    pipe.set(t)
    dormer.rotation.y=-half*(1-p)
    eaves.rotation.y=0
    eaves.visible=t>4.449
    dormer.visible=p>.051
    verge(t)
    paving(t,open)
    const pull=smooth(1.347,2.417,signal)
    kitchen.set(open,show,pull,blend,reduced)
    latch.set(t,age,open,hover,close)
    for(let i=0;i<4;i++){
      const power=smooth(5.314+i*.165,5.65+i*.179,t)
      b.lamps.setComponent(i,power*(1.53+i*.137+.184*open))
    }
    window.obj.visible=stairs.obj.visible=warm>0
    shade.obj.visible=p>0
    window.alpha.value=.327*warm
    stairs.alpha.value=.017*warm+.599*open
    shade.alpha.value=.68*p
    cabLight.set(-.492,.612,.213).multiplyScalar(unit).add(cab.position).applyQuaternion(book.quaternion)
      .add(book.position)
    b.heater.set(cabLight.x,cabLight.y,cabLight.z,.47*warm)
    cabLight.set(.423,.481,-.171).multiplyScalar(unit).add(cab.position).applyQuaternion(book.quaternion)
      .add(book.position)
    b.hearth.set(cabLight.x,cabLight.y,cabLight.z,1.61*open)
    if(warm>0){
      tip.copy(pipe.stack.position).applyQuaternion(pipe.stack.parent.quaternion)
        .add(pipe.stack.parent.parent.position).multiplyScalar(unit).add(cab.position)
      for(let i=0;i<18;i++){
        const f=(i/18+(reduced?0:show*.437))%1
        smoke.put(tip.x-.057*f+.012*Math.sin(8.*f+show),tip.y+.146*f,
          tip.z-.021*f,.023+.065*f,.108*warm*Math.sin(Math.PI*f))
      }
      if(!reduced)for(const flake of flakes){
        const progress=(flake.phase+show*flake.speed)%1
        const opacity=.81*warm*smooth(0,.101,progress)*(1-smooth(.761,1,progress))
        snow.put(flake.x-.034*progress,.011+.414*(1-progress),flake.z,flake.r,opacity)
      }
    }
    smoke.flush()
    snow.flush()
    b.light()
  }
  return {animate,strike:latch.strike,cups:kitchen.target}
}


