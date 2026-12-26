import * as T from 'three'
import { clamp, color, common, group, mesh, mix, shader, smooth, TAU, v } from '../shared.js'

// 演员的关节矩阵共用一套着色器。每个角色至多两次绘制，近景绒毛、针脚和小件单独分级。
export const FUR=1, WOOL=2, KNIT=3, HIDE=4, METAL=5, EYE=6, WOOD=7, POWDER=8, LIGHT=9
export const EAR=1.26, SCARF=3.25
const vertex=/* glsl */`
  uniform mat4 bones[48];
  uniform vec4 eyeBounds;
  uniform vec2 blink;
  #ifdef CURVED
    uniform vec3 center;
    uniform float radius;
    centroid varying float inFront;
  #endif
  attribute vec3 pigment, bone;
  attribute float finish;
  // 针梢和短绒可能只覆盖一个采样点。在三角形覆盖区内插值，防止边缘外推出负色值。
  centroid varying vec3 p, n, dye;
  centroid varying vec3 eyelid;
  centroid varying vec2 cloth;
  flat varying float kind;
  void main(){
    mat4 a=bones[int(bone.x)];
    if(bone.z>0.)a=a*(1.-bone.z)+bones[int(bone.y)]*bone.z;
    vec4 world=a*vec4(position,1.);
    mat3 r=mat3(a);
    vec3 size=max(vec3(dot(r[0],r[0]),dot(r[1],r[1]),dot(r[2],r[2])),vec3(.00001));
    n=normalize(r*(normal/size));
    p=world.xyz;
    cloth=uv; dye=pigment; kind=finish;
    // 眼窝、琥珀虹膜、瞳仁和高光共用同一只眼的局部坐标。
    float shut=bone.x==eyeBounds.x?blink.x:bone.x==eyeBounds.y?blink.y:0.;
    eyelid=vec3(position.xy*eyeBounds.zw,shut);
    if(shut>0.) {
      float edge=.28*eyelid.x*eyelid.x-.208;
      float seam=eyelid.y-edge;
      float lid=max(seam-1.49*(1.-shut),-seam-1.113*sqrt(clamp(1.-shut,0.,1.)));
      n=normalize(mix(n,normalize(r[2]),.78*smoothstep(-.153,.004,lid)));
    }
    #ifdef CURVED
      // 凸球上法线平分入射光与视线。迭代求出每个顶点的反射点，保留原始骨骼和表面法向。
      vec3 at=world.xyz-center;
      vec3 eye=cameraPosition-center;
      vec3 h=normalize(normalize(at)+normalize(eye));
      // 鼻尖和爪靠近球面时缩短迭代步，避免掠射处相邻三角形翻折。
      float factor=clamp(1.-radius/max(.001,length(at)),.085,.51);
      for(int j=0;j<10;j++){
        vec3 mirror=h*radius;
        vec3 bi=normalize(normalize(at-mirror)+normalize(eye-mirror));
        h=normalize(mix(h,bi,factor));
      }
      float l=distance(at,radius*h);
      inFront=min(dot(at,h),dot(eye,h))-radius;
      world=vec4(center+(radius+.00033+.00067/(.136+l))*h,1.);
    #endif
    gl_Position=projectionMatrix*viewMatrix*world;
  }
`

const fragment=common+/* glsl */`
  centroid varying vec3 p, n, dye;
  centroid varying vec3 eyelid;
  uniform vec3 lidColor;
  centroid varying vec2 cloth;
  flat varying float kind;
  uniform float courtesy, pearlLight;
  #ifdef CURVED
    uniform vec3 center;
    uniform float silver;
    centroid varying float inFront;
  #endif
  uniform vec4 occluder[5];
  uniform float foot;
  float beam(vec3 r,vec3 d,float w) {return exp((dot(r,normalize(d))-1.)/w);}
  void main(){
    vec3 N=normalize(n), V=normalize(cameraPosition-p);
    #ifdef CURVED
      if(inFront<.001)discard;
      V=normalize(center-p);
    #endif
    vec3 R=reflect(-V,N);
    float rim=1.-abs(dot(N,V));
    float top=sat(.45+.55*N.y);
    float night=sat(dot(N,moon)*.84+.16)*uMoon;
    vec3 pos=vec3(-.1,4.7,3.3)-p;
    vec3 key=normalize(vec3(-.29,.64,.88)+.29*normalize(pos));
    float front=sat(dot(N,key)*.79+.21);
    float ambient=sat(.49+.51*N.z);
    float local=bulbPower(.04,.63);
    vec3 sky=ice*uSky;
    vec3 honey=vec3(1.,.647,.34);
    vec3 sun=vec3(1.,.82,.62);
    vec3 reflected=normalize(vec3(-p.x,.921-p.y,2.192-p.z));
    vec3 off=uSpark-p;
    float halo=max(0.,.16/(dot(off,off)+.047)-.018);
    float warm=(.145+.232*sat(dot(N,reflected)))*local+.68*landing(p)+halo;
    warm+=.83*glimmer(p)+.41*boxLight(p)+.191*uRadiance*top;
    float visible=.59+.41*smoothstep(-.019,.086,p.y-foot);
    for(int i=0;i<5;i++){
      vec3 d=occluder[i].xyz-p;
      float l=dot(d,d)+.00001;
      float a=sat(occluder[i].w*occluder[i].w/l);
      visible*=1.-.67*smoothstep(-.24,.68,dot(d,N)*inversesqrt(l))*a*a;
    }
    float x=sat(dot(N,normalize(vec3(.73,.24,.65))));
    float mask=.75+.25*top;
    vec3 light=sky*(.111+.268*top+.042*x)+ice*.819*night*night;
    light+=sun*(.339*front*front+.051*ambient)+honey*(warm*.522+.054*x);
    vec3 C=dye*light*mask;
    float near=1.-smoothstep(3.65,9.45,distance(cameraPosition,p));
    float grain=noise2(vec2(cloth.x*186.+sin(cloth.y*9.)*1.85,cloth.y*57.));
    float rough=noise2(cloth*vec2(351.,277.));
    float highlight=beam(R,vec3(-.62,.83,.64),.056);
    float angle=beam(R,vec3(1.,.21,.36),.068);
    if(kind<3.5) {
      float pile=kind<1.5?.86:1.24;
      float streak=noise2(cloth*vec2(55.,6.))-.5;
      float fluff=(grain-.5)*.258+(rough-.5)*.18+streak*.114;
      if(kind>2.5) {
        vec2 weft=cloth*vec2(112.,37.);
        fluff+=.079*cos(weft.x*6.283+abs(fract(weft.y)-.5)*4.2);
        if(kind>3.1){
          vec2 loop=cloth*vec2(73.,12.);
          float thread=cos(6.283*(loop.x+.22*abs(fract(loop.y)-.5)));
          fluff+=.114*thread+.033*cos(loop.y*6.283);
        }
      }
      C*=1.+near*fluff;
      vec3 fur=sqrt(max(dye,0.));
      float shine=pow(rim,2.09)*pile*(.16+.44*night+.15*front+.16*courtesy);
      C+=fur*(.02*front+shine*(.72+.48*grain))+sky*shine*.22;
      C+=dye*sun*highlight*.046;
      if(kind>1.17&&kind<1.5) {
        // 薄耳背光时暖色沿耳尖和折缘透出，耳根仍保留绒毛自遮挡。
        float edge=smoothstep(.41,.948,cloth.y)+.34*rim;
        float through=sat(-dot(N,key))*.28+sat(-dot(N,moon))*uMoon*.54;
        C+=vec3(.63,.213,.136)*through*edge;
      }
    }else if(kind<4.5) {
      C*=.91+.18*rough;
      C+=mix(dye,sun,.19)*(.58*highlight+.41*angle+.16*rim*rim);
    }else if(kind<5.5) {
      vec3 area=mix(vec3(.143,.091,.063),vec3(.51,.69,1.),smoothstep(.03,.47,R.y));
      area+=sky*(.62*night+1.3*beam(R,vec3(-.82,.31,-.38),.029));
      area+=honey*local*(.192+.65*angle);
      C=dye*(area+.392*front+.215*rough);
      C+=sun*(1.18*highlight+1.49*beam(R,vec3(.55,.86,.114),.013));
      C+=sky*.51*pow(rim,3.);
    }else if(kind<6.5) {
      vec3 reflectSky=sky*pow(sat(R.y),1.7);
      C=dye*(light+.37)+reflectSky*.29+sky*.27*pow(rim,3.7);
      C+=vec3(1.,.93,.83)*(1.25*beam(R,vec3(-.4,.655,.59),.022)+.27*highlight);
      C+=honey*(.62+local*.86)*beam(R,vec3(.77,.21,.42),.0075);
      C+=honey*warm*.29*angle+honey*uRadiance*beam(R,vec3(.15,.87,.44),.016);
    }else if(kind<7.5) {
      C*=.72+.42*grain+.12*rough;
    }else if(kind<8.5) {
      C*=.84+.33*rough;
      C+=sky*highlight*.19;
    }else C=dye*pearlLight;
    C+=sky*pow(rim,4.)*(.039+.182*courtesy);
    C*=kind>8.5?1.:visible;
    if(eyelid.z>.001) {
      // 上眼睑先盖住珠光，下眼睑缓缓抬起。闭合的一刻只剩一条顺着眼眶弯曲的深色缝。
      vec2 q=eyelid.xy;
      float curve=.28*q.x*q.x-.208;
      float opening=sat(1.-eyelid.z);
      float upper=curve+1.49*opening;
      float lower=curve-1.113*sqrt(opening);
      float cover=smoothstep(-.054,.038,max(q.y-upper,lower-q.y));
      float lash=1.-smoothstep(.059,.135,abs(q.y-upper));
      float shade=.987+.135*(rough-.5)+.157*(grain-.5)+.032*q.y;
      vec3 skin=lidColor*(light*mask+.025)*visible*shade;
      C=mix(C,skin,cover);
      C=mix(C,vec3(.037,.012,.009)*(.35+light),lash*smoothstep(.027,.31,eyelid.z));
    }
    #ifdef CURVED
      vec3 goldTint=C*vec3(1.07,.824,.595)+vec3(.055,.029,.013);
      gl_FragColor=vec4(goldTint,.817*silver*smoothstep(.001,.063,inFront));
    #else
      gl_FragColor=vec4(mist(C,p),1.);
    #endif
  }
`

// 截面用 [高度,左右半径,前后半径,前后偏移,左右偏移]。端面和肩背都可单独塑形。
function spline(rows,t,k) {
  const f=t*(rows.length-1),i=Math.min(Math.floor(f),rows.length-2)
  const a=rows[Math.max(i-1,0)][k]??0,b=rows[i][k]??0
  const c=rows[i+1][k]??0,d=rows[Math.min(i+2,rows.length-1)][k]??0
  const s=f-i
  return b+.5*s*(c-a+s*(2*a-5*b+4*c-d+s*(3*(b-c)-a+d)))
}

function skin(nx,ny,fn,wrap=true,caps=null) {
  const geo=new T.BufferGeometry(),p=[],uv=[],index=[]
  for(let j=0;j<=ny;j++){
    for(let i=0;i<=nx;i++){
      const a=i/nx,t=j/ny
      const q=fn(a,t)
      p.push(q.x,q.y,q.z)
      uv.push(a,t)
      if(i<nx&&j<ny) {
        const k=j*(nx+1)+i,l=k+nx+1
        index.push(k,k+1,l,l,k+1,l+1)
      }
    }
  }
  // 头顶和下颌沿原截面闭合。共用边上的顶点和法线，让仰头时的绒面一直延续到颏底。
  if(caps){
    for(const [end,axis]of caps.entries()){
      const start=end*ny*(nx+1),center=p.length/3
      for(let i=0;i<nx;i++){
        const j=start+i
        if(end)index.push(center,j,j+1)
        else index.push(center,j+1,j)
      }
      p.push(axis[4]??0,axis[0],axis[3]??0)
      uv.push(.5,end)
    }
  }
  geo.setIndex(index)
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.computeVertexNormals()
  if(wrap) {
    const n=geo.attributes.normal, a=v(), b=v()
    for(let j=0;j<=ny;j++){
      const k=j*(nx+1)
      a.fromBufferAttribute(n,k).add(b.fromBufferAttribute(n,k+nx)).normalize()
      n.setXYZ(k,...a)
      n.setXYZ(k+nx,...a)
    }
  }
  return geo
}

function profile(rows,opt) {
  return skin(opt.sides??28,opt.rings??(rows.length-1)*3,(s,t)=>{
    const a=s*TAU+(opt.twist??0)*t-(opt.focus??0)*Math.sin(s*TAU)
    const ripple=1+(opt.plume??0)*Math.sin(a*(opt.folds??9)+t*4.1)*Math.sin(t*Math.PI)
    const x=Math.sin(a)*Math.max(.00008,spline(rows,t,1))*ripple+spline(rows,t,4)
    const z=Math.cos(a)*Math.max(.00008,spline(rows,t,2))*ripple+spline(rows,t,3)
    const p=v(x,spline(rows,t,0),z)
    // 凹面、眉骨等局部起伏先进入曲面本身，法向统一由最后的截面计算。
    return opt.relief?opt.relief(p,s,t):p
  },true,opt.caps?[rows[0],rows.at(-1)]:null)
}

// 弧形毛束、长耳、鹿角与针脚共用顺滑截面。沿弧长平行移动法向以免在拐点翻面。
function sweep(rows,opt) {
  const curve=new T.CatmullRomCurve3(rows.map(a=>v(...a)),false,'catmullrom',.42)
  const count=opt.rings??Math.max(5,(rows.length-1)*3)
  const frames=[]
  let side=opt.side?.clone()??v(1,0,0)
  const axis=v(), turn=new T.Quaternion()
  for(let j=0;j<=count;j++) {
    const t=j/count, tangent=curve.getTangent(t)
    if(j===0) {
      if(Math.abs(tangent.dot(side))>.96)side=v(0,1,0)
      side.addScaledVector(tangent,-side.dot(tangent)).normalize()
    }else side.applyQuaternion(turn.setFromUnitVectors(axis,tangent))
    axis.copy(tangent)
    frames.push({point:curve.getPoint(t), x:side.clone(), z:side.clone().cross(tangent).normalize()})
  }
  return skin(opt.sides??12,count,(s,t)=>{
    const {point,x,z}=frames[Math.round(t*count)]
    const a=s*TAU+(opt.twist??0)*t
    const r=Math.max(.00005,spline(rows,t,3))
    const h=rows[0].length>4?Math.max(.00005,spline(rows,t,4)):r
    const ripple=1+(opt.plume??0)*Math.sin(a*(opt.folds??7)+t*3)*Math.sin(t*Math.PI)
    const p=point.clone().addScaledVector(x,r*Math.sin(a)*ripple).addScaledVector(z,h*Math.cos(a)*ripple)
    return opt.relief?opt.relief(p,s,t):p
  })
}

const palette=new Map()
function shade(code) {
  if(typeof code!=='string')return code
  if(!palette.has(code))palette.set(code,color(code))
  return palette.get(code)
}

export function workshop(parent,name) {
  const root=group(parent)
  root.name=name
  const nodes=[],targets=[],volumes=[]
  const occluder=Array.from({length:5},()=>new T.Vector4(0,-100,0,0))
  const volume=(node,radius,x=0,y=0,z=0)=>volumes.push({node,offset:v(x,y,z),radius})
  const bones=Array.from({length:48},()=>new T.Matrix4())
  const eyeBounds=new T.Vector4(-1,-1,0,0),blink=new T.Vector2(),lidColor=new T.Color()
  const mat=shader(vertex,fragment,{
    bones:{value:bones},courtesy:{value:0},pearlLight:{value:1.55},occluder:{value:occluder},foot:{value:-99},
    eyeBounds:{value:eyeBounds},blink:{value:blink},lidColor:{value:lidColor},
  },{side:T.DoubleSide})
  function joint(parent,x=0,y=0,z=0) {
    if(nodes.length>=48)throw new Error(name+' 的关节数量超出预算')
    const node=group(parent,v(x,y,z))
    node.userData.bone=nodes.length
    nodes.push(node)
    return node
  }
  const base=joint(root)
  function eye(parent,side,x,y,z,yaw,rx,ry,tone) {
    const socket=joint(parent,x*side,y,z)
    socket.rotation.set(0,yaw*side,0,'YXZ')
    eyeBounds[side<0?'x':'y']=socket.userData.bone
    eyeBounds.z=1/rx
    eyeBounds.w=1/ry
    lidColor.copy(shade(tone))
    return socket
  }
  function target(parent,radius,x=0,y=0,z=0) {
    const node=group(parent,v(x,y,z))
    targets.push({node,radius})
    return node
  }
  const batches=Array.from({length:2},()=>({p:[],n:[],rgb:[],uv:[],index:[],joint:[],kind:[]}))
  function part(node,geo,code,kind=FUR,opt={}) {
    const {p,n,rgb,uv,index,joint,kind:types}=batches[opt.detail?1:0]
    const offset=p.length/3
    if(opt.rot)geo.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(...opt.rot)))
    if(opt.pos)geo.translate(...opt.pos)
    const {position,normal,uv:st}=geo.attributes
    const baseColor=shade(code)
    const point=v(), pigment=new T.Color()
    for(let i=0;i<position.count;i++) {
      const u=st.getX(i),t=st.getY(i)
      point.fromBufferAttribute(position,i)
      if(opt.shape)opt.shape(point,u,t)
      p.push(point.x,point.y,point.z)
      n.push(normal.getX(i),normal.getY(i),normal.getZ(i))
      uv.push(u,t)
      pigment.copy(baseColor)
      if(opt.tint)opt.tint(pigment,point,u,t)
      rgb.push(pigment.r,pigment.g,pigment.b)
      types.push(kind)
      if(opt.bind) {
        const [from,to,mix]=opt.bind(t,u,point)
        joint.push(from.userData.bone,to.userData.bone,clamp(mix))
      }else joint.push(node.userData.bone,0,0)
    }
    if(geo.index)for(const i of geo.index.array)index.push(offset+i)
    else for(let i=0;i<position.count;i++)index.push(offset+i)
    geo.dispose()
  }
  const loft=(node,code,kind,rows,opt={})=>part(node,profile(rows,opt),code,kind,opt)
  const string=(node,code,kind,rows,opt={})=>part(node,sweep(rows,opt),code,kind,opt)
  const stitch=(node,code,kind,r,points,opt={})=>{
    const rows=points.map(p=>[...p,r])
    string(node,code,kind,rows,{sides:6,rings:Math.max(4,points.length*2),...opt})
  }
  const lens=(node,code,kind,pos,size,opt={})=>{
    const [rx,ry,rz]=size
    const nx=opt.sides??16,ny=opt.rings??Math.floor(nx*.72)
    const form=skin(nx,ny,(s,t)=>{
      const k=Math.PI*(t-.5),g=Math.cos(k)
      return v(rx*g*Math.sin(s*TAU),ry*Math.sin(k),rz*g*Math.cos(s*TAU))
    })
    part(node,form,code,kind,{pos,...opt})
  }
  const band=(node,code,kind,r,w,pos,opt={})=>part(node,new T.TorusGeometry(r,w,7,opt.sides??26),code,kind,{pos,...opt})
  const plane=(node,code,kind,w,h,fn,opt={})=>part(node,skin(w,h,fn,false),code,kind,opt)
  function finish() {
    const blocks=[]
    for(const b of batches) {
      if(!b.index.length)continue
      const g=new T.BufferGeometry()
      for(const [k,data,size] of [['position',b.p,3],['normal',b.n,3],['uv',b.uv,2],['pigment',b.rgb,3],['finish',b.kind,1],['bone',b.joint,3]]) {
        g.setAttribute(k,new T.Float32BufferAttribute(data,size))
      }
      g.setIndex(b.index)
      const piece=mesh(root,g,mat)
      piece.frustumCulled=false
      blocks.push(piece)
    }
    batches.length=0
    const saved=nodes.map(n=>({pos:n.position.clone(),rot:n.quaternion.clone(),scale:n.scale.clone()}))
    function reset() {
      blink.set(0,0)
      for(let i=0;i<nodes.length;i++) {
        const n=nodes[i],rest=saved[i]
        n.position.copy(rest.pos)
        n.quaternion.copy(rest.rot)
        n.scale.copy(rest.scale)
        n.userData.stretch=1
      }
    }
    function update(eye,quality=1,hover=0) {
      if(!root.visible)return
      root.updateWorldMatrix(true,true)
      for(let i=0;i<nodes.length;i++){
        const link=nodes[i]
        bones[i].copy(link.matrixWorld)
        if(link.userData.bind)bones[i].multiply(link.userData.bind)
        const stretch=link.userData.stretch
        if(stretch&&stretch!==1){
          const e=bones[i].elements
          e[4]*=stretch
          e[5]*=stretch
          e[6]*=stretch
        }
      }
      details(eye,quality)
      mat.uniforms.courtesy.value=hover
      mat.uniforms.foot.value=root.position.y
      for(let i=0;i<volumes.length;i++){
        const {node,offset,radius}=volumes[i]
        point.copy(offset).applyMatrix4(node.matrixWorld)
        occluder[i].set(point.x,point.y,point.z,radius*root.scale.x)
      }
    }
    function details(eye,quality=1,other=null) {
      if(!blocks[1])return
      const limit=(quality<.9?5.9:8.1)*(name==='santa'||name==='deer'?1.45:1)
      blocks[1].visible=!eye||root.position.distanceToSquared(eye)<limit*limit||
        (!!other&&root.position.distanceToSquared(other)<limit*limit)
    }
    return {name,root,base,nodes,reset,update,details,targets,mat,blocks,blink}
  }
  return {root,base,joint,eye,target,volume,part,loft,string,stitch,band,lens,plane,finish}
}

// 原挂球材质保留。只有松鼠停下观察倒影时，附加一次局部反射绘制。
export function makeMirror(root,actor,ornament) {
  const center={value:ornament.point.clone()},silver={value:0}
  const mat=shader(vertex,fragment,{
    ...actor.mat.uniforms,center,silver,radius:{value:ornament.radius},
  },{side:T.DoubleSide,transparent:true,depthWrite:true,defines:{CURVED:1}})
  const reflection=mesh(root,actor.blocks[0].geometry,mat)
  reflection.renderOrder=3
  reflection.frustumCulled=false
  reflection.visible=false
  function enable(t) {
    const e=clamp((t-1.201)/.317),d=clamp((2.973-t)/.342)
    silver.value=e*e*(3-2*e)*d*d*(3-2*d)
    reflection.visible=silver.value>.002
    if(reflection.visible)center.value.copy(ornament.point)
  }
  function align(body) {
    if(reflection.visible&&body)body.getWorldPosition(center.value)
  }
  return {enable,align}
}

// 关节伸展长度受限。以肘膝所在平面为约束，先把末端放在目标上，再决定上臂和小臂的角度。
const down=v(0,-1,0)
const dir=v(),pole=v(),point=v(),q=new T.Quaternion(),r=new T.Quaternion()
export function hinge(studio,parent,origin,length,distal) {
  const upper=studio.joint(parent,...origin)
  const lower=studio.joint(upper,0,-length,0)
  const end=studio.joint(lower,0,-distal,0)
  let seam,stem,root,offset
  // 共同的肘心或膝心，保留上段纵轴，折痕用两段的角平分面过渡。
  function fold(width,inset,knee=false) {
    // 小腿上段直接混合到髋部，避免深蹲时在大腿后侧卷出一段尖角。
    if(!knee)stem=studio.joint(upper,0,-length,0)
    seam=studio.joint(upper,0,-length,0)
    seam.userData.bind=new T.Matrix4()
    // 肩、髋的末圈沿躯干向内收，前臂抬起时不把肩头的帽形截面带到身体外面。
    root=studio.joint(parent)
    offset=inset
    root.userData.bind=new T.Matrix4().makeTranslation(0,-length,0)
    const base=Math.min(width,length*.834)
    return (_,u,p)=>{
      if(p.y<0)return [lower,seam,smooth(-width,0,p.y)]
      if(knee)return [seam,root,smooth(0,length*1.133,p.y)]
      if(p.y<base)return [seam,stem,smooth(0,base,p.y)]
      return [stem,root,smooth(base,length*1.223,p.y)]
    }
  }
  function reach(destination,hint,world=false,stretch=1.035,axis=null) {
    if(world)parent.worldToLocal(point.copy(destination))
    else point.copy(destination)
    dir.subVectors(point,upper.position)
    const d=Math.max(.001,dir.length())
    dir.multiplyScalar(1/d)
    pole.copy(hint).addScaledVector(dir,-dir.dot(hint)).normalize()
    const total=length+distal, factor=clamp(d/total,1,stretch)
    const a=length*factor,b=distal*factor,span=clamp(d,Math.abs(a-b)+.0001,a+b-.0001)
    const run=(span*span+a*a-b*b)/(2*span)
    const side=Math.sqrt(Math.max(0,a*a-run*run))
    point.copy(dir).multiplyScalar(run).addScaledVector(pole,side)
    const direction=point.clone().normalize()
    if(axis){
      // 膝盖抬到髋部以上时先绕正前方取向，避开起点正对面的半圈突转。
      q.setFromUnitVectors(axis,direction).multiply(r.setFromUnitVectors(down,axis))
    }else q.setFromUnitVectors(down,direction)
    r.setFromUnitVectors(down,dir.multiplyScalar(span).sub(point).normalize())
    upper.userData.stretch=lower.userData.stretch=factor
    upper.quaternion.copy(q)
    lower.position.y=-a
    lower.quaternion.copy(q.invert()).multiply(r)
    if(seam){
      seam.position.y=-a
      seam.userData.stretch=factor
      dir.copy(down).applyQuaternion(lower.quaternion)
      const twist=q.setFromUnitVectors(down,dir).invert().multiply(lower.quaternion)
      if(stem){
        stem.position.y=-a
        stem.userData.stretch=factor
        stem.quaternion.copy(twist)
      }
      root.position.copy(upper.position).add(offset)
      root.quaternion.copy(upper.quaternion).multiply(twist)
      root.userData.stretch=factor
      seam.quaternion.slerpQuaternions(twist,lower.quaternion,.5)
      // 内弯压扁一层软绒，沿肘轴仍保留原宽。无论从哪个方向抬手，褶皱都朝着弯曲平面。
      const pressure=.49*smooth(.12,.82,dir.y)
      dir.y=0
      const {x,z}=dir.normalize().applyQuaternion(twist.invert())
      const cross=-pressure*x*z
      seam.userData.bind.set(1-pressure*x*x,0,cross,0, 0,1,0,0, cross,0,1-pressure*z*z,0, 0,0,0,1)
    }
    end.position.y=-b
    end.quaternion.copy(r.invert())
    return end
  }
  return {upper,lower,end,reach,parent,fold}
}

export function chain(studio,parent,points) {
  const nodes=[parent]
  let before=v()
  for(const p of points) {
    const d=p.clone().sub(before)
    const joint=studio.joint(nodes.at(-1),...d)
    joint.userData.bind=new T.Matrix4().makeTranslation(-p.x,-p.y,-p.z)
    before=p
    nodes.push(joint)
  }
  function bind(t) {
    const x=clamp(t)*(nodes.length-1)
    const k=Math.min(nodes.length-2,Math.floor(x))
    return [nodes[k],nodes[k+1],x-k]
  }
  return {nodes,bind}
}
