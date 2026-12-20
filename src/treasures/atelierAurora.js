import * as T from 'three'
import { clamp, group, mesh, mix, sequence, shader, smooth, surface, TAU, v } from '../shared.js'
import { joinParts } from '../craft.js'
import { reflection, worldVertex } from '../materials.js'
import { ellipsoid, finishMat, halo, line, pulse, range } from './atelier.js'

function embossed(parent,width,depth,seed) {
  const rnd=sequence(seed+11)
  const stars=group(parent)
  const foil=shader(worldVertex,reflection+/* glsl */`
    uniform float sweep,amount;
    void main(){
      float glow=exp(-sq((sweep-local.x)*7.));
      float point=.43+.26*sin(local.x*193.+uTime*1.44*(1.-uStill));
      vec3 C=mix(vec3(.167,.317,.46),vec3(1.,.674,.25),glow);
      gl_FragColor=vec4(C*(.29+glow+point)*amount,1.);
    }
  `,{sweep:{value:-1},amount:{value:0}})
  for(let i=0;i<73;i++){
    const x=rnd(-.462,.462)*width
    const y=rnd(-.369,.425)*depth
    const size=rnd(.0014,.0051)
    if(Math.abs(x)<.219&&y>.023&&y<.26&&i%3)continue
    const star=mesh(stars,new T.OctahedronGeometry(size),foil,v(x,y,.004))
    star.scale.set(.71,1.42,.34)
    if(i%7===0){
      const point=mesh(stars,star.geometry,foil,star.position)
      point.scale.set(1.69,.41,.33)
    }
  }
  joinParts(stars)
  return (frame,sea)=>{
    const {show,close,action,elapsed}=frame
    const light=smooth(1.85,2.913,show)
    stars.visible=light>.014&&close<.53
    foil.uniforms.amount.value=(.19*light+.53*pulse(show,2.057,2.483,2.899,3.63))*
      (1-smooth(.143,.53,close))
    const t=action==='beacon'?smooth(.337,1.804,elapsed):
      sea.t>0?smooth(4.624,5.74,sea.t):light
    foil.uniforms.sweep.value=mix(-.634,.593,t)
  }
}

function arc(parent,width,depth,layer) {
  const phase={value:0},power={value:0}
  const veil=shader(worldVertex.replace('p=(modelMatrix',`
      float t=uTime*(1.-uStill);
      pt.y+=.014*sin(uv.x*10.+t*.72)+.009*cos(uv.x*16.-t*.89);
      pt.z+=.009*sin(uv.x*6.+t*.79);
      p=(modelMatrix`).replace('void main()','uniform float uTime,uStill; void main()'),
    reflection+/* glsl */`
      uniform float phase,power,layer;
      void main(){
        float s=st.x;
        float y=1.-st.y;
        float bend=.047*sin(s*12.74+phase*.61)+.019*sin(s*17.-phase*.57);
        float q=s+bend*.497+layer*.338;
        float ray=noise2(vec2(q*156.,phase*.43));
        float silk=sin(q*702.+ray*7.)*.5+.5;
        float arc=sin(q*17.+phase*.31)*.5+.5;
        float fade=smoothstep(0.,.15,s)*smoothstep(0.,.126,1.-s);
        float low=.08+.032*ray;
        float base=exp(-sq((y-low)*9.))*.72;
        float high=smoothstep(.014,low+.085,y)*(1.-smoothstep(.13,.65+.31*ray,y));
        float weight=base+high*(.41+.72*ray+.16*silk);
        vec3 aqua=mix(vec3(.045,.62,.61),vec3(.172,.96,.54),arc);
        vec3 mist=mix(vec3(.172,.38,.96),vec3(.384,.317,.88),arc);
        vec3 c=mix(aqua,mist,smoothstep(.058,.879,y+layer*.31));
        c*=weight*power*fade*(.31+.34*arc+.21*ray);
        gl_FragColor=vec4(c,1.);
      }
    `,{phase,power,layer:{value:layer}},{
      side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    })
  const wave=mesh(parent,surface(103,14,(s,t)=>{
    const u=(s-.5)*2
    const y=-.044+.03*layer+.11*u*u+.041*Math.sin(s*8.71+layer*1.57)
    return v(.468*width*u,(y+(.317+.062*layer)*t)*depth,.019+.034*(1-u*u)+layer*.019)
  }),veil)
  wave.renderOrder=3+layer
  return (f,glow)=>{
    wave.visible=glow>.004
    phase.value=f.reduced?0:f.time
    power.value=glow*(layer?.74:1)
  }
}

function constellation(parent,depth,m) {
  const k=Math.min(1,depth/.78)
  const node=group(parent,v(.009,.031,.077))
  node.scale.setScalar(k)
  // 七颗点按额头、背峰、尾根、两叶尾鳍和下颌闭合。曲线仍沿投影盖板的局部平面。
  const pins=[[.169,.113],[.088,.182],[-.033,.197],[-.149,.105],
    [-.221,.176],[-.198,.032],[.061,.029]].map(([x,y])=>v(x,y,0))
  const paths=[
    [[.166,.136],[.137,.168]],[[.018,.169],[-.012,.189]],
    [[-.03,.149],[-.079,.13],[-.121,.109]],
    [[-.176,.149],[-.203,.171]],
    [[-.199,.125],[-.191,.096],[-.198,.064]],
    [[-.169,.062],[-.146,.084],[-.067,.058],[-.013,.034],[.017,-.009],[.047,.029]],
    [[.105,.038],[.152,.069]],
  ]
  const silver=finishMat('#bfeeff',.23,.188)
  silver.uniforms.emit.value=1.37
  const pieces=pins.map((p,i)=>{
    const q=pins[(i+1)%pins.length]
    const curve=line(node,silver,[p,...paths[i].map(k=>v(k[0],k[1],0)),q],.00142,36,false,5)
    const point=group(node,p)
    for(let j=0;j<2;j++){
      const spark=mesh(point,new T.OctahedronGeometry(.012),m.shine)
      spark.scale.set(.258,j?.72:1.07,.25)
      spark.rotation.z=j*Math.PI*.5
    }
    ellipsoid(point,m.shine,0,0,0,.005,.005,.004,12)
    joinParts(point)
    const light=halo(node,p.clone().add(v(0,0,.003)),.053,'#bdeaff')
    return {curve,point,light}
  })
  const eye=ellipsoid(node,silver,.12,.11,.001,.005,.005,.003)
  const mouth=line(node,silver,[v(.167,.095,0),v(.148,.086,0),v(.126,.088,0)],.001,14)
  return {
    pins:pieces.map(o=>o.point),
    update(progress){
      for(const [i,{point,curve,light}] of pieces.entries()){
        const glow=smooth(i+.125,i+.76,progress)
        const along=smooth(i+.71,i+1.522,progress)
        point.visible=glow>.009
        point.scale.setScalar(Math.max(.001,glow))
        curve.geometry.setDrawRange(0,Math.floor(36*along)*30)
        light(glow*.677)
      }
      eye.visible=mouth.visible=progress>7.184
    },
  }
}

function trail(root,whale,pins,m) {
  const sparks=new T.InstancedMesh(new T.OctahedronGeometry(1),m.shine,28)
  sparks.frustumCulled=false
  root.add(sparks)
  const piece=new T.Object3D()
  const a=v(),b=v()
  return (frame,k)=>{
    let count=0
    if(!frame.reduced&&frame.action==='moon'&&frame.elapsed>4&&k>0&&k<7.03&&frame.close===0){
      for(let i=0;i<7;i++){
        const t=k-i
        if(t<0||t>1.092)continue
        root.worldToLocal(whale.stars[i].getWorldPosition(a))
        root.worldToLocal(pins[i].getWorldPosition(b))
        for(let j=0;j<4;j++){
          const f=clamp(t-.087*j)
          if(f<=0||f>=1)continue
          piece.position.lerpVectors(a,b,f)
          piece.position.y+=Math.sin(Math.PI*f)*.051
          const w=(.0065-.0011*j)*Math.sin(Math.PI*f)**.3
          piece.scale.set(w,w*1.86,w)
          piece.updateMatrix()
          sparks.setMatrixAt(count++,piece.matrix)
        }
      }
    }
    sparks.count=count
    sparks.visible=count>0
    if(count)sparks.instanceMatrix.needsUpdate=true
  }
}

export function makeAurora(ctx,m,whale,dial) {
  const {lid,root,width,depth,seed}=ctx
  const emboss=embossed(lid,width,depth,seed)
  const sky=group(lid)
  const strokes=range(2,i=>arc(sky,width,depth,i))
  const map=constellation(sky,depth,m)
  const light=trail(root,whale,map.pins,m)
  const moon=v()
  return (frame,sea,progress)=>{
    const shrink=smooth(.008,.336,frame.close)
    const visible=smooth(.028,2.5,progress)*(1-shrink)
    sky.visible=visible>.004
    if(shrink>.001&&shrink<1){
      lid.worldToLocal(dial.disc.getWorldPosition(moon))
      sky.position.copy(moon).multiplyScalar(shrink)
    }else sky.position.set(0,0,0)
    sky.scale.setScalar(1-.999*shrink)
    emboss(frame,sea)
    for(const ribbon of strokes)ribbon(frame,visible)
    map.update(progress)
    light(frame,progress)
  }
}

