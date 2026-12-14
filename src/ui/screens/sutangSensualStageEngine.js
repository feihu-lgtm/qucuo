// 苏唐·半身观剑色版舞台引擎：载入 public/start-rig-sutang-sensual/ 的三层贴图（经堂背景、人物、左手短剑）、两张权重图与 rig.json，
// 在原 CG 的同一构图上做 Live2D 式形变：人物是一张整图，长发、马尾、胸甲、软体按权重图分区形变，不拆层、不留洞、不叠影；
// 头部以颈根为轴随视线微转，马尾以发冠后为根摆动，长发行波，耳坠与红丝带轻晃，呼吸；胸甲是硬的，软体只在甲下沿以下和腹部中间，腰线不动；
// 剑随左手一起呼吸、不随头转，刃上随视线滑过一道反光；帷幕轻摆、唐卡下摆轻荡、酥油灯火苗跳动并带动墙面明暗，香尘在灯光里上浮。
// 画幅坐标与静态底图 start-cg/sutang-sensual.png 完全对齐（同一 3:2 构图，图层颜色已对齐底图），布局沿用 cgStageLayout 的 sutang 焦点锁定，所以首帧与底图重合、淡入无跳变。
// 接口与梅朵引擎同形（load / setActive / setVisible / setLayout / pointer / leave / lookAt / dispose）；没有 WebGL、资源出错、上下文丢失都走 onFail。
import { SUTANG_CG_W, SUTANG_CG_H } from "./cgStageLayout.js";
import { AccTracker, FixedStep, Spring, soft } from "./live2d/kit.js";

const RIG_DIR = "start-rig-sutang-sensual/";
const HOLD_MS = 2500; // 触屏点按后视线保持多久再缓回
const IDLE_MS = 3000; // 多久没有指针输入就开始缓慢漂移
const CHAR = 0.55; // 人物所在深度（焦平面，不平移）
const PAR = 0.012; // 视差最大位移（画幅宽度比例），背景在着色器里放大 4.5% 留出余量
const AR = 1.5;
// 点按判定（1536×1024 画布坐标）：胸口椭圆、腹部中间椭圆
const BUST_HIT = Object.freeze({ c: [639, 684], r: [131, 56] });
const BELLY_HIT = Object.freeze({ c: [642, 783], r: [84, 61] });
const BUST_CAP = 0.010; // 软截断上限，约为画幅高度的 1%（胸甲下沿只露出一小段）
const BELLY_CAP = 0.007;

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
uniform sampler2D uTex, uW, uW2;
uniform vec4 uBB; uniform vec2 uOff;
uniform float uKind, uT, uWind, uBreath, uFlick, uBelly;
uniform vec3 uHead; uniform vec2 uPar; uniform vec4 uBust;
const float AR = 1.5;
const vec2 NECK = vec2(0.405,0.42);
const vec2 PONY = vec2(0.432,0.052);
const vec2 FLAME = vec2(0.035,0.722);
vec2 rotAbout(vec2 p, vec2 c, float a){
  vec2 d = (p-c)*vec2(AR,1.0); float s=sin(a), co=cos(a);
  return c + vec2(co*d.x - s*d.y, s*d.x + co*d.y)/vec2(AR,1.0);
}
vec2 headInv(vec2 p, float w){ p -= uHead.yz*w; return rotAbout(p, NECK, -uHead.x*w); }
vec2 breathInv(vec2 p, float w){ vec2 B = vec2(0.40,1.0); return B + (p-B)/(1.0+uBreath*w); }
float box(vec2 p, vec4 r, float e){
  return smoothstep(r.x-e,r.x+e,p.x)*(1.0-smoothstep(r.z-e,r.z+e,p.x))*smoothstep(r.y-e,r.y+e,p.y)*(1.0-smoothstep(r.w-e,r.w+e,p.y));
}
float flameBox(vec2 p){ return box(p, vec4(0.019,0.655,0.051,0.775), 0.008); }
void main(){
  int k = int(uKind+0.5);
  vec2 p = vF - uOff, q = p;
  float t = uT;
  if(k==0){
    q = 0.5 + (q - 0.5)/1.045;
    float cl = 1.0 - smoothstep(0.09,0.17,p.x), cr = smoothstep(0.90,0.95,p.x);
    q -= uPar*(0.45 + 0.20*(cl+cr));
    float hang = smoothstep(0.0,1.0,p.y);
    q.x += hang*(cl*sin(t*0.62 + p.y*5.0) + cr*sin(t*0.55 + p.y*5.5 + 1.3))*0.0032*(0.7+0.3*uWind);
    q.y += hang*(cl+cr)*0.0008*sin(t*0.9 + p.x*30.0);
    q.x += box(p, vec4(0.50,0.0,0.985,0.76), 0.02)*smoothstep(0.15,0.76,p.y)*0.0010*sin(t*0.43 + 0.6);
    float fb = flameBox(p), up = 1.0 - smoothstep(0.66,0.775,p.y);
    q.x += fb*up*up*(0.0016*sin(t*6.3 + p.y*70.0) + 0.0020*(uFlick-0.5));
    q.y += fb*up*0.0018*(uFlick-0.5);
  } else if(k==3){
    vec3 wt = texture2D(uW, clamp(p,0.001,0.999)).rgb;
    float ph = step(0.42,p.x)*1.9;
    vec2 D = vec2(0.0065*sin(p.y*7.0 - t*1.6 + ph) + 0.0025*sin(p.y*17.0 - t*2.9 + ph*1.7), 0.0015*sin(p.y*9.0 - t*2.1 + ph));
    q -= D*wt.r*uWind;
    float pa = (0.012*sin(t*1.15) + 0.005*sin(t*2.5 + 0.8))*uWind;
    q = rotAbout(q, PONY, -pa*wt.g);
    q.x -= wt.g*wt.g*0.0022*uWind*sin(p.y*14.0 - t*2.6);
    float rib = box(p, vec4(0.462,0.115,0.498,0.31), 0.008)*smoothstep(0.13,0.30,p.y);
    q.x -= rib*0.0020*uWind*sin(t*2.8 + p.y*25.0);
    float el = box(p, vec4(0.332,0.33,0.351,0.392), 0.004)*smoothstep(0.33,0.392,p.y);
    float er = box(p, vec4(0.429,0.305,0.450,0.378), 0.004)*smoothstep(0.305,0.378,p.y);
    q.x -= (el*sin(t*1.9) + er*sin(t*1.7 + 1.0))*0.0016*(0.6+0.4*uWind) + (el+er)*uHead.x*0.035;
    float sw = texture2D(uW2, clamp(p,0.001,0.999)).r;
    vec2 dl = (p - vec2(0.371,0.672))/vec2(0.046,0.045), dr = (p - vec2(0.462,0.672))/vec2(0.046,0.045);
    vec2 bs = uBust.xy*exp(-dot(dl,dl)*1.4) + uBust.zw*exp(-dot(dr,dr)*1.4);
    vec2 db = (p - vec2(0.418,0.765))/vec2(0.036,0.052);
    bs.y += uBelly*exp(-dot(db,db)*1.3);
    float plate = wt.b*box(p, vec4(0.27,0.40,0.62,0.72), 0.03);
    q -= bs*sw + plate*0.05*0.5*(uBust.xy + uBust.zw);
    q = headInv(q, 1.0 - smoothstep(0.34,0.47,p.y));
    q = breathInv(q, 1.0);
  } else if(k==4){
    q = breathInv(q, 1.0);
  }
  float fade = 1.0;
  if(k>=3){
    if(q.y < 0.0) discard;
    vec2 ov = max(max(-q, q-1.0), 0.0);
    fade = (1.0 - smoothstep(0.0, 0.08, max(ov.x*AR, ov.y))) * smoothstep(0.0, 0.02, q.y);
    q = 1.0 - abs(1.0 - abs(q));
  }
  vec2 uv = (q - uBB.xy)/(uBB.zw - uBB.xy);
  if(uv.x<0.0||uv.y<0.0||uv.x>1.0||uv.y>1.0) discard;
  vec4 c = texture2D(uTex, uv);
  if(k==0){
    float lum = dot(c.rgb, vec3(0.3,0.59,0.11));
    c.rgb *= 1.0 + flameBox(p)*smoothstep(0.35,0.85,lum)*0.28*(uFlick-0.4);
    vec2 d = (p - FLAME)*vec2(AR,1.0);
    c.rgb *= 1.0 + exp(-dot(d,d)*6.0)*0.10*(uFlick-0.5);
  } else if(k==4){
    float yc = 0.25 + uPar.y*11.0 + 0.04*sin(t*0.37);
    float band = exp(-pow((q.y - yc + (q.x-0.21)*0.9)*16.0, 2.0))*(1.0 - smoothstep(0.44,0.48,q.y));
    float lum = dot(c.rgb, vec3(0.3,0.59,0.11));
    c.rgb += band*c.a*smoothstep(0.15,0.55,lum)*0.25*vec3(1.0,0.88,0.70);
    c.rgb *= 1.0 + 0.05*(uFlick-0.5);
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

function buildGL(canvas, layers, maps) {
  const gl = canvas.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: false });
  if (!gl) return null;
  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VS));
  gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error("link");
  gl.useProgram(prog);
  const U = {};
  for (const n of ["uBB", "uOff", "uView", "uPad", "uTex", "uW", "uW2", "uKind", "uT", "uWind", "uBreath", "uFlick", "uBelly", "uHead", "uPar", "uBust"]) U[n] = gl.getUniformLocation(prog, n);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  const aC = gl.getAttribLocation(prog, "aC");
  gl.enableVertexAttribArray(aC);
  gl.vertexAttribPointer(aC, 2, gl.FLOAT, false, 0, 0);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  const mk = (img) => {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return tex;
  };
  for (const l of layers) l.tex = mk(l.img);
  // 权重图不透明（A 恒为 255），预乘对它无影响；分别绑在 1、2 号纹理单元，整帧不动
  const wTex = mk(maps.weights), sTex = mk(maps.soft);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, wTex);
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, sTex);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.uniform1i(U.uTex, 0);
  gl.uniform1i(U.uW, 1);
  gl.uniform1i(U.uW2, 2);
  gl.activeTexture(gl.TEXTURE0);
  return { gl, U };
}

export function createSutangSensualStageEngine({ host, base = "/", mobile = false, onReady, onFail } = {}) {
  if (!host || typeof document === "undefined") return null;
  const dir = `${base}${RIG_DIR}`;
  const canvas = document.createElement("canvas");
  const fx = document.createElement("canvas"); // 灯光里上浮的香尘：叠加混合的 2D 画布
  for (const c of [canvas, fx]) c.setAttribute("aria-hidden", "true");
  fx.style.mixBlendMode = "screen";
  fx.style.pointerEvents = "none";
  let G = null, layers = null, maps = null, fctx = null, raf = 0, holdTimer = 0;
  let active = false, visible = true, layout = null, dpr = 1, disposed = false, failed = false;
  const ptr = { x: 0, y: 0 }, tgt = { x: 0, y: 0 };
  let lastInput = -1e9, gust = 0, t0 = 0, prev = 0, lastBreath = 0;
  // 两团各一组竖直、水平弹簧，频率略错开，右侧稍慢，晃起来不对称才像软体；腹部中间另有一个竖直弹簧
  const bust = [new Spring(2.0, 0.14), new Spring(2.4, 0.14), new Spring(1.9, 0.15), new Spring(2.3, 0.15)];
  const belly = new Spring(2.7, 0.16);
  const torso = new AccTracker(), stepper = new FixedStep(120);
  const kickBust = (ly, ry, lx = 0, rx = 0) => { bust[1].kick(ly); bust[3].kick(ry); bust[0].kick(lx); bust[2].kick(rx); belly.kick((ly + ry) * 0.25); };
  const now = () => performance.now() / 1000;
  const motes = [];
  const newMote = (anywhere) => ({ x: Math.random(), y: anywhere ? Math.random() : 1.04 + Math.random() * 0.05, d: 0.25 + Math.random() * 1.1, r: 0.5 + Math.random() * 1.6, ph: Math.random() * 6.28, s: 0.5 + Math.random() * 0.9 });
  for (let i = 0; i < (mobile ? 22 : 46); i++) motes.push(newMote(true));

  const fail = () => { if (!disposed && !failed) { failed = true; cancelAnimationFrame(raf); raf = 0; if (onFail) onFail(); } };
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); fail(); });

  // 布局（容器像素，ox/oy/s 以 1536×1024 底图为准）→ 屏幕所见的画幅区域（0–1 坐标）
  const viewRect = () => {
    if (!layout || !(layout.s > 0)) return [0, 0, 1, 1];
    const dw = SUTANG_CG_W * layout.s, dh = SUTANG_CG_H * layout.s;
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
    if (lastBreath < 0 && breath >= 0) kickBust(-0.022, -0.02);
    lastBreath = breath;
    const ax = torso.ax, ay = torso.ay;
    stepper.advance(dt, (h) => {
      bust[0].step(-ax * 0.006, h); bust[1].step(-ay * 0.009, h);
      bust[2].step(-ax * 0.005, h); bust[3].step(-ay * 0.008, h);
      belly.step(-ay * 0.004, h);
    });
    // 酥油灯火苗：几组不相干的正弦叠成的明暗起伏，背景与剑共用
    const flick = Math.min(1, Math.max(0, 0.55 + 0.22 * Math.sin(t * 7.3) * Math.sin(t * 2.9 + 1.0) + 0.12 * Math.sin(t * 13.1 + 2.0) + 0.08 * Math.sin(t * 0.9)));
    const wind = (0.85 + 0.18 * Math.sin(t * 0.17) + 0.12 * Math.sin(t * 0.43 + 1.3) + gust) * Math.min(1, 0.35 + t / 4);
    const v = viewRect();
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform4f(U.uView, v[0], v[1], v[2], v[3]);
    gl.uniform1f(U.uT, t);
    gl.uniform1f(U.uWind, wind);
    gl.uniform1f(U.uBreath, 0.0035 * Math.sin(t * 1.5));
    gl.uniform1f(U.uFlick, flick);
    gl.uniform1f(U.uBelly, soft(belly.x, BELLY_CAP));
    gl.uniform3f(U.uHead, ptr.x * 0.022 + 0.004 * Math.sin(t * 0.5), ptr.x * 0.004, ptr.y * 0.003);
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
      m.y -= dt * 0.010 * m.s * (0.7 + 0.3 * wind);
      m.x += dt * (0.004 * Math.sin(t * 0.5 + m.ph) + 0.002 * gust);
      if (m.y < -0.05 || m.x < -0.05 || m.x > 1.05) Object.assign(m, newMote(false));
      const o = m.d - CHAR;
      const sx = (m.x + ptr.x * PAR * o - v[0]) / v[2] * fx.width, sy = (m.y + ptr.y * PAR * AR * o - v[1]) / v[3] * fx.height;
      if (sx < -20 || sy < -20 || sx > fx.width + 20 || sy > fx.height + 20) continue;
      const dl = Math.hypot((m.x - 0.035) * AR, m.y - 0.72), lit = 0.45 + 0.9 * Math.exp(-dl * dl * 4); // 离灯越近越亮
      const r = m.r * m.d * dpr * 1.4, a = (0.22 + 0.22 * Math.sin(t * 1.5 + m.ph)) * lit;
      const g = fctx.createRadialGradient(sx, sy, 0, sx, sy, r * 3);
      g.addColorStop(0, `rgba(255,214,150,${a})`);
      g.addColorStop(1, "rgba(255,170,100,0)");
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
      const loadMap = async (f) => { const img = new Image(); img.decoding = "async"; img.src = `${dir}${f}`; await img.decode(); return img; };
      maps = { weights: await loadMap(manifest.maps.weights), soft: await loadMap(manifest.maps.soft) };
      if (disposed) return;
      host.appendChild(canvas);
      host.appendChild(fx);
      G = buildGL(canvas, layers, maps);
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

  // 画布坐标（1536×1024）→ 视线目标（-1…1）
  const look = (x, y) => {
    tgt.x = Math.max(-1, Math.min(1, (x - SUTANG_CG_W / 2) / (SUTANG_CG_W / 2)));
    tgt.y = Math.max(-1, Math.min(1, (y - SUTANG_CG_H / 2) / (SUTANG_CG_H / 2)));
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
      // 点到胸口：先往下一压再弹回；点到腹部中间：腹部单独一弹；点到别处也轻轻一颤
      const dx = (x - BUST_HIT.c[0]) / BUST_HIT.r[0], dy = (y - BUST_HIT.c[1]) / BUST_HIT.r[1];
      const bx = (x - BELLY_HIT.c[0]) / BELLY_HIT.r[0], by = (y - BELLY_HIT.c[1]) / BELLY_HIT.r[1];
      if (dx * dx + dy * dy < 1) kickBust(0.12, 0.105, -0.02 * Math.sign(dx || 1), 0.02 * Math.sign(dx || 1));
      else if (bx * bx + by * by < 1) { belly.kick(0.11); kickBust(0.03, 0.027); }
      else kickBust(0.035, 0.03);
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
