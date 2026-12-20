import * as T from 'three'
import { attribute, common, mesh, polar, random, shader, TAU, v } from './shared.js'
import { terrain } from './clearing.js'

// 远树共用若干组真实三维枝冠，按距离减少每条积雪枝的截面和分叉。
function winterFir(level, rand) {
  const verts = [], tones = [], triangles = []
  const width = rand(.14, .21)
  const bends = rand(-.027, .027)
  const height = rand(.09, .23)
  const sides = [6, 5, 4][level]
  const sections = [6, 4, 2][level]
  const count = [174, 125, 85][level]
  const p = v()
  function point(x,y,z,br) {
    verts.push(x,y,z)
    tones.push(br)
  }
  function join(base, m) {
    for (let i = 0; i < m; i++) {
      const j = base + (i + 1) % m
      triangles.push(base+i,j,base+i+m,j,j+m,base+i+m)
    }
  }
  for (let j=0;j<=9;j++) {
    const y=j/9
    for (let k=0;k<6;k++) {
      const a=k*TAU/6
      const r=.0095*(1.04-y)
      point(Math.sin(a)*r+bends*y*y,y,Math.cos(a)*r,.03)
    }
    if (j>0) join((j-1)*6,6)
  }

  function limb(origin, a, length, slope, size, depth) {
    const dx = Math.sin(a), dz = Math.cos(a)
    const lift = rand(.09,.31)
    const snow = rand(.35,1.12)
    const base = tones.length
    const n = depth ? 3 : sections
    const scale = length * size
    const m = depth ? 4 : sides
    for (let j=0;j<=n;j++) {
      const t=j/n
      const R=scale*(.56+.59*Math.sin(t*3.68))*(1-t*.62)
      const drift = rand(-1,1)*R*.19
      const y=origin.y+length*(t*slope-lift*Math.sin(t*2.97))
      p.set(origin.x+dx*t*length+dz*drift, y, origin.z+dz*t*length-dx*drift)
      const b = (.44+.56*t)*snow
      for (let i=0;i<m;i++) {
        const d=TAU*i/m
        const radius = R*rand(.65,1.34)
        const w = Math.sin(d)*radius
        const h = Math.cos(d)*radius
        const br = h>radius*.12 ? b*rand(.74,1.12) : rand(.023,.13)
        point(p.x+dz*w,p.y+h*(h>0?.97:1.32),p.z-dx*w,br)
      }
      if(j) join(base+(j-1)*m,m)
    }
    if(depth || level===2) return
    const parts=level===0 ? 7 : 3
    for(let i=0;i<parts;i++) {
      const t=rand(.12,.82)
      const branch=v(origin.x+dx*t*length,origin.y+length*(t*slope-lift*Math.sin(t*2.97)),origin.z+dz*t*length)
      limb(branch,a+(i%2?-1:1)*rand(.39,1.13),length*rand(.26,.54)*(1.-.43*t),slope+rand(-.5,.17),rand(.16,.27),1)
    }
  }
  for (let i=0;i<count;i++) {
    const y=height + (.999-height)*(i/count)
    const a=i*2.4+rand(-.22,.22)
    const length=width*(1.01-y)**.76 *rand(.64,1.28)
    limb(v(bends*y*y,y,0),a,length,rand(-.59,.06)+y*.19,rand(.12,.23),0)
  }
  const g=new T.BufferGeometry()
  attribute(g,'position',verts,3)
  attribute(g,'tone',tones,1)
  g.setIndex(triangles)
  g.computeVertexNormals()
  return g
}

const forestVertex = common + /* glsl */ `
  attribute float tone;
  varying vec3 c,p;
  void main() {
    vec4 pos=instanceMatrix*vec4(position,1.);
    vec3 n=normalize(mat3(instanceMatrix)*normal);
    float light=.24+.76*max(dot(n,moon),0.);
    float open=mix(.18,1.,smoothstep(.01,.89,position.y));
    c=mix(vec3(.0015,.004,.009),vec3(.065,.127,.226),
      sat(tone*(.28*uSky+.84*uMoon*light)*open));
    p=pos.xyz;
    gl_Position=projectionMatrix*viewMatrix*pos;
  }
`
const forestFragment = common + /* glsl */ `
  varying vec3 c,p;
  void main(){
    vec3 result=mist(c,p);
    result*=.84+.16*noise2(p.xy*5.+p.z*4.);
    gl_FragColor=vec4(result,1.);
  }
`

export function makeForest(scene) {
  const rand = random(92)
  const material = shader(forestVertex, forestFragment, {}, { side: T.DoubleSide })
  const sets = Array.from({length: 9}, (_, i) => ({
    geometry: winterFir(Math.floor(i/3),rand), entries: [],
  }))
  const tmp = new T.Object3D()
  function tree(x,z,h,level) {
    const y=terrain(x,z)-.63
    tmp.position.set(x,y,z)
    tmp.rotation.y=rand(0,TAU)
    tmp.scale.set(h*rand(.85,1.3),h,h*rand(.83,1.24))
    tmp.updateMatrix()
    const set = sets[level*3+Math.floor(rand(0,3))]
    set.entries.push({ mat:tmp.matrix.clone(), sphere:new T.Sphere(v(x,y+h*.46,z),h*.61) })
  }
  // 手排几棵前景冷杉，在右侧林隙里露出小屋。
  for (const [x,z,h] of [
    [-13.8,-5.8,14.8],[-13.2,-9,10.8],[-16.5,-14.8,12],[-12.8,-16.7,8.6],
    [-9.4,-19.3,7.6],[20.3,-16,10.4],[20,-20.5,11.6],[10.6,-24.6,6.6],
    [17.95,-23.4,7.4],[16.7,-22,4.4],[9.6,-27.6,4.3],[25.5,-18.2,13.1],
  ]) tree(x,z,h,0)
  for (let i=0;i<520;i++) {
    const d=i<57?rand(20,37):i<196?rand(35,63):rand(59,98)
    const a=i*2.39996+rand(-.25,.25)
    const p=polar(d,a)
    const k=p.x/(18-p.z)
    if (p.z<0 && k>.241 && k<.402 && p.z>-33) continue
    if (d<32 && p.z<0 && Math.abs(k)<.25) continue
    let h=rand(5.1,15.2)*(1+Math.sin(a*5.2)*.16)
    if (p.z<0 && Math.abs(k)<.41) h*=.63
    tree(p.x,p.z,h,d<27?0:d<49?1:2)
  }
  for(const set of sets) {
    set.object = new T.InstancedMesh(set.geometry, material, set.entries.length)
    scene.add(set.object)
    set.object.frustumCulled=false
    set.object.instanceMatrix.setUsage(T.DynamicDrawUsage)
  }
  const frustum = new T.Frustum()
  const transform = new T.Matrix4()
  function update(camera) {
    frustum.setFromProjectionMatrix(transform.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    for (const { entries,object } of sets) {
      let count=0
      for(const {mat,sphere} of entries) {
        if (!frustum.intersectsSphere(sphere)) continue
        const p=sphere.center, eye=camera.position
        // 镜头拉远时不让身后的远树突然遮住主体。
        if (p.x*eye.x+p.z*eye.z > 0 && Math.abs(p.x*eye.z-p.z*eye.x)<11*Math.hypot(eye.x,eye.z)) continue
        object.setMatrixAt(count++,mat)
      }
      object.count=count
      object.instanceMatrix.needsUpdate=true
    }
  }
  return { update }
}
