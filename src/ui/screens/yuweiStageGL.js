// 余味酒楼夜窗：原生 WebGL 1.0 渲染器（不引入 3D 依赖），只管 GPU。
// 两套着色器：ArtMesh 图层（预乘 alpha 纹理 × 透明度 × 灯色，L0 另带 UV 平移做视差）与暖灯金粉点精灵。
// 预乘 alpha 全链路：上传时 UNPACK_PREMULTIPLY_ALPHA_WEBGL = true，混合 blendFunc(ONE, ONE_MINUS_SRC_ALPHA)，
// 着色器输出也按预乘写，半透明纱袖与发丝边缘不出黑边、白边。
// 坐标一律是 1248×832 画布像素，uXf 把它按 cover 布局映射到裁剪空间。
// 创建失败（没有 WebGL、上下文拿不到、着色器编译失败）返回 null，由上层回退静态图；dispose 释放全部 GPU 资源。
import { YUWEI_W as W, YUWEI_H as H } from "./yuweiRigCore.js";
import { webglAvailable } from "./yuanStageLayout.js";

export const GL_CONTEXT_OPTS = Object.freeze({
  alpha: false, antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: "low-power",
});

const VS_LAYER = `
attribute vec2 aPos; attribute vec2 aUV;
uniform vec4 uXf; uniform vec2 uUVOff;
varying vec2 vUV;
void main(){ vec2 c = aPos * uXf.xy + uXf.zw; gl_Position = vec4(c.x, -c.y, 0.0, 1.0); vUV = aUV + uUVOff; }`;

const FS_LAYER = `
precision mediump float;
varying vec2 vUV; uniform sampler2D uTex; uniform float uAlpha; uniform vec3 uTint;
void main(){ vec4 c = texture2D(uTex, vUV); gl_FragColor = vec4(c.rgb * uTint, c.a) * uAlpha; }`;

// 金粉：aDust = (x, y, 半径, 亮度)，点精灵中心实、外圈柔光；预乘输出，alpha 压低一半让它略带加亮
const VS_DUST = `
attribute vec4 aDust;
uniform vec4 uXf; uniform float uPx;
varying float vA;
void main(){
  vec2 c = aDust.xy * uXf.xy + uXf.zw; gl_Position = vec4(c.x, -c.y, 0.0, 1.0);
  gl_PointSize = max(1.0, aDust.z * 2.0 * uPx); vA = aDust.w;
}`;
const FS_DUST = `
precision mediump float;
varying float vA;
void main(){
  vec2 d = gl_PointCoord - vec2(0.5); float r = length(d) * 2.0;
  float core = 1.0 - smoothstep(0.0, 0.45, r); float halo = 1.0 - smoothstep(0.2, 1.0, r);
  float a = clamp(core * 0.85 + halo * 0.35, 0.0, 1.0) * vA;
  vec3 col = mix(vec3(1.0, 0.72, 0.38), vec3(1.0, 0.93, 0.72), core);
  gl_FragColor = vec4(col * a, a * 0.5);
}`;

function compile(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { gl.deleteShader(s); return null; }
  return s;
}
function program(gl, vs, fs, attribs, uniforms) {
  const v = compile(gl, gl.VERTEX_SHADER, vs), f = compile(gl, gl.FRAGMENT_SHADER, fs);
  if (!v || !f) return null;
  const p = gl.createProgram();
  gl.attachShader(p, v); gl.attachShader(p, f);
  attribs.forEach((a, i) => gl.bindAttribLocation(p, i, a));
  gl.linkProgram(p);
  gl.deleteShader(v); gl.deleteShader(f);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { gl.deleteProgram(p); return null; }
  const u = {};
  for (const n of uniforms) u[n] = gl.getUniformLocation(p, n);
  return { p, u };
}

/** cover 布局 → 顶点着色器的缩放与平移（画布像素 → 裁剪空间，y 在着色器里翻转） */
export function layoutXf(L) {
  return [2 * L.s / L.cw, 2 * L.s / L.ch, 2 * L.ox / L.cw - 1, 2 * L.oy / L.ch - 1];
}

export function createYuweiGL(canvas) {
  if (!webglAvailable() || !canvas) return null;
  let gl = null;
  try {
    gl = canvas.getContext("webgl", GL_CONTEXT_OPTS) || canvas.getContext("experimental-webgl", GL_CONTEXT_OPTS);
  } catch {
    gl = null;
  }
  if (!gl) return null;
  const P = {
    layer: program(gl, VS_LAYER, FS_LAYER, ["aPos", "aUV"], ["uXf", "uUVOff", "uTex", "uAlpha", "uTint"]),
    dust: program(gl, VS_DUST, FS_DUST, ["aDust"], ["uXf", "uPx"]),
  };
  if (!P.layer || !P.dust) {
    for (const k of Object.keys(P)) if (P[k]) gl.deleteProgram(P[k].p);
    return null;
  }

  const textures = new Set(), buffers = new Set();
  const buf = (target, data, usage) => { const b = gl.createBuffer(); gl.bindBuffer(target, b); gl.bufferData(target, data, usage); buffers.add(b); return b; };
  const dustBuf = buf(gl.ARRAY_BUFFER, new Float32Array(4 * 32), gl.DYNAMIC_DRAW);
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
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    textures.add(t);
    return t;
  }
  /** 网格上 GPU：位置缓冲动态写，UV 与索引静态 */
  function mesh(m) {
    return { m, pos: buf(gl.ARRAY_BUFFER, m.pos, gl.DYNAMIC_DRAW), uv: buf(gl.ARRAY_BUFFER, m.uv, gl.STATIC_DRAW),
      idx: buf(gl.ELEMENT_ARRAY_BUFFER, m.idx, gl.STATIC_DRAW), count: m.idx.length };
  }
  const bindAttribs = (pos, uv) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, pos); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, uv); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 0, 0);
  };

  /** 画布缓冲尺寸（已乘 DPR） */
  function resize(w, h) {
    const cw = Math.max(1, Math.round(w)), ch = Math.max(1, Math.round(h));
    if (canvas.width !== cw) canvas.width = cw;
    if (canvas.height !== ch) canvas.height = ch;
    gl.viewport(0, 0, cw, ch);
  }

  /**
   * f: { layout, dpr, layers: [{ handle, tex, alpha, uvOff?, tint?, shared? }], dust?: { data: Float32Array, count, after } }
   * shared=true 的层沿用上一层刚写好的位置缓冲（L4b 闭眼差分复用 L4a 当帧变形后的顶点），不重复上传。
   * dust.after：金粉画在第几层之后（下标）。返回 false 表示上下文已丢失。
   */
  function frame(f) {
    if (lost || gl.isContextLost()) return false;
    const L = f.layout, xf = layoutXf(L);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const bindLayerProgram = () => {
      gl.useProgram(P.layer.p);
      gl.uniform4fv(P.layer.u.uXf, xf);
      gl.activeTexture(gl.TEXTURE0); gl.uniform1i(P.layer.u.uTex, 0);
    };
    bindLayerProgram();
    f.layers.forEach((l, i) => {
      if (l.alpha > 0.001) {
        const h = l.handle;
        gl.bindTexture(gl.TEXTURE_2D, l.tex);
        gl.uniform1f(P.layer.u.uAlpha, l.alpha);
        gl.uniform2f(P.layer.u.uUVOff, l.uvOff ? l.uvOff[0] : 0, l.uvOff ? l.uvOff[1] : 0);
        const tint = l.tint || 1;
        gl.uniform3f(P.layer.u.uTint, tint, tint, tint);
        if (!l.shared && h.m.deform) { gl.bindBuffer(gl.ARRAY_BUFFER, h.pos); gl.bufferSubData(gl.ARRAY_BUFFER, 0, h.m.pos); }
        bindAttribs(h.pos, h.uv);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, h.idx);
        gl.drawElements(gl.TRIANGLES, h.count, gl.UNSIGNED_SHORT, 0);
      }
      if (f.dust && f.dust.after === i && f.dust.count > 0) {
        gl.disableVertexAttribArray(1);
        gl.useProgram(P.dust.p);
        gl.uniform4fv(P.dust.u.uXf, xf);
        gl.uniform1f(P.dust.u.uPx, L.s * (f.dpr || 1));
        gl.bindBuffer(gl.ARRAY_BUFFER, dustBuf);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, f.dust.data.subarray(0, 4 * Math.min(32, f.dust.count)));
        gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
        gl.drawArrays(gl.POINTS, 0, Math.min(32, f.dust.count));
        bindLayerProgram();
      }
    });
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

  return { gl, texture, mesh, resize, frame, dispose, isLost: () => lost || gl.isContextLost(), size: { W, H } };
}
