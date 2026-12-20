import * as T from 'three'
import { group, mesh, mix, shader, smooth, uniforms, v } from '../shared.js'
import { settings } from '../settings.js'
import { joinParts, ring } from '../craft.js'
import { reflection, worldVertex } from '../materials.js'
import { block, cylinder, finishMat, line } from './atelier.js'

const imageSize=768, paperWidth=.533, paperHeight=.612

// 玻璃朝 +Z，拍摄机朝 -Z。两者的光心和光轴重合，方形底片上下移轴纳入树顶。
// 用本帧表演完的头部与脚点定视场，第二张跳起和落肩均不依赖上一张的骨骼位置。
function viewfinder(ctx,glass,plan) {
  const camera=new T.PerspectiveCamera(36,1,.018,171)
  camera.position.copy(glass.localToWorld(v(0,0,.071)))
  camera.lookAt(glass.getWorldDirection(v()).add(camera.position))
  camera.updateMatrixWorld()
  const bounds=new T.Box2()
  function include(point,radius=0,top=0){
    const p=point.clone().applyMatrix4(camera.matrixWorldInverse)
    const d=Math.max(.01,-p.z)
    bounds.expandByPoint(new T.Vector2((p.x-radius)/d,(p.y-radius)/d))
    bounds.expandByPoint(new T.Vector2((p.x+radius)/d,(p.y+top)/d))
  }
  include(v(0,10.03,0),.56,.09)
  for(const [id,radius,top] of [
    ['deer',.563,.69],['santa',.498,.618],['robin',.183,.226],
    ['rabbit',.257,.563],['squirrel',.265,.39],
  ]){
    const actor=ctx.cast?.actors[id]
    if(!actor&&!plan)continue
    include(actor?.head.getWorldPosition(v())??plan.heads[id],radius,top)
    include(actor?.root.getWorldPosition(v())??plan.marks[id].point,.117)
  }
  const {min,max}=bounds
  const span=Math.max(max.y-min.y,max.x-min.x)*1.068
  camera.fov=2*Math.atan(span*.5)*180/Math.PI
  camera.setViewOffset(1,1,(min.x+max.x)*.5/span,-(min.y+max.y)*.5/span,1,1)
  return camera
}

// 只在曝光时拍一张。保留这一次读取的字节，显卡上下文恢复后可直接重新上传原来的成片。
function expose(ctx,glass,plan) {
  const {scene,renderer}=ctx
  const camera=viewfinder(ctx,glass,plan)
  const sink=new T.WebGLRenderTarget(imageSize,imageSize,{
    colorSpace:T.SRGBColorSpace,samples:4,generateMipmaps:false,
  })
  const bytes=new Uint8Array(imageSize*imageSize*4)
  const previous=renderer.getRenderTarget()
  const height=uniforms.uHeight.value
  try {
    uniforms.uHeight.value=imageSize
    ctx.beforeCapture?.(camera)
    renderer.setRenderTarget(sink)
    renderer.render(scene,camera)
    renderer.readRenderTargetPixels(sink,0,0,imageSize,imageSize,bytes)
  } finally {
    renderer.setRenderTarget(previous)
    sink.dispose()
    uniforms.uHeight.value=height
    ctx.afterCapture?.()
  }
  const film=new T.DataTexture(bytes,imageSize,imageSize)
  film.colorSpace=T.SRGBColorSpace
  film.generateMipmaps=true
  film.minFilter=T.LinearMipmapLinearFilter
  film.magFilter=T.LinearFilter
  film.needsUpdate=true
  return film
}

// 手动分行时优先保留各句的完整性。单行从原字号起排，再按纸框和星纹的净空调字号。
export function photoLayout(text,measure) {
  if(!text.trim())return null
  const segmenter=Intl.Segmenter&&new Intl.Segmenter('zh',{granularity:'grapheme'})
  const parts=text.split('\n').map(line=>segmenter?
    Array.from(segmenter.segment(line),part=>part.segment):Array.from(line))
  function arrange(size){
    const rows=[],gap=size*.072,step=size*1.4
    const metrics=new Map()
    let widest=0
    for(const chars of parts){
      let row=[],width=0
      function finish(){
        let left=Infinity,right=-Infinity,x=0
        for(const mark of row){
          mark.x=x
          const m=mark.metric
          if(mark.char.trim()){
            left=Math.min(left,x-m.actualBoundingBoxLeft)
            right=Math.max(right,x+m.actualBoundingBoxRight)
          }
          x+=mark.advance+gap
        }
        // 中文句号等占满一个字格，墨迹只在左下角。按可见部分居中。
        const middle=left===Infinity?0:(left+right)*.5
        for(const mark of row)mark.x-=middle
        widest=Math.max(widest,right-left)
        rows.push(row)
        row=[]
        width=0
      }
      for(const char of chars){
        if(!metrics.has(char))metrics.set(char,measure(char,size))
        const metric=metrics.get(char)
        // 全角句读常只有左下角着墨，保留末笔后的空隙，收回右侧空白给手写字。
        const punctuation=/^[，。、：；]$/u.test(char)
        const advance=punctuation?
          Math.min(metric.width,Math.max(metric.width*.59,metric.actualBoundingBoxRight+size*.17)):metric.width
        if(row.length&&width+advance>808){
          // 后半行有停顿时，先从停顿处分开。行首不单放句号，行尾不单放开引号。
          let cut=row.length
          if(cut>1&&(/[，、。！？；：）》」”]/u.test(char)||/[（《「“]/u.test(row.at(-1).char)))cut--
          for(let i=cut;i>=row.length*.44;i--){
            if(/[\s，、。！？；：]/u.test(row[i-1].char)){cut=i;break}
          }
          const carry=row.splice(cut)
          finish()
          row=carry
          for(const mark of row)width+=mark.advance+gap
        }
        row.push({char,metric,advance})
        width+=advance+gap
      }
      finish()
    }
    return {rows,size,step,width:widest,height:(rows.length-1)*step+size}
  }
  const natural=arrange(parts.length>1?56:72).rows.length
  let lo=1,hi=97
  while(hi-lo>1){
    const mid=Math.floor((lo+hi)*.5)
    const sample=arrange(mid)
    if(sample.rows.length<=natural&&sample.width<=810&&sample.height<=514)lo=mid
    else hi=mid
  }
  const fit=arrange(lo)
  fit.scale=Math.min(1,810/fit.width,514/fit.height)
  return fit
}

function handwriting() {
  if(typeof document==='undefined')return null
  const canvas=document.createElement('canvas')
  canvas.width=1024
  canvas.height=1176
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='#f8f0d9'
  ctx.fillRect(0,0,1024,1176)
  ctx.strokeStyle='#aa8047'
  ctx.lineWidth=2
  ctx.strokeRect(44,46,936,1084)
  ctx.textBaseline='middle'
  const pen=getComputedStyle(document.documentElement).getPropertyValue('--hand')
  const font=size=>size+'px '+pen
  const layout=photoLayout(settings.captions.photo,(char,size)=>{
    ctx.font=font(size)
    return ctx.measureText(char)
  })
  if(layout){
    const {rows,size,width,height,step,scale}=layout
    ctx.save()
    ctx.translate(512,Math.min(558,668-height*scale*.5))
    ctx.rotate(-.046)
    ctx.scale(scale,scale)
    ctx.fillStyle=ctx.strokeStyle='#502f22'
    ctx.lineWidth=size*.027
    ctx.lineJoin='round'
    ctx.font=font(size)
    for(const [j,row] of rows.entries()){
      const base=(j-(rows.length-1)*.5)*step
      for(const [i,{char,x}] of row.entries()){
        const y=base+size*.019*Math.sin(i*1.7+j)
        ctx.strokeText(char,x,y)
        ctx.fillText(char,x,y)
      }
    }
    const half=Math.max(100,width*.409),y=height*.5+size*.34+15
    ctx.strokeStyle='#a67942'
    ctx.lineWidth=3
    ctx.beginPath()
    ctx.moveTo(-half,y)
    ctx.quadraticCurveTo(half*.24,y+24,half,y-9)
    ctx.stroke()
    ctx.restore()
  }
  ctx.translate(512,814)
  ctx.fillStyle='#b78f4e'
  ctx.beginPath()
  for(let i=0;i<10;i++){
    const a=i*Math.PI/5
    const r=i%2?12:33
    ctx.lineTo(Math.sin(a)*r,-Math.cos(a)*r)
  }
  ctx.fill()
  for(const s of [-1,1]){
    ctx.beginPath()
    ctx.moveTo(s*66,0)
    ctx.quadraticCurveTo(s*134,-22,s*247,4)
    ctx.stroke()
    for(let j=1;j<9;j++)for(const d of [-1,1]){
      const x=s*(64+j*19)
      ctx.beginPath()
      ctx.ellipse(x,d*9-6,4,13,-s*d*.84,0,Math.PI*2)
      ctx.fill()
    }
  }
  const texture=new T.CanvasTexture(canvas)
  texture.colorSpace=T.SRGBColorSpace
  return texture
}

// 相纸先露出未印刷的上沿，再连续显出树影、暖色和灯芯，始终使用原始线性光照。
const printFragment=reflection+/* glsl */`
  uniform sampler2D image,inscription;
  uniform float development;
  void main(){
    vec3 V=normalize(cameraPosition-p);
    vec3 N=normalize(n);
    vec3 R=reflect(-V,N);
    if(dot(V,N)<0.)N=-N;
    float pulp=noise2(st*vec2(698.,573.));
    vec3 paper=vec3(.94,.854,.703)*(.93+.092*pulp);
    vec3 light=vec3(.82,.79,.77)*(.63+.28*sat(N.y+.33));
    if(!gl_FrontFacing){
      paper=texture2D(inscription,vec2(1.-st.x,st.y)).rgb*(.94+.07*pulp);
    }else{
      vec2 photo=(st-vec2(.061,.185))/vec2(.878,.764);
      vec2 rim=min(photo,1.-photo);
      float border=smoothstep(-.002,.003,min(rim.x,rim.y));
      if(border>0.){
        float t=clamp(development+.074*(noise2(st*6.)-.5),0.,1.);
        vec3 col=textureLod(image,photo,max(.0,3.57-4.6*t)).rgb;
        float luma=dot(col,vec3(.267,.67,.063));
        vec3 first=vec3(.63,.694,.68)*(.26+.7*sqrt(luma));
        first+=vec3(-.021,.041,.042)*sat(col.g*4.);
        vec3 low=mix(paper,first,smoothstep(.01,.45,t));
        float amber=smoothstep(.1,.6,col.r-col.b);
        vec3 mid=min(col,vec3(.51))*vec3(1.13,1.06,.98)+vec3(.013,.009,.007);
        low=mix(low,mid,smoothstep(.25,.78+.12*amber,t));
        vec3 frame=mix(low,col*1.13+vec3(.011,.007,.004),smoothstep(.7,.955,t));
        paper=mix(paper,frame,border);
        light=mix(light,vec3(.99),smoothstep(.16,.92,t)*border);
      }
    }
    vec3 c=paper*light+ice*lobe(R,vec3(-.46,.78,.45),.25)*.043;
    gl_FragColor=vec4(c,1.);
  }
`

function photo(parent,back) {
  const pivot=group(parent)
  const face=group(pivot)
  const mat=shader(worldVertex,printFragment,{
    image:{value:null},inscription:{value:back},development:{value:0},
  },{side:T.DoubleSide})
  const geo=new T.PlaneGeometry(paperWidth,paperHeight,2,30)
  const page=mesh(face,geo,mat)
  page.frustumCulled=false
  const pick=group(face)
  const corner=group(face,v(.245,.269,0))
  const {position,uv}=geo.attributes
  let last=-1
  function eject(amount,bend) {
    if(amount===1&&last===1&&!bend)return
    // 纸头受重力向下卷，这里把尚未通过压辊的顶点折叠在出片口。
    for(let i=0;i<position.count;i++){
      const s=Math.min(uv.getY(i),amount)
      position.setY(i,paperHeight*(s-amount*.5))
      position.setZ(i,-bend*(amount-s)**2)
    }
    position.needsUpdate=true
    geo.computeVertexNormals()
    geo.computeBoundingSphere()
    last=bend?-1:amount
  }
  function set(texture,dev,raised,bend,turn,spread) {
    mat.uniforms.image.value=texture??null
    pivot.visible=!!texture&&raised>.001
    if(!pivot.visible)return
    mat.uniforms.development.value=dev
    face.position.y=paperHeight*raised*.5
    face.rotation.y=turn
    pivot.rotation.z=spread*-.087
    eject(raised,bend)
  }
  return {pivot,face,pick,corner,page,set}
}

function clip(parent,m) {
  const root=group(parent)
  const brass=finishMat('#dcad63',.29,.79,1)
  const rigid=group(root)
  for(const s of [-1,1]){
    const tab=block(rigid,brass,.087,.046,.006,0,.017,s*.014,.002)
    tab.rotation.x=-s*.206
    mesh(rigid,ring(.017,.0026,18),m.gold,v(0,.02,s*.02))
  }
  cylinder(rigid,brass,.012,.096,0,.004,0,'x')
  for(let j=0;j<7;j++)mesh(rigid,ring(.0126,.0016,14),m.metal,v((j-3)*.004,0,0)).rotation.y=Math.PI/2
  line(rigid,brass,[v(-.023,.027,.013),v(-.026,.056,.013),v(0,.061,.014),
    v(.026,.056,.013),v(.023,.027,.013)],.0035)
  joinParts(rigid)
  return root
}

export function makePrints(ctx,body,glass) {
  const back=handwriting()
  // 背面出片口向观察者。整个相夹和滚轮始终跟随相机的实际旋转。
  const slot=group(body,v(-.004,.106,-.175))
  slot.rotation.y=Math.PI
  const front=photo(slot,back), rear=photo(slot,back)
  const clipper=clip(slot,ctx.mats)
  const keeper=clip(slot,ctx.mats)
  clipper.name='出片夹'
  keeper.name='旧片夹'
  // 转梁两端各托一只夹子。两张相纸交换深度时整根梁随之转动，避免两支伸缩杆相互穿插。
  const rail=cylinder(slot,ctx.mats.bronze,.007,1,0,0,0,'z',16)
  const axle=cylinder(slot,ctx.mats.bronze,.007,1,0,0,0,'x',16)
  const joint=cylinder(slot,ctx.mats.gold,.011,.028)
  const beam=cylinder(slot,ctx.mats.bronze,.008,1)
  const rising=cylinder(slot,ctx.mats.gold,.008,1)
  const resting=cylinder(slot,ctx.mats.gold,.008,1)
  const axis=v(0,1,0),direction=v()
  function grip(paper,clasp,peg,grasp,reach=1) {
    clasp.visible=peg.visible=paper.pivot.visible&&reach>.001
    if(!clasp.visible)return
    clasp.quaternion.copy(paper.pivot.quaternion).multiply(paper.face.quaternion)
    const tip=paper.page.geometry.attributes.position.getZ(0)
    clasp.position.set(.207,0,tip).applyQuaternion(clasp.quaternion).add(paper.pivot.position)
    // 夹子先伸到纸头下方再接住纸，退回时松开，让压辊独自吸完余下的一小段。
    const p=clasp.position
    p.x=mix(.214,p.x,reach)
    p.y=mix(-.036,p.y,grasp)
    p.z=mix(.082,Math.max(.082,p.z),reach)
    const {x,y,z}=clasp.position
    peg.position.set(x,(y-.051)*.5,z)
    peg.scale.y=y+.051
  }
  function carriage(grasp,reach=1) {
    grip(front,clipper,rising,grasp,reach)
    grip(rear,keeper,resting,1)
    const pair=clipper.visible&&keeper.visible
    const active=clipper.visible||keeper.visible
    rail.visible=axle.visible=joint.visible=active
    beam.visible=pair
    if(!active)return
    const a=clipper.position,b=keeper.position
    const balance=pair?reach*.5:clipper.visible?1:0
    const x=mix(b.x,a.x,balance),z=mix(b.z,a.z,balance)
    rail.position.set(.214,-.079,(z-.018)*.5)
    rail.scale.y=z+.018
    axle.position.set((.214+x)*.5,-.079,z)
    axle.scale.y=Math.max(.001,Math.abs(x-.214))
    joint.position.set(x,-.065,z)
    if(!pair)return
    beam.position.set((a.x+b.x)*.5,-.051,(a.z+b.z)*.5)
    direction.set(a.x-b.x,0,a.z-b.z)
    beam.scale.y=direction.length()
    beam.quaternion.setFromUnitVectors(axis,direction.normalize())
  }
  const archive=[]
  let draft=null,draftId=-1,ever=-1
  const targets=[
    {action:'flip',node:front.pick,surface:front.page,radius:.235,label:'翻转相片'},
    {action:'previous',node:rear.corner,surface:rear.page,radius:.065,label:'切换上一张相片'},
  ]
  function capture(frame) {
    if(frame.serial===draftId||frame.serial===ever)return
    draft?.dispose()
    draft=expose(ctx,glass,frame.portrait)
    draftId=frame.serial
  }
  function onAction(action,state) {
    if(action==='flip')state.back=!state.back
    if(action==='previous'){
      state.turnBack=!!state.back
      state.older=!state.older
      state.back=false
    }
    if(action==='shutter'){
      state.filedBack=!!state.back
      state.filedOlder=!!state.older
      state.retake=archive.length>0
      state.back=false
      state.older=false
    }
  }
  function enabled(action,frame) {
    if(action==='flip')return archive.length>0
    if(action==='previous')return archive.length>1
    return true
  }
  const present=(turn,amount)=>smooth(.64,1,turn)*smooth(.31,.975,amount)
  // 沿纸页法线留足翻面余量。相纸离开压辊前，按当前纸长反推夹持点，避免纸头穿过机背。
  function place(paper,image,amount,{turn=0,spread=0,shift=0,fan=0,lift=1,curl=0,recoil=0,dev=1}) {
    const angle=-.157-.059*spread
    const lean=mix(-Math.PI*.5,angle,lift)
    const reach=paperHeight*amount*(Math.sin(angle)*lift-Math.sin(lean))
    paper.set(image,dev,amount,.066*(1-lift)*curl,Math.PI*turn,spread)
    paper.pivot.rotation.x=lean+recoil
    paper.pivot.rotation.y=-.122*fan
    // 题字转到正面后滑夹向观众送出。松纸或合盒先退回，再把短边交给压辊。
    const reading=present(turn,amount)
    paper.pivot.position.set((.166+.089*spread+shift)*lift+.049*reading,
      (.017+.014*spread)*lift+.104*reading,
      .008+(.222-.079*spread)*lift+reach+.273*Math.sin(Math.PI*turn)+.02*fan+.34*reading)
  }
  function update(frame) {
    const {action,elapsed:t,state,serial,close,show}=frame
    const shooting=action==='shutter'
    if(show<0)state.back=state.older=false
    if(shooting&&t>=4.8&&draft&&draftId===serial){
      archive.unshift(draft)
      ever=draftId
      draft=null
      if(archive.length>2)archive.pop().dispose()
    }
    if(draft&&(!shooting||close>=.35)){
      draft.dispose()
      draft=null
      draftId=-1
    }
    const exposing=shooting&&serial!==ever
    const ready=smooth(4.16,5.32,show)*(1-smooth(.03,.35,close))
    const flip=state.back?1:0

    if(exposing){
      // 重拍前把最近一张送到右边，把更早的那张沿原出片口收回。新片接用空出的夹子。
      const storage=smooth(.337,.579,t)
      const file=smooth(0,.538,t)*(1-smooth(2.312,2.825,t))
      const older=!!state.filedOlder&&archive.length>1
      const turn=state.filedBack?1-smooth(0,.358,t):0
      const aside=.069*present(turn,ready)
      place(rear,archive[0],ready,{
        turn:older?0:turn,spread:older?1:storage,shift:.46*file+(older?aside:0),fan:file*(older?1:storage),
      })
      if(t<.6){
        place(front,archive[1],ready*(1-smooth(.461,.591,t)),{
          turn:older?turn:0,spread:older?0:1-smooth(.306,.404,t),
          shift:-.274*smooth(0,.316,t)+(older?0:aside),
          lift:1-smooth(.346,.488,t),curl:smooth(.49,.578,t),
        })
        carriage(1-smooth(.449,.486,t),1-smooth(.486,.582,t))
      }else{
        const travel=.111*smooth(.66,.908,t)+.889*smooth(1.034,1.889,t)
        place(front,draft,ready*travel,{
          lift:smooth(1.866,2.225,t),curl:1-smooth(1.47,1.839,t),dev:smooth(2.08,4.8,t),
          recoil:t>2.22?.047*Math.sin((t-2.22)*21)*Math.exp(-(t-2.22)*5):0,
        })
        carriage(smooth(1.706,1.906,t),smooth(1.273,1.697,t))
      }
    }else{
      // 先横向分开两页，再交换前后深度。纸页合拢后才交换拾取和贴图，成片全程跟着夹子。
      const changing=action==='previous'&&t<.72
      const turn=action==='flip'?mix(1-flip,flip,smooth(.02,.65,t)):
        changing&&state.turnBack?1-smooth(0,.353,t):flip
      const open=changing?smooth(0,.314,t)*(1-smooth(.406,.72,t)):0
      const pass=changing?smooth(.275,.445,t):0
      const old=!!state.older!==changing?1:0
      place(front,archive[old]??archive[0],ready,{turn,spread:pass,shift:(-.33-.089*pass)*open})
      place(rear,archive[1-old],ready,{spread:1-pass,shift:(.18+.089*pass)*open+.069*present(turn,ready)})
      carriage(1)
    }
  }
  function dispose(){
    for(const image of archive)image.dispose()
    draft?.dispose()
    back?.dispose()
  }
  return {targets,enabled,update,onAction,capture,dispose,get count(){return archive.length}}
}

