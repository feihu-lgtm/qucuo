// 首页元朵朵花池：原生 WebGL 1.0 渲染器（不引入 3D 依赖）。
// 只管 GPU：编译三套着色器（网格层、水池、湿影），上传预乘 alpha 纹理，每帧写动态顶点并按图层顺序绘制。
// 坐标一律是 1248×832 画布像素，uXf 把它按焦点锁定的 cover 布局映射到裁剪空间。
// 创建失败（没有 WebGL、上下文拿不到、着色器编译失败）返回 null，由上层回退静态图；dispose 释放全部 GPU 资源。
import { W, H } from "./yuanduoduoRigCore.js";
import { webglAvailable } from "./yuanStageLayout.js";

export const MAX_RIPPLES = 8;

const VS = `
attribute vec2 aPos; attribute vec2 aUV;
uniform vec4 uXf;
varying vec2 vUV;
void main(){ vec2 c = aPos * uXf.xy + uXf.zw; gl_Position = vec4(c.x, -c.y, 0.0, 1.0); vUV = aUV; }`;

const FS_LAYER = `
precision mediump float;
varying vec2 vUV; uniform sampler2D uTex; uniform float uAlpha;
void main(){ gl_FragColor = texture2D(uTex, vUV) * uAlpha; }`;

// 水池：点击 / 落花涟漪按径向波包折射水底，波峰带一点灯影高光
const FS_WATER = `
precision mediump float;
varying vec2 vUV; uniform sampler2D uTex; uniform vec2 uSize;
uniform vec4 uRip[${MAX_RIPPLES}]; uniform vec4 uRipB[${MAX_RIPPLES}];
void main(){
  vec2 p = vUV * uSize; vec2 disp = vec2(0.0); float glow = 0.0;
  for (int i = 0; i < ${MAX_RIPPLES}; i++) {
    vec4 r = uRip[i]; vec4 b = uRipB[i];
    if (r.w <= 0.0) continue;
    vec2 d = p - r.xy; float dist = length(d) + 0.001;
    float k = (dist - b.x * r.z) / b.y;
    float env = exp(-k * k * 0.35) * (1.0 - smoothstep(0.0, b.z, r.z)) * inversesqrt(1.0 + dist / 60.0);
    float s = sin(k * 6.2831853);
    disp += d / dist * s * env * r.w;
    glow += max(0.0, s) * env * r.w * 0.018;
  }
  vec4 c = texture2D(uTex, clamp((p + disp) / uSize, vec2(0.0), vec2(1.0)));
  gl_FragColor = vec4(c.rgb + glow, 1.0);
}`;

// 湿影：身体并集柔边 alpha 染成水下暗色，只压暗不发灰
const FS_SHADOW = `
precision mediump float;
varying vec2 vUV; uniform sampler2D uTex; uniform float uAlpha;
void main(){ float a = texture2D(uTex, vUV).a * uAlpha; gl_FragColor = vec4(0.015, 0.02, 0.03, 1.0) * a; }`;

function compile(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { gl.deleteShader(s); return null; }
  return s;
}
function program(gl, fs) {
  const v = compile(gl, gl.VERTEX_SHADER, VS), f = compile(gl, gl.FRAGMENT_SHADER, fs);
  if (!v || !f) return null;
  const p = gl.createProgram();
  gl.attachShader(p, v); gl.attachShader(p, f);
  gl.bindAttribLocation(p, 0, "aPos"); gl.bindAttribLocation(p, 1, "aUV");
  gl.linkProgram(p);
  gl.deleteShader(v); gl.deleteShader(f);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { gl.deleteProgram(p); return null; }
  const u = {};
  for (const n of ["uXf", "uTex", "uAlpha", "uSize", "uRip", "uRipB"]) u[n] = gl.getUniformLocation(p, n);
  return { p, u };
}

/** 能否创建 WebGL：jsdom 与老浏览器没有 WebGLRenderingContext，直接判否，不去碰 getContext */
export function hasWebGL() {
  return webglAvailable();
}

export function createStageGL(canvas) {
  if (!hasWebGL() || !canvas) return null;
  let gl = null;
  try {
    const opts = { alpha: false, antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: "low-power" };
    gl = canvas.getContext("webgl", opts) || canvas.getContext("experimental-webgl", opts);
  } catch {
    gl = null;
  }
  if (!gl) return null;
  const P = { layer: program(gl, FS_LAYER), water: program(gl, FS_WATER), shadow: program(gl, FS_SHADOW) };
  if (!P.layer || !P.water || !P.shadow) return null;

  const textures = new Set(), buffers = new Set();
  const buf = (target, data, usage) => { const b = gl.createBuffer(); gl.bindBuffer(target, b); gl.bufferData(target, data, usage); buffers.add(b); return b; };
  const quadUV = buf(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  const quadPos = buf(gl.ARRAY_BUFFER, new Float32Array([0, 0, W, 0, 0, H, W, H]), gl.STATIC_DRAW);
  const shadowPos = buf(gl.ARRAY_BUFFER, new Float32Array(8), gl.DYNAMIC_DRAW);
  const ripA = new Float32Array(MAX_RIPPLES * 4), ripB = new Float32Array(MAX_RIPPLES * 4);
  let lost = false;
  const onLost = (e) => { lost = true; if (e && e.preventDefault) e.preventDefault(); };
  canvas.addEventListener("webglcontextlost", onLost);

  function texture(src) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    if (src) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
    textures.add(t);
    return t;
  }
  let videoWidth = 0, videoHeight = 0;
  /** 视频帧上传；浏览器拒绝（跨域、解码中）时返回 false，由上层回退静态水池 */
  function updateTexture(t, src) {
    try {
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      if (videoWidth !== src.videoWidth || videoHeight !== src.videoHeight) {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
        videoWidth = src.videoWidth; videoHeight = src.videoHeight;
      } else {
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, src);
      }
      return true;
    } catch {
      return false;
    }
  }
  function mesh(m) {
    return { m, pos: buf(gl.ARRAY_BUFFER, m.pos, gl.DYNAMIC_DRAW), uv: buf(gl.ARRAY_BUFFER, m.uv, gl.STATIC_DRAW),
      idx: buf(gl.ELEMENT_ARRAY_BUFFER, m.idx, gl.STATIC_DRAW), count: m.idx.length };
  }
  const attribs = (pos, uv) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, pos); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, uv); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 0, 0);
  };
  const bindProgram = (pr, xf, tex) => {
    gl.useProgram(pr.p);
    gl.uniform4fv(pr.u.uXf, xf);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(pr.u.uTex, 0);
  };

  /** 画布缓冲尺寸（已乘 DPR） */
  function resize(w, h) {
    const cw = Math.max(1, Math.round(w)), ch = Math.max(1, Math.round(h));
    if (canvas.width !== cw) canvas.width = cw;
    if (canvas.height !== ch) canvas.height = ch;
    gl.viewport(0, 0, cw, ch);
  }

  /**
   * f: { layout, water, ripples: [{x,y,age,amp,speed,wl,life}], shadow: { tex, corners:[8], alpha }, layers: [{ handle, tex, alpha }] }
   */
  function frame(f) {
    if (lost || gl.isContextLost()) return false;
    const L = f.layout, xf = [2 * L.s / L.cw, 2 * L.s / L.ch, 2 * L.ox / L.cw - 1, 2 * L.oy / L.ch - 1];
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    bindProgram(P.water, xf, f.water);
    ripA.fill(0); ripB.fill(0);
    (f.ripples || []).slice(0, MAX_RIPPLES).forEach((r, i) => {
      ripA.set([r.x, r.y, r.age, r.amp], i * 4); ripB.set([r.speed, r.wl, r.life, 0], i * 4);
    });
    gl.uniform4fv(P.water.u.uRip, ripA); gl.uniform4fv(P.water.u.uRipB, ripB); gl.uniform2f(P.water.u.uSize, W, H);
    attribs(quadPos, quadUV);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (f.shadow) {
      bindProgram(P.shadow, xf, f.shadow.tex);
      gl.uniform1f(P.shadow.u.uAlpha, f.shadow.alpha);
      gl.bindBuffer(gl.ARRAY_BUFFER, shadowPos); gl.bufferSubData(gl.ARRAY_BUFFER, 0, f.shadow.corners);
      attribs(shadowPos, quadUV);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    bindProgram(P.layer, xf, null);
    for (const l of f.layers) {
      if (!(l.alpha > 0.001)) continue;
      const h = l.handle;
      gl.bindTexture(gl.TEXTURE_2D, l.tex);
      gl.uniform1f(P.layer.u.uAlpha, l.alpha);
      if (!l.shared) { gl.bindBuffer(gl.ARRAY_BUFFER, h.pos); gl.bufferSubData(gl.ARRAY_BUFFER, 0, h.m.pos); }
      attribs(h.pos, h.uv);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, h.idx);
      gl.drawElements(gl.TRIANGLES, h.count, gl.UNSIGNED_SHORT, 0);
    }
    return true;
  }

  function dispose() {
    canvas.removeEventListener("webglcontextlost", onLost);
    if (!gl.isContextLost()) {
      for (const t of textures) gl.deleteTexture(t);
      for (const b of buffers) gl.deleteBuffer(b);
      for (const k of Object.keys(P)) gl.deleteProgram(P[k].p);
    }
    textures.clear(); buffers.clear();
    const ext = gl.getExtension("WEBGL_lose_context");
    if (ext) ext.loseContext();
  }

  return { gl, texture, updateTexture, mesh, resize, frame, dispose, isLost: () => lost || gl.isContextLost() };
}
