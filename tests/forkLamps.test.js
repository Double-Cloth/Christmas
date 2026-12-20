import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Group, Triangle } from 'three'
import { growFir } from '../src/branches.js'
import { makeCast } from '../src/cast/index.js'
import { makeLights } from '../src/illumination.js'
import { planTree, stringLights } from '../src/layout.js'
import { v } from '../src/shared.js'

const plan=planTree(),tree=growFir(plan)
Object.assign(plan,stringLights(plan,tree.twigs))
const {wire}=makeLights(new Group(),plan)
const {path,radius,tubularSegments:steps}=wire.geometry.parameters
const cast=makeCast(new Group(),{},plan)

// 铜套按外接圆柱、玻璃按长轴半径包住。沿轴取样时加入半个步长的距离误差。
function span(a,b,r,name) {
  const n=Math.ceil(a.distanceTo(b)/.0008)
  const margin=n?r+.0004:r
  const bounds=new Box3().setFromPoints([a,b]).expandByScalar(margin)
  return {a,b,n,margin,bounds,name}
}

for(const [id,first,last] of [['red',94,98],['ice1',159,162],['ice',216,220],['star1',165,170]]){
  test(id+' 受载、复位及再落脚时，灯线、铜套、玻璃与支杈保有净空',()=>{
    const {beds,sprigs}=cast.bench.roost
    const {twig,tip,nest}=sprigs.find(s=>s.id===id)
    const bed=beds.find(rig=>rig.nodes.includes(twig)),bones=bed.mat.uniforms.bones.value
    const parts=[]
    for(let j=first;j<=last;j++){
      const {size,axis,base,center,radius:r,extension}=plan.lights[j]
      const foot=base.clone().addScaledVector(axis,.003-.0185*size)
      const rim=base.clone().addScaledVector(axis,.003+.0185*size+extension)
      parts.push(span(foot,rim,.016*size,'铜套 '+j),span(center,center,r,'玻璃 '+j))
      for(let i=j*7;i<(j+1)*7;i++)parts.push(span(path.getPointAt(i/steps),path.getPointAt((i+1)/steps),radius,'灯线 '+i))
    }
    const p=v(),q=v(),src=v(),other=v(),tri=new Triangle(),box=new Box3()
    for(const story of [35.32,35.46,36.75,37.337,37.563,37.683,39.135,39.311,39.651,48.697,48.809,56.956,57.35,57.467,80]){
      cast.update({story,time:story,aspect:16/9,quality:1})
      let faces=0
      for(const {geometry:g}of bed.blocks){
        const {position,bone}=g.attributes
        const world=(index,out)=>{
          const j=g.index.getX(index)
          src.fromBufferAttribute(position,j)
          out.copy(src).applyMatrix4(bones[bone.getX(j)])
          if(bone.getZ(j))out.lerp(other.copy(src).applyMatrix4(bones[bone.getY(j)]),bone.getZ(j))
        }
        for(let k=0;k<g.index.count;k+=3){
          const node=bed.nodes[bone.getX(g.index.getX(k))]
          if(node!==twig&&node!==tip&&node!==nest?.cradle)continue
          faces++
          world(k,tri.a)
          world(k+1,tri.b)
          world(k+2,tri.c)
          box.setFromPoints([tri.a,tri.b,tri.c])
          for(const {a,b,n,margin,bounds,name}of parts){
            if(!bounds.intersectsBox(box))continue
            for(let i=0;i<=n;i++){
              p.lerpVectors(a,b,n?i/n:0)
              const d=tri.closestPointToPoint(p,q).distanceTo(p)
              assert.ok(d>margin,name+' 间隙 '+(d-margin)+'，原片 '+story)
            }
          }
        }
      }
      assert.ok(faces>2000)
    }
  })
}
