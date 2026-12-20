import * as T from 'three'
import { attribute, common, instances, random, shader, TAU, uniforms, up, v } from './shared.js'
import { growFir, makeOcclusion, trunkTime } from './branches.js'
import { span, stringLights } from './layout.js'
import { pressureGLSL, pressureUniforms } from './cast/pressure.js'

// 亚像素宽的松针常只覆盖一个采样点。在覆盖区内插值，避免把叶脉和光色外推成亮斑。
const basis = common + pressureGLSL + /* glsl */ `
  attribute vec3 origin, axis;
  attribute vec4 traits, lantern, growth;
  attribute vec2 daylight;
  centroid varying vec3 c;
  float advance() {
    if(uGrowth>=24.)return 1.;
    float offset=growth.w>0.?.033*sin(uVariant+growth.w*2.33):0.;
    return sat((uGrowth-offset-growth.x)/(growth.y-growth.x));
  }
  // 同一主枝上的所有子枝使用同一相位。木枝与针簇在连接处共享位移场。
  vec3 yieldBranch(vec3 p) {
    float r=length(p.xz);
    if(uGrowth<24.) {
      float q=uGrowth-growth.z;
      p.y+=r*r*.015*(1.-smoothstep(-.5,.31,q)+.28*sin(q*12.)*exp(-4.*abs(q)))*(1.-smoothstep(22.8,23.7,uGrowth));
      p.x+=min(1.,p.y)*.14*sin(p.y*1.42+uGrowth*2.24)*(1.-smoothstep(11.4,15.6,uGrowth));
      float ripple=exp(-sq((uGrowth-22.06-p.y*.131)*4.3));
      p.x+=.051*ripple*sat(r+.18)*sin(p.z+uGrowth*6.4)*(1.-uStill);
    }
    if(uStory>=28. && uStory<29.4) {
      float t=uStory-28.03;
      p.y-=.073*smoothstep(-.03,.088,t)*cos(t*10.)*exp(-4.*abs(t))*exp(-sq(length(p-vec3(-2.119,2.089,2.272))*2.4));
    }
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
  centroid varying vec2 vein;
  void main(){
    float f=advance();
    if(f<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
    vec3 z=normalize(axis);
    mat3 frame=localFrame(z,traits.y);
    vec3 n=frame*normal;
    float spread=smoothstep(-.02,.24,f-position.z*.76);
    float sprout=growth.w<0.?1.-smoothstep(14.1,16.7,uGrowth):1.;
    vec3 p=origin+sprout*(axis*min(position.z,f)+frame*vec3(position.xy*spread,detail.x)*traits.x*sqrt(spread));
    p=yieldBranch(p);
    p+=breeze(p,daylight.y*(.26+.34*position.z+.4*detail.y));
    vec3 eye=normalize(cameraPosition-p);
    float shade=daylight.x, edge=daylight.y;
    float t=detail.y, tip=.3+.7*t;
    vein=vec2(detail.w,t);
    float facing=sat(.45+dot(n,moon)*.55);
    float rim=pow(1.-abs(dot(eye,n)),3.);
    float refl=pow(sat(dot(normalize(eye+moon),n)),19.);
    float base=traits.z*detail.z*(.39+.61*edge)*(.46+.54*sat(n.y));
    vec3 pigment=mix(uFir*vec3(.82,1.,.75),uFir*vec3(4.39,1.23,.71),t*t);
    if(uGrowth<24.)pigment+=vec3(.047,.116,.032)*(1.-smoothstep(0.,1.29,uGrowth-growth.x))*(1.-smoothstep(22.7,23.87,uGrowth));
    c=pigment*base*(.27+tip*.75)*(.26+edge*.371)*uSky;
    c+=ice*uMoon*shade*(.25+.75*edge)*(
      pigment*base*1.65*facing+tip*(.151*rim+1.04*refl+.046*facing*facing));
    float transmit=sat(-dot(n,moon))*.065+pow(sat(n.y),6.)*.092;
    c+=vec3(.58,.83,1.)*shade*edge*transmit*t*t*uMoon;
    c+=(.59+1.12*tip)*vec3(.68,.34,.052)*localLight(p,n)*detail.z;
    if(uGrowth<23.9) {
      float young=growth.w<0.?1.:1.-smoothstep(.04,1.71,uGrowth-growth.x);
      c+=vec3(.051,.144,.054)*young*(.41+.59*tip)*(.32+.72*sat(n.y)+.5*facing)*detail.z
        *mix(.24,1.,daylight.y)*(1.-smoothstep(22.32,23.9,uGrowth));
      c+=vec3(.016,.029,.022)*(1.-smoothstep(15.,20.,uGrowth));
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
    mat3 frame=localFrame(z,0.);
    vec3 n=frame*vec3(normal.x,normal.z,normal.y);
    float t=(position.y+.5)*f;
    float radius=mix(traits.x,traits.y,t);
    if(uGrowth<24.) {
      float at=mix(growth.x,growth.y,t),age=uGrowth-at;
      radius*=growth.w==0.?mix(.058,1.,smoothstep(0.,min(7.7,23.94-at),age)):
        mix(.14,1.,smoothstep(0.,.78,age));
    }
    vec2 ring=position.xz*radius;
    vec3 p=yieldBranch(origin+axis*t+frame*vec3(ring,0.));
    p+=breeze(p,daylight.y*t*.15*step(radius,.028));
    float litFace=sat(dot(n,moon));
    float sky=.35+.65*daylight.y;
    float lamp=localLight(p,n);
    c=vec3(.023,.014,.009)*sky*uSky+
      vec3(.066,.058,.049)*uMoon*daylight.x*litFace + vec3(.62,.184,.044)*lamp;
    c+=vec3(.083,.031,.008)*exp(-sq((p.y-.35)*1.76))*sat(.42+n.z*.63)*bulbPower(.01,.7);
    if(uGrowth<18.) c+=vec3(.108,.263,.056)*(1.-smoothstep(12.6,17.2,uGrowth))*(.42+litFace);
    barkPos=p;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }
`
const barkFragment = common + /* glsl */ `
  centroid varying vec3 c,barkPos;
  void main(){
    vec2 uv=(barkPos.xz*1.45+vec2(1.,-.75)*barkPos.y*.19)*43.;
    float fiber=fbm(uv+noise2(barkPos.yx*17.)*.81);
    gl_FragColor=vec4(c*(.31+1.76*fiber*fiber),1.);
  }
`

const snowVertex = basis + /* glsl */ `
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
    xyz.x*=1.-.31*position.z;
    xyz.y*=position.y<0.?.43:1.-.24*position.z;
    xyz.y+=traits.y*(.46*shore+.31*crust);
    xyz.z*=.94;
    vec3 p=yieldBranch(origin+frame*xyz*clump*smoothstep(0.,1.,f));
    p+=breeze(p,daylight.y*.47);
    vec3 n=normalize(frame*vec3(normal.x+shore*.5,normal.y*1.37,normal.z*.69+crust*.44));
    float edge=daylight.y;
    float diff=sat(dot(n,moon)*.68+.31);
    float upper=.23+.77*sat(.45+.55*n.y);
    c=uSnow*ice*(upper*(.087+.244*edge+.09*daylight.x)*uSky
      + 1.27*daylight.x*diff*diff*uMoon);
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
function needles(count,level) {
  const rand=random(734)
  const geo=new T.BufferGeometry()
  const points=[],normals=[],details=[],indices=[]
  function push(p,n,z,d,lum,side=0) {
    points.push(p.x,p.y,z)
    normals.push(n.x,n.y,n.z)
    details.push(p.z,d,lum,side)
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
    const w=rand(.0043,.0087)*[1.88,1.2,.83][level]
    const lum=rand(.856,1.12)
    const arch=.043+.187*Math.sin(8.*z+side*.69)
    const point=t=>dir.clone().multiplyScalar(length*t).add(v(0,length*arch*t*t,.018*t*t))
    const rings=[[0],[0,.62],[0,.28,.66,.89,.966]][level]
    for(const [j,t] of rings.entries()) {
      const p=point(t)
      const half=w*(.76+.29*Math.sin(t*4.38))
      const n=baseNormal.clone().addScaledVector(dir,-t*.17).normalize()
      const idx=push(p.clone().addScaledVector(width,-half),n.clone().addScaledVector(width,-.37).normalize(),z,t,lum,-1)
      push(p.clone().addScaledVector(width,half),n.clone().addScaledVector(width,.37).normalize(),z,t,lum,1)
      if(j)indices.push(idx-2,idx-1,idx,idx-1,idx+1,idx)
    }
    const end=push(point(1),baseNormal,z,1,lum)
    indices.push(end-2,end-1,end)
  }
  // 中间细枝也用几何体，拉近后能看到每根松针的着生位置。
  for(let j=0;j<2;j++)for(let k=0;k<4;k++){
    const a=k*TAU/4
    const n=v(Math.cos(a),Math.sin(a),0)
    const b=push(n.clone().multiplyScalar(.009-.006*j),n,j,0,.49)
    if(j===0){
      const next=b-k+(k+1)%4
      indices.push(b,next,b+4,next,next+4,b+4)
    }
  }
  attribute(geo,'position',points,3)
  attribute(geo,'normal',normals,3)
  attribute(geo,'detail',details,4)
  geo.setIndex(indices)
  return geo
}

function batch(parent,model,material,items,occlusion,plan,type) {
  const starts=[],axes=[],traits=[],lamps=[],day=[],growth=[]
  for(const obj of items) {
    const {a,b,center}=obj
    const origin=type==='snow'?center:a
    const axis=type==='snow'?obj.dir:b.clone().sub(a)
    const p=center??a.clone().lerp(b,.5)
    starts.push(...origin)
    axes.push(...axis)
    growth.push(obj.begin,obj.end,obj.settle,obj.layer)
    if(type==='twig') traits.push(obj.scale,obj.twist,obj.hue,0)
    else if(type==='snow')traits.push(obj.width,obj.height,obj.seed,0)
    else traits.push(obj.r,obj.tip,0,0)
    const bulb=plan.nearest(p)
    if(bulb) lamps.push(...bulb.pos,bulb.t)
    else lamps.push(0,-1,0,0)
    day.push(...occlusion(p))
  }
  return instances(parent,model,material,{
    origin:[starts,3],axis:[axes,3],traits:[traits,4],lantern:[lamps,4],daylight:[day,2],
    growth:[growth,4],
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
    const distance=Math.hypot(eye.x,eye.z)
    for (const {obj,variants,bounds,inner} of patches) {
      const p=bounds.center
      const radial=(p.x*eye.x+p.z*eye.z)/(distance*Math.hypot(p.x,p.z)+.001)
      let level=(inner||radial<-.3)?0:1
      if(level===1&&quality<.85)level=3
      if(!inner && radial>.17 && p.distanceTo(eye)<(quality<.85?4.36:5.6)) level=2
      obj.geometry=variants[level]
    }
  }
  return {patches,update}
}

export function makeFir(scene,plan) {
  const {twigs,wood,snow}=growFir(plan)
  Object.assign(plan,stringLights(plan,twigs))
  const shade=makeOcclusion(twigs)
  const bark=shader(barkVertex,barkFragment,pressureUniforms,{side:T.DoubleSide})
  const needlesMat=shader(needleVertex,plainFragment,pressureUniforms,{side:T.DoubleSide})
  const frost=shader(snowVertex,snowFragment,pressureUniforms)
  batch(scene,new T.CylinderGeometry(1,1,1,16,1,false),bark,wood.filter(o=>o.r>.029),shade,plan,'wood')
  batch(scene,new T.CylinderGeometry(1,1,1,5,1,true),bark,wood.filter(o=>o.r<=.029),shade,plan,'wood')
  const flakes=levels(scene,[new T.SphereGeometry(1,5,4),new T.SphereGeometry(1,9,6),
    new T.SphereGeometry(1,16,11),new T.SphereGeometry(1,7,5)],frost,snow,shade,plan,'snow')
  const leaves=levels(scene,[needles(25,0),needles(43,1),needles(67,2),needles(32,1)],needlesMat,twigs,shade,plan,'twig')
  // 幼株的子叶比成年树的最低一层枝更靠近雪面，主冠接替后退到树心。
  const juvenile=[],bud=random(7331)
  for(const [i,y] of [.345,.49,.71,.88,1.04,1.287,1.59,1.89,2.2].entries()){
    const a=v(.037*Math.sin(y*1.66),y,.022*Math.sin(y*1.37))
    const count=i<2?6:8
    for(let j=0;j<count;j++){
      const angle=TAU*(j+bud(-.25,.25))/count+i*2.4
      const size=bud(.86,1.09)*Math.min(.36,y*.36)
      const b=a.clone().add(v(Math.sin(angle)*size,bud(.26,.87)*size,Math.cos(angle)*size))
      const begin=trunkTime(y)+.034+bud(.01,.105)
      juvenile.push({a,b,scale:Math.min(.71,.31+y*.32),twist:bud(-.4,.4),hue:1.1,
        center:a.clone().lerp(b,.5),begin,end:begin+.53,settle:begin+.5,layer:-1})
    }
  }
  const sprouts=batch(scene,needles(45,2),needlesMat,juvenile,()=>[.93,.92],plan,'twig')
  function update(eye,quality) {
    sprouts.visible=uniforms.uGrowth.value<16.7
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
        if(plan.inside(part.b,.208)||plan.nearest(part.b)||Math.hypot(part.b.x,part.b.z)>span(part.b.y)-.064){
          dir.copy(part.original)
          part.b.copy(part.a).add(dir)
        }
        part.center.copy(part.a).lerp(part.b,.49)
        axis.setXYZ(i,dir.x,dir.y,dir.z)
      }
      traits.needsUpdate=axis.needsUpdate=true
    }
    for(const {obj,parts} of flakes.patches) {
      const {traits}=obj.geometry.attributes
      for(const [i,part] of parts.entries())traits.setY(i,part.height*rnd(.9,1.1))
      traits.needsUpdate=true
    }
  }
  return { twigs,wood,snow,leaves,flakes,update,vary }
}
