import { coverRect, type Rect } from './layout.ts'
import type { Chroma } from './settings.ts'

const VERT = `attribute vec2 p; varying vec2 t; void main(){ t = vec2(p.x*.5+.5, .5-p.y*.5); gl_Position = vec4(p,0.,1.); }`
// 밝기로 나눈 색 성분을 비교하므로 천에 그림자나 주름이 있어도 잘 지워집니다.
const FRAG = `precision highp float;
varying vec2 t;
uniform sampler2D video, scene;
uniform vec4 vCrop, sCrop;
uniform vec2 px;
uniform vec3 key;
uniform float mirror, tol, strength, soft, spill;
vec3 ycc(vec3 c){ return vec3(dot(c,vec3(.299,.587,.114)), dot(c,vec3(-.169,-.331,.5)), dot(c,vec3(.5,-.419,-.081))); }
vec2 tint(vec3 c){ vec3 y = ycc(c); return y.yz / max(y.x,.15); }
float person(vec2 uv, vec2 k, float len){
  vec2 c = tint(texture2D(video, uv).rgb), dir = k / len;
  float along = dot(c,dir), across = abs(c.x*dir.y - c.y*dir.x);
  float d = length(vec2(max(0., len-along), across));
  float lo = tol*.6;
  return smoothstep(lo, lo+.03+(1.-strength)*.3, d);
}
void main(){
  vec2 uv = vCrop.xy + vec2(mix(t.x, 1.-t.x, mirror), t.y) * vCrop.zw;
  vec2 k = tint(key); float len = max(length(k), .05);
  vec2 r = px * (.5 + soft*5.);
  float a = person(uv,k,len)*2.;
  for(int i=0;i<8;i++){ float g = float(i)*.7854; a += person(uv+vec2(cos(g),sin(g))*r,k,len); }
  a /= 10.;
  a = smoothstep(.12, .95, a);
  vec3 c = texture2D(video, uv).rgb, y = ycc(c);
  vec2 dir = k/len;
  float excess = max(0., dot(y.yz,dir) - abs(y.y*dir.y - y.z*dir.x)*.8);
  y.yz -= dir*excess*spill;
  vec3 fg = clamp(vec3(y.x+1.402*y.z, y.x-.344*y.y-.714*y.z, y.x+1.772*y.y), 0., 1.);
  vec3 bg = texture2D(scene, sCrop.xy + t*sCrop.zw).rgb;
  gl_FragColor = vec4(mix(bg, fg, a), 1.);
}`

export const hexToRgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number]

export class ChromaKeyer {
  readonly canvas = document.createElement('canvas')
  private gl: WebGLRenderingContext | null = null
  private loc: Record<string, WebGLUniformLocation | null> = {}
  private tex: WebGLTexture[] = []
  private sceneNow: unknown = null
  private lost = false

  constructor() {
    this.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true })
    this.canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.setup() })
    this.setup()
  }
  get ok() { return !!this.gl }

  private setup() {
    const gl = (this.gl ??= this.canvas.getContext('webgl', { preserveDrawingBuffer: true, alpha: false }))
    if (!gl) return
    const prog = gl.createProgram()
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
      const s = gl.createShader(type)!
      gl.shaderSource(s, src)
      gl.compileShader(s)
      gl.attachShader(prog, s)
    }
    gl.linkProgram(prog)
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      if (!gl.isContextLost()) { console.error('크로마키 준비 실패', gl.getProgramInfoLog(prog)); this.gl = null }
      return
    }
    gl.useProgram(prog)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const p = gl.getAttribLocation(prog, 'p')
    gl.enableVertexAttribArray(p)
    gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0)
    this.loc = {}
    for (const n of ['video', 'scene', 'vCrop', 'sCrop', 'px', 'key', 'mirror', 'tol', 'strength', 'soft', 'spill']) this.loc[n] = gl.getUniformLocation(prog, n)
    this.tex = [0, 1].map((i) => {
      const t = gl.createTexture()
      gl.activeTexture(gl.TEXTURE0 + i)
      gl.bindTexture(gl.TEXTURE_2D, t)
      for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
      return t
    })
    gl.uniform1i(this.loc.video, 0)
    gl.uniform1i(this.loc.scene, 1)
    this.sceneNow = null
  }

  render(video: HTMLVideoElement, scene: HTMLImageElement, crop: Rect, mirror: boolean, c: Chroma) {
    const gl = this.gl
    if (!gl || this.lost) return false
    const w = Math.round(crop.w), h = Math.round(crop.h), vw = video.videoWidth, vh = video.videoHeight
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h }
    gl.viewport(0, 0, w, h)
    const upload = (i: number, src: TexImageSource) => {
      gl.activeTexture(gl.TEXTURE0 + i)
      gl.bindTexture(gl.TEXTURE_2D, this.tex[i])
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, src)
    }
    upload(0, video)
    if (this.sceneNow !== scene) { upload(1, scene); this.sceneNow = scene }
    const s = coverRect(scene.naturalWidth, scene.naturalHeight, w / h)
    const L = this.loc
    gl.uniform4f(L.vCrop, crop.x / vw, crop.y / vh, crop.w / vw, crop.h / vh)
    gl.uniform4f(L.sCrop, s.x / scene.naturalWidth, s.y / scene.naturalHeight, s.w / scene.naturalWidth, s.h / scene.naturalHeight)
    gl.uniform2f(L.px, 1 / vw, 1 / vh)
    gl.uniform3f(L.key, ...hexToRgb(c.key))
    gl.uniform1f(L.mirror, mirror ? 1 : 0)
    gl.uniform1f(L.tol, c.tolerance)
    gl.uniform1f(L.strength, c.strength)
    gl.uniform1f(L.soft, c.softness)
    gl.uniform1f(L.spill, c.spill)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    return true
  }
  dispose() { this.gl?.getExtension('WEBGL_lose_context')?.loseContext(); this.gl = null }
}
let supported: boolean | undefined
export const chromaSupported = () => (supported ??= !!document.createElement('canvas').getContext('webgl'))
