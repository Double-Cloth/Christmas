import * as T from 'three'
import { common, mesh, shader, smooth, TAU, up, v } from '../shared.js'
import { worldVertex } from '../materials.js'
import { path } from './track.js'
import { along, hold, threadBeat } from './blocking.js'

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
    const m=Math.max(r,tip)+(kind==='bow'?.031:kind==='ball'?.027:kind==='cup'?.008:.005)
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
  function steer(a,b,near,left,right,loose=false,sweep=null){
    const len=ray.direction.subVectors(b,a).length()
    if(len<1e-7)return 0
    let count=0
    for(const o of near){
      const {kind,r,tip,bounds}=o
      if(bounds){
        const {min,max}=bounds
        if((a.x<min.x&&b.x<min.x)||(a.x>max.x&&b.x>max.x)||
           (a.z<min.z&&b.z<min.z)||(a.z>max.z&&b.z>max.z)||
           (a.y<min.y&&b.y<min.y)||(a.y>max.y&&b.y>max.y))continue
      }
      const pad=loose?(kind==='ball'?.022:kind==='cup'?.0025:kind==='bow'?.026:0):0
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
      if(dist>Math.max(r,tip)+.005+pad)continue
      const k=r===tip?0:line.closestPointToPointParameter(q,true)
      const gap=dist-(r+(tip-r)*k+.0045+pad)
      if(gap>=0||dist<1e-9)continue
      if(sweep&&loose&&Math.max(r,tip)>.031){
        sweep(d.multiplyScalar(-gap/dist),along,Math.max(r,tip))
        count++
        continue
      }
      const u=left?1-along:0,w=right?along:0
      const constrained=loose&&!left&&kind==='wood'
      if(u+w<(constrained?.003:.116))continue
      const step=Math.min(constrained?.027/w:.039,-gap/(u*u+w*w))
      d.multiplyScalar(step/dist)
      a.addScaledVector(d,u)
      b.addScaledVector(d,w)
      count++
    }
    return count
  }
  // 活动阶段加上工具支架和绒结的体积。首个夹线点就位前只登记一次。
  let guarded=false
  function guard(rails) {
    if(!rails||guarded)return
    guarded=true
    for(const {a,b,r}of rails)add(a,b,r,r,'rail')
    for(const [id,{type,point,radius:r,angle,anchor}]of plan.ornaments.entries()){
      if(type!=='bow'&&anchor){
        const collar=point.clone().addScaledVector(up,r*1.37)
        add(point,collar,.32*r,.271*r,'rim')
        add(collar,anchor,.026,.021,'hanger')
      }
      if(type==='ice'){
        const middle=point.clone().addScaledVector(up,-.8*r)
        const top=point.clone().addScaledVector(up,2.93*r)
        const end=point.clone().addScaledVector(up,-3.09*r)
        add(middle,top,r+.021,.044,'ice')
        add(middle,end,r+.025,.021,'ice')
      }
      if(type!=='bow')continue
      const yaw=id===3?.17:angle
      for(const side of [-1,1]){
        const at=(x,y,z)=>along(point,yaw,side*r*x,r*y,r*z)
        add(at(.063,.018,.046),at(.366,.084,.044),.152*r,.252*r,'bow')
        const bottom=r<1.05?.683:1
        const loop=at(.294,-.401*bottom,.198)
        add(point,loop,.115*r,.153*r,'bow')
        add(loop,at(side<0?.265:.46,(side<0?-.713:-1.012)*bottom,0),.155*r,.181*r,'bow')
      }
    }
  }
  return {gather,steer,guard}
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
  // 97 号从套筒下缘出线，再从第二节转向下一盏，避免铜线在收紧时斜切木梢。
  exit(97,1,.015884,-.01153,-.00384)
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

// 从红球脚杈上方滑向相邻的灯座。前半段先转向，后半段靠喙的一端仍沿着原弧走。
const strandArc=[
  [36.611,0,0,0],[36.644,-.067,.186,0],[36.667,.012,.24,-.076],
  [36.696,.266,.168,-.27],[36.717,.17,-.189,-.151],
  [36.737,.199,-.387,-.083],[36.752,.167,-.371,-.103],
  [36.77,.077,-.113,-.142],[36.782,.077,-.107,-.265],
  [36.796,0,.158,-.153],[36.816,0,0,0]]
const trailingArc=[
  [36.625,0,0,0],[36.69,0,-.065,-.048],[36.71,.048,-.031,-.041],
  [36.74,.065,-.018,.028],[36.76,.017,-.041,-.037],[36.78,0,0,0]]

// 这三只夹套一侧紧挨枝杈，活动端须沿另一侧滑出。起落按灯距计，偏移从夹口起算。
// entry、exit 是第一节的入线和出线方向，lift 托起转弯中点，bend 让余线平滑弯回喙尖。
const passages={
  80:{begin:-.107,caught:-.023,from:-.025,to:.1,loose:.083,finish:.153,stop:6,
    entry:v(-.0453,-.0121,.0286),exit:v(-.0021,-.0305,.0274),
    lift:v(-.0053,.0002,-.0067),bend:v(-.0018,-.02,.0019)},
  234:{begin:-.099,caught:-.021,from:-.048,to:.072,loose:.066,finish:.216,stop:5,
    entry:v(.0173,-.0342,.003),exit:v(.0416,-.0037,-.0557),
    lift:v(-.0304,-.003,.0042),bend:v(.0024,-.0284,-.0434)},
  288:{begin:-.132,caught:-.056,from:-.059,to:.013,loose:.054,finish:.124,stop:6,
    entry:v(.0391,-.011,.0348),exit:v(-.0007,.0517,.0419),
    lift:v(-.0109,-.0078,.009),bend:v(.0168,-.0115,.0516)},
}

// 一端绕在木轴上，中间托住已安装的灯座，另一端随喙尖移动。
// 拆成两个小管面，已经挂好的部分继续用整树的静态铜线。
export function copperLead(g,plan,route) {
  const rings=6,radius=.00335
  const foot=plan.ascent.curves[0].getPoints(66)
  const feed=foot.map(p=>p.clone()),tail=Array.from({length:50},()=>v())
  // 树根雪钉承住引线，另一个黄铜钉固定在树皮上，两颗钉并入现有管线批次。
  const stud=(rows,at,turn=0)=>new T.LatheGeometry(rows.map(row=>new T.Vector2(...row)),12)
    .rotateX(turn).translate(...at)
  const footPin=stud([[0,-.021],[.006,-.021],[.006,-.006],[.0062,-.004],[.004,0],[0,0]],foot[0])
  const loop=foot[33].clone()
  loop.z-=radius
  const post=stud([[0,-.041],[.009,-.041],[.009,-.022],[.014,-.019],[.014,-.014],
    [.006,-.012],[.006,-.005],[.009,-.004],[.009,-.001],[.006,0],[0,0]],loop,Math.PI*.5)
  const pins=[footPin,post]
  const run=(feed.length+tail.length+1)*rings
  const count=run+pins.reduce((n,g)=>n+g.attributes.position.count,0)
  const size=count*3
  const position=new T.BufferAttribute(new Float32Array(size),3).setUsage(T.DynamicDrawUsage)
  const normal=new T.BufferAttribute(new Float32Array(size),3).setUsage(T.DynamicDrawUsage)
  const uv=new T.BufferAttribute(new Uint8Array(count*2),2)
  const geo=new T.BufferGeometry()
  geo.setAttribute('uv',uv)
  geo.setAttribute('position',position)
  geo.setAttribute('normal',normal)
  const index=[],section=[]
  let offset=run
  for(const pin of pins){
    position.array.set(pin.attributes.position.array,offset*3)
    normal.array.set(pin.attributes.normal.array,offset*3)
    for(const i of pin.index.array)index.push(i+offset)
    for(let i=0;i<pin.attributes.position.count;i++)uv.setX(offset++,1)
  }
  const fixedCount=index.length+(feed.length-1)*rings*6
  for(let k=0;k<rings;k++)section.push([Math.cos(TAU*k/rings),Math.sin(TAU*k/rings)])
  for(let i=1;i<=feed.length+tail.length;i++) {
    if(i===feed.length||i===feed.length+2)continue
    for(let k=0;k<rings;k++){
      const j=(i-1)*rings,a=j+k,b=j+(k+1)%rings
      index.push(a,b,a+rings,b,b+rings,a+rings)
    }
  }
  geo.setIndex(index)
  const unwinding={value:1}
  const strand=mesh(g,geo,shader(worldVertex,common+/* glsl */`
    varying vec3 n;
    varying vec2 st;
    uniform float unwinding;
    void main(){
      float a=sat(dot(normalize(n),moon));
      vec3 copper=mix(vec3(.029,.014,.006),vec3(.389,.163,.052),unwinding);
      vec3 alloy=mix(copper,vec3(.46,.244,.078),st.x);
      gl_FragColor=vec4(alloy*(.51+2.1*a),1.);
    }
  `,{unwinding}))
  strand.frustumCulled=false
  // 沿弧段平行移动截面。刚碰到灯座时，相邻两个环可能暂时重合。
  const axis=v(),x=v(),y=v(),n=v(),forward=v(),back=v()
  function tube(points,offset,start=0,stop=points.length-1){
    axis.copy(up)
    x.set(1,0,0)
    for(let i=start;i<=stop;i++){
      const p=points[i]
      forward.subVectors(i<stop?points[i+1]:p,p).normalize()
      back.subVectors(p,i>start?points[i-1]:p).normalize()
      n.addVectors(forward,back)
      if(n.lengthSq()>1e-12)axis.copy(n).normalize()
      if(Math.abs(x.dot(axis))>.999)x.set(0,1,0)
      if(Math.abs(x.dot(axis))>.999)x.set(0,0,1)
      y.crossVectors(axis,x).normalize()
      x.crossVectors(y,axis)
      for(let k=0;k<rings;k++) {
        const j=(offset+i)*rings+k,[c,s]=section[k]
        n.copy(x).multiplyScalar(c).addScaledVector(y,s)
        normal.setXYZ(j,n.x,n.y,n.z)
        n.multiplyScalar(radius).add(p)
        position.setXYZ(j,n.x,n.y,n.z)
      }
    }
  }

  const restLine=Array.from({length:Math.max(feed.length,tail.length)},()=>v())
  const touch=[],mid=v(),guideDelta=v()
  function deflect(points,start,end,elastic,extra=[]){
    let moved=false
    for(let i=start;i<=end;i++)restLine[i].copy(points[i])
    function contact(i){
      touch[i]=route.guide.gather(points[i-1],points[i],.109)
      for(const o of extra){
        if(o.bounds.distanceToPoint(points[i])<.339)touch[i].push(o)
      }
    }
    for(let i=start+1;i<=end;i++)contact(i)
    // 移动中的线先整段偏转，再逐个小段求接触点，避免从绒结中央硬切过去。
    const density=(end-start)/Math.max(.12,points[start].distanceTo(points[end]))
    for(let k=0;k<3;k++){
      let changed=0
      for(let i=start+1;i<=end;i++)if(touch[i].length){
        changed+=route.guide.steer(points[i-1],points[i],touch[i],i>start+1,i<end||elastic,true,(d,f,r)=>{
          const anchor=i-1+f,spread=Math.max(4,density*(.14+1.81*r))
          const lo=Math.max(start+1,Math.ceil(anchor-spread)),hi=Math.min(end-1,anchor+spread)
          for(let j=lo;j<=hi;j++) {
            const ease=1-smooth(0,spread,Math.abs(j-anchor))
            points[j].addScaledVector(d,ease)
          }
        })
      }
      if(!changed)break
      moved=true
    }
    if(moved){
      for(let i=start+1;i<=end;i++)contact(i)
    }
    for(let pass=0;pass<22;pass++){
      if(pass===13)for(let i=start+1;i<=end;i++){
        contact(i)
        touch[i].sort((a,b)=>(a.kind==='wood')-(b.kind==='wood'))
      }
      if(pass&&pass<9){
        for(let k=start+1;k<end;k++){
          mid.addVectors(points[k+1],points[k-1]).sub(restLine[k+1]).sub(restLine[k-1])
          mid.multiplyScalar(.5).add(restLine[k])
          points[k].lerp(mid,.438)
        }
      }
      let adjusted=0
      for(let i=start+1;i<=end;i++) {
        if(!touch[i].length)continue
        adjusted+=route.guide.steer(points[i-1],points[i],touch[i],i>start+1,i<end||elastic,true)
      }
      if(!adjusted&&(!pass||pass>=9))break
    }
  }
  const {uncover,grasp,first,last,rest}=threadBeat
  const target=v(),guide=v()
  let fixed=false
  function update(t,work,edge){
    const done=t<5||t>=rest
    strand.visible=done||t>=uncover&&!!work?.reel
    if(!strand.visible||done&&fixed)return
    fixed=done
    if(done) {
      for(let i=0;i<feed.length;i++)feed[i].copy(foot[i])
    }else{
      const {center,slot,yaw,tip,scale}=work.reel
      route.guide.guard(work.reel.rails)
      target.copy(t<grasp?tip:work.bird)
      const place=smooth(grasp+.161,first,t),settle=smooth(40.016,40.032,t)
      const tuck=smooth(39.312,40.006,t)
      const lamp=foot.at(-1)
      // 从线筒正切放线。木轴沉入雪中后，留下通往第一盏灯的引线。
      guide.copy(target).lerp(lamp,place).lerp(foot[24],tuck).sub(center)
      const r=.144*scale,front=guide.x*Math.sin(yaw)+guide.z*Math.cos(yaw)
      const a=Math.atan2(front,guide.y)+Math.acos(Math.min(1,r/Math.hypot(front,guide.y)))
      const lip=along(center,yaw,slot,r*Math.cos(a),r*Math.sin(a))
      const elbow=feed.at(-1).lerpVectors(lip,target,.55).lerp(lamp,place)
      const loose=.081*lip.distanceTo(elbow)
      const lateral=(elbow.x-lip.x)*Math.cos(yaw)-(elbow.z-lip.z)*Math.sin(yaw)
      for(let i=0;i<feed.length-1;i++){
        const p=feed[i],q=i/(feed.length-1)
        p.lerpVectors(lip,elbow,q)
        const lead=(1-smooth(.183,.333,p.distanceTo(lip)))*(1-smooth(.64,.979,q))
        p.x-=Math.cos(yaw)*lateral*q*lead
        p.z+=Math.sin(yaw)*lateral*q*lead
        p.y-=loose*Math.sin(Math.PI*q)**2
        if(tuck){
          p.lerp(foot[i],tuck)
          p.addScaledVector(guideDelta.subVectors(lip,foot[0]),tuck*(1-settle)*(1-smooth(0,.592,q)))
          // 在端盘外缘以上才转向树心，木盘下沉时线头留在树根接线处。
          const dx=p.x-center.x,dz=p.z-center.z
          const axial=dx*Math.cos(yaw)-dz*Math.sin(yaw)-slot
          const radial=Math.hypot(p.y-center.y,dx*Math.sin(yaw)+dz*Math.cos(yaw))
          const wall=1-smooth(.198,.278,radial)
          p.x-=axial*Math.cos(yaw)*wall
          p.z+=axial*Math.sin(yaw)*wall
        }
      }

      deflect(feed,0,feed.length-1,t<first-.031)
      // 已挂管段和喙尖之间再补最后一小截，避免出线量跳过一个整段。
      if(t<first){
        tail[0].copy(elbow)
        tail[1].copy(elbow)
      }else{
        tail[0].copy(route.wire[edge])
        route.path.getPointAt(work.wire,tail[1])
      }
      const start=tail[1]
      if(t>last){
        // 松开后线头还有一小段随飞的惯性，先离喙，再下垂收紧至顶端灯座。
        const settle=smooth(last,rest,t)
        target.lerp(work.reel.release,smooth(last+.073,last+.187,t)).lerp(start,settle)
        target.y-=.147*Math.sin(Math.PI*settle)
      }
      const length=start.distanceTo(target),angle=work.robinYaw
      const tighten=smooth(.038,.31,length)
      const dip=tighten*Math.min(.328,.158*length)*(.94+.06*Math.cos(10.7*t))
      const pull=tighten*Math.min(.127,.126*length)
      // 红球上方抬线，绕过脚蹬后压低穿过两层短杈；到梢头，绕开冰晶再越过树冠。
      const scarlet=hold(36.381,36.563,36.616,36.747,t)
      const pulley=hold(37.374,37.49,37.55,37.631,t)
      const lower=hold(37.552,37.69,37.747,37.876,t)
      const ribbon=hold(37.631,37.684,37.714,37.779,t)
      const crown=hold(39.387,39.488,39.561,39.677,t)
      const height=.259*hold(35.247,35.325,35.576,35.774,t)-.474*hold(35.709,35.857,36.334,36.509,t)
        +.312*scarlet+.079*hold(36.664,36.731,36.769,36.885,t)-.495*hold(36.926,37.169,37.307,37.471,t)
        -.239*pulley-.343*lower-.121*hold(37.636,37.655,37.748,37.815,t)+.215*ribbon
        +.266*hold(37.77,37.894,38.09,38.367,t)-.121*hold(38.434,38.504,38.593,38.662,t)
        +.269*hold(38.813,39.093,39.59,39.798,t)+.183*hold(39.292,39.36,39.472,39.638,t)
        +.55*crown+.096*hold(39.66,39.747,39.773,39.8,t)
      const sway=.273*hold(36.471,36.552,36.607,36.652,t)-.197*hold(36.653,36.688,36.719,36.747,t)
        +.334*pulley+.367*lower+.247*ribbon-.455*hold(38.401,38.505,38.533,38.612,t)
        -.196*hold(38.505,38.575,38.61,38.691,t)-.066*crown
      const sweeping=t>36.611&&t<36.816
      const swing=sweeping&&path(t,...strandArc)
      const twist=sweeping&&path(t,...trailingArc)
      // 铜线从两片针扇之间穿过。先向右下方让出红球支杈，待末端退过脚蹬再回到原弧。
      if(sweeping){
        const dip=hold(36.668,36.684,36.695,36.709,t)
        swing.x+=.056*dip
        swing.y-=.036*dip
      }
      for(let i=2;i<tail.length;i++){
        const p=tail[i],q=(i-1)/(tail.length-2),bow=Math.sin(Math.PI*q)
        p.lerpVectors(start,target,q)
        p.y+=(height-dip)*bow
        p.x+=sway*bow*Math.sin(angle)
        p.z+=sway*bow*Math.cos(angle)
        p.x+=pull*bow*q*Math.sin(angle)
        p.z+=pull*bow*q*Math.cos(angle)
        if(sweeping)p.addScaledVector(swing,bow).addScaledVector(twist,Math.sin(TAU*q))
      }
      const end=tail.length-1
      const pass=smooth(grasp-.059,grasp,t)*(1-smooth(last,last+.047,t))
      if(pass&&work.gripAxis){
        // 末段从喙尖切线顺接。落在两个截面之间的控制点取线性插值，跨过整节时不跳线。
        const knots=Math.min(end-1,Math.max(3,.123*(end-1)/length))
        const anchor=end-knots,lo=Math.floor(anchor)
        const free=mid.lerpVectors(tail[lo],tail[lo+1],anchor-lo)
        const turn=Math.min(.063,.52*free.distanceTo(target))
        for(let i=1;i<knots;i++){
          const k=i/knots
          guideDelta.lerpVectors(target,free,k*k).addScaledVector(work.gripAxis,2*k*(1-k)*turn)
          tail[end-i].lerp(guideDelta,pass)
        }
      }
      const crystal=work.ice,tipA=crystal.clone(),tipB=crystal.clone()
      tipA.y-=.102
      tipB.y+=.338
      const extra=[
        {a:work.red,b:work.red,r:.105,tip:.105},
        {a:tipA,b:tipB,r:.125,tip:.036},
        {a:tipA,b:crystal.clone().addScaledVector(up,-.359),r:.128,tip:.023},
      ]
      const {shoulder,brow}=work.reel
      if(shoulder)extra.push({a:shoulder,b:brow,r:.224,tip:.205})
      for(const o of extra)o.bounds=new T.Box3().setFromPoints([o.a,o.b]).expandByScalar(Math.max(o.r,o.tip)+.005)
      if(length>.465)deflect(tail,1,end,false,extra)
      // 夹线套紧靠木梢时，线头先沿套筒的实际出口滑出，再随喙尖向外。
      const station=work.wire*(plan.lights.length-1),join=Math.round(station)
      const turn=passages[join]
      if(turn){
        const {begin,caught,from,to,loose,finish,stop,entry,exit,lift,bend}=turn
        const phase=station-join,press=hold(begin,caught,loose,finish,phase)
        if(press){
          const u=smooth(from,to,phase)
          guide.lerpVectors(entry,exit,u).addScaledVector(lift,4*u*(1-u)).add(start)
          for(let i=2;i<=stop;i++){
            const f=(i-2)/(stop-1)
            guideDelta.lerpVectors(guide,tail[stop+1],f).addScaledVector(bend,4*f*(1-f))
            tail[i].lerp(guideDelta,press)
          }
        }
      }
      if(join===97||join===141){
        const a=route.wire[join*seats],out=route.wire[join*seats+1]
        if(join===141&&edge===join*seats-1){
          // 这根横套两侧紧贴分叉。进线先走到夹套中心，再沿另一侧的出口滑走。
          tail[2].lerpVectors(a,out,.036)
          for(let i=3;i<6;i++)tail[i].lerpVectors(out,tail[6],(i-3)/3)
        }else{
          const weight=1-smooth(.006,.042,start.distanceTo(a))
          guide.subVectors(out,a).setLength(.043).add(start)
          for(let i=2;i<6;i++){
            guideDelta.lerpVectors(guide,tail[6],(i-2)*.25)
            tail[i].lerp(guideDelta,weight)
          }
        }
      }
      tube(tail,feed.length,0,1)
      tube(tail,feed.length+1,1)
    }
    unwinding.value=done?0:1-smooth(last,rest,t)
    tube(feed,0)
    geo.setDrawRange(0,done?fixedCount:index.length)
    position.needsUpdate=normal.needsUpdate=true
  }
  return {strand,feed,tail,update}
}
