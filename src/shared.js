import * as T from 'three'
import { settings } from './settings.js'

export const TAU = Math.PI * 2
export const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
export const up = v(0, 1, 0)
export const mix = T.MathUtils.lerp
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const smooth = (a, b, x) => {
  const f = clamp((x - a) / (b - a))
  return f * f * (3 - 2 * f)
}
export const polar = (r, angle, y = 0) => v(Math.sin(angle) * r, y, Math.cos(angle) * r)
export const color = value => new T.Color(value)

// 各系统独立取种，改动林木数量不会改变树上挂件的位置。
export function random(offset = 0) {
  let state = settings.seed + offset
  return (a = 0, b = 1) => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t)
    return mix(a, b, ((t ^ (t >>> 14)) >>> 0) / 4294967296)
  }
}

export function mesh(parent, geometry, material, pos) {
  const obj = new T.Mesh(geometry, material)
  if (pos) obj.position.copy(pos)
  parent.add(obj)
  return obj
}

export function group(parent, pos) {
  const g = new T.Group()
  if (pos) g.position.copy(pos)
  parent.add(g)
  return g
}

export function attribute(geo, key, array, size, instanced = false) {
  const Attribute = instanced ? T.InstancedBufferAttribute : T.BufferAttribute
  geo.setAttribute(key, new Attribute(new Float32Array(array), size))
}

export function instances(parent, geometry, material, fields) {
  const g = new T.InstancedBufferGeometry()
  g.index = geometry.index
  for (const [key, value] of Object.entries(geometry.attributes)) g.setAttribute(key, value)
  for (const [key, [array, size]] of Object.entries(fields)) {
    attribute(g, key, array, size, true)
    g.instanceCount = array.length / size
  }
  const obj = mesh(parent, g, material)
  obj.frustumCulled = false
  return obj
}

export function surface(nx, ny, sample) {
  const geo = new T.PlaneGeometry(1, 1, nx, ny)
  const pos = geo.attributes.position
  for (let j = 0; j <= ny; j++) {
    for (let i = 0; i <= nx; i++) {
      const p = sample(i / nx, j / ny)
      pos.setXYZ(j * (nx + 1) + i, p.x, p.y, p.z)
    }
  }
  geo.computeVertexNormals()
  return geo
}

export function shader(vertexShader, fragmentShader, extra = {}, options = {}) {
  return new T.ShaderMaterial({
    vertexShader, fragmentShader,
    uniforms: { ...uniforms, ...extra },
    ...options,
  })
}

export const uniforms = {
  uTime: { value: 0 },
  uStill: { value: 0 },
  uWind: { value: 0 },
  uMoon: { value: settings.light.moon },
  uSky: { value: settings.light.sky },
  uLight: { value: settings.light.bulbs },
  uWindow: { value: settings.light.windows },
  uStar: { value: settings.light.star },
  uWish: { value: -1 },
  uHome: { value: 0 },
  uSpark: { value: v(0, -20, 0) },
  uHeight: { value: 1080 },
  uFir: { value: color(settings.palette.fir) },
  uSnow: { value: color(settings.palette.snow) },
  uGold: { value: color(settings.palette.gold) },
  uRed: { value: color(settings.palette.claret) },
  uNight: { value: color(settings.palette.midnight) },
}

// 通用空间、光色及时间函数，着色器统一输出线性空间的辐亮度。
export const common = /* glsl */ `
  uniform float uTime, uStill, uWind, uMoon, uSky, uLight, uWindow, uStar, uWish, uHome, uHeight;
  uniform vec3 uSpark, uFir, uSnow, uGold, uRed, uNight;
  const vec3 moon = vec3(-.701,.584,-.409);
  const vec3 ice = vec3(.37,.62,1.);
  const vec3 fire = vec3(1.,.483,.147);
  const float PI = 3.14159265;
  float sat(float x) { return clamp(x,0.,1.); }
  float sq(float x) { return x*x; }
  float hash21(vec2 p) {
    vec3 p3 = fract(p.xyx*vec3(.1031,.1030,.0973));
    p3 += dot(p3,p3.yzx+33.33);
    return fract((p3.x+p3.y)*p3.z);
  }
  float noise2(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f*f*(3.-2.*f);
    return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),
               mix(hash21(i+vec2(0,1)),hash21(i+vec2(1)),f.x), f.y);
  }
  float fbm(vec2 p) {
    mat2 rot = mat2(1.61,1.2,-1.2,1.61);
    float a=.55, s=0.;
    for (int i=0;i<5;i++) {
      s+=a*noise2(p); a*=.49; p=rot*p+5.43;
    }
    return s;
  }
  vec3 breeze(vec3 p, float t) {
    return vec3(1.,.3,-.35)*uWind*t*(.65+.35*sin(p.z*2.+p.y*3.7+uTime*1.9));
  }
  float landing(vec3 p) {
    float t=uWish-1.4;
    if(uStill>.5 || t<-.12 || t>1.12)return 0.;
    float r=length(p.xz-vec2(0.,2.08));
    return exp(-sq((r-t*5.)/.51))*exp(-2.68*max(0.,t))*smoothstep(-.12,0.,t);
  }
  float bulbPower(float s, float outer) {
    if (uStill>.5 && uWish>=0.)return uLight*(1.-.14*sin(uWish*1.0471976));
    if (uWish<0. || uWish>4.65) return uLight;
    float dim = 1.-.7*smoothstep((1.-outer)*.24,.59,uWish);
    float trail = (uWish-1.4)/3.1-s;
    float power = mix(dim,1.,smoothstep(-.018,.003,trail));
    return uLight*(power + 1.71*exp(-sq(trail*78.))*smoothstep(1.384,1.434,uWish));
  }
  vec3 mist(vec3 c, vec3 p) {
    float d = length(p-cameraPosition);
    float haze = 1.-exp(-max(0.,d-20.)*.021);
    float valley = smoothstep(12.,40.,d)*(1.-smoothstep(1.6,8.,p.y));
    haze = mix(haze,1.,.31*valley);
    vec3 air = mix(vec3(.023,.059,.135),vec3(.007,.023,.055),smoothstep(1.,13.,p.y));
    return mix(c,air*uSky, haze);
  }
`
