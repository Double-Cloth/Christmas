import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {v} from '../src/shared.js'
import {materials} from '../src/materials.js'
import {gifts} from '../src/layout.js'
import {makeWrapping} from '../src/wrapping.js'

function parcel(spec) {
  const body=new T.Group(),m=materials()
  const wrap=makeWrapping(body,spec,m)
  const objects=[]
  body.traverse(node=>{if(node.isMesh)objects.push(node)})
  const draw=(...args)=>{
    wrap(...args)
    body.updateMatrixWorld(true)
  }
  return {body,objects,m,draw}
}

function vertex(obj,index,p=v()){
  return p.fromBufferAttribute(obj.geometry.attributes.position,index).applyMatrix4(obj.matrixWorld)
}

function ringCenter(obj,index) {
  const {radialSegments:n}=obj.geometry.parameters
  const p=v()
  for(let i=0;i<n;i++)p.add(vertex(obj,index*(n+1)+i))
  return p.multiplyScalar(1/n)
}

test('三盒逐帧越过外壁与盖檐，带尾不翻成细线，开盖前留出完整的止口',()=>{
  for(const spec of gifts){
    const {objects,m,draw}=parcel(spec)
    const h=spec.h+.071
    const strips=objects.filter(o=>o.geometry.type==='PlaneGeometry')
    assert.equal(strips.length,10)
    for(const obj of strips)assert.equal(obj.material,spec.velvet?m.velvet:m.satin)
    const point=v(),a=v(),b=v()
    function verify(p,obj,time){
      const x=Math.abs(p.x)-spec.w/2,z=Math.abs(p.z)-spec.d/2,y=p.y-h
      const body=Math.max(x,z,y+.136)
      const lid=Math.max(x-.011,z-.01,y,-.136-y)
      if(!(p.y>=-.0001&&Math.min(body,lid)>=-.0001&&(time<1.5||y<=-.15))){
        assert.fail(`${spec.dye} ${time} 秒 ${obj.name||obj.parent.name} 穿入盒体或盖缝 ${p.toArray()}`)
      }
    }
    for(let frame=35;frame<=91;frame++){
      const t=frame/60
      draw(t,0,true)
      for(const obj of objects)if(obj.visible){
        const geo=obj.geometry
        for(let i=0;i<geo.attributes.position.count;i++)verify(vertex(obj,i,point),obj,t)
        if(geo.type!=='PlaneGeometry')continue
        const {widthSegments:nx,heightSegments:ny}=geo.parameters
        for(let i=0;i<=nx;i++){
          const width=vertex(obj,i,a).distanceTo(vertex(obj,ny*(nx+1)+i,b))
          if(width<spec.band*.31)assert.fail(`${obj.name} 第 ${i} 列在 ${t} 秒反折`)
        }
        // 角点外的两个顶点之间，三角形仍有可能切入盖檐。
        const index=geo.index.array
        for(let i=0;i<index.length;i+=3){
          vertex(obj,index[i],point).add(vertex(obj,index[i+1],a)).add(vertex(obj,index[i+2],b))
          verify(point.multiplyScalar(1/3),obj,t)
        }
      }
    }
  }
})

test('结翼和尾带缝在各自端边，金线贴合整条布边，红盒细绳穿过旋转的星签孔',()=>{
  for(const spec of gifts){
    const {body,draw}=parcel(spec)
    const get=name=>body.getObjectByName(name)
    const stitch=(strip,base)=>{
      const {widthSegments:nx,heightSegments:ny}=base.geometry.parameters
      const params=strip.geometry.parameters
      const origin=vertex(strip,(params.widthSegments+1)*params.heightSegments/2)
      const edge=new T.Line3(vertex(base,nx),vertex(base,ny*(nx+1)+nx))
      assert.ok(edge.closestPointToPoint(origin,true,v()).distanceTo(origin)<.0001,strip.name)
      return origin
    }
    for(let f=0;f<=65;f++){
      draw(.53+f/60)
      const heart=stitch(get('左尾'),get('前带'))
      stitch(get('右尾'),get('前带'))
      for(const [i,side] of ['右','左','左','右'].entries()){
        const wing=get('结翼'+i)
        stitch(wing,get(side+'带'))
        if(i>1)continue
        const hem=get(wing.name+'·金线')
        assert.equal(hem.visible,true)
        for(let k=0;k<=hem.geometry.parameters.tubularSegments;k++){
          assert.ok(ringCenter(hem,k).distanceTo(vertex(wing,k))<.00001)
        }
      }
      if(spec.tag){
        const cord=get('星签绳'),seal=get('星签')
        const eye=seal.localToWorld(v(0,.09,.012))
        assert.ok(ringCenter(cord,0).distanceTo(heart)<.00001)
        assert.ok(ringCenter(cord,cord.geometry.parameters.tubularSegments).distanceTo(eye)<.00001)
      }
    }
  }
})

test('解带和收带按时间可逆，连续待机不重建几何或重传带面',()=>{
  for(const spec of gifts){
    const {objects,draw}=parcel(spec)
    const snapshot=t=>{
      draw(t)
      return objects.map(o=>[o.geometry.uuid,o.geometry.attributes.position.array.slice(),o.matrixWorld.toArray()])
    }
    const times=[0,.29,.627,.794,.957,1.064,1.278,1.5]
    const opened=times.map(snapshot)
    const count=()=>objects.map(o=>o.geometry.attributes.position.version)
    const before=count()
    draw(2.4)
    draw(97)
    assert.deepEqual(count(),before)
    for(let i=times.length-1;i>=0;i--)assert.deepEqual(snapshot(times[i]),opened[i])
  }
})
