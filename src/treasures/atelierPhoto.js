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
          x+=m.width+gap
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
        if(row.length&&width+metric.width>808){
          // 后半行有停顿时，先从停顿处分开。行首不单放句号，行尾不单放开引号。
          let cut=row.length
          if(cut>1&&(/[，、。！？；：）》」”]/u.test(char)||/[（《「“]/u.test(row.at(-1).char)))cut--
          for(let i=cut;i>=row.length*.44;i--){
            if(/[\s，、。！？；：]/u.test(row[i-1].char)){cut=i;break}
          }
          const carry=row.splice(cut)
          finish()
          row=carry
          for(const mark of row)width+=mark.metric.width+gap
        }
        row.push({char,metric})
        width+=metric.width+gap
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
  const font=size=>size+'px KaiTi, STKaiti, SnowSerif, "Noto Serif SC", SimSun, "Microsoft YaHei", "SimSun-ExtB", serif'
  const layout=photoLayout(settings.captions.photo,(char,size)=>{
    ctx.font=font(size)
    return ctx.measureText(char)
  })
  if(layout){
    const {rows,size,width,height,step,scale}=layout
    ctx.save()
    ctx.translate(512,Math.min(558,668-height*scale*.5))
    ctx.rotate(-.046)
    ctx.transform(scale,0,-.064*scale,scale,0,0)
    ctx.fillStyle=ctx.strokeStyle='#502f22'
    ctx.lineWidth=size*.015
    ctx.lineJoin='round'
    ctx.font=font(size)
    for(const [j,row] of rows.entries()){
      const base=(j-(rows.length-1)*.5)*step
      for(const [i,{char,x}] of row.entries()){
        const y=base+size*.037*Math.sin(i*1.7+j)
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
  return {pivot,pick,corner,page,set}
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
  const keeper=clip(rear.pivot,ctx.mats)
  clipper.name='出片夹'
  keeper.name='旧片夹'
  keeper.position.set(.179,.006,0)
  const rail=cylinder(slot,ctx.mats.bronze,.007,1,.226,-.022,0,'z',13)
  const peg=cylinder(slot,ctx.mats.gold,.009,1)
  const axle=cylinder(slot,ctx.mats.bronze,.006,1,.241,-.052,0,'x',15)
  const hinge=cylinder(slot,ctx.mats.bronze,.008,1,.232,-.092,0,'z',16)
  const crossbar=cylinder(slot,ctx.mats.gold,.008,1,.232,-.092,0,'x',14)
  const socket=cylinder(slot,ctx.mats.gold,.009,1,.232,-.092,0,'y',15)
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
    const turning=action==='flip'?mix(1-flip,flip,smooth(.02,.65,t)):
      action==='previous'&&state.turnBack?1-smooth(0,.38,t):flip
    const change=action==='previous'?smooth(0,.72,t):1
    const crossed=change<.5
    const old=!!state.older!==crossed?1:0
    const current=exposing?draft:(archive[old]??archive[0])
    const stored=state.filedOlder&&t<.528?1:0
    const behind=exposing?archive[stored]:archive[1-old]
    const swap=Math.sin(change*Math.PI)
    const travel=exposing?.111*smooth(.66,.908,t)+.889*smooth(1.034,1.889,t):1
    const extend=travel*ready
    const exit=exposing?smooth(1.866,2.225,t)*ready:ready
    const recoil=exposing&&t>2.22?.047*Math.sin((t-2.22)*21)*Math.exp(-(t-2.22)*5):0
    const lean=mix(-Math.PI*.5,-.157,exit)+recoil
    front.set(current,exposing?smooth(2.08,4.8,t):1,extend,.066*(1-exit),turning*Math.PI,0)
    front.pivot.rotation.x=lean
    // 由纸张在出片方向上的实际投影决定底边位置。滑夹接住下沿后再抬起，
    // 竖起时远端始终在压辊外；翻面时滑轨额外让出半张纸宽。
    const reach=paperHeight*extend*(-Math.sin(lean-recoil)-Math.sin(.157)*exit)
    front.pivot.position.set((.166+swap*.301)*exit,.017*exit,
      .008+.222*exit+reach+.273*Math.sin(turning*Math.PI))
    const storage=exposing?smooth(0,.58,t):1
    const file=exposing?storage*(1-smooth(2.228,2.775,t)):0
    const turn=exposing&&state.filedBack?Math.PI*(1-storage):0
    rear.set(behind,1,ready,0,turn,storage)
    rear.pivot.position.set(.166+(.089-swap*.263)*storage+.46*file,.017+.014*storage,
      .23-.079*storage+.02*file+.267*Math.sin(turn))
    rear.pivot.rotation.x=mix(-.157,-.216,storage)
    rear.pivot.rotation.y=-.122*file
    keeper.rotation.y=turn
    keeper.position.set(.179,.006,0).applyQuaternion(keeper.quaternion)
    const grasp=exposing?smooth(1.684,1.951,t):ready
    clipper.visible=rail.visible=peg.visible=axle.visible=grasp>.005&&!!current
    clipper.rotation.set(lean,turning*Math.PI,0)
    clipper.position.set(.207,0,0).applyQuaternion(clipper.quaternion).add(front.pivot.position)
    clipper.position.y-=.033*(1-grasp)
    const x=clipper.position.x,z=clipper.position.z,y=clipper.position.y
    const bottom=-.078
    rail.position.set(.214,bottom,z*.5)
    rail.scale.y=Math.max(.001,z)
    peg.position.set(x,(bottom+y)*.5,z)
    peg.scale.y=y-bottom
    axle.position.set((.214+x)*.5,bottom,z)
    axle.scale.y=Math.max(.001,Math.abs(x-.214))
    hinge.visible=crossbar.visible=socket.visible=rear.pivot.visible
    if(rear.pivot.visible){
      const point=keeper.position.clone().applyEuler(rear.pivot.rotation).add(rear.pivot.position)
      const base=-.045
      hinge.position.set(.286,base,.5*point.z)
      hinge.scale.y=Math.max(.001,Math.abs(point.z))
      crossbar.position.set((.286+point.x)/2,base,point.z)
      crossbar.scale.y=Math.max(.001,Math.abs(point.x-.286))
      socket.position.set(point.x,(point.y+base)/2,point.z)
      socket.scale.y=Math.max(.001,point.y-base)
    }
  }
  function dispose(){
    for(const image of archive)image.dispose()
    draft?.dispose()
    back?.dispose()
  }
  return {targets,enabled,update,onAction,capture,dispose,get count(){return archive.length}}
}

