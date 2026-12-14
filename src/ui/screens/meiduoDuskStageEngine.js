// 梅朵·高原暮风舞台引擎：载入 public/start-rig-meiduo-dusk/ 的九层贴图与 rig.json，在原 CG 的同一构图上做 Live2D 式形变：
// 飘发行波、头部随视线以颈根为轴微转、发辫钟摆、披肩布角与红飘带抖动、干花摇曳、呼吸、胸部软体（左右两团各一组弹簧），背景、人物、干花三层视差，湖面粼光与漂浮尘光。
// 画幅坐标与静态底图 start-cg/meiduo-dusk.jpg 完全对齐（同一 3:2 构图），布局沿用 cgStageLayout 的 meiduo 焦点锁定，所以首帧与底图重合、淡入无跳变。
// 接口与雨中朵朵引擎同形（load / setActive / setVisible / setLayout / pointer / leave / lookAt / dispose）；没有 WebGL、资源出错、上下文丢失都走 onFail。
import { MEIDUO_CG_W, MEIDUO_CG_H } from "./cgStageLayout.js";
import { AccTracker, FixedStep, Spring, soft } from "./live2d/kit.js";

const RIG_DIR = "start-rig-meiduo-dusk/";
const HOLD_MS = 2500; // 触屏点按后视线保持多久再缓回
const IDLE_MS = 3000; // 多久没有指针输入就开始缓慢漂移
const CHAR = 0.55; // 人物所在深度（焦平面，不平移）
const PAR = 0.012; // 视差最大位移（画幅宽度比例），背景在着色器里放大 4.5% 留出余量
const AR = 1.5;
// 胸部软体：位移以画幅高度为单位；点按落在这个椭圆（2000×1333 画布坐标）里算点到胸口
const BUST_HIT = Object.freeze({ c: [760, 880], r: [170, 120] });
const BUST_CAP = 0.014; // 软截断上限，约为画幅高度的 1.4%

const VS = `
attribute vec2 aC;
uniform vec4 uBB; uniform vec2 uOff; uniform vec4 uView; uniform float uPad;
varying vec2 vF;
void main(){
  vec2 f = mix(uBB.xy - uPad, uBB.zw + uPad, aC) + uOff; vF = f;
  vec2 s = (f - uView.xy) / uView.zw;
  gl_Position = vec4(s.x*2.0-1.0, 1.0-s.y*2.0, 0.0, 1.0);
}`;

const FS = `
precision highp float;
varying vec2 vF;
uniform sampler2D uTex;
uniform vec4 uBB; uniform vec2 uOff;
uniform float uKind, uT, uWind, uBreath;
uniform vec3 uHead; uniform vec2 uPar; uniform vec4 uBust;
const float AR = 1.5;
vec2 rotAbout(vec2 p, vec2 c, float a){
  vec2 d = (p-c)*vec2(AR,1.0); float s=sin(a), co=cos(a);
  return c + vec2(co*d.x - s*d.y, s*d.x + co*d.y)/vec2(AR,1.0);
}
vec2 headInv(vec2 p, float w){ return rotAbout(p - uHead.yz*w, vec2(0.33,0.43), -uHead.x*w); }
vec2 breathInv(vec2 p, float w){ vec2 B = vec2(0.33,1.0); return B + (p-B)/(1.0+uBreath*w); }
float box(vec2 p, vec4 r, float e){
  return smoothstep(r.x-e,r.x+e,p.x)*(1.0-smoothstep(r.z-e,r.z+e,p.x))*smoothstep(r.y-e,r.y+e,p.y)*(1.0-smoothstep(r.w-e,r.w+e,p.y));
}
void main(){
  int k = int(uKind+0.5);
  vec2 p = vF - uOff, q = p;
  float t = uT;
  if(k==0){
    q = 0.5 + (q - 0.5)/1.045;
    q -= uPar*smoothstep(0.30,1.0,p.y)*0.45;
    float sky = 1.0 - smoothstep(0.15,0.26,p.y);
    q.x += sky*0.0035*sin(t*0.21 + p.y*10.0);
    q.y += sky*0.0012*sin(t*0.17 + p.x*7.0);
    float lake = (1.0-smoothstep(0.12,0.19,p.x))*smoothstep(0.45,0.49,p.y)*(1.0-smoothstep(0.64,0.70,p.y));
    q.x += lake*0.0011*sin(p.y*430.0 + t*2.3);
    q.x += smoothstep(0.58,0.85,p.y)*0.0016*uWind*sin(t*1.5 + p.x*42.0 + p.y*26.0);
  } else if(k==1){
    q = headInv(q, 1.0 - smoothstep(0.32,0.47,p.y));
  } else if(k==2){
    float w = pow(smoothstep(0.34,0.92,p.x),1.25);
    vec2 D = vec2(0.32*sin(p.x*8.0 - t*2.4 + p.y*5.0), sin(p.x*10.0 - t*2.9 + p.y*3.0) + 0.45*sin(p.x*21.0 - t*4.4 + p.y*7.0));
    D *= 0.017*uWind*w;
    D.x += (1.0-smoothstep(0.11,0.24,p.x))*smoothstep(0.08,0.30,p.y)*0.004*uWind*sin(p.y*16.0 - t*2.7);
    q = headInv(q - D, mix(1.0, 0.4, smoothstep(0.30,0.60,p.y)));
  } else if(k==3){
    vec2 dl = (p - vec2(0.335,0.665))/vec2(0.065,0.09), dr = (p - vec2(0.428,0.665))/vec2(0.05,0.085);
    q -= uBust.xy*exp(-dot(dl,dl)*1.4) + uBust.zw*exp(-dot(dr,dr)*1.4);
    q = headInv(q, 1.0 - smoothstep(0.30,0.47,p.y));
  } else if(k==4){
    float a = (0.028*sin(t*1.2) + 0.010*sin(t*2.7+1.0))*uWind;
    q = rotAbout(q, vec2(0.255,0.40), -a*smoothstep(0.40,0.95,p.y));
    q = headInv(q, 0.5*(1.0-smoothstep(0.40,0.60,p.y)));
  } else if(k==5){
    float wr = pow(smoothstep(0.52,1.0,p.x),1.2);
    vec2 D = vec2(0.004*wr*sin(p.x*7.0 - t*2.1), 0.010*wr*sin(p.x*9.0 - t*2.5 + p.y*4.0));
    D.x += 0.012*box(p, vec4(0.42,0.38,0.66,0.66), 0.03)*(1.0-smoothstep(0.44,0.66,p.y))*sin(p.y*12.0 - t*3.0);
    D.y += 0.013*box(p, vec4(0.66,0.67,0.94,0.83), 0.015)*smoothstep(0.66,0.93,p.x)*sin(p.x*28.0 - t*5.6);
    q -= D*uWind;
  } else if(k==6){
    float w = 1.0 - smoothstep(0.62,1.02,p.y);
    float a = (0.042*sin(t*1.05) + 0.014*sin(t*2.3 + p.x*20.0))*uWind;
    q = rotAbout(q, vec2(0.13,1.04), -a*w);
    q.x -= 0.003*w*w*uWind*sin(t*3.1 + p.y*30.0);
  }
  if(k>=1 && k<=5) q = breathInv(q, k==5 ? 1.0 - smoothstep(0.45,0.66,p.x) : 1.0);
  float fade = 1.0;
  if(k>=1){
    if(q.y < 0.0) discard;
    vec2 ov = max(max(-q, q-1.0), 0.0);
    fade = (1.0 - smoothstep(0.0, 0.08, max(ov.x*AR, ov.y))) * smoothstep(0.0, 0.02, q.y);
    q = 1.0 - abs(1.0 - abs(q));
  }
  vec2 uv = (q - uBB.xy)/(uBB.zw - uBB.xy);
  if(uv.x<0.0||uv.y<0.0||uv.x>1.0||uv.y>1.0) discard;
  vec4 c = texture2D(uTex, uv);
  if(k==0){
    float lake = (1.0-smoothstep(0.12,0.19,p.x))*smoothstep(0.45,0.49,p.y)*(1.0-smoothstep(0.64,0.70,p.y));
    float sp = max(0.0, sin(q.x*1300.0 + t*3.6)*sin(q.y*900.0 - t*2.6));
    c.rgb += lake*smoothstep(0.62,0.9,dot(c.rgb, vec3(0.3,0.59,0.11)))*pow(sp,3.0)*0.55*vec3(1.0,0.9,0.75);
  }
  gl_FragColor = c*fade;
}`;

function compile(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || "shader");
  return s;
}

function buildGL(canvas, layers) {
  const gl = canvas.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: false });
  if (!gl) return null;
  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VS));
  gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error("link");
  gl.useProgram(prog);
  const U = {};
  for (const n of ["uBB", "uOff", "uView", "uPad", "uTex", "uKind", "uT", "uWind", "uBreath", "uHead", "uPar", "uBust"]) U[n] = gl.getUniformLocation(prog, n);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  const aC = gl.getAttribLocation(prog, "aC");
  gl.enableVertexAttribArray(aC);
  gl.vertexAttribPointer(aC, 2, gl.FLOAT, false, 0, 0);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  for (const l of layers) {
    l.tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, l.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, l.img);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  }
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.uniform1i(U.uTex, 0);
  gl.activeTexture(gl.TEXTURE0);
  return { gl, U };
}

export function createMeiduoDuskStageEngine({ host, base = "/", mobile = false, onReady, onFail } = {}) {
  if (!host || typeof document === "undefined") return null;
  const dir = `${base}${RIG_DIR}`;
  const canvas = document.createElement("canvas");
  const fx = document.createElement("canvas"); // 漂浮尘光：叠加混合的 2D 画布
  for (const c of [canvas, fx]) c.setAttribute("aria-hidden", "true");
  fx.style.mixBlendMode = "screen";
  fx.style.pointerEvents = "none";
  let G = null, layers = null, fctx = null, raf = 0, holdTimer = 0;
  let active = false, visible = true, layout = null, dpr = 1, disposed = false, failed = false;
  const ptr = { x: 0, y: 0 }, tgt = { x: 0, y: 0 };
  let lastInput = -1e9, gust = 0, t0 = 0, prev = 0, lastBreath = 0;
  // 两团各一组竖直、水平弹簧，频率略错开，右侧稍慢，晃起来不对称才像软体
  const bust = [new Spring(2.0, 0.14), new Spring(2.4, 0.14), new Spring(1.9, 0.15), new Spring(2.3, 0.15)];
  const torso = new AccTracker(), stepper = new FixedStep(120);
  const kickBust = (ly, ry, lx = 0, rx = 0) => { bust[1].kick(ly); bust[3].kick(ry); bust[0].kick(lx); bust[2].kick(rx); };
  const now = () => performance.now() / 1000;
  const motes = [];
  const newMote = (anywhere) => ({ x: anywhere ? Math.random() : -0.05 - Math.random() * 0.1, y: 0.05 + Math.random() * 0.9, d: 0.25 + Math.random() * 1.1, r: 0.6 + Math.random() * 1.8, ph: Math.random() * 6.28, s: 0.6 + Math.random() * 0.8 });
  for (let i = 0; i < (mobile ? 24 : 50); i++) motes.push(newMote(true));

  const fail = () => { if (!disposed && !failed) { failed = true; cancelAnimationFrame(raf); raf = 0; if (onFail) onFail(); } };
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); fail(); });

  // 布局（容器像素，ox/oy/s 以 2000×1333 底图为准）→ 屏幕所见的画幅区域（0–1 坐标）
  const viewRect = () => {
    if (!layout || !(layout.s > 0)) return [0, 0, 1, 1];
    const dw = MEIDUO_CG_W * layout.s, dh = MEIDUO_CG_H * layout.s;
    return [-layout.ox / dw, -layout.oy / dh, layout.cw / dw, layout.ch / dh];
  };
  const size = () => {
    if (!layout) return;
    const w = Math.max(1, Math.round(layout.cw * dpr)), h = Math.max(1, Math.round(layout.ch * dpr));
    for (const c of [canvas, fx]) if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  };

  function draw(tn) {
    const { gl, U } = G;
    const dt = Math.min(tn - prev, 0.05);
    prev = tn;
    const t = tn - t0;
    if (tn * 1000 - lastInput > IDLE_MS) {
      tgt.x += (0.38 * Math.sin(t * 0.21) - tgt.x) * 0.02;
      tgt.y += (0.22 * Math.sin(t * 0.29 + 1.1) - tgt.y) * 0.02;
    }
    const k = 1 - Math.exp(-dt * 3.2), vx = (tgt.x - ptr.x) * k, vy = (tgt.y - ptr.y) * k;
    ptr.x += vx; ptr.y += vy;
    gust = Math.max(gust * Math.exp(-dt * 1.2), Math.min(0.7, Math.hypot(vx, vy) / Math.max(dt, 1e-3) * 0.22));
    // 视线带动上身的加速度驱动胸部；每次吸气起头轻轻一颠
    if (dt > 0.004) torso.push(ptr.x, ptr.y, dt);
    const breath = Math.sin(t * 1.5);
    if (lastBreath < 0 && breath >= 0) kickBust(-0.03, -0.027);
    lastBreath = breath;
    const ax = torso.ax, ay = torso.ay;
    stepper.advance(dt, (h) => {
      bust[0].step(-ax * 0.008, h); bust[1].step(-ay * 0.012, h);
      bust[2].step(-ax * 0.007, h); bust[3].step(-ay * 0.011, h);
    });
    const wind = (0.85 + 0.18 * Math.sin(t * 0.17) + 0.12 * Math.sin(t * 0.43 + 1.3) + gust) * Math.min(1, 0.35 + t / 4);
    const v = viewRect();
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform4f(U.uView, v[0], v[1], v[2], v[3]);
    gl.uniform1f(U.uT, t);
    gl.uniform1f(U.uWind, wind);
    gl.uniform1f(U.uBreath, 0.0035 * Math.sin(t * 1.5));
    gl.uniform3f(U.uHead, ptr.x * 0.028 + 0.005 * Math.sin(t * 0.5), ptr.x * 0.004, ptr.y * 0.003);
    gl.uniform2f(U.uPar, ptr.x * PAR, ptr.y * PAR * AR);
    gl.uniform4f(U.uBust, soft(bust[0].x, BUST_CAP) / AR, soft(bust[1].x, BUST_CAP), soft(bust[2].x, BUST_CAP) / AR, soft(bust[3].x, BUST_CAP));
    for (const l of layers) {
      const o = l.depth - CHAR;
      gl.uniform4f(U.uBB, l.box[0], l.box[1], l.box[2], l.box[3]);
      gl.uniform2f(U.uOff, ptr.x * PAR * o, ptr.y * PAR * AR * o);
      gl.uniform1f(U.uPad, l.kind === 0 ? 0.05 : 0.09);
      gl.uniform1f(U.uKind, l.kind);
      gl.bindTexture(gl.TEXTURE_2D, l.tex);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    fctx.clearRect(0, 0, fx.width, fx.height);
    for (const m of motes) {
      m.x += dt * 0.018 * m.s * wind * (0.6 + m.d * 0.6);
      m.y += dt * (-0.004 + 0.006 * Math.sin(t * 0.9 + m.ph));
      if (m.x > 1.08 || m.y < -0.05 || m.y > 1.05) Object.assign(m, newMote(false));
      const o = m.d - CHAR;
      const sx = (m.x + ptr.x * PAR * o - v[0]) / v[2] * fx.width, sy = (m.y + ptr.y * PAR * AR * o - v[1]) / v[3] * fx.height;
      if (sx < -20 || sy < -20 || sx > fx.width + 20 || sy > fx.height + 20) continue;
      const r = m.r * m.d * dpr * 1.4, a = 0.35 + 0.35 * Math.sin(t * 1.7 + m.ph);
      const g = fctx.createRadialGradient(sx, sy, 0, sx, sy, r * 3);
      g.addColorStop(0, `rgba(255,226,170,${a})`);
      g.addColorStop(1, "rgba(255,190,120,0)");
      fctx.fillStyle = g;
      fctx.beginPath();
      fctx.arc(sx, sy, r * 3, 0, 6.2832);
      fctx.fill();
    }
  }

  const loop = () => { raf = 0; if (disposed || failed || !G) return; draw(now()); raf = requestAnimationFrame(loop); };
  const sync = () => {
    if (!G || failed) return;
    if (active && visible) { if (!raf) { prev = now(); raf = requestAnimationFrame(loop); } }
    else { cancelAnimationFrame(raf); raf = 0; }
  };

  async function load() {
    try {
      const res = await fetch(`${dir}rig.json`);
      if (!res.ok) throw new Error(`rig.json ${res.status}`);
      const manifest = await res.json();
      layers = await Promise.all(manifest.layers.map(async (l) => {
        const img = new Image();
        img.decoding = "async";
        img.src = `${dir}${l.file}`;
        await img.decode();
        return { ...l, img };
      }));
      if (disposed) return;
      host.appendChild(canvas);
      host.appendChild(fx);
      G = buildGL(canvas, layers);
      fctx = fx.getContext("2d");
      if (!G || !fctx) { canvas.remove(); fx.remove(); fail(); return; }
      t0 = now();
      prev = t0;
      size();
      draw(t0);
      requestAnimationFrame(() => { if (!disposed && !failed && onReady) onReady(); });
      sync();
    } catch {
      fail();
    }
  }

  // 画布坐标（2000×1333）→ 视线目标（-1…1）
  const look = (x, y) => {
    tgt.x = Math.max(-1, Math.min(1, (x - MEIDUO_CG_W / 2) / (MEIDUO_CG_W / 2)));
    tgt.y = Math.max(-1, Math.min(1, (y - MEIDUO_CG_H / 2) / (MEIDUO_CG_H / 2)));
    lastInput = performance.now();
  };

  return {
    load,
    setActive(on) { active = !!on; sync(); },
    setVisible(on) { visible = !!on; sync(); },
    setLayout(l, d = 1) { layout = l; dpr = d; size(); },
    /** type：move / down；x,y 为画布坐标；kind：mouse / touch / pen */
    pointer(type, x, y, kind = "mouse") {
      if (type === "move") { look(x, y); return; }
      if (type !== "down") return;
      // 点到胸口：先往下一压再弹回；点到别处也轻轻一颤
      const dx = (x - BUST_HIT.c[0]) / BUST_HIT.r[0], dy = (y - BUST_HIT.c[1]) / BUST_HIT.r[1];
      if (dx * dx + dy * dy < 1) kickBust(0.17, 0.15, -0.03 * Math.sign(dx || 1), 0.03 * Math.sign(dx || 1));
      else kickBust(0.05, 0.045);
      if (kind === "mouse") return;
      look(x, y);
      clearTimeout(holdTimer);
      holdTimer = setTimeout(() => { lastInput = -1e9; }, HOLD_MS);
    },
    /** 菜单联动：看向某个画布点（悬停首页按钮时传按钮中心） */
    lookAt(x, y) { look(x, y); },
    leave() { lastInput = -1e9; },
    dispose() {
      disposed = true;
      clearTimeout(holdTimer);
      cancelAnimationFrame(raf);
      raf = 0;
      if (G) {
        const lose = G.gl.getExtension("WEBGL_lose_context");
        if (lose) lose.loseContext();
      }
      G = null;
      canvas.remove();
      fx.remove();
    },
  };
}
