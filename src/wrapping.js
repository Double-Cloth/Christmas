import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { clamp, group, mesh, random, smooth, surface, TAU, uniforms, v, up } from './shared.js'
import { etching, joinParts, ring } from './craft.js'

// 细绳与金线按中心线的切向平移截面，和带面共用采样点，解结时也保持缝合。
function thread(parent,mat,name,n,radius,sides) {
  const points=Array.from({length:n+1},()=>v())
  const geo=new T.TubeGeometry(new T.LineCurve3(v(),v(0,1)),n,radius,sides)
  const obj=mesh(parent,geo,mat)
  obj.name=name
  obj.frustumCulled=false
  const {position,normal}=geo.attributes
  const tangent=v(),across=v(),binormal=v(),radial=v()
  const perpendicular=v(1,0,0)
  const circle=Array.from({length:sides+1},(_,i)=>[-Math.cos(i*TAU/sides),Math.sin(i*TAU/sides)])
  function update(){
    across.set(0,0,1)
    for(let i=0;i<=n;i++){
      tangent.subVectors(points[Math.min(i+1,n)],points[Math.max(0,i-1)]).normalize()
      if(Math.abs(tangent.dot(across))>.998)across.copy(Math.abs(tangent.x)>.98?up:perpendicular)
      binormal.crossVectors(tangent,across).normalize()
      across.crossVectors(binormal,tangent)
      for(let j=0;j<=sides;j++){
        const [a,b]=circle[j],k=i*(sides+1)+j
        radial.copy(across).multiplyScalar(a).addScaledVector(binormal,b)
        normal.setXYZ(k,radial.x,radial.y,radial.z)
        radial.multiplyScalar(radius).add(points[i])
        position.setXYZ(k,radial.x,radial.y,radial.z)
      }
    }
    position.needsUpdate=normal.needsUpdate=true
  }
  return {points,update}
}

// 先垂直托起、越过卷边，再放下。靠墙时扣除盖檐比盒身宽出的部分。
function clearCorner(p,h,r,axis,side) {
  const y=p.y-h,z=p[axis]*side-r
  const gap=.006-.010*smooth(-.136,-.18,y)
  if(Math.max(y,z)>=gap)return
  const move=gap-Math.max(y,z)
  // 在角点两侧保持沿带长的顺序，避免把一整段布压扁到某个平面。
  if(y>-.046||y>=z)p.y+=move
  if(z>-.046||z>=y)p[axis]+=side*move
}

// 每个材料点有系紧、抽出、垂落三种姿势。根端用同一条横带或纵带的实际端点约束。
function fabric(parent,mat,name,nx,ny,original,over,loose,trim) {
  const geo=surface(nx,ny,original)
  const pos=geo.attributes.position
  const p0=pos.array.slice()
  const bake=sample=>{
    const data=new Float32Array(p0.length)
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++)sample(i/nx,j/ny).toArray(data,3*((nx+1)*j+i))
    return data
  }
  const p1=bake(over),p2=bake(loose)
  const strip=mesh(parent,geo,mat)
  strip.name=name
  strip.frustumCulled=false
  const hem=trim?thread(parent,trim,name+'·金线',nx,.0026,5):null
  const point=v(),delta=v(),tip=v()
  const grain=Array.from({length:nx+1},(_,i)=>{
    const u=i/nx
    return {u,root:1-smooth(0,.235,u),belly:Math.sin(Math.PI*u)}
  })
  return ({pull,fall},shape,anchor)=>{
    const a=(1-pull)*(1-fall),b=pull*(1-fall)
    if(anchor){
      const k=(nx+1)*(ny/2)*3
      delta.set(anchor.x-(a*p0[k]+b*p1[k]+fall*p2[k]),
        anchor.y-(a*p0[k+1]+b*p1[k+1]+fall*p2[k+1]),
        anchor.z-(a*p0[k+2]+b*p1[k+2]+fall*p2[k+2]))
    }
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
      const idx=j*(nx+1)+i,k=idx*3
      point.set(a*p0[k]+b*p1[k]+fall*p2[k],
        a*p0[k+1]+b*p1[k+1]+fall*p2[k+1],
        a*p0[k+2]+b*p1[k+2]+fall*p2[k+2])
      if(anchor)point.addScaledVector(delta,grain[i].root)
      shape(point,grain[i],2*j/ny-1)
      pos.setXYZ(idx,point.x,point.y,point.z)
      if(hem&&j===0)hem.points[i].copy(point)
      if(i===nx&&2*j===ny)tip.copy(point)
    }
    pos.needsUpdate=true
    geo.computeVertexNormals()
    hem?.update()
    return tip
  }
}

const directions=['前','后','右','左']
function wrap(parent,h,r,width,angle,i,mat) {
  const offset=i>1?.018:0
  const side=group(parent)
  side.rotation.y=angle
  const rows=60
  function sample(steps){
    const path=new T.CatmullRomCurve3(steps.map(([y,z,x=0])=>v(x,y,z)))
    const lines=Array.from({length:rows+1},(_,j)=>{
      const t=j/rows
      const p=path.getPoint(t),dir=path.getTangent(t)
      const across=v(1,0,0).applyAxisAngle(dir,.049*Math.sin(t*7.9))
      return {p,across,n:across.clone().cross(dir)}
    })
    return (t,s)=>{
      const {p,across,n}=lines[Math.round(t*rows)],q=s*2-1
      const wrinkle=.0031*Math.cos(q*4.9+.81*Math.sin(t*12))+.0047*Math.abs(q)**7
      return p.clone().addScaledVector(n,(.005+wrinkle)*(1-smooth(.91,1,t)))
        .addScaledVector(across,q*width*(.492+.011*Math.cos(t*7.1))+.0021*Math.sin(t*17.4)*(1-t))
    }
  }
  const top=sample([[0,r-.008],[h*.23,r-.007],[h*.59,r-.007],[h-.18,r-.003],
    [h-.134,r+.005],[h-.054,r+.006],[h-.016,r+.006],[h+.005,r-.002],
    [h+.008+offset,r-.039],[h+.008+offset,r*.59],[h+.011+offset,r*.19],[h+.078,0]])
  const edge=sample([[0,r-.008],[h*.23,r-.006],[h*.59,r-.001],[h-.17,r+.009],
    [h-.104,r+.021],[h-.06,r+.027],[h-.011,r+.03],[h+.041,r+.035],
    [h+.076,r+.046],[h+.113,r+.059],[h+.144,r+.082],[h+.161,r+.119]])
  // 先沿盒壁贴紧，再在向下的带尾前翻出一段弧，给受力折痕留出厚度。
  const drape=sample([[0,r-.008],[h*.116,r+.002,.009],[h*.232,r+.013,.017],
    [(h-.28)*.61,r+.009,.002],[(h-.28)*.83,r+.008,-.012],[h-.28,r+.011,-.013],
    [h-.229,r+.015,-.007],[h-.205,r+.041,-.003],[h-.209,r+.066,0],[h-.237,r+.074]])
  const strip=fabric(side,mat,directions[i]+'带',rows,12,top,edge,drape)
  const tips={middle:v(),front:v(),rear:v()}
  return phase=>{
    const lift=.038*4*phase.pull*(1-phase.pull)
    const tip=strip(phase,(p,{u,belly},q)=>{
      p.y+=lift*smooth(.45,1,u)+phase.bob*u*u
      p.y=Math.max(0,p.y)
      p.z+=phase.wave*u*u+.006*phase.fall*belly
      clearCorner(p,h,r,'z',1)
      if(u===1&&Math.abs(q)===.5){
        const edge=q*angle<0?tips.front:tips.rear
        edge.copy(p).applyAxisAngle(up,angle)
      }
    })
    tips.middle.copy(tip).applyAxisAngle(up,angle)
    // 内外两翼从同一条带的两侧抽出，始终缝在真实端边上。
    if(i>1){
      tips.front.lerp(tips.middle,1-phase.pull)
      tips.rear.lerp(tips.middle,1-phase.pull)
    }
    return tips
  }
}

export const landTime=[66.04,69.63,72.12]
export function wrapBounce(index,t,tap=0) {
  const arrival=t-landTime[index]
  const settle=arrival>=0?Math.sin(arrival*23)*Math.exp(-arrival*7):0
  const help=index===1?Math.exp(-(((t-69.84)*6)**2)):index===0?Math.exp(-(((t-66.57)*8)**2)):0
  const snoot=index===2?Math.exp(-(((t-73.26)*7)**2)):0
  const shake=settle+help+snoot+tap
  return Math.abs(shake)<.001?0:shake
}

// 结翼和指腹都按同一组经纬坐标采样，礼盒落地回弹时仍然相贴。
const flap=(side,belly,shake)=>belly*shake*(.014+side*.041)
export function bowLoops(spec) {
  const w=spec.w+.022,h=spec.h+.071,width=spec.band
  const rand=random(Math.floor((spec.w+.015)*1000))
  const radius=Math.min(.451,w*.346)
  const dirs=w>1.4?[.13,2.86,4.01,5.32]:[.38,2.71,3.73,5.61]
  return dirs.map((angle,i)=>{
    const length=radius*rand(.83,1.07)*(i>1?.791:1.)
    const high=rand(.52,.686)*radius*(i>1?.748:1.)
    const side=[1,-1,-1,1][i]
    return (t,s,shake=0)=>{
      const q=(s-.5)*2
      const span=Math.sin(t*Math.PI),u=Math.sin(t*TAU)
      const p=v(span*length*(1.-q*q*.065),h+.07+high*span*(.787+.99*Math.cos(t*Math.PI)),.082*u)
      const roll=1.035*u+.56*Math.cos(t*3.67+i*.71)
      const spread=q*width*(.358+.235*span)
      p.z+=spread*Math.cos(roll)
      p.y+=spread*Math.sin(roll)*.69-.019*q*q+.011*Math.cos(q*3.65+t)
      p.y=Math.max(h+.01,p.y)
      p.y+=flap(side,span,shake)
      return p.applyAxisAngle(up,angle)
    }
  })
}

function makeWings(knot,mat,gold,w,h,width,loops) {
  const r=w*.5
  return loops.map((loop,i)=>{
    const side=[1,-1,-1,1][i],face=i<2?1:-1
    // 保持左右两翼各自的经纬朝向，内翼先松，回折段才随外翼滑过盒角。
    const pull=(t,s)=>{
      const q=2*s-1,span=Math.sin(t*Math.PI)
      return v(side*(r+.119+.194*t+.031*span-.018*q*t),
        h+.161+(.123+.027*face)*span-.102*t*t+.031*q*t+.01*Math.cos(4*q)*t,
        face*(.186*t+.029*span+.239*width*(1-t))+side*width*(s-.5)*(.473+.551*t))
    }
    const hang=(t,s)=>{
      const q=2*s-1,tip=t**16
      return v(side*(r+.074+.032*Math.sin(t*5.72)+(.035+.024*q+.012*Math.cos(4*q))*t),
        h-.237-(h-.341)*t+(.059*(1-Math.abs(q))+.012*q)*tip,
        face*(.176*t+.024*Math.sin(t*5.1)+.239*width*(1-t))+side*width*(s-.5)*(.473+.548*t))
    }
    const cloth=fabric(knot,mat,'结翼'+i,62,18,loop,pull,hang,i<2?gold:null)
    const band=side===1?2:3
    return (phases,tips,shake)=>{
      const phase=phases[band],opening=phase.pull*(1-phase.pull)
      const anchor=face===1?tips[band].front:tips[band].rear
      cloth(phase,(p,{u,belly},q)=>{
        p.y+=flap(side,belly,shake)*(1-phase.pull)+belly*.143*opening
        p.y+=u*(phase.delay*(.156+.028*face)+phase.bob*(.774+.24*face))
        p.x+=side*u*(phase.wave*(1.765+.346*face)+.177*opening*belly)
        p.z+=face*u*(phase.wave*.631+.052*opening*q)
        clearCorner(p,h,r,'x',side)
      },anchor)
    }
  })
}

function makeTails(knot,mat,w,h,d,width) {
  const r=d*.5
  return [-1,1].map(side=>{
    const reach=side*(w>.98?.255:side>0?.123:.199)
    const length=w<1&&side>0?.219:side>0?.369:.426
    const path=new T.CatmullRomCurve3([
      v(0,h+.085,0),v(reach*.52,h+.087,.155),v(reach*.878,h+.055,d*.343),
      v(reach,h+.05,d*.478),v(reach*1.046,h+.012,r+.046),
      v(reach*1.116,h+.041-h*.145,r+.081),v(reach*1.293,h+.041-h*length,r+.129),
    ])
    const flap=(t,s)=>{
      const p=path.getPoint(t),q=(.5-s)*2
      const tangent=path.getTangent(t)
      const across=v(1.,0,0).applyAxisAngle(tangent,.225*side+.396*Math.sin(5*t))
      const n=tangent.clone().cross(across)
      p.addScaledVector(across,width*q*(.306+.114*t))
      p.addScaledVector(n,.014*Math.cos(q*3.48+t*2.)-.006*q*q)
      p.y+=(.068*(1-Math.abs(q))+.012*q)*t**18
      return p
    }
    // 三个姿态都按同一布纹方向保留燕尾切口，整条带子经过盒角也不会翻成一根线。
    const fold=(t,s)=>{
      const q=1-2*s
      return v(reach*(1.21*t+.163*Math.sin(t*Math.PI))+width*q*(.26+.156*t),
        h+.161+.058*Math.sin(5*t)-h*length*t**1.7+(.068*(1-Math.abs(q))+.012*q)*t**18,
        r+.119+t*(.112+side*.014)+.024*Math.cos(q*3.8)*t)
    }
    const loose=(t,s)=>{
      const q=1-2*s
      return v(reach*(1.11*t+.067*Math.sin(7*t))+width*q*(.274+.161*t),
        h-.237-(h-.347+.018*side)*t+(.062*(1-Math.abs(q))+.009*q)*t**16,
        r+.074+.036*Math.sin(t*5.34)+(.038+.011*Math.cos(q*3.56)+.013*q)*t)
    }
    const cloth=fabric(knot,mat,side===1?'右尾':'左尾',54,16,flap,fold,loose)
    return (phase,tip,shake)=>{
      cloth(phase,(p,{u,belly})=>{
        p.y+=u*(phase.bob+.137*phase.delay)+belly*(.008*shake+.12*phase.pull*(1-phase.pull))
        p.z+=phase.wave*u*(1.648+.39*side)+.041*phase.delay*belly
        p.x+=side*u*(phase.wave+.036*phase.delay)
        clearCorner(p,h,r,'z',1)
      },tip)
    }
  })
}

// 纵带晚于横带，丝绒的抽动更慢、余摆更小。状态只由开箱秒数决定，收回和中途反向沿原路重系。
function motion(t,start,velvet) {
  const weight=velvet?1:0
  const peak=start+.338+.043*weight
  const pull=smooth(start,peak,t)
  const fall=smooth(peak-.026,peak+.261+.017*weight,t)
  const tail=clamp((t-peak-.165)/Math.min(.233-.024*weight,1.335-peak))
  const bounce=(1-.41*weight)*Math.sin(TAU*tail)*Math.sin(Math.PI*tail)
  return {pull,fall,bob:-.016*bounce,wave:.027*bounce,delay:4*fall*(1-fall)}
}

export function makeWrapping(parent,spec,m) {
  const {band:width,velvet,tag}=spec
  const h=spec.h+.071,w=spec.w+.022,d=spec.d+.020
  const mat=velvet?m.velvet:m.satin
  const bands=[0,Math.PI,Math.PI*.5,-Math.PI*.5].map((a,i)=>
    wrap(parent,h,(i<2?d:w)*.5,width,a,i,mat))
  const knot=group(parent)
  const wings=makeWings(knot,mat,m.gold,w,h,width,bowLoops(spec))
  const tails=makeTails(knot,mat,w,h,d,width)
  const middle=mesh(knot,new RoundedBoxGeometry(width*.971,.132,width*.92,4,.058),mat)
  middle.name='结心'
  const star=mesh(knot,etching(.054),m.inlay,v(0,h+.158,.045))
  star.rotation.x=-.78
  const seal=tag?badge(parent,h,d,m):null
  const glint=v()
  let lastTime=-1,lastShake,lastTurn
  return (age,shake=0,done=false,straighten=0)=>{
    star.visible=done&&age<.72
    const t=clamp(age,0,1.5)
    // 和纸面同向的局部反光，沿两翼外缘掠过，复位时顺着原路返回。
    if(t>.064&&t<.61&&!uniforms.uStill.value){
      const k=smooth(.064,.61,t)
      glint.set((k-.5)*w*.827,h+.119+.106*Math.abs(Math.sin(TAU*k)),.022)
      parent.localToWorld(glint)
      uniforms.uGlint.value.set(glint.x,glint.y,glint.z,.826*Math.sin(k*Math.PI))
    }
    if(Math.abs(shake)<.001)shake=0
    if(!seal)straighten=0
    if(t===lastTime&&shake===lastShake&&straighten===lastTurn)return
    lastTime=t
    lastShake=shake
    lastTurn=straighten
    const touch=shake+.37*Math.sin(TAU*smooth(.035,.494,t))*(1-smooth(.24,.51,t))
    const relax=smooth(.602,.953,t)
    const phases=[.739,.786,.696,.624].map(start=>motion(t,start,velvet))
    const tips=bands.map((band,i)=>band(phases[i]))
    for(const part of wings)part(phases,tips,touch)
    const front=phases[0],heart=tips[0].middle
    for(const part of tails)part(front,heart,touch)
    middle.scale.set(1+.063*relax,1-.364*relax,1-.26*relax)
    middle.position.copy(heart)
    middle.position.y+=.024*(1-front.pull)
    middle.position.z+=.014*front.fall
    middle.rotation.set(.072*touch*(1-relax)+1.26*front.fall,
      .297*(1-front.pull),.163+.117*touch*(1-relax)-.201*front.pull)
    seal?.(t,shake,straighten,heart,front)
  }
}

function badge(parent,h,d,m) {
  const r=d*.5
  const seal=group(parent)
  seal.name='星签'
  const disk=mesh(seal,new T.CylinderGeometry(.108,.111,.024,48),m.gold)
  disk.rotation.x=Math.PI/2
  mesh(seal,ring(.102,.006,48),m.metal,v(0,0,.011))
  mesh(seal,ring(.088,.003,44),m.bronze,v(0,0,.013))
  mesh(seal,etching(.061),m.bronze,v(0,0,.014))
  mesh(seal,ring(.012,.004,16),m.bronze,v(0,.09,.012))
  joinParts(seal)
  const cord=thread(parent,m.metal,'星签绳',41,.005,7)
  const controls=Array.from({length:5},()=>v())
  const curve=new T.CatmullRomCurve3(controls)
  const slip=v(),eye=v()
  return (age,shake,straighten,origin,{pull,fall,wave})=>{
    const turn=smooth(.613,.941,age),drop=smooth(.969,1.354,age)
    const sway=.169*Math.sin(21*age)*smooth(.94,1.27,age)*(1-smooth(1.295,1.505,age))
    const spin=Math.sin(turn*Math.PI)
    seal.rotation.z=-.186*(1-straighten)+.27*shake+.363*turn-.32*drop+sway
    seal.rotation.y=.927*spin+sway
    const end=controls[4]
    end.set(.29+.024*turn+.013*drop+.09*sway,h-.147-.008*turn-.167*drop,
      r+.068+.084*turn+.058*spin-.059*drop+wave)
    // 星章绕穿绳孔转动，孔心在任何倾角都与绳尾重合。
    seal.position.copy(end).sub(eye.set(0,.09,.012).applyQuaternion(seal.quaternion))
    controls[0].copy(origin)
    controls[1].set(.164,h+.049,.19).lerp(slip.set(.079,h+.172,r+.15),pull)
      .lerp(slip.set(.077,h-.27,r+.139),fall)
    controls[2].set(.261,h+.034,d*.49).lerp(slip.set(.213,h+.102,r+.175),pull)
      .lerp(slip.set(.198,h-.294,r+.124),fall)
    controls[3].set(.284,h-.023,r+.046).lerp(slip.set(.292,h-.047,r+.17),turn)
      .lerp(slip.set(.288,h-.302,r+.102),drop)
    for(const [i,p] of cord.points.entries()){
      curve.getPoint(i/(cord.points.length-1),p)
      clearCorner(p,h,r,'z',1)
    }
    cord.update()
  }
}


