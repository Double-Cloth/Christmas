import * as T from 'three'
import { group, mesh, mix, shader, smooth, TAU, uniforms, v } from './shared.js'
import { etching, joinParts, ring, sphere, tube, starPoint } from './craft.js'
import { worldVertex } from './materials.js'
import { starDust } from './sparks.js'
import { snowSampler, terrain } from './clearing.js'
import { hold, path } from './cast/track.js'
import { homeBeat as beat } from './beats.js'
import { giftIds, slots } from './selection.js'

const meet=v(0,.172,2.92)
const surface=(x,z)=>v(x,terrain(x,z)+.052,z)
const lightMaterial=()=>shader(worldVertex,`
  uniform float brightness;
  varying vec3 n,p;
  void main() {
    vec3 N=normalize(n),V=normalize(cameraPosition-p);
    float k=.27+.44*abs(dot(N,V))+.29*abs(N.y);
    gl_FragColor=vec4(mix(vec3(.14,.043,.001),vec3(5.76,2.78,.493),brightness*k),1.);
  }
`,{brightness:{value:1}})

// 所有细线徽记都在立体空间。线身有厚度，面向摄影机轻转时保留金属暗边。
function emblem(id,material) {
  const shape=new T.Group()
  const loop=(x,y,r,width=.008)=>mesh(shape,ring(r,width*1.16,34),material,v(x,y,0))
  function line(points,r=.008,straight=false) {
    r*=1.16
    const p=points.map(([x,y,z=0])=>v(x,y,z))
    if(straight){
      const curve=new T.CurvePath()
      for(let i=1;i<p.length;i++)curve.add(new T.LineCurve3(p[i-1],p[i]))
      mesh(shape,new T.TubeGeometry(curve,p.length*7,r,5,false),material)
    }else mesh(shape,tube(p,r,points.length*6,6),material)
  }
  if(id==='camera'){
    line([[-.213,-.232],[.213,-.232],[.213,.232],[-.213,.232],[-.213,-.232]],.009,true)
    line([[-.179,-.124],[.179,-.124],[.179,.198],[-.179,.198],[-.179,-.124]],.006,true)
    mesh(shape,etching(.083),material,v(.017,.05,.003))
  }else if(id==='cleats'){
    for(const s of [-1,1]){
      const x=s*.106,y=s*.061
      const sole=[[0,-.15],[-.046,-.107],[-.04,-.042],[-.066,.064],[-.043,.144],[.021,.168],
        [.064,.087],[.047,-.024],[.044,-.113],[0,-.15]]
      line(sole.map(([a,b])=>[x+s*a,y+b]),.006)
      for(const [a,b] of [[0,-.095],[-.02,.052],[.028,.048],[-.012,.114],[.024,.106]])loop(x+s*a,y+b,.009,.005)
    }
  }else if(id==='train'){
    loop(0,0,.204,.011)
    loop(0,0,.163,.005)
    loop(0,0,.039)
    for(let i=0;i<8;i++){
      const a=i*Math.PI*.25
      line([[.042*Math.cos(a),.042*Math.sin(a)],[.161*Math.cos(a),.161*Math.sin(a)]],.007)
    }
    line([[.006,.011,.019],[.061,-.112,.023],[.263,-.113,.023]],.011,true)
  }else if(id==='musicBox'){
    for(const s of [-1,1])loop(.092*s,.129,.092,.011)
    line([[0,.173],[0,-.182]],.023)
    line([[-.099,-.184],[.099,-.184]],.012)
    line([[-.06,-.22],[.06,-.22]],.007)
  }else if(id==='letter'){
    line([[-.287,.157],[-.022,-.031],[.129,.213],[.28,.157],[.161,.148],[.081,-.088],
      [-.054,-.16],[-.221,-.017],[-.287,.157]],.008,true)
    line([[-.184,.08],[-.118,.213],[.02,-.021],[-.055,-.157],[-.02,-.033],[-.226,-.011]],.006,true)
    line([[-.02,-.032],[.101,-.023]],.006)
  }else if(id==='whale') {
    for(const s of [-1,1]){
      line([[0,.034],[.064*s,.13],[.214*s,.172],[.303*s,.201],[.239*s,.087],
        [.148*s,.013],[.063*s,-.034],[.027*s,-.132]],.009)
      line([[.218*s,.128],[.092*s,.066],[.012*s,-.018]],.005)
    }
    line([[-.194,-.164],[-.09,-.146],[.036,-.178],[.172,-.15]],.007)
  }
  joinParts(shape)
  return shape.children[0].geometry
}

export function flightHome(t,lamp) {
  return path(t,[beat.lift,...meet],[4.864,-.041,.406,2.967],[5.174,-.256,.893,3.074],
    [5.65,-.851,1.934,3.162],[6.048,-1.404,2.71,2.983],
    [beat.glass,lamp.x-.118,lamp.y+.025,lamp.z+.198],[beat.arrive,...lamp])
}

export function makeHomeward(scene,gifts) {
  const root=group(scene)
  const dust=starDust(root,366)
  const hot=lightMaterial()
  const motifs=Object.fromEntries(giftIds.map(key=>[key,emblem(key,hot)]))
  const star=group(root)
  const faces=[]
  for(let i=0;i<10;i++){
    const a=starPoint(i,.135),b=starPoint(i+1,.135)
    faces.push(...a,0,0,.063,...b)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(faces,3))
  geo.computeVertexNormals()
  mesh(star,geo,hot)
  mesh(star,etching(.143),hot,v(0,0,.004))
  const trails={}
  const height=snowSampler()
  for(const [index,key] of slots.entries()){
    const {x,z,h,d}=gifts.boxes[key].spec
    const mat=lightMaterial()
    const symbol=mesh(root,motifs.camera,mat)
    const origin=v(x,h+.141,z+.194)
    // 徽记顺着丝带朝前浮出，在垂枝与挂球前方各留出一块空隙。
    const rise=v([-1.224,.592,1.631][index],h+[1.079,1.066,.826][index],[3.437,3.21,3.087][index])
    const course=new T.CatmullRomCurve3([
      origin,v(x*.958,h+.353,z+d*.73),rise,
      surface(x*.958,z+d*.5+.245),
      surface(x*.783,[2.616,2.211,2.914][index]),
      surface(x*.421,[2.862,2.593,3.168][index]),
      meet,
    ])
    const prints=[]
    for(let i=0;i<12;i++){
      const at=.51+.449*i/11
      const q=course.getPoint(at)
      const tangent=course.getTangent(at)
      const side=i%2===0?1:-1
      q.x+=side*.036*tangent.z
      q.z-=side*.036*tangent.x
      const dot=group(root,v(q.x,height(q.x,q.z),q.z))
      dot.rotation.y=Math.atan2(tangent.x,tangent.z)-side*.169
      const sole=mesh(dot,sphere(.029,9),hot)
      sole.scale.set(1,.16,1.29)
      for(let j=-1;j<=1;j++){
        const toe=mesh(dot,sphere(.0097,7),hot,v(j*.021,0,.049-.007*Math.abs(j)))
        toe.scale.y=.42
      }
      joinParts(dot)
      // 每个肉垫逐顶点贴合起伏，脚尖与脚跟都跨过雪面，贴地时不留空气层。
      const p=dot.children[0].geometry.attributes.position
      for(let n=0;n<p.count;n++){
        const world=v().fromBufferAttribute(p,n).applyMatrix4(dot.matrixWorld)
        p.setY(n,p.getY(n)+height(world.x,world.z)-dot.position.y)
      }
      dot.children[0].geometry.computeVertexNormals()
      dot.name=key+'脚印'+i
      prints.push({dot,at})
    }
    trails[key]={origin,mat,symbol,course,prints}
  }
  const step=v()
  const lead=v()
  function update(frame) {
    const {ending:t,round,reduced}=frame
    root.visible=t!=null
    if(!root.visible)return
    const lamp=frame.lamp
    for(const [i,slot] of round.order.entries()) {
      const {symbol,mat,course,prints,origin}=trails[slot]
      const start=beat.marks[i],launch=beat.steps+.054*i
      const reveal=smooth(start,start+.558,t)
      const drop=smooth(launch-.271,launch+.186,t)
      const merge=smooth(launch+.186,beat.lift-.056+.024*i,t)
      const q=(2*reveal+drop+3*merge)/6
      const power=hold(start,start+.367,launch-.2,launch+.14,t)
      const guide=course.getPoint(q)
      if(q>.462)guide.y=Math.max(guide.y,terrain(guide.x,guide.z)+.059)
      symbol.geometry=motifs[round.map[slot]]
      symbol.visible=power>.001
      symbol.position.copy(guide)
      symbol.rotation.set(-.252,reduced?0:mix(-.122,.064,reveal),reduced?0:Math.sin(t*2.6+i)*.046)
      symbol.scale.setScalar(.124+.956*power)
      mat.uniforms.brightness.value=.53+.328*power
      dust.add(origin,.533,power*.815,.032,1)
      const spark=hold(start,start+.31,beat.lift-.12,beat.lift+.046,t)
      dust.add(guide,.236,spark*(.28+.427*merge),.123,.29)
      if(!reduced&&spark>.001)for(let j=0;j<26;j++){
        course.getPoint(Math.max(0,q-.005*j),step)
        step.y+=.015*Math.sin(4.17*j+t*3)
        step.z+=.022*Math.cos(1.37*j+t*4)
        dust.add(step,.036,(1-j/26)*spark*.63,.126)
      }
      for(const {dot,at} of prints) {
        const amount=smooth(at-.017,at+.008,q)*(1-smooth(beat.lift+.22,beat.lift+1.08,t))
        dot.visible=amount>.006
        dot.scale.setScalar(amount)
        dust.add(dot.position,.137,amount*.123,.027)
      }
    }
    lead.copy(flightHome(t,lamp))
    const together=hold(beat.gather,beat.lift+.047,beat.glass-.122,beat.arrive+.038,t)
    star.visible=together>.001
    star.position.copy(lead)
    star.rotation.y=reduced?-.24:-.24+.231*Math.cos(t*3.1)
    star.rotation.z=reduced?0:.064*Math.sin(t*4.27)
    star.scale.setScalar((.019+.981*together)*(1-.79*smooth(5.47,beat.arrive-.17,t)))
    hot.uniforms.brightness.value=.737+.197*together
    dust.add(lead,.51*(1-.82*smooth(5.63,beat.arrive,t)),together*.56,.084,.1)
    if(!reduced&&t>=beat.lift&&t<beat.arrive+.39)for(let j=0;j<54;j++) {
      const a=t-.0063*j
      const p=flightHome(a,lamp)
      const r=.047*(1-smooth(beat.glass-.35,beat.arrive,a))
      p.x+=r*Math.sin(j*.691+a*5.11)
      p.z+=r*Math.cos(j*1.37+a*5.11)
      const amount=hold(beat.lift,beat.lift+.2,beat.glass-.22,beat.arrive-.14,a)
      dust.add(p,.031*(1+.39*Math.cos(j*11.1)),amount*(1-j/54)*.68,.1,j%7===0?.59:0)
    }
    dust.flush()
    uniforms.uGlint.value.set(lead.x,lead.y,lead.z,hold(beat.gather,beat.lift,beat.glass,beat.arrive+.08,t)*.63)
    uniforms.uHome.value=smooth(beat.arrive-.167,beat.latch+.47,t)
    uniforms.uHearth.value=.21*smooth(beat.reply,beat.lit,t)+.79*smooth(beat.distance,beat.closed,t)
    return lead
  }
  return {root,update,trails}
}
