import * as T from 'three'
import { common, shader } from './shared.js'

export const worldVertex = /* glsl */ `
  varying vec3 p, n, local;
  varying vec2 st;
  void main() {
    vec3 pt=position, norm=normal;
    #ifdef USE_INSTANCING
      pt=(instanceMatrix*vec4(position,1.)).xyz;
      mat3 basis=mat3(instanceMatrix);
      norm=basis*(norm/vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2])));
    #endif
    p=(modelMatrix*vec4(pt,1.)).xyz;
    n=normalize(mat3(modelMatrix)*norm);
    local=position;
    st=uv;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }
`

// 所有抛光面共用同一组天空、雪面、林线和暖窗方向。粗糙度控制反射的开角。
export const reflection = common + /* glsl */ `
  varying vec3 p,n,local;
  varying vec2 st;
  float lobe(vec3 d, vec3 center, float size) {
    return exp((dot(d,normalize(center))-1.)/(size*size));
  }
  float pane(vec3 d, float rough) {
    vec3 center=normalize(vec3(-.78,.78,.56));
    vec3 right=normalize(cross(vec3(0.,1.,0.),center));
    vec3 top=cross(center,right);
    vec2 a=vec2(dot(right,d),dot(top,d));
    vec2 corner=abs(a)-vec2(.209,.31);
    float s=.023+rough*.97;
    float frame=(1.-smoothstep(-s,s,max(corner.x,corner.y)))*smoothstep(.21,.56,dot(center,d));
    return frame*mix(.47+.53*smoothstep(0.,.045,min(abs(a.x),abs(a.y+.01))),1.,sat(rough*4.));
  }
  vec3 backdrop(vec3 d,float rough) {
    float h=d.y+.073*(noise2(d.xz*16.)-.52);
    float soft=.022+rough*.33;
    float b=smoothstep(.02-soft,.43+soft,h);
    float ground=1.-smoothstep(-.54-soft,-.28+soft,h);
    vec3 c=mix(vec3(.008,.009,.013),vec3(.092,.185,.359),b);
    c=mix(c,vec3(.131,.184,.267)*(.61-.32*d.y),ground);
    c*=.56+.44*noise2(d.xz*(13.-rough*22.));
    c*=uSky;
    c+=ice*uMoon*(1.31*lobe(d,vec3(.45,.78,-.41),rough*.71+.23)
        +3.1*lobe(d,vec3(-.97,.31,-.45),.045+rough*.55));
    return c;
  }
  vec3 room(vec3 d,float rough) {
    vec3 c=backdrop(d,rough);
    float wide=rough*.67;
    c+=vec3(1.,.75,.49)*uWindow*(
       pane(d,rough)*(1.14+2.15*exp(-rough*9.))
       +.93*lobe(d,vec3(.83,.37,.41),.088+wide)
       +.44*lobe(d,vec3(.63,-.72,.15),.126+wide));
    float dots=0.;
    for(int i=0;i<6;i++) {
      float a=float(i)*1.72+.16;
      vec3 lamp=normalize(vec3(cos(a),.68*sin(a*3.+.45),sin(a)));
      dots+=lobe(d,lamp,.035+wide*.58);
    }
    c+=fire*dots*uLight*max(.09,1.67-4.94*rough);
    return c;
  }
  float finale() {
    return smoothstep(4.5,4.86,uWish)*(1.-smoothstep(5.14,6.,uWish));
  }
`

const goldFragment = reflection + /* glsl */ `
  uniform float roughness, star, shine;
  void main(){
    vec3 N=normalize(n)*(gl_FrontFacing?1.:-1.);
    vec3 V=normalize(cameraPosition-p);
    vec3 R=reflect(-V,N);
    float fres=pow(1.-sat(dot(N,V)),4.);
    float brush=noise2(vec2(st.x*12.,st.y*916.))-.5;
    float rough=roughness+brush*.025;
    vec3 env=room(R,rough);
    vec3 light=vec3(1.,.69,.35);
    float fill=uLight*bulbPower(.3,.84);
    vec3 C=env*mix(uGold*vec3(1.,.89,.68),vec3(.73,.77,.91),fres*.73);
    C+=uGold*vec3(.038,.029,.016)*(.55+.45*N.y);
    C+=light*(.028+.148*fill)*exp(-sq((R.y+.55)/(.12+rough)))*(.6+.32*cos(R.x*5.));
    C+=ice*fres*(.061+.15*sat(N.y));
    if(star>.5) {
      float side=sat(.5+.57*dot(N,normalize(vec3(-1.,.74,.12))));
      float ridge=pow(sat(dot(N,normalize(vec3(.71,.73,.62)))),8.);
      float gleam=smoothstep(-.02,.02,sin(5.*atan(local.x,local.y)));
      C*=.23+.36*side;
      C+=light*(.022+.29*side*side)+vec3(1.,.9,.63)*ridge*.29;
      C=mix(C, .063*C+ice*.019+vec3(.081,.043,.013)*side,gleam);
      C+=light*pow(1.-sat(length(local.xy)*1.89),3.)*.46;
      C+=ice*pow(sat(dot(N,normalize(vec3(.45,.92,-.14)))),5.)*.72;
      C*=1.+.19*noise2(local.xy*vec2(2.,276.));
      float radius=length(local.xy);
      float wave=smoothstep(4.56+radius*.7,4.71+radius*.7,uWish)*(1.-smoothstep(5.15,6.,uWish));
      float a=atan(local.x,local.y);
      float line=exp(-sq(sin(2.5*a)*radius*25.));
      C+=light*(.09+.69*line)*exp(-radius*5.4)*uStar;
      C+=wave*light*(.41+1.3*line);
      C*=.32+.68*uStar;
    }
    C*=shine*(1.+brush*.091);
    gl_FragColor=vec4(min(C,vec3(1.64)),1.);
  }
`

function gild(rough=.34,shine=1,star=false) {
  return shader(worldVertex,goldFragment,{
    roughness:{value:rough},shine:{value:shine},star:{value:star?1:0},
  },{side:T.DoubleSide})
}

const lacquer = reflection + /* glsl */ `
  void main(){
    vec3 N=normalize(n);
    vec3 V=normalize(cameraPosition-p), R=reflect(-V,N);
    float edge=pow(1.-sat(dot(N,V)),3.5);
    float f=.019+.48*edge;
    float diff=sat(dot(N,normalize(vec3(-.66,.76,.37))));
    vec3 C=uRed*(.061+.68*diff*diff);
    C+=uRed*vec3(.52,.24,.29)*(.6+.4*R.y)*lobe(R,vec3(-.51,.75,.27),.61);
    C+=vec3(.173,.009,.012)*lobe(R,vec3(.86,-.37,-.38),.23);
    C+=room(R,.18)*f;
    C+=vec3(1.,.82,.68)*(.61*pane(R,.035)+1.19*lobe(R,vec3(-.79,.7,.48),.079));
    C+=vec3(.5,.77,1.)*edge*(.055+.23*sat(N.y));
    C+=fire*uLight*(lobe(R,vec3(-.59,-.75,.17),.037)+lobe(R,vec3(.63,.08,.69),.042));
    gl_FragColor=vec4(min(C,vec3(1.61)),1.);
  }
`

const velvetVertex = common+worldVertex.replace('vec3 pt=position, norm=normal;', `
  vec3 pt=position, norm=normal;
  pt+=breeze(pt*3.,smoothstep(.23,1.23,-pt.y)*2.1);
`)
const textile = reflection + /* glsl */ `
  uniform float satin;
  void main() {
    vec3 N=normalize(n)*(gl_FrontFacing?1.:-1.);
    vec3 V=normalize(cameraPosition-p);
    vec3 R=reflect(-V,N);
    float facing=sat(dot(V,N));
    vec3 L=normalize(vec3(-.76,.84,.62));
    float upper=sat(dot(L,N));
    float bounce=sat(dot(N,normalize(vec3(.67,-.33,.69))));
    float fiber=noise2(st*vec2(773.,659.));
    float rim=pow(1.-facing,2.1);
    float front=gl_FrontFacing?1.:.72;
    float taillight=1.-.34*smoothstep(.21,1.27,-local.y);
    vec3 C=uRed*(.05+.54*upper*upper+.071*bounce)*front;
    C+=vec3(.43,.046,.069)*(.11+upper*.48+bounce*.2)*rim;
    C+=vec3(.31,.23,.28)*pow(rim,1.9)*(.11+sat(dot(N,moon))*.57)*uMoon;
    C+=uRed*vec3(.41,.18,.1)*pow(sat(dot(N,normalize(L+V))),7.);
    C*=taillight;
    if(satin>.5) {
      float lobe1=pow(sat(dot(N,normalize(V+L))),11.);
      C=uGold*(.059+.34*upper+.16*bounce+.21*rim+.29*lobe1)+room(R,.34)*uGold*.47;
      C+=fire*uLight*(.14+.21*finale())*(.33+.67*upper);
    }
    C*=.79+.31*fiber+.15*noise2(st*vec2(17.,356.));
    gl_FragColor=vec4(C,1.);
  }
`

const crystal = reflection + /* glsl */ `
  void main(){
    vec3 N=normalize(n);
    vec3 V=normalize(cameraPosition-p);
    vec3 R=reflect(-V,N);
    vec3 refr=refract(-V,N,.67);
    float f=pow(1.-sat(dot(V,N)),2.);
    vec3 C=ice*(.069+.18*f)+room(R,.055)*(.29+.6*f);
    C+=backdrop(refr,.025)*.83+ice*pow(sat(dot(R,moon)),9.)*1.4;
    float flash=pow(sat(dot(R,normalize(vec3(-.6,.61,.45)))),35.);
    C+=vec3(1.15,1.39,1.64)*flash;
    gl_FragColor=vec4(min(C,vec3(1.63)),.67+.31*f);
  }
`

export function materials() {
  return {
    gold:gild(), polish:gild(.142,1.08), bronze:gild(.305,.32),
    metal:gild(.24,1.14), star:gild(.24,.96,true), edging:gild(.15,1.54,true),
    red:shader(worldVertex,lacquer),
    velvet:shader(velvetVertex,textile,{satin:{value:0}},{side:T.DoubleSide}),
    satin:shader(velvetVertex,textile,{satin:{value:1}},{side:T.DoubleSide}),
    crystal:shader(worldVertex,crystal,{},{transparent:true,depthWrite:false}),
    string:gild(.26,.79),
  }
}
