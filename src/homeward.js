import * as T from 'three'
import { group, mesh, mix, shader, smooth, TAU, uniforms, v } from './shared.js'
import { etching, joinParts, ring, sphere, tube, starPoint } from './craft.js'
import { worldVertex } from './materials.js'
import { starDust } from './sparks.js'
import { terrain } from './clearing.js'
import { hold, path } from './cast/blocking.js'
import { giftIds, slots } from './selection.js'

const home=v(-1.529,2.959,2.513)
const meet=v(0,.172,2.92)
const surface=(x,z)=>v(x,terrain(x,z)+.021,z)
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
  const loop=(x,y,r,width=.008)=>mesh(shape,ring(r,width,34),material,v(x,y,0))
  function line(points,r=.008,straight=false) {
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

export function flightHome(t) {
  return path(t,[3.747,...meet],[4.077,-.02,.376,2.963],[4.483,-.295,.693,2.936],
    [4.94,-.791,1.739,3.116],[5.309,-1.688,2.544,3.047],[5.669,-1.648,3.041,2.822],[5.995,...home])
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
  for(const [index,key] of slots.entries()){
    const {x,z,h,d}=gifts.boxes[key].spec
    const mat=lightMaterial()
    const symbol=mesh(root,motifs.camera,mat)
    const origin=v(x,h+.116,z+.094)
    const course=new T.CatmullRomCurve3([
      origin, v(x*.969,h+.72,z+(index===0?1.82:index===1?1.694:.985)), v(x,h+.449,z+1.129),
      surface(x,z+d*.5+.201).add(v(0,.054,0)),
      surface(x*.783,2.81+.096*index),
      surface(x*.466,3.038-.171*index),
      meet,
    ])
    const prints=[]
    for(let i=0;i<12;i++){
      const at=.501+.483*i/12
      const q=course.getPoint(at)
      const tangent=course.getTangent(at)
      const side=i%2===0?1:-1
      q.x+=side*.036*tangent.z
      q.z-=side*.036*tangent.x
      const dot=group(root,surface(q.x,q.z))
      dot.rotation.y=Math.atan2(tangent.x,tangent.z)-side*.169
      const sole=mesh(dot,sphere(.021,9),hot)
      sole.scale.set(1,.257,1.45)
      for(let j=-1;j<=1;j++)mesh(dot,sphere(.008,7),hot,v(j*.016,.003,.037-.005*Math.abs(j)))
      joinParts(dot)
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
    for(const [i,slot] of round.order.entries()) {
      const {symbol,mat,course,prints,origin}=trails[slot]
      const start=.041+i*.451
      const launch=2+i*.112
      const reveal=smooth(start,start+.543,t)
      const merge=smooth(launch,3.83+i*.083,t)
      const q=reveal/6+merge*5/6
      const power=hold(start,start+.31,launch+.099,launch+.648,t)
      const guide=course.getPoint(q)
      if(q>.462&&q<1)guide.y=Math.max(guide.y,terrain(guide.x,guide.z)+.087)
      symbol.geometry=motifs[round.map[slot]]
      symbol.visible=power>.01
      symbol.position.copy(guide)
      symbol.rotation.set(-.226,mix(-.151,.087,reveal),Math.sin(t*3+i)*.052)
      symbol.scale.setScalar(.131+.961*power)
      mat.uniforms.brightness.value=.627+.319*power
      dust.add(origin,.57,power*1.241,.032,1)
      if(t>=start&&t<4.122) {
        lead.copy(guide)
        dust.add(guide,.319,power*.24+merge,.149,.29)
      }
      for(let j=0;j<33;j++){
        if(!reveal||t>4.777||reduced)break
        const r=Math.max(0,q-.0047*j)
        course.getPoint(r,step)
        step.y+=.029*Math.sin(4.17*j+t*3)
        step.z+=.034*Math.cos(1.37*j+t*4)
        dust.add(step,.048,(1-j/33)*reveal*(1-smooth(3.931,4.689,t)),.126)
      }
      for(const {dot,at} of prints) {
        const amount=smooth(at-.027,at+.013,q)*(1-smooth(4.108,5.348,t))
        dot.visible=amount>.012
        dot.scale.setScalar(amount)
      }
    }
    if(t>=3.879)lead.copy(flightHome(t))
    const together=hold(3.668,4.069,5.633,5.991,t)
    star.visible=together>.001
    star.position.copy(lead)
    star.rotation.y=.47*Math.cos(t*4.1)
    star.rotation.z=.054*Math.sin(t*6.27)
    star.scale.setScalar(.062+.938*together)
    dust.add(lead,.738,together*.79,.084,.1)
    if(!reduced&&t>=4&&t<6.57)for(let j=0;j<77;j++) {
      const a=t-.0065*j
      const p=flightHome(a)
      p.x+=.084*Math.sin(j*.691+a*5.11)
      p.z+=.084*Math.cos(j*.691+a*5.11)
      const amount=hold(3.891,4.119,5.779,6.124,a)
      dust.add(p,.057*(1+.432*Math.cos(j*11.1)),amount*(1-j/77),.1,j%7===0?.761:0)
    }
    dust.flush()
    uniforms.uGlint.value.set(lead.x,lead.y,lead.z,hold(0,.369,5.674,6.128,t))
    uniforms.uHearth.value=hold(5.837,6.276,6.479,7.867,t)
    uniforms.uHome.value=hold(5.121,5.981,6.181,6.644,t)+hold(6.479,6.899,7.107,7.928,t)
    return lead
  }
  return {root,update}
}
