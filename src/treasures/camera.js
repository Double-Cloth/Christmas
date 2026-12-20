import * as T from 'three'
import { group, mesh, mix, shader, smooth, surface, TAU, v } from '../shared.js'
import { etching, joinParts, ring } from '../craft.js'
import { reflection, worldVertex } from '../materials.js'
import {
  block, cylinder, finishMat, halo, line, pulse, range, shade, shot, tissue, weave,
} from './atelier.js'
import { makePrints } from './atelierPhoto.js'

function optics(body,m) {
  const root=group(body,v(.017,.168,.148))
  const first=group(root)
  const second=group(first)
  const control=group(second)
  const barrel=group(root)
  cylinder(barrel,m.silver,.157,.034,0,0,.001,'z',64)
  cylinder(barrel,m.black,.15,.038,0,0,.006,'z',64)
  for(const [r,size,z,mat] of [[.156,.002,.016,m.gold],[.142,.003,.025,m.brass],[.135,.004,.021,m.black]])
    mesh(barrel,ring(r,size,64),mat,v(0,0,z))
  for(const s of [-1,1])for(const h of [-1,1])
    cylinder(barrel,m.bronze,.006,.006,.118*s,.109*h,.002,'z',10)
  joinParts(barrel)
  const outer=group(first)
  cylinder(outer,m.graphite,.134,.071,0,0,-.01,'z',56)
  for(let i=0;i<3;i++)mesh(outer,ring(.134,.0023,64),m.black,v(0,0,.002+i*.009))
  mesh(outer,ring(.132,.0028,64),m.silver,v(0,0,.026))
  joinParts(outer)
  const inner=group(second)
  cylinder(inner,m.black,.127,.084,0,0,-.009,'z',64)
  cylinder(inner,m.graphite,.12,.016,0,0,.036,'z',64)
  for(const [r,z,mat] of [[.116,.042,m.silver],[.095,.045,m.gold],[.087,.046,m.black],[.081,.047,m.silver]])
    mesh(inner,ring(r,.0026,64),mat,v(0,0,z))
  cylinder(inner,m.black,.081,.004,0,0,.045,'z',64)
  joinParts(inner)
  // 对焦环内外刻线同轴。间隔五格加长，方便从反射中看清旋转角度。
  for(let i=0;i<80;i++) {
    const a=i*TAU/80,c=Math.cos(a),s=Math.sin(a)
    const mark=block(control,i%5?m.silver:m.gold,.0023,i%5?.006:.012,.001,
      s*.105,c*.105,.0444)
    mark.rotation.z=-a
    const bead=block(control,i%4?m.black:m.graphite,.004,.004,.027,s*.128,c*.128,.015)
    bead.rotation.z=-a
  }
  joinParts(control)
  const blade=surface(16,4,(s,t)=>{
    const r=.022+.05*t
    const a=s*1.69-.69+.37*t
    return v(Math.cos(a)*r,Math.sin(a)*r,.001*s)
  })
  const leaves=range(6,i=>{
    const petal=mesh(second,blade,i%2?m.aperture:m.graphite)
    petal.rotation.z=i*TAU/6
    return petal
  })
  const dome=shader(worldVertex,reflection+/* glsl */`
    uniform float slide;
    void main(){
      vec3 V=normalize(cameraPosition-p);
      vec3 N=normalize(n);
      if(dot(V,N)<0.)N=-N;
      vec3 R=reflect(-V,N);
      float rim=1.-sat(dot(V,N));
      vec2 q=local.xy/.079;
      vec2 a=q-vec2(-.28+.49*slide,.39);
      a.y+=.19*q.x*q.x;
      float glass=1.-smoothstep(.025,.049,max(abs(a.x)-.217,abs(a.y)-.162));
      glass*=smoothstep(.004,.038,min(abs(a.x),abs(a.y)));
      float hot=lobe(R,normalize(vec3(-.36,.26,.92)),.12);
      float band=exp(-sq((length(q)-.884)*41.));
      vec3 c=vec3(.017,.035,.106)+room(R,.08)*.14;
      c+=vec3(.59,.81,1.)*(hot*.34+band*.21);
      c+=vec3(.186,.04,.246)*(rim+.23*max(0.,q.x));
      c+=vec3(.92,.64,.36)*glass*.79;
      gl_FragColor=vec4(c,.4+.22*hot+.34*glass+.25*rim);
    }
  `,{slide:{value:0}},{transparent:true,depthWrite:false,side:T.DoubleSide})
  const lens=mesh(second,surface(68,18,(s,t)=>{
    const a=s*TAU
    return v(.079*t*Math.cos(a),.079*t*Math.sin(a),.053+.018*(1-t*t))
  }),dome)
  lens.renderOrder=4
  return ({show,close,action,elapsed})=>{
    const t=action==='shutter'?elapsed:-1
    const a=smooth(1.3,1.83,show)*(1-smooth(.43,.62,close))
    const b=smooth(1.95,2.54,show)*(1-smooth(.31,.48,close))
    first.position.z=.060*a
    second.position.z=.062*b
    second.rotation.z=.417*b
    control.rotation.z=.489*b-second.rotation.z+.083*pulse(t,0,.21,.24,.46)
    const shut=pulse( show,1.84,2.18,2.21,2.62)+pulse(t,.433,.529,.57,.659)
    dome.uniforms.slide.value=b
    for(const [i,leaf] of leaves.entries()){
      const alpha=i*TAU/6
      const offset=.017-.038*shut
      leaf.position.set(Math.cos(alpha)*offset,Math.sin(alpha)*offset,.048+i*.0004)
      leaf.rotation.z=alpha+.18*shut
    }
  }
}

function bodywork(body,m) {
  const chassis=group(body)
  block(chassis,m.silver,.703,.342,.264,0,.179,0,.033)
  block(chassis,m.forest,.709,.218,.27,0,.148,0,.021)
  block(chassis,m.graphite,.711,.008,.272,0,.257,0,.003)
  block(chassis,m.silver,.712,.094,.27,0,.305,0,.022)
  block(chassis,m.graphite,.697,.022,.256,0,.015,0,.01)
  block(chassis,m.brass,.683,.006,.255,0,.028,0,.003)
  for(const s of [-1,1]){
    block(chassis,m.forest,.099,.201,.042,s*.282,.147,.139,.019)
    block(chassis,m.brass,.006,.194,.006,s*.227,.147,.138,.002)
    // 皮面同色压线，绕到背面铰链。
    for(let i=0;i<16;i++)block(chassis,m.stitch,.0017,.006,.002,
      s*.244,.058+i*.011,.16)
    block(chassis,m.graphite,.016,.044,.067,s*.351,.229,.016,.007)
    cylinder(chassis,m.gold,.013,.008,s*.362,.229,.016,'x',16)
    mesh(chassis,ring(.024,.004,22),m.brass,v(s*.367,.232,.019)).rotation.y=Math.PI*.5
    for(const y of [.076,.167,.259])cylinder(chassis,m.silver,.009,.049,
      s*.312,y,-.143,'y',14)
  }
  // 景窗与机顶机械表。后盖单独做凹槽、锁舌、铰链和星形压印。
  for(const s of [-1,1]){
    const x=-.191
    block(chassis,m.black,.153,.078,.031,x,.303,s*.142,.011)
    block(chassis,m.brass,.137,.064,.012,x,.303,s*.16,.004)
    block(chassis,m.finder,.124,.052,.011,x,.303,s*.167,.005)
    block(chassis,m.silver,.056,.002,.001,x-.018,.321,s*.173)
    for(const x of [-.307,.043,.302]){
      cylinder(chassis,m.graphite,.008,.003,x,.309,s*.135,'z',12)
      block(chassis,m.silver,.011,.0017,.001,x,.309,s*.137).rotation.z=.7
    }
  }
  block(chassis,m.silver,.607,.195,.022,0,.149,-.14,.011)
  block(chassis,m.forest,.595,.185,.019,0,.149,-.149,.009)
  block(chassis,m.black,.566,.039,.024,0,.104,-.161,.011)
  for(const y of [.082,.126])block(chassis,m.brass,.567,.005,.006,0,y,-.17,.002)
  block(chassis,m.brass,.048,.088,.015,.302,.159,-.155,.004)
  block(chassis,m.black,.033,.054,.011,.302,.171,-.165,.003)
  for(const x of [-.282,.281])for(const y of [.061,.22])
    cylinder(chassis,m.silver,.005,.009,x,y,-.16,'z',10)
  mesh(chassis,etching(.025),m.gold,v(.006,.184,-.16))
  for(const s of [-1,1]){
    line(chassis,m.gold,[v(s*.034,.184,-.162),v(s*.115,.186,-.162),
      v(s*.18,.18,-.162)],.00165,14)
    for(let j=0;j<4;j++){
      const x=s*(.04+j*.023)
      for(const d of [-1,1])
        line(chassis,m.gold,[v(x,.185,-.162),v(x+s*.015,.185+.012*d,-.163)],.00125,3)
    }
  }
  // 机顶快门外圈与回片齿纹。
  cylinder(chassis,m.black,.063,.018,.246,.35,.003)
  cylinder(chassis,m.silver,.059,.012,.246,.364,.003)
  cylinder(chassis,m.graphite,.044,.006,.246,.372,.003)
  for(let i=0;i<34;i++){
    const a=i/34*TAU
    block(chassis,m.brass,.004,.014,.004,.246+Math.sin(a)*.059,.361,.003+Math.cos(a)*.059)
  }
  block(chassis,m.black,.068,.037,.008,-.032,.304,-.139,.004)
  block(chassis,m.graphite,.078,.045,.009,-.032,.304,.14,.005)
  mesh(chassis,etching(.018),m.gold,v(-.031,.304,.146))
  block(chassis,m.black,.068,.008,.046,-.257,.352,0,.002)
  for(const s of [-1,1])block(chassis,m.brass,.008,.006,.046,-.257+s*.03,.357,0)
  joinParts(chassis)
}

// 数字轮在小窗后方转过一格，窗口只露出一位数字。
function counter(body,m) {
  const wheel=group(body,v(-.032,.304,-.145))
  const strokes=['abcdef','bc','abged','abgcd','fgbc','afgcd','afedcg','abc','abcdefg','abcdfg']
  const lines={a:[0,.011,1],d:[0,-.011,1],g:[0,0,1],b:[-.007,.006,0],c:[-.007,-.006,0],
    f:[.007,.006,0],e:[.007,-.006,0]}
  const digits=strokes.map(code=>{
    const number=group(wheel)
    for(const k of code){
      const [x,y,h]=lines[k]
      block(number,m.ivory,h?.014:.003,h?.003:.009,.001,x,y,-.001)
    }
    return joinParts(number)
  })
  return (serial,f)=>{
    const prev=serial%10,next=(serial+1)%10
    for(const [i,d] of digits.entries()){
      d.visible=i===next&&f>0||i===prev&&f<1
      d.position.y=i===next?.015*(1-f):-.015*f
      d.scale.y=Math.max(.01,i===next?f:1-f)
    }
  }
}

function flashAndShutter(body,m) {
  const pivot=group(body,v(-.01,.351,.048))
  const luminous=finishMat('#ffedd2',.21,.21)
  block(pivot,m.graphite,.188,.101,.05,0,.052,0,.009)
  block(pivot,m.silver,.186,.101,.044,0,.054,.002,.01)
  block(pivot,m.black,.159,.073,.007,0,.054,.026,.003)
  block(pivot,luminous,.145,.059,.006,0,.054,.03,.002)
  for(let i=0;i<13;i++)block(pivot,m.silver,.0019,.052,.002,(i-6)*.01,.054,.034)
  for(const s of [-1,1]){
    cylinder(pivot,m.gold,.01,.013,s*.09,.009,0,'x')
    block(pivot,m.brass,.132,.003,.003,0,.055+s*.02,-.024)
  }
  joinParts(pivot)
  const glow=halo(pivot,v(0,.056,.041),.288,'#ffedd7')
  const button=group(body,v(.246,.386,.003))
  const brass=finishMat('#ffba56',.211,.81,1)
  cylinder(button,brass,.04,.019)
  mesh(button,ring(.034,.0023,32),m.gold,v(0,.009,0)).rotation.x=Math.PI/2
  mesh(button,etching(.016),m.bronze,v(0,.011,0)).rotation.x=-Math.PI/2
  joinParts(button)
  const finder=group(body,v(-.191,.303,-.176))
  // 旁轴测距镜中，暖窗的两组折射像先分开，半按之后在中心重合。
  const prism=shader(worldVertex,reflection+/* glsl */`
    uniform float strength;
    float paneImage(vec2 p,float b) {
      vec2 d=abs(p)-vec2(.29,.24);
      float win=1.-smoothstep(-b,b,max(d.x,d.y));
      return win*smoothstep(.002,b+.017,min(abs(p.x),abs(p.y)));
    }
    void main(){
      vec2 q=(st-.5)*vec2(2.45,1.);
      q.y+=q.x*q.x*.063;
      float b=.124-.107*strength;
      float split=.164*(1.-strength);
      float ghost=paneImage(q+vec2(split,0.),b)+paneImage(q-vec2(split,0.),b);
      vec3 C=vec3(.006,.031,.056)+vec3(.23,.132,.066)*ghost;
      vec3 V=normalize(cameraPosition-p);
      C+=room(reflect(-V,normalize(n)),b)*.166;
      gl_FragColor=vec4(C,1.);
    }
  `,{strength:{value:0}},{side:T.DoubleSide})
  mesh(finder,new T.PlaneGeometry(.121,.049),prism,v(0,0,.0016))
  const guide=[-1,1].map(s=>{
    const mark=group(finder)
    for(const d of [-1,1])block(mark,m.lit,.012,.0021,.002,s*.006,d*.013,0)
    block(mark,m.lit,.002,.028,.002,s*.012,0,0)
    return joinParts(mark)
  })
  const rollers=[-1,1].map(s=>{
    const shaft=group(body,v(0,.105+.011*s,-.17))
    cylinder(shaft,m.graphite,.009,.543,0,0,0,'x',18)
    for(let i=0;i<4;i++){
      const a=i*Math.PI/2
      block(shaft,m.silver,.511,.001,.001,0,Math.cos(a)*.009,Math.sin(a)*.009)
    }
    return joinParts(shaft)
  })
  const advance=counter(body,m)
  function apply({show,serial,action,elapsed,close,hover}) {
    const t=action==='shutter'?elapsed:-1
    const half=pulse(t,0,.19,.635,.85)
    const press=pulse(t,.42,.52,.625,.72)
    button.position.y=.386-.005*half-.008*press
    brass.uniforms.emit.value=pulse(show,4.88,5.16,5.18,5.57)*.76+(hover==='shutter'?.32:.031)
    const flash=pulse(t,.51,.575,.611,.753)
    luminous.uniforms.emit.value=flash*5+.15
    glow(flash*1.42)
    const up=smooth(2.37,2.731,show)*(1-smooth(.25,.41,close))
    pivot.rotation.x=-Math.PI*.5*(1-up)+.13*Math.sin((show-2.72)*28)*pulse(show,2.62,2.71,2.77,2.98)
    const focus=smooth(4.13,5.03,show)
    prism.uniforms.strength.value=.48*focus+.52*smooth(.014,.493,t)
    guide.forEach((mark,i)=>{
      mark.position.x=(i===0?-1:1)*(.035*(1-focus)+.008*pulse(t,0,.08,.24,.49))
    })
    rollers.forEach((o,i)=>o.rotation.x=(i?-1:1)*smooth(.588,2.064,t)*61)
    const count=action==='shutter'?smooth(.55,.89,t):smooth(4.51,4.91,show)
    advance(serial,count)
  }
  return {apply,targets:[
    {action:'shutter',node:button,radius:.071,label:'按下黄铜快门'},
    {action:'shutter',node:finder,radius:.095,label:'通过取景窗拍照'},
  ]}
}

function leatherStraps(ctx,body,m) {
  const {root,width,depth}=ctx
  const strap=weave(root,m.wine,56,v(0,0,1),6)
  const edge=weave(root,m.brass,56,v(0,0,1),3)
  const loops=[-1,1].map(()=>weave(root,m.saddle,28,v(1,0,0),5,true))
  const wr=v(),out=v(),path=range(10,()=>v())
  const pin=v()
  let last
  return (p,turn,close)=>{
    p=Math.min(4.15,p)
    const tick=p+turn*5+close*2
    if(tick===last)return
    last=tick
    body.updateMatrix()
    const loosen=smooth(.73,1.39,p)*(1-smooth(.35,.61,close))
    wr.set(-.37,.235,.019).applyMatrix4(body.matrix)
    out.set(-1,0,0).applyQuaternion(body.quaternion)
    const extent=Math.min((width*.5+.086)/Math.max(.01,Math.abs(out.x)),
      (depth*.5+.122)/Math.max(.01,Math.abs(out.z)))
    const fall=.093*Math.sin(p*13.+.53)*pulse(p,.83,1.32,1.57,2.02)*(1-close)
    for(const [i,q] of path.entries()){
      const s=i/(path.length-1),k=Math.sin(s*Math.PI)
      pin.set(-.358+.472*k,.24+.154*smooth(0,.29,k),.021+.046*Math.sin(s*TAU)).applyMatrix4(body.matrix)
      const a=extent+.043*k+.041*Math.cos(k*5)+fall
      q.set(out.x*a-out.z*Math.sin(s*TAU)*.048,
        .25-.528*smooth(.25,1,k),out.z*a+out.x*Math.sin(s*TAU)*.048+.04)
      q.lerp(wr,1-smooth(.0,.473,k))
      q.lerp(pin,1-loosen)
    }
    strap.set(path,.047,.71)
    for(const q of path)q.y+=.0015
    edge.set(path,.0028,.71)
    for(const [i,handle] of loops.entries()) {
      const s=i?1:-1
      const x=s*.311
      const h=body.position.y
      const z=body.position.z
      const bottom=Math.max(-.474,h-.094)
      handle.set([v(x,-.423,.13+z),v(x,bottom,.155+z),
        v(x,h-.041,.137+z),v(x,h-.039,z),v(x,h-.041,z-.137),
        v(x,bottom,z-.155),v(x,-.423,z-.13)],.046)
    }
  }
}

function mount(root,m) {
  const stand=group(root)
  const rigid=group(stand)
  block(rigid,m.saddle,.773,.027,.381,0,-.018,.008,.013)
  block(rigid,m.brass,.765,.008,.379,0,-.027,.008,.004)
  for(let j=0;j<4;j++)block(rigid,m.ivory,.525,.007,.329,.004*j,-.041+j*.009,.051+.014*j,.003)
  joinParts(rigid)
  shade(stand,.835,.461,0,.004,0,.76)
  const rams=[-1,1].map(s=>cylinder(root,m.bronze,.026,1,s*.231,-.205,.003))
  return body=>{
    stand.position.copy(body.position)
    stand.rotation.y=body.rotation.y
    const top=stand.position.y-.031
    for(const ram of rams){
      ram.scale.y=Math.max(.001,top+.463)
      ram.position.y=(top-.463)*.5
    }
  }
}

const setupShots=[
  [0,0,.06,0,2.71,.26,.59,33],
  [1.3,0,.24,.08,2.13,.35,.343,30],
  [2.66,.003,.262,.185,1.64,.097,.18,29,1.473],
  [4.09,.011,.46,-.159,4.786,-.367,.568,32],
  [5.6,-.036,.301,.103,2.306,-.259,.365,30],
]
const printShots=[
  [0,-.036,.301,.103,2.306,-.259,.365,30],
  [.64,-.065,.32,.128,2.087,-.226,.428,30],
  [1.686,.036,.248,.382,2.398,-.216,.663,31],
  [2.48,.059,.413,.287,2.536,-.11,.265,31],
  [4.8,.093,.424,.295,2.139,-.034,.178,29],
]

export function makeCameraGift(ctx) {
  const {root,mats,width,depth}=ctx
  const m={...mats,
    silver:finishMat('#cad1d2',.28,.77,1), brass:finishMat('#d9b170',.27,.76,1),
    graphite:finishMat('#303035',.33,.56,1), black:finishMat('#171820',.44,.19),
    aperture:finishMat('#58606e',.28,.54,1), forest:finishMat('#174838',.69,.033,2),
    saddle:finishMat('#713723',.53,.027,2), wine:finishMat('#99283d',.53,.03,3),
    stitch:finishMat('#b58e52',.64), ivory:finishMat('#f8e6cb',.69,.0,3),
    finder:finishMat('#172b3b',.162,.3,4), lit:finishMat('#f8bd6a',.18,.49),
  }
  m.lit.uniforms.emit.value=.98
  const body=group(root)
  body.rotation.order='YXZ'
  bodywork(body,m)
  const lens=optics(body,m)
  const shutter=flashAndShutter(body,m)
  const prints=makePrints(ctx,body)
  const strap=leatherStraps(ctx,body,m)
  const lift=mount(root,m)
  const wrap=tissue(root,width,depth,-.029)
  // 绿盒和红盒位于树干两侧。限制合影转向量，出片面和快门同时朝向观察范围。
  const end=Math.PI+({green:.117,red:-.149,ivory:-.08}[ctx.slot]??0)
  const observed=setupShots.slice()
  const side={green:-.33,ivory:.187,red:.39}[ctx.slot]??0
  // 先把取景窗、相机和完整的人物队形装进同一幅画，再停到快门旁。
  // 红盒从队形最右侧看过去，需向左留出更大的视野。
  const tableau={
    green:[1.217,.404,-.674,4.533,-.261,.474,34],
    ivory:[-.225,.423,-.817,4.764,.128,.539,35],
    red:[-1.881,.545,-.979,5.862,.277,.433,36],
  }
  const cast=tableau[ctx.slot]??tableau.ivory
  observed[3]=[4.069,...cast]
  observed[4]=[4.443,...cast]
  observed[5]=[5.6,-.036,.301,.103,2.306,side*.56,.365,30]
  const printing=printShots.slice()
  printing[0]=[0,...observed.at(-1).slice(1)]
  function update(frame){
    const {show,close}=frame
    const raised=smooth(.41,1.355,show)*(1-smooth(.578,.98,close))
    const turn=smooth(2.78,4.13,show)*(1-smooth(.37,.741,close))
    body.rotation.x=-raised*.078
    body.rotation.y=mix(-.087,end,turn)
    body.position.set(0,mix(-.438,.076,raised),.063*raised)
    lift(body)
    strap(show,turn,close)
    wrap(clampShow(show,close))
    lens(frame)
    shutter.apply(frame)
    prints.update(frame)
  }
  function view(frame) {
    if(frame.show<5.6){
      const keys=prints.count?[...observed.slice(0,-1),[5.6,...printing.at(-1).slice(1)]]:observed
      const out=shot(frame.show,keys)
      const width={green:4.16,ivory:4.484,red:5.852}[ctx.slot]??4.4
      out.wide=mix(1.212,width,pulse(frame.show,2.694,4.043,4.44,5.599))
      return out
    }
    const {action,elapsed}=frame
    if(prints.count&&action!=='shutter') {
      const deploy=action==='previous'?pulse(elapsed,0,.336,.399,.72):0
      return {...shot(4.8,printShots),wide:1.212+.531*deploy}
    }
    if(action==='shutter'&&frame.state.retake&&elapsed<.64){
      const o=shot(elapsed,[[0,...printShots.at(-1).slice(1)],printShots[1]])
      return {...o,wide:1.212+.531*smooth(0,.64,elapsed)}
    }
    const e=action==='shutter'?elapsed:0
    const file=frame.state.retake&&action==='shutter'?1-smooth(1.889,3.272,e):0
    return {...shot(e,printing),wide:1.212+.531*file}
  }
  return {
    primary:'shutter',targets:[...shutter.targets,...prints.targets],update,view,
    onAction:prints.onAction,enabled:prints.enabled,capture:prints.capture,dispose:prints.dispose,
  }
}

function clampShow(show,close){
  return Math.min(.975,show)*(1-smooth(.78,1,close))
}

