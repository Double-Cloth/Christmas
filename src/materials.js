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
    n=normalize(vec3(vec4(normalMatrix*norm,0.)*viewMatrix));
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
  vec3 windowAxis() {
    return normalize(vec3(-9.4,13.3,7.6)-p);
  }
  float pane(vec3 d,float rough) {
    vec3 center=windowAxis();
    vec3 right=normalize(cross(vec3(0.,1.,0.),center));
    vec3 top=cross(center,right);
    vec2 a=vec2(dot(right,d),dot(top,d));
    vec2 corner=abs(a)-vec2(.127,.217);
    float s=.014+rough*.89;
    float frame=(1.-smoothstep(-s,s,max(corner.x,corner.y)))*smoothstep(.21,.56,dot(center,d));
    float bars=smoothstep(.002,.029,min(abs(a.x),abs(a.y+.014)));
    return frame*mix(.43+.57*bars,1.,sat(rough*4.));
  }
  vec3 backdrop(vec3 d,float rough) {
    float depth=noise2(d.xz*8.+p.xz*.19);
    float h=d.y+(.29-.49*rough)*(depth-.51);
    float soft=.023+rough*.54;
    float b=smoothstep(.19-soft,.56+soft,h);
    float ground=1.-smoothstep(-.58-soft,-.316+soft,h);
    vec3 c=mix(vec3(.006,.009,.015),vec3(.092,.189,.356),b);
    c=mix(c,vec3(.167,.202,.279)*(.83-.26*d.y),ground);
    c*=mix(.57+.64*depth,.83,rough*2.);
    c*=uSky;
    c+=ice*uMoon*(1.12*lobe(d,vec3(.48,.76,-.54),rough*.64+.17)
        +2.71*lobe(d,vec3(-.97,.31,-.45),.035+rough*.47));
    return c;
  }
  float fireflies(vec3 d,float rough) {
    float dots=0.;
    for(int i=0;i<8;i++) {
      float a=float(i)*2.4+.16;
      vec3 lamp=normalize(vec3(cos(a),.79*sin(a*3.+.45),sin(a))-.043*p);
      dots+=lobe(d,lamp,.024+rough*.36);
    }
    return dots;
  }
  vec3 room(vec3 d,float rough) {
    vec3 c=backdrop(d,rough);
    float wide=rough*.67;
    c+=vec3(1.,.74,.43)*uWindow*(
       pane(d,rough)*(.51+1.63*exp(-rough*7.))
       +.94*lobe(d,vec3(.83,.37,.41),.074+wide)
       +.43*lobe(d,vec3(.63,-.72,.15),.115+wide));
    c+=fire*fireflies(d,rough)*bulbPower(.37,.73)*max(.1,1.62-4.72*rough);
    return c;
  }
  float finale() {
    return uRadiance;
  }
`

const goldFragment = reflection + /* glsl */ `
  uniform float roughness, star, shine;
  void main(){
    vec3 N=normalize(n)*(gl_FrontFacing?1.:-1.);
    vec3 V=normalize(cameraPosition-p);
    vec3 R=reflect(-V,N);
    float fres=pow(1.-sat(dot(N,V)),4.);
    float brush=noise2(vec2(st.x*8.,st.y*1056.))-.5;
    float rough=roughness+brush*.036;
    vec3 light=vec3(1.,.675,.337);
    vec3 env=room(R,rough);
    float warm=bulbPower(.32,.82);
    float band=exp(-sq((R.y+.54)/(.047+rough*.712)));
    vec3 C=env*mix(uGold*vec3(1.,.87,.72),vec3(.57,.67,.83),fres*.83);
    C+=light*(.027+.132*warm)*band*(.64+.36*cos(R.x*5.));
    C+=vec3(.126,.053,.016)*(.5+.5*R.x)*(.74-.53*R.y);
    C+=vec3(.87,.51,.273)*lobe(R,windowAxis(),.046+rough*.96)*uWindow;
    C+=vec3(.92,.67,.41)*lobe(R,windowAxis(),.036+rough*.33)*uWindow;
    C+=ice*fres*(.066+.17*sat(N.y));
    if(star>.5) {
      float radius=length(local.xy);
      float a=atan(local.x,local.y);
      float k=abs(mod(a+PI*.2,PI*.4)-PI*.2);
      float d=radius*(cos(k)+2.606*abs(sin(k)))/.533;
      float ridge=radius*abs(sin(k));
      float bevel=1.-smoothstep(.001,.006,ridge);
      float face=smoothstep(-.006,.006,sin(5.*a)*radius*sign(local.z));
      float side=sat(.52+.81*dot(N,normalize(vec3(-1.,.51,.15))));
      float sky=sat(.13+R.y*.83+N.x*.57);
      float sheen=.7+.29*smoothstep(.27,.99,d)+.27*side;
      C=light*(.076+.39*side+.19*R.x*R.x)*sheen;
      C+=env*uGold*.23+ice*sky*sky*.22;
      vec3 copper=vec3(.032,.018,.009)+vec3(.056,.042,.027)*side;
      copper+=ice*.17*sky+.077*env;
      C=mix(C,copper,face);
      C+=vec3(1.,.83,.55)*(.43*bevel+.79*exp(-sq(radius*8.2)));
      C+=.32*vec3(1.,.82,.59)*smoothstep(.938,1.,d)*(.36+.64*side);
      C*=1.+.134*noise2(local.xy*vec2(3.,337.));
      float wave=finale()*smoothstep(11.24+radius*.31,11.39+radius*.31,uWish);
      if(uWish>=0. && uWish<1.21)wave+=.7*exp(-sq((radius-(1.-uBreath)*.56)*11.))*smoothstep(0.,.14,uWish);
      if(uStory>=51.51)wave+=.84*smoothstep(51.51+radius*.55,51.64+radius*.55,uStory)*(1.-smoothstep(51.97,52.56,uStory));
      if(uStory>=75.)wave+=finale();
      float vein=(.54+.46*side)*exp(-sq(ridge*20.6));
      C+=wave*light*(.079+.147*(1.-face)+2.01*vein);
      C*=.32+.68*uStar;
    }
    C*=shine*(1.+brush*.091);
    C+=fire*(glimmer(p)+.18*boxLight(p)+.09*finale())*(.2+.72*fres);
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
    float edge=pow(1.-sat(dot(N,V)),3.23);
    float diff=sat(dot(N,normalize(vec3(-.6,.76,.37))));
    vec3 C=uRed*(.028+.38*diff*diff);
    C+=vec3(.262,.009,.022)*lobe(R,windowAxis(),.544);
    C+=vec3(.126,.004,.011)*lobe(R,vec3(.89,-.28,-.34),.184);
    C+=vec3(.071,.001,.004)*lobe(R,vec3(-.7,-.53,-.43),.165);
    C+=room(R,.181)*(.011+.39*edge);
    C+=vec3(1.,.82,.69)*uWindow*(.32*pane(R,.031)+1.39*lobe(R,windowAxis(),.069));
    C+=ice*uMoon*(.41*edge*sat(N.y+.15)+.27*lobe(R,vec3(-.87,.54,-.73),.081));
    float glints=fireflies(R,.051)+lobe(R,vec3(-.59,-.75,.17),.054)+lobe(R,vec3(.63,.08,.69),.043);
    C+=vec3(1.,.57,.247)*bulbPower(.42,.68)*glints*.85;
    C+=vec3(.49,.12,.026)*glimmer(p)*(.18+edge);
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
    float fiber=noise2(st*vec2(723.,659.));
    float rim=pow(1.-facing,1.76);
    float front=gl_FrontFacing?1.:.31;
    float taillight=1.-.23*smoothstep(.21,1.27,-local.y);
    vec3 C=uRed*(.022+.32*upper*upper+.069*bounce)*front;
    float nap=(.41+upper*.57+bounce*.154)*(.25+.75*front);
    C+=vec3(.286,.034,.058)*nap*rim;
    C+=vec3(.34,.29,.34)*pow(rim,2.23)*(.147+sat(dot(N,moon))*.45)*uMoon;
    C+=uRed*vec3(.451,.138,.103)*pow(sat(dot(N,normalize(L+V))),14.)*front;
    C*=taillight;
    if(satin>.5) {
      float lobe1=pow(sat(dot(N,normalize(V+L))),36.);
      float lobe2=lobe(R,windowAxis(),.17);
      float ground=sat(dot(N,normalize(vec3(.1,-1.,.23))));
      C=uGold*(.034+.195*upper+.056*bounce+.27*rim+.59*lobe1)
        +room(R,.247)*uGold*.48+uGold*lobe2;
      C+=fire*bulbPower(.048,.73)*(.047+.153*ground+.17*finale())*(.42+.58*upper);
    }
    if(p.y<1.36) {
      vec3 bounceDir=normalize(vec3(.18,.39,2.07)-p);
      float shine=.13+.87*sat(dot(N,bounceDir));
      float glow=.67*landing(p)+.235*bulbPower(.027,.73);
      C+=(satin>.5?vec3(1.,.56,.21):vec3(.34,.041,.023))*glow*shine;
      C*=.33+.67*smoothstep(-.057,.19,p.y);
    }
    C*=.68+.41*fiber+.23*noise2(st*vec2(29.,316.));
    C+=vec3(1.,.56,.23)*(.45*glimmer(p)+.21*boxLight(p)+.08*uRadiance)*(.22+rim);
    gl_FragColor=vec4(C,1.);
  }
`

const crystalVertex = 'attribute vec3 corner; varying vec3 facet;\n'
  + worldVertex.replace('st=uv;', 'st=uv; facet=corner;')
const crystal = reflection + /* glsl */ `
  varying vec3 facet;
  void main(){
    vec3 N=normalize(n);
    vec3 V=normalize(cameraPosition-p);
    vec3 R=reflect(-V,N);
    vec3 refr=refract(-V,N,.661);
    float f=pow(1.-sat(dot(V,N)),2.);
    vec3 distance=facet/max(fwidth(facet),vec3(.0001));
    float edge=1.-smoothstep(.024,.71,min(distance.x,min(distance.y,distance.z)));
    vec3 key=normalize(vec3(-.84,.58,.51));
    float flash=pow(sat(dot(R,key)),29.);
    float skew=sat(dot(R,moon));
    float white=pow(skew,8.)+.86*flash;
    vec3 C=ice*(.027+.32*f)+room(R,.051)*(.24+.63*f);
    C+=backdrop(refr,.032)*.49;
    vec3 snowRay=normalize(vec3(-.57,-.72,.48));
    C+=ice*(.053+.693*pow(sat(dot(R,snowRay)),17.))*sat(.52-N.y*2.1);
    C+=vec3(1.24,1.42,1.61)*white;
    C+=vec3(.78,.93,1.)*edge*(.31+.38*sat(N.y+.27)+.79*white);
    C+=vec3(1.,.67,.355)*pow(sat(dot(R,windowAxis())),11.);
    C+=vec3(.84,1.,1.32)*glimmer(p)*(.21+edge+white);
    gl_FragColor=vec4(min(C,vec3(1.63)),sat(.59+.29*f+.29*white+.34*edge));
  }
`

export function materials() {
  return {
    gold:gild(), polish:gild(.142,1.08), bronze:gild(.305,.32),
    metal:gild(.24,1.14), inlay:gild(.32,1.78), star:gild(.24,.96,true), edging:gild(.15,1.54,true),
    red:shader(worldVertex,lacquer),
    velvet:shader(velvetVertex,textile,{satin:{value:0}},{side:T.DoubleSide}),
    satin:shader(velvetVertex,textile,{satin:{value:1}},{side:T.DoubleSide}),
    crystal:shader(crystalVertex,crystal,{},{transparent:true,depthWrite:false}),
    string:gild(.26,.79),
  }
}
