import * as T from 'three'
import { v } from '../shared.js'

// 六个礼物共用一张局部灯位图。归属权在灯位，不随单件礼物或相纸的销毁而转移。
const field={depth:null,projection:new T.Matrix4(),texel:0}
export const localLight={smallStage:{value:field}}

export const localContact=/* glsl */`
  struct Miniature {
    highp sampler2DShadow depth;
    mat4 projection;
    float texel;
  };
  uniform Miniature smallStage;

  float readSmall(vec3 q,vec2 grad,vec2 d){
    return texture(smallStage.depth,q+vec3(d,dot(d,grad)));
  }
  float localShade(vec3 position3,vec3 face){
    float pixel=smallStage.texel;
    if(pixel<=0.)return 1.;
    vec3 ndc=(smallStage.projection*vec4(position3,1.)).xyz;
    float edge=max(abs(ndc.x),max(abs(ndc.y),abs(ndc.z)));
    if(edge>=.996)return 1.;
    vec3 q=ndc*.5+.5;
    vec3 n=normalize(mat3(smallStage.projection)*face);
    // 对倾斜表面，在相邻采样点按切平面修正接收深度。斜面的齿条和鞋底不生条纹。
    float slope=length(n.xy)/max(.214,abs(n.z));
    vec2 grad=-n.xy/(sign(n.z)*max(.214,abs(n.z))+.00001);
    float bias=pixel*(.27+.739*slope);
    q.z-=bias;
    float spread=max(.0031,pixel*1.61);
    float lit=texture(smallStage.depth,q)*1.86;
    lit+=readSmall(q,grad,spread*vec2( .545, .167));
    lit+=readSmall(q,grad,spread*vec2(-.591, .282));
    lit+=readSmall(q,grad,spread*vec2( .278,-.686));
    lit+=readSmall(q,grad,spread*vec2( .290, .772));
    lit+=readSmall(q,grad,spread*vec2(-.810,-.414));
    lit+=readSmall(q,grad,spread*vec2( .959,-.264));
    lit+=readSmall(q,grad,spread*vec2(-.578, .912));
    float mask=(1.-lit/8.86)*(1.-smoothstep(.858,.994,edge));
    float facing=.546+.454*smoothstep(-.174,.473,-n.z);
    return 1.-.47*mask*facing;
  }
`

const span=1.014
function lamp() {
  const camera=new T.OrthographicCamera(-span,span,span,-span,.06,2*span+.06)
  const focus=v(0,.162,.021)
  camera.position.set(-.347,.972,.348).normalize().multiplyScalar(span+.06).add(focus)
  camera.lookAt(focus)
  camera.updateMatrixWorld()
  return camera
}

function buffer(size) {
  const depth=new T.DepthTexture(size,size,T.UnsignedIntType)
  depth.minFilter=depth.magFilter=T.LinearFilter
  depth.compareFunction=T.LessEqualCompare
  return new T.WebGLRenderTarget(size,size,{
    depthTexture:depth,format:T.RedFormat,minFilter:T.NearestFilter,magFilter:T.NearestFilter,
    generateMipmaps:false,
  })
}

// 只提交活动礼物的实心部件，直接借用原几何和顶点缓冲。玻璃、星雾、粒子及贴花不挡光。
// 投影始终固定在盒口的局部坐标，镜头移动、用户旋转和翻看文字不会迫使静物重算。
export function makeLocalShadow(renderer) {
  const camera=lamp()
  const view=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  const worldToBox=new T.Matrix4()
  const scene=new T.Scene()
  scene.matrixWorldAutoUpdate=false
  const depth=new T.MeshDepthMaterial({side:T.DoubleSide,colorWrite:false})
  let bend=null,target=null,owner=null,rootKey=null
  const cache=new Map()
  const next=new T.Matrix4()
  const wave=v()
  let tick=0,changed=false
  function shadowMaterial(source) {
    if(!source.uniforms?.flexion)return depth
    if(!bend) {
      // 蓝鲸的尾柄在顶点阶段弯曲。灯位与主机位取同一份曲率，影子不会落后半拍。
      bend=new T.ShaderMaterial({
        vertexShader:source.vertexShader,side:T.DoubleSide,colorWrite:false,
        uniforms:{flexion:{value:wave}},
        fragmentShader:'void main(){gl_FragColor=vec4(1.);}',
      })
    }
    return bend
  }
  function include(object) {
    if(!object.isMesh||object.isInstancedMesh||!object.material?.visible||
      object.material.transparent||object.geometry.isInstancedBufferGeometry)return
    const geometry=object.geometry
    let entry=cache.get(object)
    if(!entry){
      const copy=new T.Mesh(geometry,shadowMaterial(object.material))
      copy.matrixAutoUpdate=copy.matrixWorldAutoUpdate=false
      copy.frustumCulled=false
      scene.add(copy)
      entry={copy,stamp:0,version:-1,count:-1}
      cache.set(object,entry)
      changed=true
    }
    const {copy}=entry
    const version=geometry.attributes.position.version
    const count=geometry.drawRange.count
    next.multiplyMatrices(worldToBox,object.matrixWorld)
    if(!copy.visible||copy.geometry!==geometry||entry.version!==version||
      entry.count!==count||!next.equals(copy.matrixWorld)) {
      changed=true
      copy.geometry=geometry
      copy.matrixWorld.copy(next)
      entry.version=version
      entry.count=count
      copy.visible=true
    }
    if(copy.material===bend){
      const curve=object.material.uniforms.flexion.value
      if(!wave.equals(curve)){
        wave.copy(curve)
        changed=true
      }
    }
    entry.stamp=tick
  }

  function release(){
    scene.clear()
    cache.clear()
    owner=rootKey=null
    field.texel=0
    field.depth=null
  }
  function update(gift,pack,quality=1) {
    if(!gift||!pack?.root?.visible){
      if(owner)release()
      return false
    }
    const {root}=pack
    if(owner!==root||rootKey!==root.children[0]){
      release()
      owner=root
      rootKey=root.children[0]
    }
    const size=quality<.6?224:quality<.81?352:quality<.935?512:704
    if(!target)target=buffer(size)
    changed=field.depth!==target.depthTexture||target.width!==size
    if(target.width!==size)target.setSize(size,size)
    root.updateWorldMatrix(true,true)
    worldToBox.copy(root.matrixWorld).invert()
    field.projection.multiplyMatrices(view,worldToBox)
    tick++
    root.traverseVisible(include)
    for(const entry of cache.values())if(entry.stamp!==tick&&entry.copy.visible){
      entry.copy.visible=false
      changed=true
    }
    if(!changed)return false
    const previous=renderer.getRenderTarget()
    try {
      renderer.setRenderTarget(target)
      renderer.render(scene,camera)
    } finally {
      renderer.setRenderTarget(previous)
    }
    field.depth=target.depthTexture
    field.texel=1/size
    return true
  }
  function reset(){
    release()
    target?.dispose()
    target=null
  }
  function dispose(){
    reset()
    depth.dispose()
    bend?.dispose()
    bend=null
  }
  return {update,reset,dispose}
}
