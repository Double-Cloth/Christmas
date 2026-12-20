import * as T from 'three'
import { v } from '../shared.js'

// 木梢有锥度，灯罩按长轴外接球留出余量。每个短线段只查附近的半米格。
function wireGuide(plan) {
  const sectors=new Map()
  const sample=f=>Math.floor(f*2)
  function visit(a,b,r,fn){
    for(let i=sample(Math.min(a.x,b.x)-r);i<=sample(Math.max(a.x,b.x)+r);i++)
    for(let j=sample(Math.min(a.y,b.y)-r);j<=sample(Math.max(a.y,b.y)+r);j++)
    for(let k=sample(Math.min(a.z,b.z)-r);k<=sample(Math.max(a.z,b.z)+r);k++)fn(i+32*j+1024*k)
  }
  function add(a,b,r,tip,kind,id){
    const shape={a,b,r,tip,kind,id}
    const m=Math.max(r,tip)+.005
    shape.bounds=new T.Box3().setFromPoints([a,b]).expandByScalar(m)
    visit(a,b,m,i=>{
      if(!sectors.has(i))sectors.set(i,[])
      sectors.get(i).push(shape)
    })
  }
  for(const [i,{a,b,r,tip}]of (plan.wood??[]).entries())add(a,b,r,tip,'wood',i)
  for(const [i,{center,radius,axis,base,extension}]of plan.lights.entries()){
    add(center,center,radius,radius,'bulb',i)
    add(base,base.clone().addScaledVector(axis,extension+.014),.011,.016,'cup',i)
  }
  for(const [i,o] of plan.ornaments.entries())if(o.type!=='bow'){
    const r=o.radius+.011
    add(o.point,o.point,r,r,'ball',i)
  }

  const box=new T.Box3(),line=new T.Line3(),ray=new T.Ray()
  const p=v(),q=v(),d=v()
  let version=0
  function gather(a,b,pad){
    const close=[]
    box.setFromPoints([a,b]).expandByScalar(pad)
    version++
    visit(a,b,pad,k=>{
      for(const shape of sectors.get(k)??[]){
        if(shape.scan===version)continue
        shape.scan=version
        if(shape.bounds.intersectsBox(box))close.push(shape)
      }
    })
    return close
  }
  function steer(a,b,near,left,right,until=299){
    const len=ray.direction.subVectors(b,a).length()
    if(len<1e-7)return 0
    let count=0
    for(const o of near){
      const {kind,id,r,tip}=o
      if((kind==='bulb'||kind==='cup')&&id>until)continue
      ray.origin.copy(a)
      const size=ray.direction.subVectors(b,a).length()
      if(size<1e-7)break
      ray.direction.multiplyScalar(1/size)
      if(o.a===o.b){
        ray.closestPointToPoint(o.a,p)
        q.copy(o.a)
      }else{
        line.set(o.a,o.b)
        ray.distanceSqToSegment(o.a,o.b,p,q)
      }
      let along=p.distanceTo(a)/size
      if(along>1){
        along=1
        p.copy(b)
        if(o.a!==o.b)line.closestPointToPoint(b,true,q)
      }
      const dist=d.subVectors(p,q).length()
      if(dist>Math.max(r,tip)+.005)continue
      const k=r===tip?0:line.closestPointToPointParameter(q,true)
      const gap=dist-(r+(tip-r)*k+.0045)
      if(gap>=0||dist<1e-9)continue
      const u=left?1-along:0,w=right?along:0
      if(u+w<.116)continue
      const step=Math.min(.039,-gap/(u*u+w*w))
      d.multiplyScalar(step/dist)
      a.addScaledVector(d,u)
      b.addScaledVector(d,w)
      count++
    }
    return count
  }
  return {gather,steer}
}

const seats=7
export function strandFor(plan){
  const guide=wireGuide(plan)
  const steps=(plan.lights.length-1)*seats
  const laid=plan.cord.getPoints(steps)
  const wire=laid.map(p=>p.clone())
  // 脚蹬上方 78 至 83 号是绞盘绳的校准区，两端和中间的管段全部保持原位。
  const free=i=>!!(i%seats)&&(i<78*seats||i>83*seats)
  const edges=[]
  for(let i=1;i<=steps;i++){
    const near=guide.gather(wire[i-1],wire[i],.067).filter(o=>o.kind!=='cup'||Math.abs(i-o.id*seats-.5)>1)
    if(near.length)edges.push({i,near})
  }
  // 梢头两次越过树干时，先向相反的两侧留出转弯半径，再让线段贴合枝面。
  for(let i=1;i<seats;i++){
    const f=Math.sin(Math.PI*i/seats)
    wire[280*seats+i].z+=.031*f
    wire[289*seats+i].z-=.059*f
  }
  // 避开下垂的镜面枝、红球细绳和第一级脚杈，只让中段起弧，保留两端套筒。
  for(const [id,x,y,z]of [[5,0,.094,.024],[69,-.062,.015,0],[85,.091,0,0]]){
    const side=v(x,y,z)
    for(let i=1;i<seats;i++)wire[id*seats+i].addScaledVector(side,Math.sin(Math.PI*i/seats))
  }
  const n=v()
  for(let k=0;k<13;k++){
    if(k<8){
      for(const {i} of edges)if(free(i)){
        n.addVectors(wire[i-1],wire[i+1]).sub(laid[i-1]).sub(laid[i+1]).multiplyScalar(.5).add(laid[i])
        wire[i].lerp(n,.379)
      }
    }
    for(const {i,near}of edges)guide.steer(wire[i-1],wire[i],near,free(i-1),free(i))
  }
  // 三只套筒紧贴分叉，进出线从筒口离开。141 号横套夹在两节短梢之间，
  // 两端都先向下出线，避开正上方的枝杈和靠近树干一侧的玻璃罩。
  function exit(id,step,x,y,z){
    wire[id*seats+step].copy(wire[id*seats]).add(v(x,y,z))
  }
  exit(97,1,.01655,.00697,-.02277)
  exit(141,-2,.066,-.052,-.049)
  exit(141,-1,.00138,-.01372,-.02085)
  exit(141,1,-.00254,-.01617,.0189)
  exit(225,-1,-.01051,.01016,.02028)
  // 从较松的弧段收紧多出的线，余量由整条管子的原长度决定。
  const relax=[],t=v()
  function length(){
    let n=0
    for(let i=1;i<=steps;i++)n+=wire[i].distanceTo(wire[i-1])
    return n
  }
  let target=0
  for(let i=1;i<=steps;i++)target+=laid[i].distanceTo(laid[i-1])
  for(let i=1;i<steps;i++)if(free(i)&&wire[i].equals(laid[i])){
    const moved=wire[i]
    const delta=t.addVectors(wire[i-1],wire[i+1]).multiplyScalar(.5).sub(moved)
    if(delta.lengthSq()<.0008**2)continue
    relax.push({i,delta:delta.clone().clampLength(0,.0031)})
  }
  let lo=0,hi=1
  for(let k=0;k<24;k++){
    const progress=(lo+hi)*.5
    for(const {i,delta} of relax)wire[i].copy(laid[i]).addScaledVector(delta,progress)
    if(length()>target)lo=progress
    else hi=progress
  }
  const path=plan.cord.clone()
  path.getPointAt=(u,p=v())=>{
    const i=Math.min(steps-1,Math.floor(u*steps))
    return p.lerpVectors(wire[i],wire[i+1],u*steps-i)
  }
  path.getTangentAt=(u,p=v())=>{
    const i=Math.round(u*steps)
    const incoming=t.subVectors(wire[i],wire[i-1]??wire[i]).normalize()
    return p.subVectors(wire[i+1]??wire[i],wire[i]).normalize().add(incoming).normalize()
  }
  return {guide,wire,path,steps}
}
