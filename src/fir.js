import * as T from 'three'
import { attribute, common, instances, random, shader, TAU, uniforms, up, v } from './shared.js'
import { branchFlex, growFir, layerDelay, makeOcclusion, trunkHeight, youngShoots } from './branches.js'
import { span, stringLights } from './layout.js'
import { pressureGLSL, pressureUniforms } from './cast/pressure.js'

// 亚像素宽的松针常只覆盖一个采样点。在覆盖区内插值，避免把叶脉和光色外推成亮斑。
const bendSlots=33
const basis = common + pressureGLSL + /* glsl */ `
  attribute vec3 origin, axis;
  attribute vec4 traits, lantern, growth;
  attribute vec2 daylight;
  uniform float uTip;
  uniform vec4 uBend[${bendSlots}];
  centroid varying vec3 c;
  float localTime() {
    float offset=growth.w>0.?.033*sin(uVariant+growth.w*2.33):0.;
    return uGrowth-offset;
  }
  float advance() {
    if(growth.w==0.)return sat((uTip-origin.y)/axis.y);
    return sat((localTime()-growth.x)/(growth.y-growth.x));
  }
  float exposure() {
    float cover=smoothstep(growth.x+.26,min(23.04,growth.x+1.93),uGrowth);
    return mix(.88,daylight.x,cover);
  }
  // 同一主枝上的所有子枝使用同一相位。木枝与针簇在连接处共享位移场。
  vec3 yieldBranch(vec3 p) {
    float r=length(p.xz);
    if(uGrowth<14.6) {
      // 芽尖先偏向松果一侧，再回正。低于雪面的根颈保持原位。
      float h=max(0.,p.y-.33);
      p.x-=.035*smoothstep(0.,.103,h)*(1.-smoothstep(10.95,11.78,uGrowth));
      p.x+=.037*smoothstep(.04,.65,h)*sin(h*1.68+uGrowth*2.03)
        *(1.-smoothstep(12.2,14.6,uGrowth))*(1.-uStill);
    }
    if(uGrowth<23.2&&growth.w>0.) {
      int id=int(growth.z);
      p.y+=sq(max(0.,r-.085))*uBend[id/4][id%4];
    }
    p+=breeze(p,.39*smoothstep(.18,1.81,r));
    return giveWay(p);
  }
  mat3 localFrame(vec3 z,float tilt) {
    vec3 side=normalize(vec3(z.z+.00001,0.,-z.x));
    vec3 above=cross(z,side);
    vec3 x=side*cos(tilt)+above*sin(tilt);
    return mat3(x,cross(z,x),z);
  }
  float localLight(vec3 pos,vec3 normal) {
    float spark=0.;
    if(uSpark.y>0.) {
      vec3 offset=uSpark-pos;
      float d2=dot(offset,offset);
      spark=max(.036/(d2+.021)-.024,0.)*(.45+.55*sat(dot(normal,normalize(offset))));
    }
    if(lantern.y<0.) return spark;
    vec3 to=lantern.xyz-pos;
    float d=dot(to,to);
    float lum=max(0.,.0088/(d+.0088)-.025);
    float hemi=.29+.71*sat(dot(normal,normalize(to)));
    return spark+lum*hemi*bulbPower(lantern.w,daylight.y)*(1.-.33*smoothstep(7.25,8.33,pos.y));
  }
`
const needleVertex = basis + /* glsl */ `
  attribute vec4 detail;
  attribute vec2 bearing;
  centroid varying vec2 vein;
  void main(){
    float f=advance();
    if(f<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
    bool baby=growth.w<0.;
    float sprout=baby?1.-smoothstep(growth.z,traits.w,uGrowth):1.;
    if(sprout<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
    vec3 shoot=axis;
    if(baby) {
      float unfold=smoothstep(.064,.84,f);
      shoot=mix(vec3(axis.x*.069,length(axis)*.84,axis.z*.069),axis,unfold);
      // 主轴加粗时先舒开幼针，低层木枝伸长时再往外展，直到成冠接替。
      float reach=.871*smoothstep(11.97,15.92,uGrowth)+.469*smoothstep(14.38,16.07,uGrowth);
      shoot.xz*=1.+reach*(1.-smoothstep(1.54,2.85,origin.y));
    }
    vec3 z=normalize(shoot);
    mat3 frame=localFrame(z,traits.y);
    // 同一根针的所有截面绕叶根一起转，保留叶宽、弧度和中脊。中轴的方位为零。
    if(!baby&&traits.w>0.&&dot(bearing,bearing)>.5){
      float s=traits.w*smoothstep(.46,.9,position.z), c0=sqrt(1.-s*s);
      vec3 outward=frame[0]*bearing.x+frame[1]*bearing.y;
      vec3 delta=(c0-1.)*outward-s*z;
      frame[0]+=delta*bearing.x;
      frame[1]+=delta*bearing.y;
      frame[2]=s*outward+c0*z;
    }
    vec3 n=frame*normal;
    float spread=smoothstep(0.,.2,f-position.z*.8);
    vec3 p=origin+sprout*(shoot*min(position.z,f/.8)+frame*vec3(position.xy*spread,detail.x)*traits.x*sqrt(spread));
    if(baby){
      float d=min(position.z,f/.8);
      p.y-=length(shoot)*(.156+.107*traits.y)*sprout*smoothstep(.18,.91,f)*sin(d*PI);
    }
    p=yieldBranch(p);
    p+=breeze(p,daylight.y*.41*detail.y*spread*sprout);
    vec3 eye=normalize(cameraPosition-p);
    float shade=exposure(), edge=daylight.y;
    float t=detail.y, tip=.3+.7*t;
    vein=vec2(detail.w,t);
    float facing=sat(.45+dot(n,moon)*.55);
    float rim=pow(1.-abs(dot(eye,n)),3.);
    float refl=pow(sat(dot(normalize(eye+moon),n)),19.);
    float base=traits.z*detail.z*(.39+.61*edge)*(.46+.54*sat(n.y));
    vec3 pigment=mix(uFir*vec3(.82,1.,.75),uFir*vec3(4.39,1.23,.71),t*t);
    float age=localTime()-mix(growth.x,growth.y,position.z*.8);
    // 受光的针尖较迟转深，邻近嫩梢按针簇自身色差错开，避免整片树冠一起泛亮。
    float youth=baby?1.53:.93+.29*traits.z+.23*t;
    float young=(1.-smoothstep(.12,youth,age))*(1.-smoothstep(22.19,23.075,uGrowth));
    if(!baby)young*=.38+.47*t*t;
    pigment+=vec3(.046,.112,.025)*young;
    c=pigment*base*(.27+tip*.75)*(.26+edge*.371)*uSky;
    c+=ice*uMoon*shade*(.25+.75*edge)*(
      pigment*base*1.65*facing+tip*(.151*rim+1.04*refl+.046*facing*facing));
    float transmit=sat(-dot(n,moon))*.065+pow(sat(n.y),6.)*.092;
    c+=vec3(.58,.83,1.)*shade*edge*transmit*t*t*uMoon;
    c+=(.59+1.12*tip)*vec3(.68,.34,.052)*localLight(p,n)*detail.z;
    c+=vec3(.052,.139,.047)*young*(.37+.63*tip)*(.32+.72*sat(n.y)+.5*facing)*detail.z
      *mix(.31,1.,daylight.y);
    c+=vec3(.012,.024,.018)*(1.-smoothstep(14.85,19.13,uGrowth));
    if(baby){
      // 低处幼枝还没被树冠盖住时，雪地反光仍可照到针尖。
      float reflected=smoothstep(13.14,15.46,uGrowth)*(1.-smoothstep(1.55,2.65,origin.y));
      c+=(vec3(.022,.054,.027)+vec3(.049,.118,.083)*reflected)
        *(1.-smoothstep(15.53,18.28,uGrowth))*(.41+.59*t);
    }
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }
`

const barkVertex = basis + /* glsl */ `
  centroid varying vec3 barkPos;
  void main(){
    float f=advance();
    if(f<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
    vec3 z=normalize(axis);
    // 主轴各段共用水平截面，两段的端环会完全重合，近看没有亮缝。
    mat3 frame=growth.w==0.?mat3(1.,0.,0.,0.,0.,-1.,0.,1.,0.):localFrame(z,0.);
    vec3 n=frame*vec3(normal.x,normal.z,normal.y);
    float t=(position.y+.5)*f;
    float radius=mix(traits.x,traits.y,t);
    if(traits.z>0.){
      float cap=smoothstep(traits.w,1.,t);
      radius=mix(mix(traits.x,traits.z,t),traits.y,cap);
      n=normalize(n+vec3(0.,.56*sin(PI*cap),0.));
    }
    float at=mix(growth.x,growth.y,t),age=localTime()-at;
    if(uGrowth<23.15) {
      if(growth.w==0.) {
        float base=smoothstep(.17,min(8.42,23.074-at),age);
        float collar=.38*smoothstep(13.66,15.42,uGrowth)*smoothstep(.01,.99,age);
        radius*=mix(.044,1.,mix(collar,1.,base));
        float taper=smoothstep(0.,.074,uTip-origin.y-axis.y*t);
        radius*=mix(.117,1.,max(taper,smoothstep(22.41,22.97,uGrowth)));
      } else radius*=mix(.024,.091,smoothstep(0.,.093,age))+.909*smoothstep(0.,1.02,age);
    }
    vec2 ring=position.xz*radius;
    vec3 p=yieldBranch(origin+axis*t+frame*vec3(ring,0.));
    float litFace=sat(dot(n,moon));
    float sky=.35+.65*daylight.y;
    float lamp=localLight(p,n);
    c=vec3(.023,.014,.009)*sky*uSky+
      vec3(.066,.058,.049)*uMoon*exposure()*litFace + vec3(.62,.184,.044)*lamp;
    c+=vec3(.083,.031,.008)*exp(-sq((p.y-.35)*1.76))*sat(.42+n.z*.63)*bulbPower(.01,.7);
    float fresh=(1.-smoothstep(.162,2.26,age))*(1.-smoothstep(21.95,23.05,uGrowth));
    c+=vec3(.103,.237,.051)*fresh*(.42+litFace);
    c+=vec3(.036,.058,.024)*(1.-smoothstep(.74,4.25,age))*(1.-smoothstep(17.8,21.42,uGrowth));
    c+=vec3(.016,.011,.008)*(1.-smoothstep(16.,19.52,uGrowth));
    barkPos=p;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }
`
const barkFragment = common + /* glsl */ `
  centroid varying vec3 c,barkPos;
  void main(){
    vec2 uv=(barkPos.xz*1.45+vec2(1.,-.75)*barkPos.y*.19)*43.;
    float fiber=fbm(uv+noise2(barkPos.yx*17.)*.81);
    vec3 ink=c*(.31+1.76*fiber*fiber);
    if(barkPos.y>8.93){
      float bud=smoothstep(8.93,9.145,barkPos.y);
      float turn=atan(barkPos.z,barkPos.x-.003+.00001);
      float seam=cos(5.*turn+143.*barkPos.y+1.05*fiber);
      ink+=bud*vec3(.057,.079,.021)*(.54+.49*fiber+.24*seam);
    }
    gl_FragColor=vec4(ink,1.);
  }
`

const snowVertex = basis + /* glsl */ `
  attribute vec3 mount;
  centroid varying vec3 world, facing;
  void main() {
    float f=advance();
    if(f<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
    mat3 frame=localFrame(normalize(axis),0.);
    // 雪由枝杈向针尖铺薄，边缘被针叶分割，不做成光滑的椭球。
    vec2 r=position.xz+position.y*vec2(.35,-.24);
    float shore=noise2(2.67*r+traits.z)-.5;
    float crust=noise2(6.38*r-traits.z)-.5;
    float clump=1.+.59*shore+.27*crust;
    vec3 xyz=vec3(position.xy*traits.xy,position.z*length(axis));
    // 底端始终贴着枝面。先沿轴向两侧铺开，朝根的一侧早于外梢，最后才垒高。
    float contact=smoothstep(-1.,-.18,position.y);
    xyz.x*=(1.-.31*position.z)*smoothstep(.02,.66,f);
    xyz.y=traits.y*(max(0.,position.y)*(1.-.24*position.z)+contact*(.46*shore+.31*crust))*smoothstep(.12,1.,f);
    xyz.z*=.94*(position.z>0.?smoothstep(.08,.82,f):smoothstep(0.,.52,f));
    vec3 p=yieldBranch(origin+mount*contact*smoothstep(0.,.7,f)+frame*xyz*clump);
    vec3 n=normalize(frame*vec3(normal.x+shore*.5,normal.y*1.37,normal.z*.69+crust*.44));
    float edge=daylight.y;
    float diff=sat(dot(n,moon)*.68+.31);
    float upper=.23+.77*sat(.45+.55*n.y);
    float light=exposure();
    c=uSnow*ice*(upper*(.087+.244*edge+.09*light)*uSky
      + 1.27*light*diff*diff*uMoon);
    c+=fire*localLight(p,n)*1.64;
    world=p;
    facing=n;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }
`
const snowFragment = common + /* glsl */ `
  centroid varying vec3 c, world, facing;
  void main() {
    vec2 grain=world.xz+world.y*.87;
    float n=noise2(grain*193.);
    float a=noise2(grain*54.);
    float pits=noise2(17.*grain+vec2(.61,.34)*a);
    vec3 snow=c*(.561+.285*n+.236*a+.318*pits);
    float spark=pow(sat(dot(normalize(facing),normalize(moon+normalize(cameraPosition-world)))),14.);
    snow+=ice*spark*(.05+step(.79,n)*.17);
    gl_FragColor=vec4(snow,1.);
  }
`
const plainFragment = /* glsl */ `
  centroid varying vec3 c;
  centroid varying vec2 vein;
  void main(){
    float ridge=exp(-abs(vein.x)*12.);
    float lamina=1.+.15*vein.x+.28*ridge;
    gl_FragColor=vec4(max(vec3(.0001),c*lamina),1.);
  }
`

// 横向反卷的针叶，在针尖逐渐收窄。近处增加拱起的中脊和根部转折。
function needles(count,level,segments=1) {
  const rand=random(734)
  const geo=new T.BufferGeometry()
  const points=[],normals=[],details=[],bearings=[],indices=[]
  const bearing=new T.Vector2()
  function push(p,n,z,d,lum,side=0) {
    points.push(p.x,p.y,z)
    normals.push(n.x,n.y,n.z)
    details.push(p.z,d,lum,side)
    bearings.push(bearing.x,bearing.y)
    return points.length/3-1
  }
  for(let i=0;i<count;i++){
    const z=(i+rand(.04,.94))/count
    const side=(i%2?-1:1)
    const a=rand(-.44,1.35)
    const taper=1-.27*z**4
    const length=rand(.102,.171)*taper
    const dir=v(side*Math.cos(a),Math.sin(a),rand(.21,.89)+.66*z*z).normalize()
    const width=v(-dir.z,0,dir.x).normalize()
    const baseNormal=dir.clone().cross(width).normalize().negate()
    const turn=rand(-.6,.58)
    width.applyAxisAngle(dir,turn)
    baseNormal.applyAxisAngle(dir,turn)
    const w=rand(.0043,.0087)*[1.88,1.2,.83][level]*(count<20?1.64:1)
    const lum=rand(.856,1.12)
    const arch=.043+.187*Math.sin(8.*z+side*.69)
    const point=t=>dir.clone().multiplyScalar(length*t).add(v(0,length*arch*t*t,.018*t*t))
    const tip=point(1)
    bearing.set(tip.x,tip.y).normalize()
    const rings=[[0],[0,.62],[0,.28,.66,.89,.966]][level]
    for(const [j,t] of rings.entries()) {
      const p=point(t)
      const half=w*(.76+.29*Math.sin(t*4.38))
      const n=baseNormal.clone().addScaledVector(dir,-t*.17).normalize()
      const idx=push(p.clone().addScaledVector(width,-half),n.clone().addScaledVector(width,-.37).normalize(),z,t,lum,-1)
      push(p.clone().addScaledVector(width,half),n.clone().addScaledVector(width,.37).normalize(),z,t,lum,1)
      if(j)indices.push(idx-2,idx-1,idx,idx-1,idx+1,idx)
    }
    const end=push(tip,baseNormal,z,1,lum)
    indices.push(end-2,end-1,end)
  }
  // 中间细枝也用几何体，拉近后能看到每根松针的着生位置。
  bearing.set(0,0)
  for(let j=0;j<=segments;j++)for(let k=0;k<4;k++){
    const a=k*TAU/4
    const n=v(Math.cos(a),Math.sin(a),0)
    const b=push(n.clone().multiplyScalar(.009-.006*j/segments),n,j/segments,0,.49)
    if(j<segments){
      const next=b-k+(k+1)%4
      indices.push(b,next,b+4,next,next+4,b+4)
    }
  }
  // 幼株在已有枝节上抽出三支短梢。梢根和母枝共用轴向参数，展开、回弯与退叶时保持相接。
  const forks=segments===6?[[2,1,.153],[3,-1,.187],[4,1,.149]]:[]
  for(const [slot,side,size] of forks){
    const z=slot/segments
    const axis=v(side*size,rand(.027,.068),rand(.062,.115))
    const x=v(-axis.z,0,axis.x).normalize(),y=x.clone().cross(axis).normalize()
    for(let j=0;j<=2;j++)for(let k=0;k<4;k++){
      const a=k*TAU/4
      const n=x.clone().multiplyScalar(Math.cos(a)).addScaledVector(y,Math.sin(a))
      const base=axis.clone().multiplyScalar(j*.5).addScaledVector(n,.0052-.0017*j)
      const b=push(base,n,z,0,.59)
      if(j<2){
        const next=b-k+(k+1)%4
        indices.push(b,b+4,next,next,b+4,next+4)
      }
    }
    for(let i=0;i<9;i++){
      const f=(i+rand(.26,.91))/9
      const root=axis.clone().multiplyScalar(f)
      const dir=axis.clone().normalize().multiplyScalar(.42+.53*f)
        .addScaledVector(x,i%2?.77:-.83).addScaledVector(y,rand(-.38,.83)).normalize()
      const width=v(-dir.z,0,dir.x).normalize(),n=width.clone().cross(dir).normalize()
      const length=rand(.071,.117),lum=rand(.79,1.13)
      for(const q of [0,.58,1]){
        const mid=root.clone().addScaledVector(dir,length*q).addScaledVector(y,.013*q*q)
        if(q===1){
          const tip=push(mid,n,z,q,lum)
          indices.push(tip-2,tip-1,tip)
        }else{
          const w=.0056*(1-.19*q)
          const left=push(mid.clone().addScaledVector(width,-w),n,z,q,lum,-1)
          push(mid.clone().addScaledVector(width,w),n,z,q,lum,1)
          if(q)indices.push(left-2,left-1,left,left-1,left+1,left)
        }
      }
    }
  }
  attribute(geo,'position',points,3)
  attribute(geo,'normal',normals,3)
  attribute(geo,'detail',details,4)
  attribute(geo,'bearing',bearings,2)
  geo.setIndex(indices)
  return geo
}

function batch(parent,model,material,items,occlusion,plan,type) {
  const starts=[],axes=[],traits=[],lamps=[],day=[],growth=[],mount=[]
  for(const obj of items) {
    const {a,b,center}=obj
    const origin=type==='snow'?obj.pin:a
    const axis=type==='snow'?obj.dir:b.clone().sub(a)
    const p=center??a.clone().lerp(b,.5)
    starts.push(...origin)
    axes.push(...axis)
    growth.push(obj.begin,obj.end,obj.layer<0?obj.settle:obj.branch?obj.branch.id+1:0,obj.layer)
    if(type==='twig') traits.push(obj.scale,obj.twist,obj.hue,obj.retire??obj.flare??0)
    else if(type==='snow'){
      traits.push(obj.width,obj.height,obj.seed,0)
      mount.push(...center.clone().sub(origin))
    }
    else traits.push(obj.r,obj.tip,obj.shoulder??0,obj.taper??0)
    const bulb=plan.nearest(p)
    if(bulb) lamps.push(...bulb.center,bulb.t)
    else lamps.push(0,-1,0,0)
    day.push(...occlusion(p))
  }
  return instances(parent,model,material,{
    origin:[starts,3],axis:[axes,3],traits:[traits,4],lantern:[lamps,4],daylight:[day,2],
    growth:[growth,4],
    ...(mount.length?{mount:[mount,3]}:{}),
  })
}

// 可见外冠、背面及树心共用实例属性，只切换原型几何。切换发生在枝叶遮挡区。
function levels(scene,models,material,items,shade,plan,type) {
  const buckets=Array.from({length:33},()=>[])
  for(const item of items) {
    const {x,y,z}=item.center
    const angle=(Math.atan2(x,z)+TAU)%TAU
    const outer=Math.hypot(x,z)>span(y)-.78
    const vertical=Math.min(3,Math.floor(y/2.25))
    buckets[outer?Math.floor(angle/TAU*8)+vertical*8:32].push(item)
  }
  const patches=[]
  for(const [j,parts] of buckets.entries()) {
    if(!parts.length)continue
    const obj=batch(scene,models[1],material,parts,shade,plan,type)
    const bounds=new T.Sphere().setFromPoints(parts.map(o=>o.center))
    bounds.radius+=.58
    const variants=models.map(model=>{
      const g=new T.InstancedBufferGeometry()
      g.index=model.index
      for(const [key,attr] of Object.entries(model.attributes))g.setAttribute(key,attr)
      for(const [key,attr] of Object.entries(obj.geometry.attributes)){
        if(attr.isInstancedBufferAttribute) g.setAttribute(key,attr)
      }
      g.instanceCount=parts.length
      g.boundingSphere=bounds
      return g
    })
    obj.frustumCulled=true
    obj.geometry=variants[1]
    patches.push({obj,variants,bounds,inner:j===32,parts})
  }
  function update(eye,quality) {
    const distance=Math.hypot(eye.x,eye.z),t=uniforms.uStory.value
    // 退镜横移时，侧后方的新梢一露面就使用外冠等级。拍摄合影时按实体相机重新判断。
    const growing=t>=5&&(t<=24.05||t<24.53&&distance>11)
    for (const {obj,variants,bounds,inner} of patches) {
      const p=bounds.center
      const radius=Math.hypot(p.x,p.z)
      const radial=(p.x*eye.x+p.z*eye.z)/(distance*radius+.001)
      const revealed=growing&&p.x<0&&p.z>-.54*radius
      const rear=radial<-.3&&!revealed
      let level=inner||rear?0:1
      if(level===1&&quality<.85)level=3
      // 低枝伸向镜头，退开时仍保留每根针叶的弧度。自由近看可继续提高任何朝向的细节。
      const foreground=growing&&quality>=.85&&type==='twig'&&p.z>2
      const close=radial>.17&&p.distanceToSquared(eye)<(quality<.85?4.36:5.6)**2
      if(!inner&&(foreground||close))level=2
      if(quality<.6)level=!inner&&close?3:inner||rear?4:0
      obj.geometry=variants[level]
    }
  }
  return {patches,update}
}

export function makeFir(scene,plan) {
  const {twigs,wood,snow,supports}=growFir(plan)
  Object.assign(plan,stringLights(plan,twigs))
  const shade=makeOcclusion(twigs)
  const uBend={value:new Float32Array(bendSlots*4)}
  if(supports.length>=uBend.value.length)throw new Error('承雪主枝数超出着色器容量')
  const uTip={value:9.165},motion={...pressureUniforms,uTip,uBend}
  const bark=shader(barkVertex,barkFragment,motion,{side:T.DoubleSide})
  const needlesMat=shader(needleVertex,plainFragment,motion,{side:T.DoubleSide})
  const frost=shader(snowVertex,snowFragment,motion)
  batch(scene,new T.CylinderGeometry(1,1,1,21,16,false),bark,wood.filter(o=>o.layer===0),shade,plan,'wood')
  batch(scene,new T.CylinderGeometry(1,1,1,16,2,false),bark,wood.filter(o=>o.layer&&o.r>.029),shade,plan,'wood')
  batch(scene,new T.CylinderGeometry(1,1,1,5,2,true),bark,wood.filter(o=>o.r<=.029),shade,plan,'wood')
  const flakes=levels(scene,[new T.SphereGeometry(1,5,4),new T.SphereGeometry(1,9,6),
    new T.SphereGeometry(1,16,11),new T.SphereGeometry(1,7,5),new T.SphereGeometry(1,4,3)],frost,snow,shade,plan,'snow')
  const leaves=levels(scene,[needles(25,0),needles(43,1),needles(67,2),needles(32,1),needles(12,0)],needlesMat,twigs,shade,plan,'twig')
  // 幼株的子叶比成年树的最低一层枝更靠近雪面，主冠接替后退到树心。
  const juvenile=youngShoots(twigs)
  const lastSprout=Math.max(...juvenile.map(p=>p.retire))
  const sprouts=batch(scene,needles(45,2,6),needlesMat,juvenile,()=>[.93,.92],plan,'twig')
  function update(eye,quality) {
    const t=uniforms.uGrowth.value
    uTip.value=trunkHeight(t)
    if(t<23.2)for(const b of supports){
      uBend.value[b.id+1]=branchFlex(b,t-layerDelay(uniforms.uVariant.value,b.layer),uniforms.uStill.value>.5)
    }
    sprouts.visible=uniforms.uGrowth.value<lastSprout
    leaves.update(eye,quality)
    flakes.update(eye,quality)
  }
  // 不动主枝、承重点和所有灯座附近的细枝。只改动通过避让测试的独立针梢。
  for(const part of twigs)if(part.free&&!plan.nearest(part.b)&&
      Math.hypot(part.b.x,part.b.z)<span(part.b.y)-.15&&!plan.inside(part.b,.215)){
    part.original=part.b.clone().sub(part.a)
  }
  function vary(seed) {
    const rnd=random((seed|0)+3176)
    uniforms.uVariant.value=rnd(0,628)
    for(const {obj,parts} of leaves.patches) {
      const {traits,axis}=obj.geometry.attributes
      for(const [i,part] of parts.entries()){
        traits.setZ(i,part.hue*rnd(.97,1.03))
        if(!part.original)continue
        const dir=part.original.clone().multiplyScalar(rnd(.956,1.044)).applyAxisAngle(up,rnd(-.085,.085))
        part.b.copy(part.a).add(dir)
        if(part.loaded||plan.inside(part.b,.208)||plan.nearest(part.b)||Math.hypot(part.b.x,part.b.z)>span(part.b.y)-.064){
          dir.copy(part.original)
          part.b.copy(part.a).add(dir)
        }
        part.center.copy(part.a).lerp(part.b,.49)
        axis.setXYZ(i,dir.x,dir.y,dir.z)
      }
      traits.needsUpdate=axis.needsUpdate=true
    }
    for(const b of supports)b.mass=0
    for(const {obj,parts} of flakes.patches) {
      const {traits}=obj.geometry.attributes
      for(const [i,part] of parts.entries()){
        const depth=rnd(.9,1.1)
        traits.setY(i,part.height*depth)
        part.load.weight=part.load.mass*depth
        part.branch.mass+=part.load.weight
      }
      traits.needsUpdate=true
    }
  }
  return { twigs,wood,snow,supports,leaves,flakes,update,vary }
}
