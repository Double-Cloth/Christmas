import * as T from 'three'
import { clamp, mesh, shader, smooth, v } from '../shared.js'
import { basketPressure, terrain } from '../clearing.js'
import { along, hold, threadBeat } from './blocking.js'
import { socketArm } from './hoist.js'
import { sled } from './reel.js'
import { hoofContact, hoofOffset, trot } from './riders.js'

// 与蹄关节使用相同的支撑点，向前拖进度也能可靠还原留在雪上的足印。
function footfalls(aspect) {
  const marks=[]
  for(const side of [-1,1])for(const fore of [true,false]){
    let previous=null
    for(let start=hoofOffset(side,fore);start<77.922;start+=trot) {
      const {at,yaw}=hoofContact(side,fore,start,aspect)
      const strength=previous?smooth(.083,.685,previous.distanceTo(at)):0
      if(strength>.012)marks.push({at:along(at,yaw,0,0,.042),yaw,start,strength})
      previous=at
    }
  }
  return marks.sort((a,b)=>a.start-b.start)
}

const shadowVertex=/* glsl */`
  attribute vec2 patchCoord;
  attribute float strength;
  varying vec2 uvCell;
  varying float shade;
  void main(){
    uvCell=patchCoord;
    shade=strength;
    gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
  }
`
const shadowFragment=/* glsl */`
  varying vec2 uvCell;
  varying float shade;
  void main(){
    float k=dot(uvCell,uvCell);
    float a=shade*(exp(-4.41*k)-.012);
    vec3 ink=vec3(.002,.004,.011);
    if(shade<0.) {
      // 分趾的浅蹄印。迎光边一侧留一条翻起的细雪。
      vec2 pt=vec2(abs(uvCell.x)-.296-.045*uvCell.y,uvCell.y);
      float d=length(pt*vec2(3.25,1.32));
      float rim=(1.-smoothstep(.0,.19,abs(d-.961)))*smoothstep(-.33,.5,pt.y);
      ink=mix(ink,vec3(.141,.198,.314),rim);
      a=-shade*(1.-smoothstep(.412,1.12,d))+.096*rim;
    }
    gl_FragColor=vec4(ink,max(0.,a));
  }
`

function decals(root,size,n,dynamic) {
  const geo=new T.BufferGeometry()
  const points=new T.BufferAttribute(new Float32Array(size*(n+1)*(n+1)*3),3)
  const strength=new T.BufferAttribute(new Float32Array(points.count),1)
  const cell=new T.BufferAttribute(new Float32Array(points.count*2),2)
  const indices=[]
  let count=0
  const stride=(n+1)*(n+1)
  const previous=new Float64Array(size*6).fill(NaN)
  let areasChanged=false,opacityChanged=false
  for(let j=0;j<size;j++)for(let y=0;y<=n;y++)for(let x=0;x<=n;x++){
    const p=(j*(n+1)+y)*(n+1)+x
    cell.setXY(p,x*2/n-1,y*2/n-1)
    if(x<n&&y<n)indices.push(p,p+n+1,p+1,p+1,p+n+1,p+n+2)
  }
  if(dynamic){
    points.setUsage(T.DynamicDrawUsage)
    strength.setUsage(T.DynamicDrawUsage)
  }
  geo.setIndex(indices)
  geo.setAttribute('position',points)
  geo.setAttribute('patchCoord',cell)
  geo.setAttribute('strength',strength)
  const mat=shader(shadowVertex,shadowFragment,{},{
    depthWrite:false,side:T.DoubleSide,transparent:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
  })
  const piece=mesh(root,geo,mat)
  piece.frustumCulled=false
  piece.renderOrder=-5
  function add(center,yaw,w,d,alpha) {
    if(count>=size||Math.abs(alpha)<.002)return
    // 支撑脚在同一块雪面上站稳后，沿用该格地形和透明度。踏出下一步再采样。
    const slot=count*6,start=count*stride
    count++
    if(previous[slot+5]!==alpha) {
      previous[slot+5]=alpha
      strength.array.fill(alpha,start,start+stride)
      opacityChanged=true
    }
    if(previous[slot]===center.x&&previous[slot+1]===center.z&&previous[slot+2]===yaw
      &&previous[slot+3]===w&&previous[slot+4]===d)return
    previous[slot]=center.x
    previous[slot+1]=center.z
    previous[slot+2]=yaw
    previous[slot+3]=w
    previous[slot+4]=d
    areasChanged=true
    const c=Math.cos(yaw),s=Math.sin(yaw)
    for(let i=0;i<stride;i++){
      const k=start+i
      const u=cell.getX(k)*w,z=cell.getY(k)*d
      const x1=center.x+u*c+z*s,z1=center.z+z*c-u*s
      points.setXYZ(k,x1,terrain(x1,z1)+.013,z1)
    }
  }
  function commit() {
    if(areasChanged)points.needsUpdate=true
    if(opacityChanged)strength.needsUpdate=true
    areasChanged=opacityChanged=false
    show(count)
  }
  function show(nMarks) {
    geo.setDrawRange(0,6*n*n*nMarks)
    piece.visible=nMarks>0
  }
  return {add,show,commit,clear:()=>{count=0}}
}

export function makeGrounding(root) {
  const shadow=decals(root,26,7,true)
  const stamps=decals(root,226,4,false)
  const at=v()
  let portrait,marks=[]
  function plant(foot,offset,w,d,angle,opacity,maxHeight=.317) {
    at.copy(offset).applyMatrix4(foot.matrixWorld)
    const rise=at.y-terrain(at.x,at.z)
    const a=clamp(rise/maxHeight)
    shadow.add(at,angle,w*(1+.246*a),d*(1+.267*a),opacity*(1-smooth(.026,1,a)))
  }
  function update(f,b,actors) {
    const {deer,santa,rabbit,squirrel}=actors
    const t=f.story??0
    const stepping=t>53.18&&t<79.99
    if(stepping&&(f.aspect<.77)!==portrait) {
      portrait=f.aspect<.77
      marks=footfalls(f.aspect)
      stamps.clear()
      for(const mark of marks)stamps.add(mark.at,mark.yaw,.104,.148,-.341*mark.strength)
      stamps.commit()
    }
    let count=0
    if(stepping)while(count<marks.length&&marks[count].start<t)count++
    stamps.show(count)
    shadow.clear()
    if(deer.root.visible) {
      const yaw=b.deerYaw
      shadow.add(deer.root.position,yaw,.735,1.236,.366)
      for(const leg of deer.legs)plant(leg.hoof,v(0,-.069,.028),.207,.254,yaw,.69,.237)
    }
    if(santa.root.visible) {
      const yaw=b.santaYaw
      const dismount=t>53.05&&t<62.15?smooth(61.471,62.083,t):1
      shadow.add(santa.root.position,yaw,1.143,.895,.378*dismount)
      for(const [i,leg] of santa.legs.entries())plant(leg.end,leg.pad,.329,.459,b.santaFeet?.[i]?.heading??yaw,.62)
      const a=b.bagWeight
      if(a)plant(santa.sack,v(0,-.423,0),.623*santa.sack.scale.x,.577*santa.sack.scale.z,0,.441*a,.658)
    }
    for(const a of [rabbit,squirrel]) {
      if(!a.root.visible||a.root.position.y>.87)continue
      const yaw=b[a.name+'Yaw']
      plant(a.root,v(),.421,.46,yaw,.446,.86)
      for(const [index,leg] of a.legs.entries()){
        const mark=b[a.name+'Feet']?.[index]
        const pressure=mark?.kind==='snow'?mark.weight:0
        plant(leg.end,v(0,-.034,.044),.152,.235,yaw,.515+.113*pressure)
      }
    }
    const load=t>=5&&t<32.76?(1-smooth(30.32,31.16,t))*(1+.193*hold(26.63,26.704,28.503,28.59,t)):0
    basketPressure.set(...b.basket,load)
    if(t>=threadBeat.uncover&&t<40.04){
      const pressure=hold(threadBeat.uncover,33.654,39.317,40.04,t)
      shadow.add(b.spool,sled.yaw,.426,.319,.397*pressure)
      for(const z of [-sled.rail,sled.rail]){
        const skid=along(b.spool,sled.yaw,.006,0,z)
        shadow.add(skid,sled.yaw,.338,.053,.663*pressure)
      }
    }
    const {open,stow,angle}=b.offer
    if(open&&stow<1){
      const {spindle,length}=socketArm
      const d=length*open
      shadow.add(spindle,0,.183*open,.183*open,.61*open*(1-smooth(.04,.28,stow)))
      shadow.add(along(spindle,angle,.032*open,0,d*.51),angle,.128*open,d*.694,.235*open*(1-smooth(.23,.45,stow)))
      shadow.add(along(spindle,angle,0,0,d),angle,.243*open,.243*open,.314*open*(1-smooth(.34,.61,stow)))
    }
    if(t>=threadBeat.uncover&&t<46.8){
      const h=b.globe.y-terrain(b.globe.x,b.globe.z)
      shadow.add(b.globe,0,.46*open,.46*open,.241*open*(1-smooth(.49,1.52,h)))
    }
    if(t>63.15&&t<73.86){
      for(const [i,t0] of [63.15,67.15,70.55].entries()){
        const age=t-t0
        if(age<0||age>[2.89,2.48,1.57][i])continue
        const p=b.boxes[i]
        const power=1-smooth(.02,1.59,p.y)
        shadow.add(p,[-.265,.24,.31][i],[1.47,1.22,.996][i],1.041,.342*power)
      }
    }
    shadow.commit()
    return stepping?marks:[]
  }
  return {update}
}
