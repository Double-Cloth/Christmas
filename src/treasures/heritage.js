import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { box, ring, sphere, starPoint, tube } from '../craft.js'
import { common, group, mesh, shader, TAU, up, v } from '../shared.js'
import { localContact, localLight } from './localShadow.js'

// 三份古典小摆件共用一组颜料。第四通道为表面工艺，8 到 11 为四路可调窗光。
// 同一刚体内，金属、木片和纸面可共用一次绘制。
const palette = {
  gold:   [0xe9c18a,1], brass:[0xb57e42,1], copper:[0xb16539,1], pewter:[0xaec2d0,1],
  bronze: [0x71452b,1], steel:[0x344451,1], gunmetal:[0x172735,1], polish:[0xffedc2,1],
  enamel: [0x1a6153,2], fir:[0x10433c,2], wine:[0x87203a,2], ruby:[0xb02d36,2],
  coal:   [0x15212b,2], pearl:[0xf4dfc2,2], ink:[0x271e28,2], ice:[0x4685a5,2],
  cedar:  [0x9b593a,3], bark:[0x58302a,3], oak:[0xd79253,3], biscuit:[0xc77d3c,3],
  paper:  [0xecd9b6,4], cut:[0xb08358,4], leaf:[0x286054,4], pine:[0x143e3d,4],
  dusk:   [0x436477,4], ivory:[0xfff0d0,4], rouge:[0x92263b,4], timber:[0xa65d39,4],
  snow:   [0xe9f3ff,5], powder:[0xbacfe4,5], fur:[0xffebcd,5], russet:[0xbd5a30,5],
  velvet: [0x701d32,6], felt:[0x123a31,6], wax:[0x9c192d,2],
  lamp:   [0xffc16d,8], fire:[0xffcd7e,9], sun:[0xffe29f,10], beam:[0xffd392,11],
  letter: [0xffebca,12],
}

const vertex=/* glsl */`
  uniform mat4 worldToBox;
  attribute vec4 pigment;
  varying vec3 p,n,local,shade;
  varying float finish;
  void main(){
    p=(modelMatrix*vec4(position,1.)).xyz;
    n=normalize(transpose(mat3(viewMatrix))*normalMatrix*normal);
    local=(worldToBox*vec4(p,1.)).xyz;
    shade=pow(pigment.rgb,vec3(2.2));
    finish=pigment.a*255.;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }
`
const fragment=common+localContact+/* glsl */`
  varying vec3 p,n,local,shade;
  varying float finish;
  uniform vec4 lamps, heater, hearth;
  float reflectionSpot(vec3 ray,vec3 axis,float width) {
    return exp((dot(ray,normalize(axis))-1.)/width);
  }
  float falloff(vec4 source) {
    vec3 d=source.xyz-local;
    return source.w/(1.+dot(d,d)*109.);
  }
  void main(){
    vec3 N=normalize(n), V=normalize(cameraPosition-p);
    if(dot(N,V)<0.) N=-N;
    vec3 R=reflect(-V,N);
    float rim=pow(1.-sat(dot(N,V)),3.);
    vec3 key=normalize(vec3(-.45,.86,.59));
    vec3 bounce=normalize(vec3(.82,.15,.56));
    float a=sat(dot(key,N)*.61+.39), b=sat(dot(N,bounce));
    float h=sat(dot(N,moon));
    float warmth=falloff(heater)+falloff(hearth);
    float occlusion=.66+.34*smoothstep(-.12,.067,local.y);
    float grain=noise2(local.xy*972.+local.z*530.)-.5;
    vec3 ivory=vec3(1.,.78,.53);
    vec3 sky=ice*(uSky*(.063+.13*sat(N.y))+.74*uMoon*h*h);
    vec3 light=sky+ivory*(.074+.46*a*a+.105*b)+fire*warmth;
    light*=.66+.34*smoothstep(-.031,.179,local.y);
    vec3 c=shade*light;
    if(finish<1.5) {
      // 金属件反射蓝色林线、雪面与一条柔和的暖窗。
      float west=reflectionSpot(R,vec3(-.8,.63,.61),.077);
      float east=reflectionSpot(R,vec3(.66,.52,.47),.084);
      float band=exp(-sq((R.y+.46)*7.3));
      float horizon=exp(-sq((R.y-.33)*16.));
      float skyGlow=smoothstep(.06,.59,R.y);
      float strip=reflectionSpot(R,vec3(-.76,.36,-.39),.017);
      float glare=reflectionSpot(R,vec3(.57,.07,.84),.028);
      float flank=exp(-sq((R.x-.41*R.y-.3*R.z+.13)*18.));
      float shine=exp(-sq((R.x+.44*R.y+.24*R.z+.29)*26.));
      float warm=reflectionSpot(R,vec3(-.11,.87,.54),.023);
      float track=reflectionSpot(R,vec3(.52,-.4,.67),.009);
      vec3 metal=vec3(.029,.016,.008)+.19*light;
      metal+=ice*(.44*skyGlow+.65*strip+.057+.17*rim);
      metal+=ivory*(1.62*west+.82*east+1.89*glare+.36*band+.51*horizon+.94*warm+.61*track);
      metal*=.79+.29*flank+.22*shine;
      metal+=ivory*(.74*flank+1.38*shine);
      c=mix(shade,vec3(.72,.78,.85),.35*rim)*metal;
      c+=ivory*.31*(pow(west,4.)+strip+.52*shine+.44*flank)+ice*rim*.081;
      c*=1.+.092*grain;
    } else if(finish<2.5) {
      float top=reflectionSpot(R,vec3(-.54,.64,.63),.016);
      float edge=reflectionSpot(R,vec3(.89,.41,-.37),.043);
      c+=ice*(rim*.125+edge*.171)+ivory*(top*.47+pow(b,12.)*.017);
      c+=ice*(.046+.06*rim)*exp(-sq((R.y-.68)*5.1));
      c+=ivory*.22*reflectionSpot(R,vec3(.55,.11,.94),.007);
    } else if(finish<3.5) {
      float fiber=noise2(vec2(local.x*28.+local.z*27.,local.y*461.));
      c*=.69+.54*fiber+.114*grain;
    } else if(finish<4.5) {
      float fiber=noise2(vec2(dot(local.xz,vec2(127.,272.)),local.y*868.));
      c*=.961+.08*fiber+.119*grain;
      c+=ivory*.031*rim;
    } else if(finish<5.5) {
      c*=.92+.24*grain;
      c+=ice*(.06*sat(N.y)+rim*.17+.19*step(.41,grain));
    } else if(finish<7.5) {
      c*=.72+.39*grain;
      c+=shade*rim*.23+ice*rim*.032;
    } else if(finish<11.5) {
      float t=lamps[int(clamp(floor(finish+.5)-8.,0.,3.))];
      c*=.094;
      c+=shade*t*(.81+.52*a+.053*grain);
    } else {
      // 展开的信笺在盒外，读信灯的漫反射不受盒内遮蔽削弱。
      float fiber=noise2(vec2(local.x*127.,local.y*989.));
      float center=exp(-sq(local.x/.437));
      c=shade*(.49+.28*a+.08*center+.064*grain+.033*fiber)/occlusion;
      c+=vec3(.061,.048,.042)*center;
    }
    if(finish<7.5)c*=localShade(p,N);
    else if(finish>11.5)c*=mix(1.,localShade(p,N),.38);
    gl_FragColor=vec4(c*occlusion,1.);
  }
`

export const half=Math.PI/2
export const rad=degrees=>degrees*Math.PI/180
export const xAxis=v(1,0,0)
export const zAxis=v(0,0,1)

// 对有安装孔和折痕的板件，所有外轮廓和内槽都要保留真实厚度。
export function outline(points) {
  return new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)))
}
export function cutout(shape,thickness,bevel=0,detail=12) {
  const geo=new T.ExtrudeGeometry(Array.isArray(shape)?outline(shape):shape,{
    depth:thickness, bevelEnabled:bevel>0, bevelSegments:2,
    bevelSize:bevel, bevelThickness:bevel, curveSegments:detail,
  })
  return geo.translate(0,0,-thickness*.5)
}
export function star(radius,thickness) {
  return cutout(Array.from({length:10},(_,i)=>{
    const p=starPoint(i,radius)
    return [p.x,p.y]
  }),thickness,radius*.038)
}
export function hollow(radius,width,height,segments=44) {
  const shape=new T.Shape()
  shape.absarc(0,0,radius,0,TAU,false)
  const hole=new T.Path()
  hole.absarc(0,0,radius-width,0,TAU,true)
  shape.holes.push(hole)
  return cutout(shape,height,Math.min(width*.09,height*.13),segments/2)
}

// 按刚体合并顶点，保留索引。细小铆钉、齿与窗框不各自占用绘制调用。
export function press(root) {
  const items=[]
  let vertices=0,indices=0,material
  root.updateWorldMatrix(true,true)
  const inverse=root.matrixWorld.clone().invert()
  root.traverse(part=>{
    if(!part.isMesh)return
    const g=part.geometry
    items.push([g,new T.Matrix4().multiplyMatrices(inverse,part.matrixWorld)])
    vertices+=g.attributes.position.count
    indices+=g.index?.count??g.attributes.position.count
    material=part.material
  })
  if(!items.length)return root
  const p=new Float32Array(vertices*3), n=new Float32Array(vertices*3), inks=new Uint8Array(vertices*4)
  const triangles=vertices>65534?new Uint32Array(indices):new Uint16Array(indices)
  const temp=v(),normalMatrix=new T.Matrix3()
  let cursor=0,index=0
  for(const [g,matrix] of items){
    const {position,normal,pigment}=g.attributes
    normalMatrix.getNormalMatrix(matrix)
    for(let i=0;i<position.count;i++){
      temp.fromBufferAttribute(position,i).applyMatrix4(matrix).toArray(p,3*(cursor+i))
      temp.fromBufferAttribute(normal,i).applyNormalMatrix(normalMatrix).toArray(n,3*(cursor+i))
    }
    inks.set(pigment.array,4*cursor)
    const total=g.index?.count??position.count
    for(let i=0;i<total;i++)triangles[index++]=cursor+(g.index?g.index.array[i]:i)
    cursor+=position.count
  }
  root.clear()
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.BufferAttribute(p,3))
  geometry.setAttribute('normal',new T.BufferAttribute(n,3))
  geometry.setAttribute('pigment',new T.BufferAttribute(inks,4,true))
  geometry.setIndex(new T.BufferAttribute(triangles,1))
  mesh(root,geometry,material)
  return root
}

export function bench(root) {
  const worldToBox=new T.Matrix4(),lamps=new T.Vector4(0,0,0,0)
  const heater=new T.Vector4(0,0,0,0), hearth=heater.clone()
  const mat=shader(vertex,fragment,{
    ...localLight,worldToBox:{value:worldToBox},lamps:{value:lamps},heater:{value:heater},hearth:{value:hearth},
  },{side:T.DoubleSide})
  const stock=new Map()
  function part(parent,geo,coat,pos,rot) {
    if(!geo.attributes.pigment){
      const [rgb,finish]=palette[coat]
      const color=[rgb>>>16,rgb>>8&255,rgb&255,finish]
      const data=new Uint8Array(4*geo.attributes.position.count)
      for(let i=0;i<data.length;i+=4)data.set(color,i)
      geo.setAttribute('pigment',new T.BufferAttribute(data,4,true))
    }
    const obj=mesh(parent,geo,mat,pos)
    if(rot)obj.rotation.set(...rot)
    return obj
  }
  function stockPart(parent,coat,pos,key,build,rot) {
    key+=coat
    if(!stock.has(key)) stock.set(key,build())
    return part(parent,stock.get(key),coat,pos,rot)
  }
  function block(parent,coat,x,y,z,w,h,d,bevel=0,rot) {
    return stockPart(parent,coat,v(x,y,z),'b'+[w,h,d,bevel],
      ()=>bevel?new RoundedBoxGeometry(w,h,d,1,bevel):box(w,h,d),rot)
  }
  function disc(parent,coat,x,y,z,r,h,rot,segments=24,bottom=r) {
    return stockPart(parent,coat,v(x,y,z),'c'+[r,h,segments,bottom],
      ()=>new T.CylinderGeometry(r,bottom,h,segments),rot)
  }
  function oval(parent,coat,x,y,z,rx,ry=rx,rz=rx,detail=14) {
    const obj=stockPart(parent,coat,v(x,y,z),'o'+detail,()=>sphere(1,detail))
    obj.scale.set(rx,ry,rz)
    return obj
  }
  function band(parent,coat,x,y,z,r,thick,rot,segments=32) {
    return stockPart(parent,coat,v(x,y,z),'t'+[r,thick,segments],()=>ring(r,thick,segments),rot)
  }
  function pipe(parent,coat,points,r,segments=16,sides=6,closed=false) {
    return part(parent,tube(points,r,segments,sides,closed),coat)
  }
  function rod(parent,coat,a,b,r,segments=8) {
    const obj=disc(parent,coat,0,0,0,r,1,null,segments)
    return align(obj,a,b)
  }
  function light() {
    root.updateWorldMatrix(true,false)
    worldToBox.copy(root.matrixWorld).invert()
  }
  return {part,block,disc,band,oval,pipe,rod,lamps,heater,hearth,light,ready:()=>stock.clear()}
}

const axis=v()
export function align(obj,a,b) {
  obj.position.lerpVectors(a,b,.5)
  axis.subVectors(b,a)
  obj.scale.y=Math.max(.000001,axis.length())
  obj.quaternion.setFromUnitVectors(up,axis.normalize())
  return obj
}

export function halo(parent,x,y,z,w,h,glow=false) {
  const alpha={value:1}
  const mat=shader(/* glsl */`
    varying vec2 q;
    void main(){
      q=2.*uv-1.;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }
  `,/* glsl */`
    varying vec2 q;
    uniform float power;
    void main(){
      float a=exp(-3.61*dot(q,q))*(1.-smoothstep(.72,1.,length(q)));
      #ifdef LIGHT
        gl_FragColor=vec4(vec3(1.,.471,.113),a*power);
      #else
        gl_FragColor=vec4(vec3(.003,.008,.017),a*power);
      #endif
    }
  `,{power:alpha},{
    transparent:true,depthWrite:false,defines:glow?{LIGHT:1}:{},
    side:T.DoubleSide,blending:glow?T.AdditiveBlending:T.NormalBlending,
  })
  const obj=mesh(parent,new T.PlaneGeometry(w,h),mat,v(x,y,z))
  obj.rotation.x=-half
  obj.renderOrder=glow?2:1
  return {obj,alpha}
}

// 所有蒸汽、雪花共用固定容量的缓冲，时间跳转也由当帧参数唯一决定。
export function motes(parent,count,fog=false) {
  const geo=new T.BufferGeometry()
  const points=new T.BufferAttribute(new Float32Array(count*3),3)
  const data=new T.BufferAttribute(new Float32Array(count*2),2)
  geo.setAttribute('position',points)
  geo.setAttribute('frost',data)
  const mat=shader(common+/* glsl */`
    attribute vec2 frost;
    varying float opacity;
    void main(){
      vec4 p=modelViewMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*p;
      gl_PointSize=clamp(uHeight*projectionMatrix[1][1]*.5*length(modelMatrix[0].xyz)*frost.x/max(.02,-p.z),.7,172.);
      opacity=frost.y;
    }
  `,/* glsl */`
    varying float opacity;
    void main(){
      float r=length(gl_PointCoord*2.-1.);
      #ifdef FOG
        float alpha=exp(-3.*r*r)*(1.-smoothstep(.68,1.,r));
        gl_FragColor=vec4(vec3(.76,.83,.93),alpha*opacity);
      #else
        float alpha=1.-smoothstep(.21,1.,r);
        gl_FragColor=vec4(vec3(1.,.94,.84),alpha*opacity);
      #endif
    }
  `,{},{transparent:true,depthWrite:false,defines:fog?{FOG:1}:{}})
  const cloud=new T.Points(geo,mat)
  cloud.renderOrder=3
  cloud.frustumCulled=false
  parent.add(cloud)
  let i=0
  function put(x,y,z,r,opacity) {
    if(opacity<=0||i>=count)return
    points.setXYZ(i,x,y,z)
    data.setXY(i,r,opacity)
    i++
  }
  function flush() {
    cloud.visible=!!i
    geo.setDrawRange(0,i)
    points.needsUpdate=data.needsUpdate=true
    i=0
  }
  return {cloud,put,flush}
}

// 将在其他文件中使用的微缩松林做成有厚度的模切木片，前后两层枝叶错开。
export function pineTree(parent,b,x,y,z,h,coat='pine',paper=false) {
  const pivot=group(parent,v(x,y,z))
  const body=group(pivot)
  const s=h/100
  body.scale.setScalar(s)
  const trunk=paper?'cut':'cedar'
  b.block(body,trunk,0,11,0,5,22,paper?2:6)
  for(let j=0;j<(paper?1:2);j++) {
    const sheet=group(body)
    sheet.rotation.y=j*half
    const branch=[[0,100],[13,70],[7,72],[18,49],[10,51],[25,24],[16,27],[29,13],[0,16]]
    const silhouette=branch.concat(branch.slice(1,-1).reverse().map(([x,y])=>[-x,y]))
    b.part(sheet,cutout(silhouette,paper?2.5:3.8,.41),coat)
    for(const sign of [-1,1]) {
      for(const [i,[x,y]] of [[0,[0,99]],[1,[9,68]],[2,[13,47]]]) {
        const w=[13,9,12][i], drop=[29,19,23][i]
        const frost=[[0,0],[w,-drop],[w-4,-drop+1],[w-8,-drop+6],[0,-(i?6:14)]]
        const cap=b.part(sheet,cutout(frost,paper?1.:1.8,.21),'snow',v(sign*x,y,paper?2:2.7))
        cap.scale.x=sign
      }
    }
    if(!paper)b.oval(sheet,'snow',0,98,0,2.7,3.4,2.7,8)
  }
  press(body)
  return pivot
}

